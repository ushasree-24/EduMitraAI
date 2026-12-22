"""Add OTP verification table and email_verified on users

Revision ID: 0002_otp
Revises: 0001_module2
Create Date: 2026-12-15
"""
from typing import Sequence, Union
from alembic import op
from app import models  # noqa: F401
from app.database import Base
from app.database_migrations import apply_idempotent_migrations

revision: str = "0002_otp"
down_revision: Union[str, Sequence[str], None] = "0001_module2"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    bind = op.get_bind()
    Base.metadata.create_all(bind=bind)
    apply_idempotent_migrations(bind.engine if hasattr(bind, "engine") else bind)


def downgrade() -> None:
    op.drop_table("otp_verifications")
