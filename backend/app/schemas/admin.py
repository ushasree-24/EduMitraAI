from datetime import datetime
from typing import Any, Dict, List, Optional
from pydantic import BaseModel


class AuditLogResponse(BaseModel):
    id: int
    user_id: Optional[int] = None
    user_email: Optional[str] = None
    action: str
    entity_type: str
    entity_id: Optional[int] = None
    details: Optional[str] = None
    timestamp: datetime


class AdminStudentResponse(BaseModel):
    id: int
    full_name: str
    email: str
    phone: Optional[str] = None
    role: str
    is_active: bool
    profile_completion: int
    education_level: Optional[str] = None
    state: Optional[str] = None
    has_profile_photo: bool = False
    created_at: datetime


class AdminDashboardResponse(BaseModel):
    total_registered_students: int
    total_scholarship_records: int
    verified_providers: int
    pending_providers: int
    verified_scholarships: int
    pending_verifications: int
    rejected_scholarships: int
    recent_activities: List[AuditLogResponse]
    pending_approvals: List[Dict[str, Any]]
    verification_overview: Dict[str, int]
    applications_by_status: Dict[str, int] = {}
    scholarships_by_source: Dict[str, int] = {}
    student_approval_messages: List[Dict[str, Any]] = []
    agent_activity_summary: List[Dict[str, Any]] = []
    activity_timeline: List[Dict[str, Any]] = []
    last_updated_at: Optional[datetime] = None
