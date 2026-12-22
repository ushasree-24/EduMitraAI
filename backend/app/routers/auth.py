from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.middleware.auth import get_current_user
from app.models.user import User
from app.schemas.auth import (
    ForgotPasswordOtpRequest,
    ForgotPasswordResetRequest,
    LoginRequest,
    OtpVerifyRequest,
    RegistrationOtpRequest,
    StudentRegisterRequest,
    TokenResponse,
    UserPublicResponse,
)
from app.services.auth_service import AuthService

router = APIRouter(prefix="/api/auth", tags=["Authentication"])


@router.post("/register/request-otp")
def request_registration_otp(payload: RegistrationOtpRequest, db: Session = Depends(get_db)):
    return AuthService(db).request_registration_otp(payload)


@router.post("/register/verify-otp")
def verify_registration_otp(payload: OtpVerifyRequest, db: Session = Depends(get_db)):
    return AuthService(db).verify_registration_otp(payload)


@router.post("/register", response_model=UserPublicResponse, status_code=status.HTTP_201_CREATED)
def register_student(payload: StudentRegisterRequest, db: Session = Depends(get_db)):
    return AuthService(db).register_student(payload)


@router.post("/forgot-password/request-otp")
def request_forgot_password_otp(payload: ForgotPasswordOtpRequest, db: Session = Depends(get_db)):
    return AuthService(db).request_forgot_password_otp(payload)


@router.post("/forgot-password/verify-otp")
def verify_forgot_password_otp(payload: OtpVerifyRequest, db: Session = Depends(get_db)):
    return AuthService(db).verify_forgot_password_otp(payload)


@router.post("/forgot-password/reset")
def reset_password_with_otp(payload: ForgotPasswordResetRequest, db: Session = Depends(get_db)):
    return AuthService(db).reset_password_with_otp(payload)


@router.post("/login", response_model=TokenResponse)
def login_student(payload: LoginRequest, db: Session = Depends(get_db)):
    return AuthService(db).login_student(payload)


@router.post("/admin/login", response_model=TokenResponse)
def login_admin(payload: LoginRequest, db: Session = Depends(get_db)):
    return AuthService(db).login_admin(payload)


@router.get("/me", response_model=UserPublicResponse)
def get_me(current_user: User = Depends(get_current_user)):
    return UserPublicResponse.model_validate(current_user)
