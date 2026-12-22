import json
import time
from typing import Any, Dict, List, Optional
from sqlalchemy import select
from sqlalchemy.dialects.sqlite import insert as sqlite_insert
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.agents.state import AgentGraphState, EventCallback, record_agent_event
from app.core.constants import DocumentStatus
from app.core.security import utc_now
from app.models.scholarship import Scholarship
from app.models.student_document import DocumentChecklist, StudentDocument


DEFAULT_REQUIRED_DOCUMENTS = [
    "Academic marks memo",
    "Income certificate",
    "Bonafide certificate",
    "Domicile certificate",
]


class DocumentAgent:
    """
    Agent 8: Generates scholarship-specific document checklists against uploaded
    student documents and tracks document readiness without exposing sensitive raw files.
    """

    NAME = "DocumentAgent"

    def __init__(self, db: Session):
        self.db = db

    def generate_checklist(self, user_id: int, scholarship_id: int) -> Dict[str, Any]:
        scholarship = self.db.scalar(select(Scholarship).where(Scholarship.id == scholarship_id))
        if scholarship is None:
            raise ValueError("Scholarship not found.")

        req_docs: List[str] = list(DEFAULT_REQUIRED_DOCUMENTS)
        if scholarship.required_documents_json:
            try:
                parsed = json.loads(scholarship.required_documents_json)
                if isinstance(parsed, list) and parsed:
                    req_docs = [str(d).strip() for d in parsed if str(d).strip()]
            except (json.JSONDecodeError, TypeError):
                pass

        uploaded_docs = list(
            self.db.scalars(select(StudentDocument).where(StudentDocument.user_id == user_id)).all()
        )

        items: List[Dict[str, Any]] = []
        satisfied = 0
        for doc_name in req_docs:
            matched = next(
                (
                    d
                    for d in uploaded_docs
                    if doc_name.lower() in d.document_type.lower()
                    or d.document_type.lower() in doc_name.lower()
                ),
                None,
            )
            if matched is not None:
                satisfied += 1
                items.append(
                    {
                        "document_name": doc_name,
                        "status": matched.status,
                        "document_id": matched.id,
                        "original_filename": matched.original_filename,
                        "needs_confirmation": matched.needs_confirmation,
                        "mandatory": True,
                    }
                )
            else:
                items.append(
                    {
                        "document_name": doc_name,
                        "status": DocumentStatus.MISSING.value,
                        "document_id": None,
                        "original_filename": None,
                        "needs_confirmation": False,
                        "mandatory": True,
                    }
                )

        total = max(1, len(items))
        readiness_percent = round((satisfied / total) * 100)
        missing_count = len(items) - satisfied

        now = utc_now()
        items_json = json.dumps(items)
        if self.db.bind is not None and self.db.bind.dialect.name == "sqlite":
            stmt = (
                sqlite_insert(DocumentChecklist)
                .values(
                    user_id=user_id,
                    scholarship_id=scholarship_id,
                    items_json=items_json,
                    readiness_percent=readiness_percent,
                    missing_count=missing_count,
                    updated_at=now,
                )
                .on_conflict_do_update(
                    index_elements=["user_id", "scholarship_id"],
                    set_={
                        "items_json": items_json,
                        "readiness_percent": readiness_percent,
                        "missing_count": missing_count,
                        "updated_at": now,
                    },
                )
            )
            self.db.execute(stmt)
        else:
            try:
                with self.db.begin_nested():
                    checklist = self.db.scalar(
                        select(DocumentChecklist).where(
                            DocumentChecklist.user_id == user_id,
                            DocumentChecklist.scholarship_id == scholarship_id,
                        )
                    )
                    if checklist is None:
                        self.db.add(
                            DocumentChecklist(
                                user_id=user_id,
                                scholarship_id=scholarship_id,
                                items_json=items_json,
                                readiness_percent=readiness_percent,
                                missing_count=missing_count,
                                updated_at=now,
                            )
                        )
                    else:
                        checklist.items_json = items_json
                        checklist.readiness_percent = readiness_percent
                        checklist.missing_count = missing_count
                        checklist.updated_at = now
                    self.db.flush()
            except IntegrityError:
                checklist = self.db.scalar(
                    select(DocumentChecklist).where(
                        DocumentChecklist.user_id == user_id,
                        DocumentChecklist.scholarship_id == scholarship_id,
                    )
                )
                if checklist is not None:
                    checklist.items_json = items_json
                    checklist.readiness_percent = readiness_percent
                    checklist.missing_count = missing_count
                    checklist.updated_at = now
        self.db.flush()

        return {
            "scholarship_id": scholarship.id,
            "scholarship_name": scholarship.scholarship_name,
            "items": items,
            "readiness_percent": readiness_percent,
            "missing_count": missing_count,
        }

    def run(self, state: AgentGraphState, event_cb: Optional[EventCallback] = None) -> AgentGraphState:
        started = time.perf_counter()
        record_agent_event(
            state,
            self.NAME,
            "Generating document checklist",
            "running",
            event_cb=event_cb,
        )
        try:
            target_id = state.get("target_scholarship_id")
            if target_id is None:
                recs = state.get("recommendations") or []
                candidates = state.get("candidate_scholarships") or []
                if recs:
                    target_id = recs[0].get("scholarship_id")
                elif candidates:
                    target_id = candidates[0].get("id")

            if target_id is not None:
                checklist = self.generate_checklist(state["user_id"], int(target_id))
                state["document_checklist"] = checklist
                summary = f"Checklist readiness {checklist['readiness_percent']}% ({checklist['missing_count']} missing)."
            else:
                summary = "No specific scholarship selected yet; general document checklist advised."

            duration_ms = int((time.perf_counter() - started) * 1000)
            record_agent_event(
                state,
                self.NAME,
                "Generating document checklist",
                "completed",
                summary=summary,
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
                "Generating document checklist",
                "failed",
                duration_ms=duration_ms,
                error_message=str(exc),
                event_cb=event_cb,
            )
        return state
