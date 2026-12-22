import json
from datetime import date, datetime
from typing import Any, List, Optional
from pydantic import BaseModel, Field, field_validator


class ProviderSummary(BaseModel):
    id: int
    provider_name: str
    provider_type: str
    official_website: Optional[str] = None
    verification_status: str

    model_config = {"from_attributes": True}


class ProviderCreate(BaseModel):
    provider_name: str = Field(..., min_length=2, max_length=255)
    provider_type: str = Field(..., min_length=2, max_length=80)
    official_website: Optional[str] = Field(None, max_length=500)
    registration_number: Optional[str] = Field(None, max_length=120)


class ProviderResponse(BaseModel):
    id: int
    provider_name: str
    provider_type: str
    official_website: Optional[str] = None
    registration_number: Optional[str] = None
    verification_status: str
    created_at: datetime

    model_config = {"from_attributes": True}


class ProviderVerifyRequest(BaseModel):
    verification_method: str = Field(..., min_length=2, max_length=120)
    evidence_url: Optional[str] = Field(None, max_length=500)
    verification_result: str = Field(..., pattern="^(VERIFIED|REJECTED|INFO_REQUESTED)$")
    notes: Optional[str] = Field(None, max_length=1000)


class ScholarshipCreate(BaseModel):
    scholarship_name: str = Field(..., min_length=3, max_length=255)
    provider_id: int
    description: str = Field(..., min_length=10)
    benefits: Optional[str] = None
    scholarship_amount: Optional[float] = Field(None, ge=0.0)
    education_level: str = Field(..., min_length=2, max_length=100)
    course: Optional[str] = Field(None, max_length=150)
    scholarship_category: Optional[str] = Field(None, max_length=100)
    scholarship_type: Optional[str] = Field(None, max_length=80)
    eligibility_summary: str = Field(..., min_length=5)
    application_start_date: Optional[date] = None
    application_deadline: Optional[date] = None
    geographic_restrictions: Optional[str] = Field(None, max_length=255)
    official_source_url: Optional[str] = Field(None, max_length=500)
    application_status: str = Field(default="OPEN", pattern="^(OPEN|UPCOMING|CLOSED)$")
    is_demo: bool = False


class ScholarshipUpdate(BaseModel):
    scholarship_name: Optional[str] = Field(None, min_length=3, max_length=255)
    provider_id: Optional[int] = None
    description: Optional[str] = Field(None, min_length=10)
    benefits: Optional[str] = None
    scholarship_amount: Optional[float] = Field(None, ge=0.0)
    education_level: Optional[str] = Field(None, min_length=2, max_length=100)
    course: Optional[str] = Field(None, max_length=150)
    scholarship_category: Optional[str] = Field(None, max_length=100)
    scholarship_type: Optional[str] = Field(None, max_length=80)
    eligibility_summary: Optional[str] = Field(None, min_length=5)
    application_start_date: Optional[date] = None
    application_deadline: Optional[date] = None
    geographic_restrictions: Optional[str] = Field(None, max_length=255)
    official_source_url: Optional[str] = Field(None, max_length=500)
    application_status: Optional[str] = Field(None, pattern="^(OPEN|UPCOMING|CLOSED)$")


class ScholarshipVerificationAction(BaseModel):
    verification_type: str = Field(..., min_length=2, max_length=120)
    evidence_description: str = Field(..., min_length=5, max_length=2000)
    evidence_url: Optional[str] = Field(None, max_length=500)
    notes: Optional[str] = Field(None, max_length=1000)


class ScholarshipSourceResponse(BaseModel):
    id: int
    source_url: str
    source_title: Optional[str] = None
    source_type: str
    retrieved_at: datetime
    last_verified_at: Optional[datetime] = None
    is_verified: bool

    model_config = {"from_attributes": True}


class ScholarshipResponse(BaseModel):
    id: int
    scholarship_name: str
    provider_id: int
    provider: ProviderSummary
    description: str
    benefits: Optional[str] = None
    scholarship_amount: Optional[float] = None
    education_level: str
    course: Optional[str] = None
    scholarship_category: Optional[str] = None
    scholarship_type: Optional[str] = None
    eligibility_summary: str
    application_start_date: Optional[date] = None
    application_deadline: Optional[date] = None
    required_documents: List[str] = Field(default_factory=list, validation_alias="required_documents_json")
    geographic_restrictions: Optional[str] = None
    official_source_url: Optional[str] = None
    source_url: Optional[str] = None
    sources: List[ScholarshipSourceResponse] = Field(default_factory=list)
    last_verified_at: Optional[datetime] = None
    is_expired: bool = False
    verification_label: Optional[str] = None
    verification_status: str
    admin_approved: bool
    application_status: str
    is_demo: bool
    created_at: datetime

    @field_validator("official_source_url", "source_url", mode="before")
    @classmethod
    def _validate_safe_url(cls, v: Any) -> Optional[str]:
        if not v:
            return None
        s = str(v).strip()
        if s.lower().startswith(("http://", "https://")):
            return s
        return None

    @field_validator("required_documents", mode="before")
    @classmethod
    def _parse_required_documents(cls, v: Any) -> List[str]:
        if v is None:
            return []
        if isinstance(v, list):
            return [str(x) for x in v]
        if isinstance(v, str):
            try:
                parsed = json.loads(v)
                return [str(x) for x in parsed] if isinstance(parsed, list) else []
            except (json.JSONDecodeError, TypeError):
                return []
        return []

    model_config = {"from_attributes": True, "populate_by_name": True}


class ScholarshipListResponse(BaseModel):
    items: List[ScholarshipResponse]
    total: int
