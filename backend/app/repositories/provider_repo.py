from typing import List, Optional
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.provider import Provider
from app.models.verification import ProviderVerification


class ProviderRepository:
    def __init__(self, db: Session):
        self.db = db

    def get_by_id(self, provider_id: int) -> Optional[Provider]:
        return self.db.scalar(select(Provider).where(Provider.id == provider_id))

    def get_by_name(self, name: str) -> Optional[Provider]:
        return self.db.scalar(select(Provider).where(Provider.provider_name == name.strip()))

    def list_all(self) -> List[Provider]:
        return list(self.db.scalars(select(Provider).order_by(Provider.created_at.desc())).all())

    def create(self, provider: Provider) -> Provider:
        self.db.add(provider)
        self.db.flush()
        return provider

    def add_verification(self, verification: ProviderVerification) -> ProviderVerification:
        self.db.add(verification)
        self.db.flush()
        return verification
