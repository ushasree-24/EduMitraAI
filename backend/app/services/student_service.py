from datetime import date, timedelta
from typing import Dict, Optional, Tuple
from fastapi import HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session, joinedload

from app.core.constants import EligibilityStatus
from app.core.security import utc_now
from app.document_processing.ocr_processor import (
    delete_private_upload,
    resolve_private_upload_path,
    save_private_upload,
    validate_upload_file,
)
from app.eligibility.engine import DeterministicEligibilityEngine
from app.models.application import Application
from app.models.notification import Notification
from app.models.saved_scholarship import SavedScholarship
from app.models.scholarship import Scholarship
from app.models.student_document import StudentDocument
from app.models.student_profile import StudentProfile
from app.models.user import User
from app.notifications.deadline_service import generate_deadline_notifications
from app.recommendations.scorer import RecommendationScorer
from app.repositories.audit_repo import AuditRepository
from app.repositories.profile_repo import ProfileRepository
from app.repositories.scholarship_repo import ScholarshipRepository
from app.schemas.scholarship import ScholarshipResponse
from app.schemas.student import (
    StudentDashboardResponse,
    StudentProfileResponse,
    StudentProfileUpdate,
)
from app.utils.profile_utils import compute_profile_completion


class StudentService:
    def __init__(self, db: Session):
        self.db = db
        self.profile_repo = ProfileRepository(db)
        self.scholarship_repo = ScholarshipRepository(db)
        self.audit_repo = AuditRepository(db)
        self.elig_engine = DeterministicEligibilityEngine()
        self.scorer = RecommendationScorer()

    def get_profile(self, user: User) -> StudentProfileResponse:
        profile = self._ensure_profile(user)
        return self._to_profile_response(user, profile)

    def update_profile(self, user: User, payload: StudentProfileUpdate) -> StudentProfileResponse:
        profile = self._ensure_profile(user)
        data = payload.model_dump(exclude_unset=True)
        require_all = bool(data.pop("require_all", False))

        if require_all:
            required_checks = {
                "full_name": data.get("full_name", user.full_name),
                "phone": data.get("phone", user.phone),
                "date_of_birth": data.get("date_of_birth", profile.date_of_birth),
                "gender": data.get("gender", profile.gender),
                "category": data.get("category", profile.category),
                "state": data.get("state", profile.state),
                "city": data.get("city", profile.city),
                "education_level": data.get("education_level", profile.education_level),
                "course": data.get("course", profile.course),
                "branch": data.get("branch", profile.branch),
                "institution": data.get("institution", profile.institution),
                "academic_year": data.get("academic_year", profile.academic_year),
                "cgpa": data.get("cgpa", profile.cgpa),
                "annual_family_income": data.get("annual_family_income", profile.annual_family_income),
            }
            missing_fields = [
                k.replace("_", " ").title()
                for k, v in required_checks.items()
                if v is None or str(v).strip() == ""
            ]
            if missing_fields:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=f"All profile fields are mandatory. Missing: {', '.join(missing_fields)}.",
                )

        if "full_name" in data and data["full_name"]:
            user.full_name = data.pop("full_name").strip()
        if "phone" in data:
            user.phone = data.pop("phone")

        for field, value in data.items():
            setattr(profile, field, value)

        profile.profile_completion = compute_profile_completion(profile)
        profile.updated_at = utc_now()

        self.audit_repo.log(
            action="PROFILE_UPDATED",
            entity_type="STUDENT_PROFILE",
            entity_id=profile.id,
            user_id=user.id,
            details=f"Profile completion updated to {profile.profile_completion}%",
        )
        self.db.commit()
        self.db.refresh(user)
        self.db.refresh(profile)
        return self._to_profile_response(user, profile)

    def get_dashboard(self, user: User) -> StudentDashboardResponse:
        profile = self._ensure_profile(user)
        # Ensure deadline alerts are up-to-date
        generate_deadline_notifications(self.db, user.id)
        self.db.commit()

        verified_scholarships = list(
            self.db.scalars(
                select(Scholarship)
                .options(
                    joinedload(Scholarship.provider),
                    joinedload(Scholarship.criteria),
                    joinedload(Scholarship.sources),
                )
                .where(
                    Scholarship.verification_status == "VERIFIED",
                    Scholarship.admin_approved.is_(True),
                )
                .order_by(Scholarship.application_deadline.asc().nullslast())
            )
            .unique()
            .all()
        )

        uploaded_docs = list(
            self.db.scalars(select(StudentDocument).where(StudentDocument.user_id == user.id)).all()
        )
        uploaded_doc_types = [d.document_type for d in uploaded_docs]

        today = date.today()
        soon_cutoff = today + timedelta(days=30)

        upcoming_deadlines = [
            {
                "id": s.id,
                "scholarship_name": s.scholarship_name,
                "provider_name": s.provider.provider_name,
                "application_deadline": s.application_deadline.isoformat(),
                "days_left": (s.application_deadline - today).days,
                "is_demo": s.is_demo,
            }
            for s in verified_scholarships
            if s.application_deadline is not None and s.application_deadline >= today
        ][:6]

        upcoming_30d_count = sum(
            1
            for s in verified_scholarships
            if s.application_deadline is not None and today <= s.application_deadline <= soon_cutoff
        )

        recommended_items = []
        eligible_count = 0
        potentially_eligible_count = 0
        not_eligible_count = 0
        insufficient_count = 0

        for s in verified_scholarships:
            ev = self.elig_engine.evaluate(profile, s, today=today)
            scored = self.scorer.score(s, ev.status, uploaded_doc_types, today=today)

            if ev.status == EligibilityStatus.ELIGIBLE.value:
                eligible_count += 1
            elif ev.status == EligibilityStatus.POTENTIALLY_ELIGIBLE.value:
                potentially_eligible_count += 1
            elif ev.status == EligibilityStatus.INSUFFICIENT_INFO.value:
                insufficient_count += 1
            else:
                not_eligible_count += 1

            serialized = ScholarshipResponse.model_validate(s).model_dump(mode="json")
            serialized["eligibility_status"] = ev.status
            serialized["eligibility_explanation"] = ev.explanation
            serialized["recommendation_score"] = scored.relevance_score
            recommended_items.append(serialized)

        recommended_items.sort(key=lambda x: x.get("recommendation_score", 0.0), reverse=True)

        saved_count = (
            self.db.scalar(
                select(func.count(SavedScholarship.id)).where(SavedScholarship.user_id == user.id)
            )
            or 0
        )
        apps = list(
            self.db.scalars(select(Application).where(Application.user_id == user.id)).all()
        )
        status_breakdown: Dict[str, int] = {}
        for app_row in apps:
            status_breakdown[app_row.status] = status_breakdown.get(app_row.status, 0) + 1

        unread_notifs = (
            self.db.scalar(
                select(func.count(Notification.id)).where(
                    Notification.user_id == user.id,
                    Notification.is_read.is_(False),
                )
            )
            or 0
        )

        recent_logs = self.audit_repo.list_for_user(user.id, limit=6)
        recent_activities = [
            {
                "id": log.id,
                "action": log.action,
                "details": log.details,
                "timestamp": log.timestamp.isoformat(),
            }
            for log in recent_logs
        ]

        return StudentDashboardResponse(
            student_name=user.full_name,
            has_profile_photo=bool(profile.profile_photo_filename),
            profile_completion=profile.profile_completion,
            total_verified_scholarships=len(verified_scholarships),
            eligible_scholarships=eligible_count,
            potentially_eligible_scholarships=potentially_eligible_count,
            upcoming_deadlines_count=upcoming_30d_count,
            saved_scholarships_count=int(saved_count),
            applications_count=len(apps),
            documents_count=len(uploaded_docs),
            unread_notifications_count=int(unread_notifs),
            application_status_breakdown=status_breakdown,
            eligibility_overview={
                "eligible": eligible_count,
                "potentially_eligible": potentially_eligible_count,
                "insufficient_information": insufficient_count,
                "not_eligible": not_eligible_count,
                "note": "Matched automatically using your academic, income, and location details.",
            },
            recommended_scholarships=recommended_items[:6],
            upcoming_deadlines=upcoming_deadlines,
            recent_activities=recent_activities,
        )

    def _ensure_profile(self, user: User) -> StudentProfile:
        profile = self.profile_repo.get_by_user_id(user.id)
        if profile is None:
            profile = StudentProfile(user_id=user.id, profile_completion=0)
            self.profile_repo.create(profile)
            self.db.commit()
            self.db.refresh(profile)
        return profile

    @staticmethod
    def _to_profile_response(user: User, profile: StudentProfile) -> StudentProfileResponse:
        return StudentProfileResponse(
            id=profile.id,
            user_id=user.id,
            full_name=user.full_name,
            email=user.email,
            phone=user.phone,
            date_of_birth=profile.date_of_birth,
            state=profile.state,
            city=profile.city,
            education_level=profile.education_level,
            course=profile.course,
            branch=profile.branch,
            institution=profile.institution,
            academic_year=profile.academic_year,
            cgpa=profile.cgpa,
            annual_family_income=profile.annual_family_income,
            category=profile.category,
            gender=profile.gender,
            consent_external_ai=bool(profile.consent_external_ai),
            has_profile_photo=bool(profile.profile_photo_filename),
            profile_completion=profile.profile_completion,
            updated_at=profile.updated_at,
        )

    def upload_profile_photo(
        self,
        user: User,
        filename: str,
        content_type: Optional[str],
        data: bytes,
    ) -> StudentProfileResponse:
        try:
            ext, mime = validate_upload_file(filename, content_type, data)
        except ValueError as exc:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc))

        if ext not in {".jpg", ".jpeg", ".png"}:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Profile photo must be a JPG or PNG image.",
            )

        profile = self._ensure_profile(user)
        if profile.profile_photo_filename:
            delete_private_upload(user.id, profile.profile_photo_filename)

        stored_name, _path, _hash = save_private_upload(user.id, ext, data)
        profile.profile_photo_filename = stored_name
        profile.profile_photo_mime = mime
        profile.updated_at = utc_now()

        self.audit_repo.log(
            action="PROFILE_PHOTO_UPDATED",
            entity_type="STUDENT_PROFILE",
            entity_id=profile.id,
            user_id=user.id,
            details="Updated student passport/profile photo",
        )
        self.db.commit()
        self.db.refresh(user)
        self.db.refresh(profile)
        return self._to_profile_response(user, profile)

    def delete_profile_photo(self, user: User) -> StudentProfileResponse:
        profile = self._ensure_profile(user)
        if profile.profile_photo_filename:
            delete_private_upload(user.id, profile.profile_photo_filename)
            profile.profile_photo_filename = None
            profile.profile_photo_mime = None
            profile.updated_at = utc_now()
            self.audit_repo.log(
                action="PROFILE_PHOTO_DELETED",
                entity_type="STUDENT_PROFILE",
                entity_id=profile.id,
                user_id=user.id,
                details="Removed student passport/profile photo",
            )
            self.db.commit()
            self.db.refresh(profile)
        return self._to_profile_response(user, profile)

    def get_profile_photo_file(self, user_id: int) -> Tuple[str, str, str]:
        profile = self.profile_repo.get_by_user_id(user_id)
        if profile is None or not profile.profile_photo_filename:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Profile photo not uploaded.")
        file_path = resolve_private_upload_path(user_id, profile.profile_photo_filename)
        if file_path is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Profile photo missing from storage.")
        ext = file_path.suffix.lower() or ".jpg"
        return str(file_path), profile.profile_photo_mime or "image/jpeg", f"profile_photo{ext}"
