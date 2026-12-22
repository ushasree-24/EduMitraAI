from datetime import date
from typing import List, Optional
from sqlalchemy import or_, select
from sqlalchemy.orm import Session, joinedload

from app.core.constants import VerificationStatus
from app.models.provider import Provider
from app.models.scholarship import Scholarship
from app.models.verification import ScholarshipVerification


class ScholarshipRepository:
    def __init__(self, db: Session):
        self.db = db

    def get_by_id(self, scholarship_id: int) -> Optional[Scholarship]:
        return self.db.scalar(
            select(Scholarship)
            .options(joinedload(Scholarship.provider), joinedload(Scholarship.sources))
            .where(Scholarship.id == scholarship_id)
        )

    def get_verified_by_id(self, scholarship_id: int) -> Optional[Scholarship]:
        return self.db.scalar(
            select(Scholarship)
            .options(joinedload(Scholarship.provider), joinedload(Scholarship.sources))
            .where(
                Scholarship.id == scholarship_id,
                Scholarship.verification_status == VerificationStatus.VERIFIED.value,
                Scholarship.admin_approved.is_(True),
            )
        )

    def list_verified(
        self,
        q: Optional[str] = None,
        education_level: Optional[str] = None,
        course: Optional[str] = None,
        scholarship_category: Optional[str] = None,
        provider_type: Optional[str] = None,
        deadline_before: Optional[date] = None,
    ) -> List[Scholarship]:
        stmt = (
            select(Scholarship)
            .join(Scholarship.provider)
            .options(joinedload(Scholarship.provider), joinedload(Scholarship.sources))
            .where(
                Scholarship.verification_status == VerificationStatus.VERIFIED.value,
                Scholarship.admin_approved.is_(True),
            )
        )

        if q:
            pattern = f"%{q.strip()}%"
            stmt = stmt.where(
                or_(
                    Scholarship.scholarship_name.ilike(pattern),
                    Scholarship.description.ilike(pattern),
                    Scholarship.eligibility_summary.ilike(pattern),
                    Scholarship.course.ilike(pattern),
                    Scholarship.geographic_restrictions.ilike(pattern),
                    Scholarship.scholarship_category.ilike(pattern),
                    Provider.provider_name.ilike(pattern),
                )
            )
        if education_level:
            lvl_l = education_level.strip().lower()
            if "diploma" in lvl_l or "polytechnic" in lvl_l:
                stmt = stmt.where(Scholarship.education_level.ilike("%Diploma%"))
            elif "phd" in lvl_l or "doctoral" in lvl_l:
                stmt = stmt.where(Scholarship.education_level.ilike("%PhD%"))
            elif "intermediate" in lvl_l or "11-12" in lvl_l:
                stmt = stmt.where(Scholarship.education_level.ilike("%Intermediate%"))
            elif "class 10" in lvl_l or "high school" in lvl_l:
                stmt = stmt.where(Scholarship.education_level.ilike("%Class 10%"))
            else:
                stmt = stmt.where(Scholarship.education_level.ilike(f"%{education_level.strip()}%"))
        if course:
            stmt = stmt.where(Scholarship.course.ilike(f"%{course.strip()}%"))
        if scholarship_category:
            stmt = stmt.where(Scholarship.scholarship_category.ilike(f"%{scholarship_category.strip()}%"))
        if provider_type:
            stmt = stmt.where(Provider.provider_type.ilike(f"%{provider_type.strip()}%"))
        if deadline_before:
            stmt = stmt.where(
                Scholarship.application_deadline.is_not(None),
                Scholarship.application_deadline <= deadline_before,
            )

        stmt = stmt.order_by(Scholarship.application_deadline.asc().nullslast(), Scholarship.created_at.desc())
        return list(self.db.scalars(stmt).unique().all())

    def list_all_admin(self, status_filter: Optional[str] = None) -> List[Scholarship]:
        stmt = (
            select(Scholarship)
            .options(joinedload(Scholarship.provider), joinedload(Scholarship.sources))
            .order_by(Scholarship.created_at.desc())
        )
        if status_filter:
            stmt = stmt.where(Scholarship.verification_status == status_filter)
        return list(self.db.scalars(stmt).unique().all())

    def create(self, scholarship: Scholarship) -> Scholarship:
        self.db.add(scholarship)
        self.db.flush()
        return scholarship

    def add_verification(self, verification: ScholarshipVerification) -> ScholarshipVerification:
        self.db.add(verification)
        self.db.flush()
        return verification

    def delete(self, scholarship: Scholarship) -> None:
        self.db.delete(scholarship)
        self.db.flush()
