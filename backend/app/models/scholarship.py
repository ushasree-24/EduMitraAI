from datetime import date, datetime
from sqlalchemy import Boolean, Date, DateTime, Float, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.constants import ApplicationStatus, VerificationStatus
from app.core.security import utc_now
from app.database import Base


class Scholarship(Base):
    __tablename__ = "scholarships"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    scholarship_name: Mapped[str] = mapped_column(String(255), nullable=False, index=True)
    provider_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("providers.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    description: Mapped[str] = mapped_column(Text, nullable=False)
    benefits: Mapped[str | None] = mapped_column(Text, nullable=True)
    scholarship_amount: Mapped[float | None] = mapped_column(Float, nullable=True)
    education_level: Mapped[str] = mapped_column(String(100), nullable=False, index=True)
    course: Mapped[str | None] = mapped_column(String(150), nullable=True, index=True)
    scholarship_category: Mapped[str | None] = mapped_column(String(100), nullable=True, index=True)
    scholarship_type: Mapped[str | None] = mapped_column(String(80), nullable=True, index=True)
    eligibility_summary: Mapped[str] = mapped_column(Text, nullable=False)
    application_start_date: Mapped[date | None] = mapped_column(Date, nullable=True)
    application_deadline: Mapped[date | None] = mapped_column(Date, nullable=True, index=True)
    required_documents_json: Mapped[str | None] = mapped_column(Text, nullable=True)
    geographic_restrictions: Mapped[str | None] = mapped_column(String(255), nullable=True, index=True)
    official_source_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    source_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    last_verified_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    is_expired: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False, index=True)
    content_hash: Mapped[str | None] = mapped_column(String(128), nullable=True, index=True)
    verification_label: Mapped[str | None] = mapped_column(String(80), nullable=True)
    verification_status: Mapped[str] = mapped_column(
        String(32),
        default=VerificationStatus.PENDING.value,
        nullable=False,
        index=True,
    )
    admin_approved: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False, index=True)
    application_status: Mapped[str] = mapped_column(
        String(32),
        default=ApplicationStatus.OPEN.value,
        nullable=False,
        index=True,
    )
    is_demo: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)

    provider: Mapped["Provider"] = relationship("Provider", back_populates="scholarships")
    verifications: Mapped[list["ScholarshipVerification"]] = relationship(
        "ScholarshipVerification",
        back_populates="scholarship",
        cascade="all, delete-orphan",
    )
    criteria: Mapped["ScholarshipCriteria | None"] = relationship(
        "ScholarshipCriteria",
        back_populates="scholarship",
        uselist=False,
        cascade="all, delete-orphan",
    )
    sources: Mapped[list["ScholarshipSource"]] = relationship(
        "ScholarshipSource",
        back_populates="scholarship",
        cascade="all, delete-orphan",
    )
    eligibility_results: Mapped[list["EligibilityResult"]] = relationship(
        "EligibilityResult",
        back_populates="scholarship",
        cascade="all, delete-orphan",
    )
    recommendations: Mapped[list["Recommendation"]] = relationship(
        "Recommendation",
        back_populates="scholarship",
        cascade="all, delete-orphan",
    )
    saved_entries: Mapped[list["SavedScholarship"]] = relationship(
        "SavedScholarship",
        back_populates="scholarship",
        cascade="all, delete-orphan",
    )
    applications: Mapped[list["Application"]] = relationship(
        "Application",
        back_populates="scholarship",
        cascade="all, delete-orphan",
    )
