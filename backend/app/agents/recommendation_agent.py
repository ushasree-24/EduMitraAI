import json
import time
from typing import Any, Dict, List, Optional
from sqlalchemy import select
from sqlalchemy.dialects.sqlite import insert as sqlite_insert
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, joinedload

from app.agents.state import AgentGraphState, EventCallback, record_agent_event
from app.core.security import utc_now
from app.eligibility.engine import DeterministicEligibilityEngine
from app.models.recommendation import Recommendation
from app.models.scholarship import Scholarship
from app.models.student_document import StudentDocument
from app.models.student_profile import StudentProfile
from app.recommendations.scorer import RecommendationScorer
from app.schemas.scholarship import ScholarshipResponse


class RecommendationAgent:
    """
    Agent 9: Generates transparent, relevance-ranked scholarship recommendations
    prioritizing verified and eligible opportunities.
    """

    NAME = "RecommendationAgent"

    def __init__(self, db: Session):
        self.db = db
        self.elig_engine = DeterministicEligibilityEngine()
        self.scorer = RecommendationScorer()

    def generate_for_student(
        self,
        user_id: int,
        scholarship_ids: Optional[List[int]] = None,
    ) -> List[Dict[str, Any]]:
        profile = self.db.scalar(select(StudentProfile).where(StudentProfile.user_id == user_id))
        docs = list(self.db.scalars(select(StudentDocument).where(StudentDocument.user_id == user_id)).all())
        uploaded_doc_types = [d.document_type for d in docs]

        stmt = select(Scholarship).options(
            joinedload(Scholarship.provider),
            joinedload(Scholarship.criteria),
        )
        if scholarship_ids:
            stmt = stmt.where(Scholarship.id.in_(scholarship_ids))
        else:
            stmt = stmt.where(Scholarship.admin_approved.is_(True))

        scholarships = list(self.db.scalars(stmt).unique().all())
        ranked: List[Dict[str, Any]] = []

        for sch in scholarships:
            ev = self.elig_engine.evaluate(profile, sch)
            scored = self.scorer.score(sch, ev.status, uploaded_doc_types)

            now = utc_now()
            reasons_json = json.dumps(scored.reasons)
            if self.db.bind is not None and self.db.bind.dialect.name == "sqlite":
                stmt = (
                    sqlite_insert(Recommendation)
                    .values(
                        user_id=user_id,
                        scholarship_id=sch.id,
                        relevance_score=scored.relevance_score,
                        eligibility_status=scored.eligibility_status,
                        deadline_score=scored.deadline_score,
                        benefit_score=scored.benefit_score,
                        document_readiness_score=scored.document_readiness_score,
                        explanation=scored.explanation,
                        reasons_json=reasons_json,
                        generated_at=now,
                    )
                    .on_conflict_do_update(
                        index_elements=["user_id", "scholarship_id"],
                        set_={
                            "relevance_score": scored.relevance_score,
                            "eligibility_status": scored.eligibility_status,
                            "deadline_score": scored.deadline_score,
                            "benefit_score": scored.benefit_score,
                            "document_readiness_score": scored.document_readiness_score,
                            "explanation": scored.explanation,
                            "reasons_json": reasons_json,
                            "generated_at": now,
                        },
                    )
                )
                self.db.execute(stmt)
            else:
                try:
                    with self.db.begin_nested():
                        existing = self.db.scalar(
                            select(Recommendation).where(
                                Recommendation.user_id == user_id,
                                Recommendation.scholarship_id == sch.id,
                            )
                        )
                        if existing is None:
                            self.db.add(
                                Recommendation(
                                    user_id=user_id,
                                    scholarship_id=sch.id,
                                    relevance_score=scored.relevance_score,
                                    eligibility_status=scored.eligibility_status,
                                    deadline_score=scored.deadline_score,
                                    benefit_score=scored.benefit_score,
                                    document_readiness_score=scored.document_readiness_score,
                                    explanation=scored.explanation,
                                    reasons_json=reasons_json,
                                    generated_at=now,
                                )
                            )
                        else:
                            existing.relevance_score = scored.relevance_score
                            existing.eligibility_status = scored.eligibility_status
                            existing.deadline_score = scored.deadline_score
                            existing.benefit_score = scored.benefit_score
                            existing.document_readiness_score = scored.document_readiness_score
                            existing.explanation = scored.explanation
                            existing.reasons_json = reasons_json
                            existing.generated_at = now
                        self.db.flush()
                except IntegrityError:
                    existing = self.db.scalar(
                        select(Recommendation).where(
                            Recommendation.user_id == user_id,
                            Recommendation.scholarship_id == sch.id,
                        )
                    )
                    if existing is not None:
                        existing.relevance_score = scored.relevance_score
                        existing.eligibility_status = scored.eligibility_status
                        existing.deadline_score = scored.deadline_score
                        existing.benefit_score = scored.benefit_score
                        existing.document_readiness_score = scored.document_readiness_score
                        existing.explanation = scored.explanation
                        existing.reasons_json = reasons_json
                        existing.generated_at = now

            sch_data = ScholarshipResponse.model_validate(sch).model_dump(mode="json")
            sch_data["eligibility_status"] = ev.status
            sch_data["eligibility_explanation"] = ev.explanation
            sch_data["recommendation_score"] = scored.relevance_score

            ranked.append(
                {
                    "scholarship_id": sch.id,
                    "scholarship": sch_data,
                    "relevance_score": scored.relevance_score,
                    "eligibility_status": scored.eligibility_status,
                    "deadline_score": scored.deadline_score,
                    "benefit_score": scored.benefit_score,
                    "document_readiness_score": scored.document_readiness_score,
                    "reasons": scored.reasons,
                    "explanation": scored.explanation,
                }
            )

        self.db.flush()
        ranked.sort(key=lambda r: r["relevance_score"], reverse=True)
        return ranked

    def run(self, state: AgentGraphState, event_cb: Optional[EventCallback] = None) -> AgentGraphState:
        started = time.perf_counter()
        record_agent_event(
            state,
            self.NAME,
            "Preparing recommendations",
            "running",
            event_cb=event_cb,
        )
        try:
            candidates_present = state.get("candidate_scholarships") is not None
            candidates = state.get("candidate_scholarships") or []
            ids = [c["id"] for c in candidates if "id" in c]
            if candidates_present and not ids:
                ranked = []
            else:
                ranked = self.generate_for_student(
                    state["user_id"], scholarship_ids=ids if ids else None
                )
            state["recommendations"] = ranked[:10]

            # Update candidate_scholarships in ranked order with recommendation_score
            state["candidate_scholarships"] = [r["scholarship"] for r in ranked[:10]]

            duration_ms = int((time.perf_counter() - started) * 1000)
            record_agent_event(
                state,
                self.NAME,
                "Preparing recommendations",
                "completed",
                summary=f"Ranked {len(ranked)} opportunity/opportunities by relevance score.",
                duration_ms=duration_ms,
                event_cb=event_cb,
            )
        except Exception as exc:
            duration_ms = int((time.perf_counter() - started) * 1000)
            errors = list(state.get("errors") or [])
            errors.append(f"{self.NAME}: {exc}")
            state["errors"] = errors
            record_agent_event(
                state,
                self.NAME,
                "Preparing recommendations",
                "failed",
                duration_ms=duration_ms,
                error_message=str(exc),
                event_cb=event_cb,
            )
        return state
