from datetime import datetime
from sqlalchemy import DateTime, Integer, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.constants import VerificationStatus
from app.core.security import utc_now
from app.database import Base


class Provider(Base):
    __tablename__ = "providers"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    provider_name: Mapped[str] = mapped_column(String(255), unique=True, index=True, nullable=False)
    provider_type: Mapped[str] = mapped_column(String(80), nullable=False, index=True)
    official_website: Mapped[str | None] = mapped_column(String(500), nullable=True)
    registration_number: Mapped[str | None] = mapped_column(String(120), nullable=True)
    verification_status: Mapped[str] = mapped_column(
        String(32),
        default=VerificationStatus.PENDING.value,
        nullable=False,
        index=True,
    )
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)

    scholarships: Mapped[list["Scholarship"]] = relationship(
        "Scholarship",
        back_populates="provider",
        cascade="all, delete-orphan",
    )
    verifications: Mapped[list["ProviderVerification"]] = relationship(
        "ProviderVerification",
        back_populates="provider",
        cascade="all, delete-orphan",
    )
