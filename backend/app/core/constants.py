from enum import Enum


class UserRole(str, Enum):
    STUDENT = "STUDENT"
    ADMIN = "ADMIN"
    DATA_MANAGER = "DATA_MANAGER"


class VerificationStatus(str, Enum):
    PENDING = "PENDING"
    VERIFIED = "VERIFIED"
    REJECTED = "REJECTED"
    INFO_REQUESTED = "INFO_REQUESTED"


class ApplicationStatus(str, Enum):
    OPEN = "OPEN"
    UPCOMING = "UPCOMING"
    CLOSED = "CLOSED"


class ProviderType(str, Enum):
    GOVERNMENT = "Government"
    UNIVERSITY = "University"
    INSTITUTIONAL = "Institutional"
    PRIVATE = "Private"
    TRUST_FOUNDATION = "Trust / Foundation"


class ScholarshipType(str, Enum):
    CENTRAL_GOV = "Central Government"
    STATE_GOV = "State Government"
    PRIVATE = "Private"
    INSTITUTIONAL = "Institutional"


class EligibilityStatus(str, Enum):
    ELIGIBLE = "Eligible"
    POTENTIALLY_ELIGIBLE = "Potentially eligible"
    NOT_ELIGIBLE = "Not eligible"
    INSUFFICIENT_INFO = "Insufficient information"


class DocumentType(str, Enum):
    ACADEMIC_MARKS_MEMO = "Academic marks memo"
    INCOME_CERTIFICATE = "Income certificate"
    CATEGORY_CERTIFICATE = "Category certificate"
    BONAFIDE_CERTIFICATE = "Bonafide certificate"
    DOMICILE_CERTIFICATE = "Domicile certificate"
    OTHER = "Other scholarship-specific document"


class DocumentStatus(str, Enum):
    UPLOADED = "Uploaded"
    MISSING = "Missing"
    PROCESSING = "Processing"
    NEEDS_REVIEW = "Needs review"
    EXTRACTION_COMPLETED = "Extraction completed"


class TrackerStatus(str, Enum):
    NOT_STARTED = "Not started"
    PREPARING_DOCUMENTS = "Preparing documents"
    READY_TO_APPLY = "Ready to apply"
    APPLIED = "Applied"
    UNDER_REVIEW = "Under review"
    APPROVED = "Approved"
    REJECTED = "Rejected"


class NotificationType(str, Enum):
    DEADLINE_REMINDER = "DEADLINE_REMINDER"
    NEW_SCHOLARSHIP = "NEW_SCHOLARSHIP"
    DOCUMENT_REVIEW = "DOCUMENT_REVIEW"
    APPLICATION_UPDATE = "APPLICATION_UPDATE"
    SYSTEM_INFO = "SYSTEM_INFO"
