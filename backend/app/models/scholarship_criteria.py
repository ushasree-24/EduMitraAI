from datetime import datetime
from sqlalchemy import DateTime, Float, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.security import utc_now
from app.database import Base


class ScholarshipCriteria(Base):
    __tablename__ = "scholarship_criteria"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    scholarship_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("scholarships.id", ondelete="CASCADE"),
        unique=True,
        nullable=False,
        index=True,
    )
    education_levels_json: Mapped[str | None] = mapped_column(Text, nullable=True)
    courses_json: Mapped[str | None] = mapped_column(Text, nullable=True)
    academic_years_json: Mapped[str | None] = mapped_column(Text, nullable=True)
    min_age: Mapped[int | None] = mapped_column(Integer, nullable=True)
    max_age: Mapped[int | None] = mapped_column(Integer, nullable=True)
    min_cgpa: Mapped[float | None] = mapped_column(Float, nullable=True)
    min_percentage: Mapped[float | None] = mapped_column(Float, nullable=True)
    max_family_income: Mapped[float | None] = mapped_column(Float, nullable=True)
    allowed_states_json: Mapped[str | None] = mapped_column(Text, nullable=True)
    allowed_categories_json: Mapped[str | None] = mapped_column(Text, nullable=True)
    gender_restriction: Mapped[str | None] = mapped_column(String(32), nullable=True)
    mandatory_conditions_json: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utc_now, onupdate=utc_now, nullable=False
    )

    scholarship: Mapped["Scholarship"] = relationship("Scholarship", back_populates="criteria")
