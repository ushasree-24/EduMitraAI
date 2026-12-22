from datetime import date, datetime
from sqlalchemy import Boolean, Date, DateTime, Float, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.security import utc_now
from app.database import Base


class StudentProfile(Base):
    __tablename__ = "student_profiles"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    user_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("users.id", ondelete="CASCADE"),
        unique=True,
        index=True,
        nullable=False,
    )
    date_of_birth: Mapped[date | None] = mapped_column(Date, nullable=True)
    state: Mapped[str | None] = mapped_column(String(100), nullable=True, index=True)
    city: Mapped[str | None] = mapped_column(String(100), nullable=True)
    education_level: Mapped[str | None] = mapped_column(String(100), nullable=True, index=True)
    course: Mapped[str | None] = mapped_column(String(150), nullable=True)
    branch: Mapped[str | None] = mapped_column(String(150), nullable=True)
    institution: Mapped[str | None] = mapped_column(String(255), nullable=True)
    academic_year: Mapped[str | None] = mapped_column(String(50), nullable=True)
    cgpa: Mapped[float | None] = mapped_column(Float, nullable=True)
    annual_family_income: Mapped[float | None] = mapped_column(Float, nullable=True)
    category: Mapped[str | None] = mapped_column(String(50), nullable=True)
    gender: Mapped[str | None] = mapped_column(String(32), nullable=True)
    preferences_json: Mapped[str | None] = mapped_column(Text, nullable=True)
    consent_external_ai: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    notification_preferences_json: Mapped[str | None] = mapped_column(Text, nullable=True)
    profile_photo_filename: Mapped[str | None] = mapped_column(String(255), nullable=True)
    profile_photo_mime: Mapped[str | None] = mapped_column(String(80), nullable=True)
    profile_completion: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=utc_now,
        onupdate=utc_now,
        nullable=False,
    )

    user: Mapped["User"] = relationship("User", back_populates="profile")
