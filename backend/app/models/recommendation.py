from datetime import datetime
from sqlalchemy import DateTime, Float, ForeignKey, Integer, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.security import utc_now
from app.database import Base


class Recommendation(Base):
    __tablename__ = "recommendations"
    __table_args__ = (UniqueConstraint("user_id", "scholarship_id", name="uq_recommendation_user_scholarship"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    user_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    scholarship_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("scholarships.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    relevance_score: Mapped[float] = mapped_column(Float, default=0.0, nullable=False, index=True)
    eligibility_status: Mapped[str] = mapped_column(Text, nullable=False)
    deadline_score: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    benefit_score: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    document_readiness_score: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    explanation: Mapped[str] = mapped_column(Text, nullable=False)
    reasons_json: Mapped[str | None] = mapped_column(Text, nullable=True)
    generated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utc_now, onupdate=utc_now, nullable=False
    )

    scholarship: Mapped["Scholarship"] = relationship("Scholarship", back_populates="recommendations")
