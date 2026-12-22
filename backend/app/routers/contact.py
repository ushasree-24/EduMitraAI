from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.schemas.contact import ContactCreateRequest, ContactResponse
from app.services.contact_service import ContactService

router = APIRouter(prefix="/api/contact", tags=["Contact"])


@router.post("", response_model=ContactResponse, status_code=status.HTTP_201_CREATED)
def submit_contact_message(
    payload: ContactCreateRequest,
    db: Session = Depends(get_db),
):
    return ContactService(db).submit_message(payload)
