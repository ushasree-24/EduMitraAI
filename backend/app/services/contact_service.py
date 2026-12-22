from sqlalchemy.orm import Session

from app.models.contact import ContactMessage
from app.repositories.contact_repo import ContactRepository
from app.schemas.contact import ContactCreateRequest, ContactResponse


class ContactService:
    def __init__(self, db: Session):
        self.repo = ContactRepository(db)
        self.db = db

    def submit_message(self, payload: ContactCreateRequest) -> ContactResponse:
        msg = ContactMessage(
            name=payload.name.strip(),
            email=payload.email.lower().strip(),
            subject=payload.subject.strip(),
            message=payload.message.strip(),
        )
        self.repo.create(msg)
        self.db.commit()
        self.db.refresh(msg)
        return ContactResponse.model_validate(msg)
