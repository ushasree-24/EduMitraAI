import time
from typing import Any, Dict, List, Optional
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.agents.state import AgentGraphState, EventCallback, record_agent_event
from app.core.security import utc_now
from app.models.student_profile import StudentProfile
from app.models.user import User
from app.utils.profile_utils import PROFILE_FIELDS, compute_profile_completion

MANDATORY_ELIGIBILITY_FIELDS = [
    "education_level",
    "course",
    "state",
    "cgpa",
    "annual_family_income",
]
OPTIONAL_PROFILE_FIELDS = [
    "academic_year",
    "branch",
    "institution",
    "category",
    "date_of_birth",
    "city",
    "gender",
]


class StudentProfileAgent:
    """Agent 3: Retrieves and updates authenticated student's SQLite profile with strict user isolation."""

    NAME = "StudentProfileAgent"

    def __init__(self, db: Session):
        self.db = db

    def get_structured_profile(self, user_id: int) -> Dict[str, Any]:
        user = self.db.scalar(select(User).where(User.id == user_id))
        if user is None:
            raise ValueError("Authenticated student not found.")

        profile = self.db.scalar(select(StudentProfile).where(StudentProfile.user_id == user_id))
        if profile is None:
            profile = StudentProfile(user_id=user_id, profile_completion=0)
            self.db.add(profile)
            self.db.flush()

        missing_mandatory = [
            f for f in MANDATORY_ELIGIBILITY_FIELDS if getattr(profile, f, None) in (None, "")
        ]
        missing_optional = [
            f for f in OPTIONAL_PROFILE_FIELDS if getattr(profile, f, None) in (None, "")
        ]

        return {
            "user_id": user.id,
            "full_name": user.full_name,
            "state": profile.state,
            "city": profile.city,
            "education_level": profile.education_level,
            "course": profile.course,
            "branch": profile.branch,
            "institution": profile.institution,
            "academic_year": profile.academic_year,
            "cgpa": profile.cgpa,
            "annual_family_income": profile.annual_family_income,
            "category": profile.category,
            "gender": profile.gender,
            "date_of_birth": profile.date_of_birth.isoformat() if profile.date_of_birth else None,
            "consent_external_ai": bool(profile.consent_external_ai),
            "profile_completion": profile.profile_completion,
            "missing_mandatory_fields": missing_mandatory,
            "missing_optional_fields": missing_optional,
            "all_profile_fields": PROFILE_FIELDS,
        }

    def apply_confirmed_updates(
        self,
        user_id: int,
        updates: Dict[str, Any],
        confirmed: bool,
    ) -> Dict[str, Any]:
        if not confirmed:
            raise ValueError("Explicit student confirmation is required before saving profile updates.")

        profile = self.db.scalar(select(StudentProfile).where(StudentProfile.user_id == user_id))
        if profile is None:
            profile = StudentProfile(user_id=user_id, profile_completion=0)
            self.db.add(profile)
            self.db.flush()

        allowed_fields = {
            "state",
            "city",
            "education_level",
            "course",
            "branch",
            "institution",
            "academic_year",
            "cgpa",
            "annual_family_income",
            "category",
            "gender",
        }
        applied: Dict[str, Any] = {}
        for key, value in updates.items():
            if key in allowed_fields and value is not None and str(value).strip() != "":
                setattr(profile, key, value)
                applied[key] = value

        profile.profile_completion = compute_profile_completion(profile)
        profile.updated_at = utc_now()
        self.db.flush()
        return {"applied": applied, "profile_completion": profile.profile_completion}

    def run(self, state: AgentGraphState, event_cb: Optional[EventCallback] = None) -> AgentGraphState:
        started = time.perf_counter()
        record_agent_event(
            state,
            self.NAME,
            "Retrieving your profile",
            "running",
            event_cb=event_cb,
        )
        try:
            structured = self.get_structured_profile(state["user_id"])
            state["profile"] = structured
            state["missing_profile_fields"] = structured["missing_mandatory_fields"]
            duration_ms = int((time.perf_counter() - started) * 1000)
            record_agent_event(
                state,
                self.NAME,
                "Retrieving your profile",
                "completed",
                summary=f"Loaded profile ({structured['profile_completion']}% complete).",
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
                "Retrieving your profile",
                "failed",
                duration_ms=duration_ms,
                error_message=str(exc),
                event_cb=event_cb,
            )
        return state
