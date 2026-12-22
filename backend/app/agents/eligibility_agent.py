import json
import time
from typing import Any, Dict, List, Optional
from sqlalchemy import select
from sqlalchemy.dialects.sqlite import insert as sqlite_insert
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, joinedload

from app.agents.state import AgentGraphState, EventCallback, get_gemini_llm, record_agent_event
from app.core.security import utc_now
from app.eligibility.engine import DeterministicEligibilityEngine, EligibilityEvaluation
from app.models.eligibility_result import EligibilityResult
from app.models.scholarship import Scholarship
from app.models.student_profile import StudentProfile


class EligibilityVerificationAgent:
    """
    Agent 6: Evaluates student eligibility deterministically via rule engine
    and stores results in SQLite, optionally enriching explanations with Gemini.
    """

    NAME = "EligibilityVerificationAgent"

    def __init__(self, db: Session):
        self.db = db
        self.engine = DeterministicEligibilityEngine()

    def evaluate_for_student(
        self,
        user_id: int,
        scholarship_ids: Optional[List[int]] = None,
        use_llm_explanation: bool = False,
    ) -> List[Dict[str, Any]]:
        profile = self.db.scalar(select(StudentProfile).where(StudentProfile.user_id == user_id))
        stmt = select(Scholarship).options(
            joinedload(Scholarship.provider),
            joinedload(Scholarship.criteria),
        )
        if scholarship_ids:
            stmt = stmt.where(Scholarship.id.in_(scholarship_ids))
        else:
            stmt = stmt.where(Scholarship.admin_approved.is_(True))

        scholarships = list(self.db.scalars(stmt).unique().all())
        results: List[Dict[str, Any]] = []

        llm = get_gemini_llm(temperature=0.1) if use_llm_explanation else None

        for sch in scholarships:
            ev: EligibilityEvaluation = self.engine.evaluate(profile, sch)
            explanation = ev.explanation

            # Optional Gemini plain-language summary strictly anchored to deterministic rule outcomes
            if llm is not None:
                try:
                    prompt = (
                        "Summarize this deterministic scholarship eligibility check in 2 clear sentences for a student. "
                        "Do NOT change the status or invent any criteria.\n"
                        f"Scholarship: {sch.scholarship_name}\n"
                        f"Status: {ev.status}\n"
                        f"Matched Rules: {ev.matched_rules}\n"
                        f"Failed Rules: {ev.failed_rules}\n"
                        f"Missing Profile Fields: {ev.missing_fields}\n"
                    )
                    ai_msg = llm.invoke(prompt)
                    if getattr(ai_msg, "content", None):
                        explanation = str(ai_msg.content).strip()
                except Exception:
                    pass

            now = utc_now()
            matched_json = json.dumps(ev.matched_rules)
            failed_json = json.dumps(ev.failed_rules)
            missing_json = json.dumps(ev.missing_fields)

            if self.db.bind is not None and self.db.bind.dialect.name == "sqlite":
                stmt = (
                    sqlite_insert(EligibilityResult)
                    .values(
                        user_id=user_id,
                        scholarship_id=sch.id,
                        status=ev.status,
                        match_score=ev.match_score,
                        matched_rules_json=matched_json,
                        failed_rules_json=failed_json,
                        missing_fields_json=missing_json,
                        explanation=explanation,
                        evaluated_at=now,
                    )
                    .on_conflict_do_update(
                        index_elements=["user_id", "scholarship_id"],
                        set_={
                            "status": ev.status,
                            "match_score": ev.match_score,
                            "matched_rules_json": matched_json,
                            "failed_rules_json": failed_json,
                            "missing_fields_json": missing_json,
                            "explanation": explanation,
                            "evaluated_at": now,
                        },
                    )
                )
                self.db.execute(stmt)
            else:
                try:
                    with self.db.begin_nested():
                        existing = self.db.scalar(
                            select(EligibilityResult).where(
                                EligibilityResult.user_id == user_id,
                                EligibilityResult.scholarship_id == sch.id,
                            )
                        )
                        if existing is None:
                            self.db.add(
                                EligibilityResult(
                                    user_id=user_id,
                                    scholarship_id=sch.id,
                                    status=ev.status,
                                    match_score=ev.match_score,
                                    matched_rules_json=matched_json,
                                    failed_rules_json=failed_json,
                                    missing_fields_json=missing_json,
                                    explanation=explanation,
                                    evaluated_at=now,
                                )
                            )
                        else:
                            existing.status = ev.status
                            existing.match_score = ev.match_score
                            existing.matched_rules_json = matched_json
                            existing.failed_rules_json = failed_json
                            existing.missing_fields_json = missing_json
                            existing.explanation = explanation
                            existing.evaluated_at = now
                        self.db.flush()
                except IntegrityError:
                    existing = self.db.scalar(
                        select(EligibilityResult).where(
                            EligibilityResult.user_id == user_id,
                            EligibilityResult.scholarship_id == sch.id,
                        )
                    )
                    if existing is not None:
                        existing.status = ev.status
                        existing.match_score = ev.match_score
                        existing.matched_rules_json = matched_json
                        existing.failed_rules_json = failed_json
                        existing.missing_fields_json = missing_json
                        existing.explanation = explanation
                        existing.evaluated_at = now

            results.append(
                {
                    "scholarship_id": sch.id,
                    "scholarship_name": sch.scholarship_name,
                    "status": ev.status,
                    "match_score": ev.match_score,
                    "matched_rules": ev.matched_rules,
                    "failed_rules": ev.failed_rules,
                    "missing_fields": ev.missing_fields,
                    "explanation": explanation,
                }
            )

        self.db.flush()
        return results

    def run(self, state: AgentGraphState, event_cb: Optional[EventCallback] = None) -> AgentGraphState:
        started = time.perf_counter()
        record_agent_event(
            state,
            self.NAME,
            "Checking eligibility",
            "running",
            event_cb=event_cb,
        )
        try:
            candidates_present = state.get("candidate_scholarships") is not None
            candidates = state.get("candidate_scholarships") or []
            target_id = state.get("target_scholarship_id")
            ids = [target_id] if target_id else [c["id"] for c in candidates if "id" in c]

            if candidates_present and not ids:
                evaluations = []
            else:
                evaluations = self.evaluate_for_student(
                    user_id=state["user_id"],
                    scholarship_ids=ids if ids else None,
                    use_llm_explanation=False,
                )
            state["eligibility_results"] = evaluations

            # Attach status & explanation onto candidate_scholarships for cards
            ev_map = {e["scholarship_id"]: e for e in evaluations}
            for c in candidates:
                ev = ev_map.get(c.get("id"))
                if ev:
                    c["eligibility_status"] = ev["status"]
                    c["eligibility_explanation"] = ev["explanation"]
                    c["match_score"] = ev["match_score"]
                    c["missing_fields"] = ev["missing_fields"]
            state["candidate_scholarships"] = candidates

            duration_ms = int((time.perf_counter() - started) * 1000)
            record_agent_event(
                state,
                self.NAME,
                "Checking eligibility",
                "completed",
                summary=f"Evaluated deterministic rules across {len(evaluations)} scholarship(s).",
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
                "Checking eligibility",
                "failed",
                duration_ms=duration_ms,
                error_message=str(exc),
                event_cb=event_cb,
            )
        return state
