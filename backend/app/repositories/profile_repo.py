from typing import Optional
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.student_profile import StudentProfile


class ProfileRepository:
    def __init__(self, db: Session):
        self.db = db

    def get_by_user_id(self, user_id: int) -> Optional[StudentProfile]:
        return self.db.scalar(
            select(StudentProfile).where(StudentProfile.user_id == user_id)
        )

    def create(self, profile: StudentProfile) -> StudentProfile:
        self.db.add(profile)
        self.db.flush()
        return profile
