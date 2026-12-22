import hashlib
import hmac
import secrets
from datetime import timedelta, timezone
from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.config import get_settings
from app.core.constants import UserRole
from app.core.security import create_access_token, hash_password, utc_now, verify_password
from app.models.otp_code import OtpVerification
from app.models.student_profile import StudentProfile
from app.models.user import User
from app.repositories.audit_repo import AuditRepository
from app.repositories.profile_repo import ProfileRepository
from app.repositories.user_repo import UserRepository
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
from app.services.email_service import EmailService

OTP_PURPOSE_REGISTER = "REGISTER"
OTP_PURPOSE_RESET = "RESET_PASSWORD"


def _hash_otp(email: str, purpose: str, otp_code: str) -> str:
    settings = get_settings()
    msg = f"{email.lower().strip()}:{purpose}:{otp_code}".encode("utf-8")
    return hmac.new(settings.JWT_SECRET_KEY.encode("utf-8"), msg, hashlib.sha256).hexdigest()


class AuthService:
    def __init__(self, db: Session):
        self.db = db
        self.settings = get_settings()
        self.user_repo = UserRepository(db)
        self.profile_repo = ProfileRepository(db)
        self.audit_repo = AuditRepository(db)

    def _issue_otp(self, email: str, purpose: str, recipient_name: str) -> OtpVerification:
        normalized_email = email.lower().strip()
        # Invalidate previous unused OTPs for same email and purpose
        prev_rows = list(
            self.db.scalars(
                select(OtpVerification).where(
                    OtpVerification.email == normalized_email,
                    OtpVerification.purpose == purpose,
                    OtpVerification.is_used.is_(False),
                )
            ).all()
        )
        for row in prev_rows:
            row.is_used = True

        otp_code = f"{secrets.randbelow(900000) + 100000}"
        otp_row = OtpVerification(
            email=normalized_email,
            purpose=purpose,
            otp_hash=_hash_otp(normalized_email, purpose, otp_code),
            attempts=0,
            is_used=False,
            expires_at=utc_now() + timedelta(minutes=self.settings.OTP_EXPIRE_MINUTES),
        )
        self.db.add(otp_row)
        self.db.flush()

        # Send email before committing so failed SMTP delivery does not leave an active OTP
        EmailService.send_otp_email(
            to_email=normalized_email,
            otp_code=otp_code,
            purpose=purpose,
            recipient_name=recipient_name or "Student",
        )
        self.db.commit()
        return otp_row

    def _validate_otp(self, email: str, purpose: str, otp_code: str, consume: bool) -> None:
        normalized_email = email.lower().strip()
        otp_row = self.db.scalar(
            select(OtpVerification)
            .where(
                OtpVerification.email == normalized_email,
                OtpVerification.purpose == purpose,
                OtpVerification.is_used.is_(False),
            )
            .order_by(OtpVerification.created_at.desc())
        )
        if otp_row is None:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="No active OTP found for this email. Please request a new OTP.",
            )

        expires_at = (
            otp_row.expires_at
            if otp_row.expires_at.tzinfo
            else otp_row.expires_at.replace(tzinfo=timezone.utc)
        )
        if expires_at < utc_now():
            otp_row.is_used = True
            self.db.commit()
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="OTP has expired. Please request a new OTP.",
            )

        if otp_row.attempts >= self.settings.OTP_MAX_ATTEMPTS:
            otp_row.is_used = True
            self.db.commit()
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail="Maximum OTP verification attempts exceeded. Please request a new OTP.",
            )

        expected_hash = _hash_otp(normalized_email, purpose, otp_code.strip())
        if not hmac.compare_digest(otp_row.otp_hash, expected_hash):
            otp_row.attempts += 1
            self.db.commit()
            remaining = max(0, self.settings.OTP_MAX_ATTEMPTS - otp_row.attempts)
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Invalid OTP code. {remaining} attempt(s) remaining.",
            )

        if consume:
            otp_row.is_used = True

    def request_registration_otp(self, payload: RegistrationOtpRequest) -> dict:
        normalized_email = payload.email.lower().strip()
        existing = self.user_repo.get_by_email(normalized_email)
        if existing is not None:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="An account with this email address already exists.",
            )

        self._issue_otp(
            email=normalized_email,
            purpose=OTP_PURPOSE_REGISTER,
            recipient_name=payload.full_name or "Student",
        )
        return {
            "sent": True,
            "email": normalized_email,
            "expires_in_minutes": self.settings.OTP_EXPIRE_MINUTES,
            "message": f"Verification OTP sent to {normalized_email}.",
        }

    def verify_registration_otp(self, payload: OtpVerifyRequest) -> dict:
        self._validate_otp(
            email=payload.email,
            purpose=OTP_PURPOSE_REGISTER,
            otp_code=payload.otp_code,
            consume=False,
        )
        return {"verified": True, "email": payload.email.lower().strip()}

    def register_student(self, payload: StudentRegisterRequest) -> UserPublicResponse:
        if payload.password != payload.confirm_password:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Password and confirmation password do not match.",
            )

        existing = self.user_repo.get_by_email(payload.email)
        if existing is not None:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="An account with this email address already exists.",
            )

        self._validate_otp(
            email=payload.email,
            purpose=OTP_PURPOSE_REGISTER,
            otp_code=payload.otp_code,
            consume=True,
        )

        # Public registration always assigns STUDENT role; never trust client role values.
        user = User(
            full_name=payload.full_name,
            email=payload.email.lower().strip(),
            phone=payload.phone,
            password_hash=hash_password(payload.password),
            role=UserRole.STUDENT.value,
            is_active=True,
            email_verified=True,
        )
        self.user_repo.create(user)

        profile = StudentProfile(user_id=user.id, profile_completion=0)
        self.profile_repo.create(profile)

        self.audit_repo.log(
            action="STUDENT_REGISTERED",
            entity_type="USER",
            entity_id=user.id,
            user_id=user.id,
            details=f"Registered OTP-verified student account: {user.email}",
        )
        self.db.commit()
        self.db.refresh(user)
        return UserPublicResponse.model_validate(user)

    def request_forgot_password_otp(self, payload: ForgotPasswordOtpRequest) -> dict:
        normalized_email = payload.email.lower().strip()
        user = self.user_repo.get_by_email(normalized_email)
        if user is not None and user.is_active and user.role == UserRole.STUDENT.value:
            self._issue_otp(
                email=normalized_email,
                purpose=OTP_PURPOSE_RESET,
                recipient_name=user.full_name,
            )
        return {
            "sent": True,
            "expires_in_minutes": self.settings.OTP_EXPIRE_MINUTES,
            "message": "If a registered student account exists for this email, a password reset OTP has been sent.",
        }

    def verify_forgot_password_otp(self, payload: OtpVerifyRequest) -> dict:
        self._validate_otp(
            email=payload.email,
            purpose=OTP_PURPOSE_RESET,
            otp_code=payload.otp_code,
            consume=False,
        )
        return {"verified": True, "email": payload.email.lower().strip()}

    def reset_password_with_otp(self, payload: ForgotPasswordResetRequest) -> dict:
        if payload.new_password != payload.confirm_password:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="New password and confirmation password do not match.",
            )

        normalized_email = payload.email.lower().strip()
        self._validate_otp(
            email=normalized_email,
            purpose=OTP_PURPOSE_RESET,
            otp_code=payload.otp_code,
            consume=True,
        )

        user = self.user_repo.get_by_email(normalized_email)
        if user is None or user.role != UserRole.STUDENT.value:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Student account not found.",
            )

        user.password_hash = hash_password(payload.new_password)
        self.audit_repo.log(
            action="PASSWORD_RESET",
            entity_type="USER",
            entity_id=user.id,
            user_id=user.id,
            details=f"Student reset password via email OTP: {user.email}",
        )
        self.db.commit()
        return {"reset": True, "message": "Password reset successfully. You can now sign in with your new password."}

    def login_student(self, payload: LoginRequest) -> TokenResponse:
        user = self._authenticate(payload.email, payload.password)
        if user.role != UserRole.STUDENT.value:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Please use the dedicated Admin Login portal for administrative accounts.",
            )
        return self._build_token_response(user, payload.remember_me)

    def login_admin(self, payload: LoginRequest) -> TokenResponse:
        user = self._authenticate(payload.email, payload.password)
        if user.role != UserRole.ADMIN.value:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Access denied. Administrator privileges are required.",
            )
        self.audit_repo.log(
            action="ADMIN_LOGIN",
            entity_type="USER",
            entity_id=user.id,
            user_id=user.id,
            details=f"Admin login: {user.email}",
        )
        self.db.commit()
        return self._build_token_response(user, payload.remember_me)

    def _authenticate(self, email: str, password: str) -> User:
        user = self.user_repo.get_by_email(email)
        if user is None or not verify_password(password, user.password_hash):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid email address or password.",
            )
        if not user.is_active:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Your account is inactive. Please contact support.",
            )
        return user

    def _build_token_response(self, user: User, remember_me: bool) -> TokenResponse:
        expire_minutes = (
            self.settings.ACCESS_TOKEN_EXPIRE_MINUTES * 6
            if remember_me
            else self.settings.ACCESS_TOKEN_EXPIRE_MINUTES
        )
        token = create_access_token(
            subject=str(user.id),
            role=user.role,
            expires_delta=timedelta(minutes=expire_minutes),
        )
        return TokenResponse(
            access_token=token,
            token_type="bearer",
            expires_in_minutes=expire_minutes,
            user=UserPublicResponse.model_validate(user),
        )
