from typing import List, Optional
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.models.user import User
from app.models.student_profile import StudentProfile


class UserRepository:
    def __init__(self, db: Session):
        self.db = db

    def get_by_id(self, user_id: int) -> Optional[User]:
        return self.db.scalar(
            select(User).options(joinedload(User.profile)).where(User.id == user_id)
        )

    def get_by_email(self, email: str) -> Optional[User]:
        return self.db.scalar(
            select(User).options(joinedload(User.profile)).where(User.email == email.lower().strip())
        )

    def create(self, user: User) -> User:
        user.email = user.email.lower().strip()
        self.db.add(user)
        self.db.flush()
        return user

    def list_students(self) -> List[User]:
        return list(
            self.db.scalars(
                select(User)
                .options(joinedload(User.profile))
                .where(User.role == "STUDENT")
                .order_by(User.created_at.desc())
            ).all()
        )
