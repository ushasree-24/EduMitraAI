from typing import List, Optional
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.models.audit_log import AuditLog


class AuditRepository:
    def __init__(self, db: Session):
        self.db = db

    def log(
        self,
        action: str,
        entity_type: str,
        entity_id: Optional[int] = None,
        user_id: Optional[int] = None,
        details: Optional[str] = None,
    ) -> AuditLog:
        entry = AuditLog(
            user_id=user_id,
            action=action,
            entity_type=entity_type,
            entity_id=entity_id,
            details=details,
        )
        self.db.add(entry)
        self.db.flush()
        return entry

    def list_recent(self, limit: int = 25) -> List[AuditLog]:
        return list(
            self.db.scalars(
                select(AuditLog)
                .options(joinedload(AuditLog.user))
                .order_by(AuditLog.timestamp.desc())
                .limit(limit)
            ).all()
        )

    def list_for_user(self, user_id: int, limit: int = 10) -> List[AuditLog]:
        return list(
            self.db.scalars(
                select(AuditLog)
                .where(AuditLog.user_id == user_id)
                .order_by(AuditLog.timestamp.desc())
                .limit(limit)
            ).all()
        )
