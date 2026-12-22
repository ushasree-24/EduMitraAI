from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database import get_db
from app.middleware.auth import require_student
from app.models.user import User
from app.schemas.student import (
    StudentDashboardResponse,
    StudentProfileResponse,
    StudentProfileUpdate,
)
from app.services.student_service import StudentService

router = APIRouter(prefix="/api/student", tags=["Student"])


@router.get("/profile", response_model=StudentProfileResponse)
def get_student_profile(
    current_user: User = Depends(require_student),
    db: Session = Depends(get_db),
):
    return StudentService(db).get_profile(current_user)


@router.put("/profile", response_model=StudentProfileResponse)
@router.patch("/profile", response_model=StudentProfileResponse)
def update_student_profile(
    payload: StudentProfileUpdate,
    current_user: User = Depends(require_student),
    db: Session = Depends(get_db),
):
    return StudentService(db).update_profile(current_user, payload)


@router.get("/dashboard", response_model=StudentDashboardResponse)
def get_student_dashboard(
    current_user: User = Depends(require_student),
    db: Session = Depends(get_db),
):
    return StudentService(db).get_dashboard(current_user)
