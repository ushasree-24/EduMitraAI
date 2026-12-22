from typing import List
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.contact import ContactMessage


class ContactRepository:
    def __init__(self, db: Session):
        self.db = db

    def create(self, msg: ContactMessage) -> ContactMessage:
        self.db.add(msg)
        self.db.flush()
        return msg

    def list_all(self) -> List[ContactMessage]:
        return list(self.db.scalars(select(ContactMessage).order_by(ContactMessage.created_at.desc())).all())
