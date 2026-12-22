from datetime import date, datetime
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field


class StudentProfileUpdate(BaseModel):
    full_name: Optional[str] = Field(None, min_length=2, max_length=150)
    phone: Optional[str] = Field(None, min_length=7, max_length=20)
    date_of_birth: Optional[date] = None
    state: Optional[str] = Field(None, max_length=100)
    city: Optional[str] = Field(None, max_length=100)
    education_level: Optional[str] = Field(None, max_length=100)
    course: Optional[str] = Field(None, max_length=150)
    branch: Optional[str] = Field(None, max_length=150)
    institution: Optional[str] = Field(None, max_length=255)
    academic_year: Optional[str] = Field(None, max_length=50)
    cgpa: Optional[float] = Field(None, ge=0.0, le=10.0)
    annual_family_income: Optional[float] = Field(None, ge=0.0)
    category: Optional[str] = Field(None, max_length=50)
    gender: Optional[str] = Field(None, max_length=32)
    consent_external_ai: Optional[bool] = None
    require_all: bool = False


class StudentProfileResponse(BaseModel):
    id: int
    user_id: int
    full_name: str
    email: str
    phone: Optional[str] = None
    date_of_birth: Optional[date] = None
    state: Optional[str] = None
    city: Optional[str] = None
    education_level: Optional[str] = None
    course: Optional[str] = None
    branch: Optional[str] = None
    institution: Optional[str] = None
    academic_year: Optional[str] = None
    cgpa: Optional[float] = None
    annual_family_income: Optional[float] = None
    category: Optional[str] = None
    gender: Optional[str] = None
    consent_external_ai: bool = False
    has_profile_photo: bool = False
    profile_completion: int
    updated_at: datetime


class StudentDashboardResponse(BaseModel):
    student_name: str
    has_profile_photo: bool = False
    profile_completion: int
    total_verified_scholarships: int
    eligible_scholarships: int
    potentially_eligible_scholarships: int
    upcoming_deadlines_count: int
    saved_scholarships_count: int = 0
    applications_count: int = 0
    documents_count: int = 0
    unread_notifications_count: int = 0
    application_status_breakdown: Dict[str, int] = Field(default_factory=dict)
    eligibility_overview: Dict[str, Any]
    recommended_scholarships: List[Dict[str, Any]]
    upcoming_deadlines: List[Dict[str, Any]]
    recent_activities: List[Dict[str, Any]]
