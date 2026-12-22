from datetime import date
from typing import Optional
from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.repositories.scholarship_repo import ScholarshipRepository
from app.schemas.scholarship import ScholarshipListResponse, ScholarshipResponse


class ScholarshipService:
    def __init__(self, db: Session):
        self.repo = ScholarshipRepository(db)

    def list_public_scholarships(
        self,
        q: Optional[str] = None,
        education_level: Optional[str] = None,
        course: Optional[str] = None,
        scholarship_category: Optional[str] = None,
        provider_type: Optional[str] = None,
        deadline_before: Optional[date] = None,
    ) -> ScholarshipListResponse:
        records = self.repo.list_verified(
            q=q,
            education_level=education_level,
            course=course,
            scholarship_category=scholarship_category,
            provider_type=provider_type,
            deadline_before=deadline_before,
        )
        items = [ScholarshipResponse.model_validate(s) for s in records]
        return ScholarshipListResponse(items=items, total=len(items))

    def get_public_scholarship_detail(self, scholarship_id: int) -> ScholarshipResponse:
        scholarship = self.repo.get_verified_by_id(scholarship_id)
        if scholarship is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Verified scholarship not found.",
            )
        return ScholarshipResponse.model_validate(scholarship)
