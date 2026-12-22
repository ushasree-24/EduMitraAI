import json
import time
from typing import Any, Dict, List, Optional
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.agents.state import AgentGraphState, EventCallback, record_agent_event
from app.models.scholarship import Scholarship
from app.notifications.deadline_service import generate_deadline_notifications


class ApplicationDeadlineAgent:
    """
    Agent 10: Provides official application links, step-by-step guidance, checklists,
    and deadline notifications. Never auto-submits applications or sends docs externally.
    """

    NAME = "ApplicationDeadlineAgent"

    def __init__(self, db: Session):
        self.db = db

    def build_guidance(self, scholarship: Scholarship) -> Dict[str, Any]:
        req_docs: List[str] = []
        if scholarship.required_documents_json:
            try:
                parsed = json.loads(scholarship.required_documents_json)
                if isinstance(parsed, list):
                    req_docs = [str(x) for x in parsed]
            except (json.JSONDecodeError, TypeError):
                pass
        if not req_docs:
            req_docs = ["Academic marks memo", "Income certificate", "Bonafide certificate"]

        portal_url = scholarship.official_source_url or scholarship.source_url
        steps = [
            {
                "step": 1,
                "title": "Verify Eligibility & Guidelines",
                "detail": f"Confirm your academic, income, and domicile eligibility against {scholarship.scholarship_name}.",
                "done": False,
            },
            {
                "step": 2,
                "title": "Prepare Required Documents",
                "detail": f"Keep scanned PDF/image copies ready: {', '.join(req_docs)}.",
                "done": False,
            },
            {
                "step": 3,
                "title": "Register / Sign In on Official Portal",
                "detail": f"Open the official portal ({portal_url or 'verified provider portal'}) directly in your browser.",
                "done": False,
            },
            {
                "step": 4,
                "title": "Submit Application & Save Receipt",
                "detail": "Complete the official form yourself, upload documents only on the official portal, and record your status in Application Tracker.",
                "done": False,
            },
        ]
        return {
            "scholarship_id": scholarship.id,
            "scholarship_name": scholarship.scholarship_name,
            "official_portal_url": portal_url,
            "deadline": scholarship.application_deadline.isoformat() if scholarship.application_deadline else None,
            "steps": steps,
            "safety_note": "For your privacy and security, you must submit applications directly on the official portal; this platform never auto-submits or shares your documents.",
        }

    def run(self, state: AgentGraphState, event_cb: Optional[EventCallback] = None) -> AgentGraphState:
        started = time.perf_counter()
        record_agent_event(
            state,
            self.NAME,
            "Preparing application guidance & deadline alerts",
            "running",
            event_cb=event_cb,
        )
        try:
            created_notifs = generate_deadline_notifications(self.db, state["user_id"])
            state["notifications_summary"] = [
                {"title": n.title, "due_date": n.due_date.isoformat() if n.due_date else None}
                for n in created_notifs
            ]

            target_id = state.get("target_scholarship_id")
            if target_id is None:
                candidates = state.get("candidate_scholarships") or []
                if candidates:
                    target_id = candidates[0].get("id")

            if target_id is not None:
                sch = self.db.scalar(
                    select(Scholarship)
                    .options(joinedload(Scholarship.provider))
                    .where(Scholarship.id == int(target_id))
                )
                if sch is not None:
                    state["application_guidance"] = self.build_guidance(sch)

            duration_ms = int((time.perf_counter() - started) * 1000)
            record_agent_event(
                state,
                self.NAME,
                "Preparing application guidance & deadline alerts",
                "completed",
                summary=f"Guidance ready; {len(created_notifs)} new deadline alert(s) generated.",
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
                "Preparing application guidance & deadline alerts",
                "failed",
                duration_ms=duration_ms,
                error_message=str(exc),
                event_cb=event_cb,
            )
        return state
