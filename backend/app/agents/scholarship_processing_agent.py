import hashlib
import json
import re
import time
from datetime import date, datetime
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.agents.state import AgentGraphState, EventCallback, record_agent_event
from app.core.constants import ApplicationStatus, VerificationStatus
from app.core.sanitizer import sanitize_text
from app.core.security import utc_now
from app.models.provider import Provider
from app.models.scholarship import Scholarship
from app.models.scholarship_source import ScholarshipSource
from app.schemas.scholarship import ScholarshipResponse


class NormalizedScholarshipRecord(BaseModel):
    scholarship_name: str = Field(..., min_length=3, max_length=255)
    provider_name: str = Field(default="External Portal Discovery (Unverified)", max_length=255)
    description: str = Field(..., min_length=10)
    benefits: Optional[str] = None
    education_level: str = Field(default="Undergraduate")
    course: Optional[str] = None
    scholarship_category: Optional[str] = None
    scholarship_type: Optional[str] = None
    eligibility_summary: str = Field(default="Refer to official source URL for full eligibility guidelines.")
    application_start_date: Optional[date] = None
    application_deadline: Optional[date] = None
    required_documents: List[str] = Field(default_factory=list)
    official_application_link: Optional[str] = None
    geographic_restrictions: Optional[str] = None
    source_url: str
    last_verified_date: Optional[datetime] = None
    is_verified: bool = False
    is_expired: bool = False


class ScholarshipProcessingAgent:
    """
    Agent 5: Validates, normalizes, deduplicates, detects expiry, and stores
    discovered scholarship records with Pydantic structured validation.
    External web discoveries are always labeled UNVERIFIED / PENDING until admin approval.
    """

    NAME = "ScholarshipProcessingAgent"

    def __init__(self, db: Session):
        self.db = db

    def normalize_raw_web_result(self, raw: Dict[str, Any]) -> NormalizedScholarshipRecord:
        title = sanitize_text(raw.get("title") or "Discovered Scholarship", max_length=250)
        excerpt = sanitize_text(raw.get("raw_excerpt") or raw.get("content") or title, max_length=1800)
        url = (raw.get("url") or "").strip()

        # Attempt conservative deadline extraction from text if explicitly formatted ISO/DD-MM-YYYY
        deadline: Optional[date] = None
        iso_match = re.search(r"\b(202[4-9]-\d{2}-\d{2})\b", excerpt)
        if iso_match:
            try:
                deadline = date.fromisoformat(iso_match.group(1))
            except ValueError:
                deadline = None

        edu_level = "Undergraduate"
        if "postgraduate" in excerpt.lower() or "m.tech" in excerpt.lower():
            edu_level = "Postgraduate"
        elif "phd" in excerpt.lower():
            edu_level = "PhD"

        sch_type = "State Government" if "telangana" in excerpt.lower() or "state" in excerpt.lower() else (
            "Central Government" if ".gov.in" in url.lower() else "Institutional"
        )

        is_expired = bool(deadline is not None and deadline < date.today())

        return NormalizedScholarshipRecord(
            scholarship_name=title,
            provider_name="Web Discovery Portal (Unverified)",
            description=excerpt if len(excerpt) >= 10 else f"Discovered notice for {title}",
            benefits="Refer to official portal announcement.",
            education_level=edu_level,
            scholarship_type=sch_type,
            eligibility_summary=excerpt[:500] or "Verify eligibility directly on official portal.",
            application_deadline=deadline,
            required_documents=["Academic marks memo", "Income certificate", "Bonafide certificate"],
            official_application_link=url,
            geographic_restrictions="Telangana" if "telangana" in excerpt.lower() else "All India",
            source_url=url,
            last_verified_date=None,
            is_verified=False,
            is_expired=is_expired,
        )

    def persist_unverified_discoveries(self, raw_results: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
        if not raw_results:
            return []

        provider = self.db.scalar(
            select(Provider).where(Provider.provider_name == "Web Discovery Portal (Unverified)")
        )
        if provider is None:
            provider = Provider(
                provider_name="Web Discovery Portal (Unverified)",
                provider_type="Institutional",
                official_website="https://scholarships.gov.in",
                verification_status=VerificationStatus.PENDING.value,
            )
            self.db.add(provider)
            self.db.flush()

        stored_items: List[Dict[str, Any]] = []
        for raw in raw_results:
            norm = self.normalize_raw_web_result(raw)
            content_hash = hashlib.sha256(
                f"{norm.scholarship_name.lower()}|{norm.source_url.lower()}".encode("utf-8")
            ).hexdigest()

            existing = self.db.scalar(
                select(Scholarship).where(
                    (Scholarship.content_hash == content_hash)
                    | (Scholarship.source_url == norm.source_url)
                )
            )
            if existing is not None:
                continue

            sch = Scholarship(
                scholarship_name=norm.scholarship_name,
                provider_id=provider.id,
                description=norm.description,
                benefits=norm.benefits,
                education_level=norm.education_level,
                course=norm.course,
                scholarship_category=norm.scholarship_category,
                scholarship_type=norm.scholarship_type,
                eligibility_summary=norm.eligibility_summary,
                application_start_date=norm.application_start_date,
                application_deadline=norm.application_deadline,
                required_documents_json=json.dumps(norm.required_documents),
                geographic_restrictions=norm.geographic_restrictions,
                official_source_url=norm.official_application_link,
                source_url=norm.source_url,
                last_verified_at=None,
                is_expired=norm.is_expired,
                content_hash=content_hash,
                verification_label="UNVERIFIED_WEB_DISCOVERY",
                verification_status=VerificationStatus.PENDING.value,
                admin_approved=False,
                application_status=ApplicationStatus.CLOSED.value if norm.is_expired else ApplicationStatus.OPEN.value,
                is_demo=False,
            )
            self.db.add(sch)
            self.db.flush()

            src = ScholarshipSource(
                scholarship_id=sch.id,
                source_url=norm.source_url,
                source_title=norm.scholarship_name,
                source_type="TAVILY",
                retrieved_at=utc_now(),
                last_verified_at=None,
                is_verified=False,
                raw_excerpt=norm.description[:1000],
                content_hash=content_hash,
            )
            self.db.add(src)
            self.db.flush()
            self.db.refresh(sch)
            stored_items.append(ScholarshipResponse.model_validate(sch).model_dump(mode="json"))

        return stored_items

    def run(self, state: AgentGraphState, event_cb: Optional[EventCallback] = None) -> AgentGraphState:
        started = time.perf_counter()
        record_agent_event(
            state,
            self.NAME,
            "Structuring and deduplicating scholarship records",
            "running",
            event_cb=event_cb,
        )
        try:
            raw_web = state.get("raw_web_results") or []
            newly_stored = self.persist_unverified_discoveries(raw_web)

            # Deduplicate candidate scholarships by id and filter expired unless none left
            candidates = list(state.get("candidate_scholarships") or [])
            seen_ids = {c["id"] for c in candidates if "id" in c}
            for item in newly_stored:
                if item["id"] not in seen_ids:
                    candidates.append(item)
                    seen_ids.add(item["id"])

            state["candidate_scholarships"] = candidates
            duration_ms = int((time.perf_counter() - started) * 1000)
            record_agent_event(
                state,
                self.NAME,
                "Structuring and deduplicating scholarship records",
                "completed",
                summary=f"Validated {len(candidates)} scholarship record(s) ({len(newly_stored)} new unverified web discoveries stored as PENDING).",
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
                "Structuring and deduplicating scholarship records",
                "failed",
                duration_ms=duration_ms,
                error_message=str(exc),
                event_cb=event_cb,
            )
        return state
