from datetime import date, datetime
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field


class AgentChatRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=2000)
    session_id: Optional[int] = None
    target_scholarship_id: Optional[int] = None
    include_web_search: bool = False
    stream: bool = False


class AgentChatResponse(BaseModel):
    session_id: int
    trace_id: str
    intent: str
    reply: str
    execution_events: List[Dict[str, Any]] = Field(default_factory=list)
    scholarships: List[Dict[str, Any]] = Field(default_factory=list)
    eligibility_results: List[Dict[str, Any]] = Field(default_factory=list)
    recommendations: List[Dict[str, Any]] = Field(default_factory=list)
    rag_sources: List[Dict[str, Any]] = Field(default_factory=list)
    document_checklist: Optional[Dict[str, Any]] = None
    application_guidance: Optional[Dict[str, Any]] = None
    proposed_profile_updates: Dict[str, Any] = Field(default_factory=dict)
    follow_up_questions: List[str] = Field(default_factory=list)
    blocked_capabilities: List[str] = Field(default_factory=list)


class ProfileConfirmRequest(BaseModel):
    updates: Dict[str, Any]
    confirmed: bool = True


class ChatMessageResponse(BaseModel):
    id: int
    session_id: int
    role: str
    content: str
    intent: Optional[str] = None
    metadata: Dict[str, Any] = Field(default_factory=dict)
    created_at: datetime


class ChatSessionResponse(BaseModel):
    id: int
    title: str
    created_at: datetime
    updated_at: datetime
    messages: List[ChatMessageResponse] = Field(default_factory=list)


class ScholarshipSearchRequest(BaseModel):
    query: str = Field(default="", max_length=400)
    education_level: Optional[str] = None
    course: Optional[str] = None
    location: Optional[str] = None
    scholarship_type: Optional[str] = None
    scholarship_category: Optional[str] = None
    include_web_search: bool = False
    include_unverified: bool = False


class EligibilityCheckRequest(BaseModel):
    scholarship_id: Optional[int] = None
    use_llm_explanation: bool = False


class EligibilityResultItem(BaseModel):
    scholarship_id: int
    scholarship_name: str
    status: str
    match_score: float
    matched_rules: List[str] = Field(default_factory=list)
    failed_rules: List[str] = Field(default_factory=list)
    missing_fields: List[str] = Field(default_factory=list)
    explanation: str


class SaveScholarshipRequest(BaseModel):
    scholarship_id: int
    notes: Optional[str] = Field(None, max_length=1000)


class DocumentConfirmRequest(BaseModel):
    confirmed_fields: Dict[str, Any] = Field(default_factory=dict)
    apply_to_profile: bool = False


class StudentDocumentResponse(BaseModel):
    id: int
    document_type: str
    original_filename: str
    mime_type: str
    file_size: int
    status: str
    extracted_fields: Dict[str, Any] = Field(default_factory=dict)
    comparison: Dict[str, Any] = Field(default_factory=dict)
    needs_confirmation: bool
    user_confirmed: bool
    is_password_protected: bool = False
    ocr_disclaimer: str
    uploaded_at: datetime
    updated_at: datetime


class ApplicationCreateRequest(BaseModel):
    scholarship_id: int
    status: Optional[str] = "Not started"
    notes: Optional[str] = Field(None, max_length=2000)
    admin_message: Optional[str] = Field(None, max_length=1000)


class ApplicationUpdateRequest(BaseModel):
    status: Optional[str] = None
    notes: Optional[str] = Field(None, max_length=2000)
    admin_message: Optional[str] = Field(None, max_length=1000)
    checklist_progress: Optional[List[Dict[str, Any]]] = None


class ApplicationResponse(BaseModel):
    id: int
    scholarship_id: int
    scholarship_name: str
    provider_name: str
    application_deadline: Optional[date] = None
    status: str
    official_portal_url: Optional[str] = None
    guidance_steps: List[Dict[str, Any]] = Field(default_factory=list)
    checklist_progress: List[Dict[str, Any]] = Field(default_factory=list)
    notes: Optional[str] = None
    admin_message: Optional[str] = None
    admin_notified_at: Optional[datetime] = None
    applied_at: Optional[datetime] = None
    created_at: datetime
    updated_at: datetime


class NotificationResponse(BaseModel):
    id: int
    scholarship_id: Optional[int] = None
    title: str
    message: str
    notification_type: str
    severity: str
    is_read: bool
    due_date: Optional[date] = None
    created_at: datetime
