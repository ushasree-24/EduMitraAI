"""Module 2 schema initialization and extension

Revision ID: 0001_module2
Revises:
Create Date: 2026-12-15
"""
from typing import Sequence, Union
from alembic import op
from app import models  # noqa: F401
from app.database import Base
from app.database_migrations import apply_idempotent_migrations

revision: str = "0001_module2"
down_revision: Union[str, Sequence[str], None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    bind = op.get_bind()
    Base.metadata.create_all(bind=bind)
    apply_idempotent_migrations(bind.engine if hasattr(bind, "engine") else bind)


def downgrade() -> None:
    # Preserve existing Module 1 records; only drop Module 2 extension tables.
    for table_name in [
        "agent_execution_logs",
        "chat_messages",
        "chat_sessions",
        "notifications",
        "applications",
        "document_checklists",
        "student_documents",
        "saved_scholarships",
        "recommendations",
        "eligibility_results",
        "scholarship_sources",
        "scholarship_criteria",
    ]:
        op.drop_table(table_name)
