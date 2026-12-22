import hashlib
import json
from datetime import date, timedelta
from typing import Any, Dict, List, Optional
from fastapi import HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session, joinedload

from app.config import get_settings
from app.core.constants import TrackerStatus, VerificationStatus
from app.core.security import utc_now, verify_password
from app.document_processing.ocr_processor import (
    delete_private_upload,
    get_pdf_engine_name,
    is_pdf_file_encrypted,
    resolve_private_upload_path,
)
from app.models.application import Application
from app.models.chat import AgentExecutionLog
from app.models.otp_code import OtpVerification
from app.models.provider import Provider
from app.models.scholarship import Scholarship
from app.models.scholarship_criteria import ScholarshipCriteria
from app.models.scholarship_source import ScholarshipSource
from app.models.student_document import StudentDocument
from app.models.user import User
from app.models.verification import ProviderVerification, ScholarshipVerification
from app.rag.vector_store import ScholarshipVectorStore
from app.repositories.audit_repo import AuditRepository
from app.repositories.provider_repo import ProviderRepository
from app.repositories.scholarship_repo import ScholarshipRepository
from app.repositories.user_repo import UserRepository
from app.schemas.admin import (
    AdminDashboardResponse,
    AdminStudentResponse,
    AuditLogResponse,
)
from app.schemas.scholarship import (
    ProviderCreate,
    ProviderResponse,
    ProviderVerifyRequest,
    ScholarshipCreate,
    ScholarshipResponse,
    ScholarshipUpdate,
    ScholarshipVerificationAction,
)


class AdminService:
    def __init__(self, db: Session):
        self.db = db
        self.user_repo = UserRepository(db)
        self.provider_repo = ProviderRepository(db)
        self.scholarship_repo = ScholarshipRepository(db)
        self.audit_repo = AuditRepository(db)

    def get_dashboard(self) -> AdminDashboardResponse:
        students = self.user_repo.list_students()
        providers = self.provider_repo.list_all()
        scholarships = self.scholarship_repo.list_all_admin()
        recent_logs = self.audit_repo.list_recent(limit=15)

        verified_providers = sum(1 for p in providers if p.verification_status == VerificationStatus.VERIFIED.value)
        pending_providers = sum(
            1
            for p in providers
            if p.verification_status in {VerificationStatus.PENDING.value, VerificationStatus.INFO_REQUESTED.value}
        )
        verified_scholarships = sum(
            1
            for s in scholarships
            if s.verification_status == VerificationStatus.VERIFIED.value and s.admin_approved
        )
        pending_verifications = sum(
            1
            for s in scholarships
            if s.verification_status in {VerificationStatus.PENDING.value, VerificationStatus.INFO_REQUESTED.value}
        )
        rejected_scholarships = sum(
            1 for s in scholarships if s.verification_status == VerificationStatus.REJECTED.value
        )

        pending_list = [
            {
                "id": s.id,
                "scholarship_name": s.scholarship_name,
                "provider_name": s.provider.provider_name,
                "provider_verification_status": s.provider.verification_status,
                "submission_date": s.created_at.isoformat(),
                "verification_status": s.verification_status,
                "official_source_url": s.official_source_url or s.source_url,
                "is_demo": s.is_demo,
            }
            for s in scholarships
            if s.verification_status in {VerificationStatus.PENDING.value, VerificationStatus.INFO_REQUESTED.value}
        ]

        # Live application tracker breakdown across students
        all_apps = list(
            self.db.scalars(
                select(Application).options(
                    joinedload(Application.user),
                    joinedload(Application.scholarship),
                )
            ).all()
        )
        applications_by_status: Dict[str, int] = {}
        student_approval_messages: List[Dict[str, Any]] = []
        for app_row in all_apps:
            applications_by_status[app_row.status] = applications_by_status.get(app_row.status, 0) + 1
            if app_row.status == TrackerStatus.APPROVED.value:
                student_approval_messages.append(
                    {
                        "application_id": app_row.id,
                        "student_id": app_row.user_id,
                        "student_name": app_row.user.full_name if app_row.user else "Student",
                        "student_email": app_row.user.email if app_row.user else "",
                        "scholarship_id": app_row.scholarship_id,
                        "scholarship_name": app_row.scholarship.scholarship_name if app_row.scholarship else "",
                        "admin_message": app_row.admin_message
                        or f"I got scholarship regarding {app_row.scholarship.scholarship_name if app_row.scholarship else 'this scholarship'}.",
                        "admin_notified_at": (app_row.admin_notified_at or app_row.updated_at).isoformat(),
                    }
                )
        student_approval_messages.sort(key=lambda item: item["admin_notified_at"], reverse=True)

        # Scholarship source breakdown (where records were gathered from)
        scholarships_by_source: Dict[str, int] = {}
        for s in scholarships:
            if s.sources:
                src_type = s.sources[0].source_type
                label = "Tavily Web Search" if src_type == "TAVILY" else "Official Portal"
            else:
                label = "Admin Verified Entry"
            scholarships_by_source[label] = scholarships_by_source.get(label, 0) + 1

        # Live agent run summary
        agent_logs = list(
            self.db.scalars(select(AgentExecutionLog).order_by(AgentExecutionLog.created_at.desc()).limit(200)).all()
        )
        agent_agg: Dict[str, Dict[str, int]] = {}
        for log_row in agent_logs:
            bucket = agent_agg.setdefault(
                log_row.agent_name, {"completed": 0, "failed": 0, "total_ms": 0}
            )
            if log_row.status == "failed":
                bucket["failed"] += 1
            else:
                bucket["completed"] += 1
            bucket["total_ms"] += int(log_row.duration_ms or 0)

        agent_activity_summary = [
            {
                "agent_name": name,
                "runs": vals["completed"] + vals["failed"],
                "completed": vals["completed"],
                "failed": vals["failed"],
                "avg_ms": round(vals["total_ms"] / max(1, vals["completed"] + vals["failed"])),
            }
            for name, vals in sorted(
                agent_agg.items(),
                key=lambda kv: kv[1]["completed"] + kv[1]["failed"],
                reverse=True,
            )[:6]
        ]

        # 7-day activity timeline from audit logs + agent runs
        now = utc_now()
        timeline_map: Dict[str, int] = {}
        for offset in range(6, -1, -1):
            day_key = (now - timedelta(days=offset)).date().isoformat()
            timeline_map[day_key] = 0
        for log in recent_logs:
            d_key = log.timestamp.date().isoformat()
            if d_key in timeline_map:
                timeline_map[d_key] += 1
        for a_log in agent_logs:
            d_key = a_log.created_at.date().isoformat()
            if d_key in timeline_map:
                timeline_map[d_key] += 1

        activity_timeline = [
            {"date": d_key[5:], "events": count} for d_key, count in timeline_map.items()
        ]

        return AdminDashboardResponse(
            total_registered_students=len(students),
            total_scholarship_records=len(scholarships),
            verified_providers=verified_providers,
            pending_providers=pending_providers,
            verified_scholarships=verified_scholarships,
            pending_verifications=pending_verifications,
            rejected_scholarships=rejected_scholarships,
            recent_activities=[
                AuditLogResponse(
                    id=log.id,
                    user_id=log.user_id,
                    user_email=log.user.email if log.user else None,
                    action=log.action,
                    entity_type=log.entity_type,
                    entity_id=log.entity_id,
                    details=log.details,
                    timestamp=log.timestamp,
                )
                for log in recent_logs
            ],
            pending_approvals=pending_list,
            verification_overview={
                "verified_providers": verified_providers,
                "pending_providers": pending_providers,
                "verified_scholarships": verified_scholarships,
                "pending_scholarships": pending_verifications,
                "rejected_scholarships": rejected_scholarships,
            },
            applications_by_status=applications_by_status,
            scholarships_by_source=scholarships_by_source,
            student_approval_messages=student_approval_messages,
            agent_activity_summary=agent_activity_summary,
            activity_timeline=activity_timeline,
            last_updated_at=now,
        )

    def list_students(self) -> List[AdminStudentResponse]:
        students = self.user_repo.list_students()
        return [
            AdminStudentResponse(
                id=s.id,
                full_name=s.full_name,
                email=s.email,
                phone=s.phone,
                role=s.role,
                is_active=s.is_active,
                profile_completion=s.profile.profile_completion if s.profile else 0,
                education_level=s.profile.education_level if s.profile else None,
                state=s.profile.state if s.profile else None,
                has_profile_photo=bool(s.profile and s.profile.profile_photo_filename),
                created_at=s.created_at,
            )
            for s in students
        ]

    def get_student_profile_photo(self, student_id: int) -> tuple[str, str, str]:
        student = self.user_repo.get_by_id(student_id)
        if student is None or student.role != "STUDENT" or student.profile is None or not student.profile.profile_photo_filename:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Student profile photo not found.")
        file_path = resolve_private_upload_path(student.id, student.profile.profile_photo_filename)
        if file_path is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Student profile photo missing from storage.")
        ext = file_path.suffix.lower() or ".jpg"
        return str(file_path), student.profile.profile_photo_mime or "image/jpeg", f"student_{student.id}_photo{ext}"

    def toggle_student_active(self, student_id: int, admin_user: User) -> AdminStudentResponse:
        student = self.user_repo.get_by_id(student_id)
        if student is None or student.role != "STUDENT":
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Student account not found.")
        student.is_active = not student.is_active
        self.audit_repo.log(
            action="STUDENT_STATUS_TOGGLED",
            entity_type="USER",
            entity_id=student.id,
            user_id=admin_user.id,
            details=f"Set student {student.email} active={student.is_active}",
        )
        self.db.commit()
        self.db.refresh(student)
        return AdminStudentResponse(
            id=student.id,
            full_name=student.full_name,
            email=student.email,
            phone=student.phone,
            role=student.role,
            is_active=student.is_active,
            profile_completion=student.profile.profile_completion if student.profile else 0,
            education_level=student.profile.education_level if student.profile else None,
            state=student.profile.state if student.profile else None,
            created_at=student.created_at,
        )

    def list_providers(self) -> List[ProviderResponse]:
        return [ProviderResponse.model_validate(p) for p in self.provider_repo.list_all()]

    def get_provider(self, provider_id: int) -> ProviderResponse:
        provider = self.provider_repo.get_by_id(provider_id)
        if provider is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Provider not found.")
        return ProviderResponse.model_validate(provider)

    def create_provider(self, payload: ProviderCreate, admin_user: User) -> ProviderResponse:
        if self.provider_repo.get_by_name(payload.provider_name) is not None:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="A provider with this name already exists.",
            )
        provider = Provider(
            provider_name=payload.provider_name.strip(),
            provider_type=payload.provider_type.strip(),
            official_website=payload.official_website,
            registration_number=payload.registration_number,
            verification_status=VerificationStatus.PENDING.value,
        )
        self.provider_repo.create(provider)
        self.audit_repo.log(
            action="PROVIDER_CREATED",
            entity_type="PROVIDER",
            entity_id=provider.id,
            user_id=admin_user.id,
            details=f"Created provider '{provider.provider_name}' (PENDING verification)",
        )
        self.db.commit()
        self.db.refresh(provider)
        return ProviderResponse.model_validate(provider)

    def verify_provider(
        self, provider_id: int, payload: ProviderVerifyRequest, admin_user: User
    ) -> ProviderResponse:
        provider = self.provider_repo.get_by_id(provider_id)
        if provider is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Provider not found.")

        verification = ProviderVerification(
            provider_id=provider.id,
            verification_method=payload.verification_method,
            evidence_url=payload.evidence_url,
            verification_result=payload.verification_result,
            notes=payload.notes,
            reviewed_by=admin_user.id,
            reviewed_at=utc_now(),
        )
        self.provider_repo.add_verification(verification)
        provider.verification_status = payload.verification_result

        self.audit_repo.log(
            action=f"PROVIDER_{payload.verification_result}",
            entity_type="PROVIDER",
            entity_id=provider.id,
            user_id=admin_user.id,
            details=f"Method: {payload.verification_method}. Result: {payload.verification_result}",
        )
        self.db.commit()
        self.db.refresh(provider)
        return ProviderResponse.model_validate(provider)

    def list_scholarships(self) -> List[ScholarshipResponse]:
        return [ScholarshipResponse.model_validate(s) for s in self.scholarship_repo.list_all_admin()]

    def create_scholarship(self, payload: ScholarshipCreate, admin_user: User) -> ScholarshipResponse:
        provider = self.provider_repo.get_by_id(payload.provider_id)
        if provider is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Selected provider does not exist.")

        # New scholarships always enter PENDING / admin_approved=False until verified with evidence.
        scholarship = Scholarship(
            scholarship_name=payload.scholarship_name.strip(),
            provider_id=payload.provider_id,
            description=payload.description.strip(),
            scholarship_amount=payload.scholarship_amount,
            education_level=payload.education_level.strip(),
            course=payload.course.strip() if payload.course else None,
            scholarship_category=payload.scholarship_category.strip() if payload.scholarship_category else None,
            eligibility_summary=payload.eligibility_summary.strip(),
            application_deadline=payload.application_deadline,
            official_source_url=payload.official_source_url,
            verification_status=VerificationStatus.PENDING.value,
            admin_approved=False,
            application_status=payload.application_status,
            is_demo=payload.is_demo,
        )
        self.scholarship_repo.create(scholarship)
        self.audit_repo.log(
            action="SCHOLARSHIP_CREATED",
            entity_type="SCHOLARSHIP",
            entity_id=scholarship.id,
            user_id=admin_user.id,
            details=f"Created scholarship '{scholarship.scholarship_name}' (PENDING approval)",
        )
        self.db.commit()
        created = self.scholarship_repo.get_by_id(scholarship.id)
        return ScholarshipResponse.model_validate(created)

    def update_scholarship(
        self, scholarship_id: int, payload: ScholarshipUpdate, admin_user: User
    ) -> ScholarshipResponse:
        scholarship = self.scholarship_repo.get_by_id(scholarship_id)
        if scholarship is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Scholarship not found.")

        updates = payload.model_dump(exclude_unset=True)
        if "provider_id" in updates:
            if self.provider_repo.get_by_id(updates["provider_id"]) is None:
                raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Provider not found.")

        for field, value in updates.items():
            setattr(scholarship, field, value)

        self.audit_repo.log(
            action="SCHOLARSHIP_UPDATED",
            entity_type="SCHOLARSHIP",
            entity_id=scholarship.id,
            user_id=admin_user.id,
            details=f"Updated fields: {', '.join(updates.keys()) or 'none'}",
        )
        self.db.commit()
        updated = self.scholarship_repo.get_by_id(scholarship.id)
        return ScholarshipResponse.model_validate(updated)

    def delete_scholarship(self, scholarship_id: int, admin_user: User) -> None:
        scholarship = self.scholarship_repo.get_by_id(scholarship_id)
        if scholarship is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Scholarship not found.")

        name = scholarship.scholarship_name
        self.scholarship_repo.delete(scholarship)
        self.audit_repo.log(
            action="SCHOLARSHIP_DELETED",
            entity_type="SCHOLARSHIP",
            entity_id=scholarship_id,
            user_id=admin_user.id,
            details=f"Deleted scholarship '{name}'",
        )
        self.db.commit()

    def approve_scholarship(
        self, scholarship_id: int, payload: ScholarshipVerificationAction, admin_user: User
    ) -> ScholarshipResponse:
        scholarship = self.scholarship_repo.get_by_id(scholarship_id)
        if scholarship is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Scholarship not found.")

        # Enforce strict verified-provider-first policy
        if scholarship.provider.verification_status != VerificationStatus.VERIFIED.value:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Provider must be verified before approving this scholarship.",
            )

        verification = ScholarshipVerification(
            scholarship_id=scholarship.id,
            verification_type=payload.verification_type,
            evidence_description=payload.evidence_description,
            evidence_url=payload.evidence_url,
            verification_result=VerificationStatus.VERIFIED.value,
            notes=payload.notes,
            reviewed_by=admin_user.id,
            reviewed_at=utc_now(),
        )
        self.scholarship_repo.add_verification(verification)
        scholarship.verification_status = VerificationStatus.VERIFIED.value
        scholarship.admin_approved = True

        self.audit_repo.log(
            action="SCHOLARSHIP_APPROVED",
            entity_type="SCHOLARSHIP",
            entity_id=scholarship.id,
            user_id=admin_user.id,
            details=f"Approved '{scholarship.scholarship_name}' via {payload.verification_type}",
        )
        self.db.commit()
        return ScholarshipResponse.model_validate(self.scholarship_repo.get_by_id(scholarship.id))

    def reject_scholarship(
        self, scholarship_id: int, payload: ScholarshipVerificationAction, admin_user: User
    ) -> ScholarshipResponse:
        scholarship = self.scholarship_repo.get_by_id(scholarship_id)
        if scholarship is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Scholarship not found.")

        verification = ScholarshipVerification(
            scholarship_id=scholarship.id,
            verification_type=payload.verification_type,
            evidence_description=payload.evidence_description,
            evidence_url=payload.evidence_url,
            verification_result=VerificationStatus.REJECTED.value,
            notes=payload.notes,
            reviewed_by=admin_user.id,
            reviewed_at=utc_now(),
        )
        self.scholarship_repo.add_verification(verification)
        scholarship.verification_status = VerificationStatus.REJECTED.value
        scholarship.admin_approved = False

        self.audit_repo.log(
            action="SCHOLARSHIP_REJECTED",
            entity_type="SCHOLARSHIP",
            entity_id=scholarship.id,
            user_id=admin_user.id,
            details=f"Rejected '{scholarship.scholarship_name}': {payload.evidence_description}",
        )
        self.db.commit()
        return ScholarshipResponse.model_validate(self.scholarship_repo.get_by_id(scholarship.id))

    def request_more_info(
        self, scholarship_id: int, payload: ScholarshipVerificationAction, admin_user: User
    ) -> ScholarshipResponse:
        scholarship = self.scholarship_repo.get_by_id(scholarship_id)
        if scholarship is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Scholarship not found.")

        verification = ScholarshipVerification(
            scholarship_id=scholarship.id,
            verification_type=payload.verification_type,
            evidence_description=payload.evidence_description,
            evidence_url=payload.evidence_url,
            verification_result=VerificationStatus.INFO_REQUESTED.value,
            notes=payload.notes,
            reviewed_by=admin_user.id,
            reviewed_at=utc_now(),
        )
        self.scholarship_repo.add_verification(verification)
        scholarship.verification_status = VerificationStatus.INFO_REQUESTED.value
        scholarship.admin_approved = False

        self.audit_repo.log(
            action="SCHOLARSHIP_INFO_REQUESTED",
            entity_type="SCHOLARSHIP",
            entity_id=scholarship.id,
            user_id=admin_user.id,
            details=f"Requested info for '{scholarship.scholarship_name}': {payload.evidence_description}",
        )
        self.db.commit()
        return ScholarshipResponse.model_validate(self.scholarship_repo.get_by_id(scholarship.id))

    def list_audit_logs(self, limit: int = 100) -> List[AuditLogResponse]:
        logs = self.audit_repo.list_recent(limit=limit)
        return [
            AuditLogResponse(
                id=log.id,
                user_id=log.user_id,
                user_email=log.user.email if log.user else None,
                action=log.action,
                entity_type=log.entity_type,
                entity_id=log.entity_id,
                details=log.details,
                timestamp=log.timestamp,
            )
            for log in logs
        ]

    @staticmethod
    def _parse_list(raw: str | None) -> List[str]:
        if not raw:
            return []
        try:
            data = json.loads(raw)
            return [str(x) for x in data] if isinstance(data, list) else []
        except (json.JSONDecodeError, TypeError):
            return []

    def list_criteria(self) -> List[Dict[str, Any]]:
        scholarships = list(
            self.db.scalars(
                select(Scholarship)
                .options(joinedload(Scholarship.provider), joinedload(Scholarship.criteria))
                .order_by(Scholarship.id.asc())
            )
            .unique()
            .all()
        )
        items: List[Dict[str, Any]] = []
        for s in scholarships:
            c = s.criteria
            items.append(
                {
                    "scholarship_id": s.id,
                    "scholarship_name": s.scholarship_name,
                    "provider_name": s.provider.provider_name if s.provider else "Unknown",
                    "verification_status": s.verification_status,
                    "education_levels": self._parse_list(c.education_levels_json if c else None) or [s.education_level],
                    "courses": self._parse_list(c.courses_json if c else None) or ([s.course] if s.course else []),
                    "min_cgpa": c.min_cgpa if c else None,
                    "max_family_income": c.max_family_income if c else None,
                    "allowed_states": self._parse_list(c.allowed_states_json if c else None),
                    "allowed_categories": self._parse_list(c.allowed_categories_json if c else None),
                    "mandatory_conditions": self._parse_list(c.mandatory_conditions_json if c else None),
                    "updated_at": c.updated_at.isoformat() if c else s.created_at.isoformat(),
                }
            )
        return items

    def upsert_criteria(self, scholarship_id: int, payload: Dict[str, Any], admin_user: User) -> Dict[str, Any]:
        sch = self.scholarship_repo.get_by_id(scholarship_id)
        if sch is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Scholarship not found.")

        c = self.db.scalar(
            select(ScholarshipCriteria).where(ScholarshipCriteria.scholarship_id == scholarship_id)
        )
        if c is None:
            c = ScholarshipCriteria(scholarship_id=scholarship_id)
            self.db.add(c)

        if "education_levels" in payload:
            c.education_levels_json = json.dumps(payload["education_levels"] or [])
        if "courses" in payload:
            c.courses_json = json.dumps(payload["courses"] or [])
        if "min_cgpa" in payload:
            c.min_cgpa = payload["min_cgpa"]
        if "max_family_income" in payload:
            c.max_family_income = payload["max_family_income"]
        if "allowed_states" in payload:
            c.allowed_states_json = json.dumps(payload["allowed_states"] or [])
        if "allowed_categories" in payload:
            c.allowed_categories_json = json.dumps(payload["allowed_categories"] or [])
        if "mandatory_conditions" in payload:
            c.mandatory_conditions_json = json.dumps(payload["mandatory_conditions"] or [])
        c.updated_at = utc_now()

        self.audit_repo.log(
            action="CRITERIA_UPDATED",
            entity_type="SCHOLARSHIP_CRITERIA",
            entity_id=scholarship_id,
            user_id=admin_user.id,
            details=f"Updated eligibility criteria for '{sch.scholarship_name}'",
        )
        self.db.commit()
        return self.list_criteria_item(scholarship_id)

    def list_criteria_item(self, scholarship_id: int) -> Dict[str, Any]:
        for item in self.list_criteria():
            if item["scholarship_id"] == scholarship_id:
                return item
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Scholarship not found.")

    def list_documents_overview(self) -> Dict[str, Any]:
        scholarships = list(
            self.db.scalars(
                select(Scholarship)
                .options(joinedload(Scholarship.provider), joinedload(Scholarship.sources))
                .order_by(Scholarship.id.asc())
            )
            .unique()
            .all()
        )
        sources = list(
            self.db.scalars(
                select(ScholarshipSource)
                .options(joinedload(ScholarshipSource.scholarship))
                .order_by(ScholarshipSource.retrieved_at.desc())
            ).all()
        )
        student_docs = list(
            self.db.scalars(
                select(StudentDocument)
                .options(joinedload(StudentDocument.user))
                .order_by(StudentDocument.uploaded_at.desc())
                .limit(100)
            ).all()
        )

        return {
            "scholarship_documents": [
                {
                    "scholarship_id": sch.id,
                    "scholarship_name": sch.scholarship_name,
                    "provider_name": sch.provider.provider_name if sch.provider else "Verified Provider",
                    "official_source_url": sch.official_source_url or sch.source_url,
                    "verification_status": sch.verification_status,
                    "required_documents": self._parse_list(sch.required_documents_json),
                    "source_count": len(sch.sources),
                    "last_verified_at": sch.last_verified_at.isoformat() if sch.last_verified_at else None,
                }
                for sch in scholarships
            ],
            "scholarship_sources": [
                {
                    "id": src.id,
                    "scholarship_id": src.scholarship_id,
                    "scholarship_name": src.scholarship.scholarship_name if src.scholarship else "Unknown",
                    "source_url": src.source_url,
                    "source_type": src.source_type,
                    "is_verified": src.is_verified,
                    "retrieved_at": src.retrieved_at.isoformat(),
                    "last_verified_at": src.last_verified_at.isoformat() if src.last_verified_at else None,
                    "required_documents": self._parse_list(
                        src.scholarship.required_documents_json if src.scholarship else None
                    ),
                }
                for src in sources
            ],
            "student_documents": [
                {
                    "id": d.id,
                    "user_id": d.user_id,
                    "student_name": d.user.full_name if d.user else "Student",
                    "student_email": d.user.email if d.user else "",
                    "document_type": d.document_type,
                    "original_filename": d.original_filename,
                    "mime_type": d.mime_type,
                    "status": d.status,
                    "user_confirmed": d.user_confirmed,
                    "is_password_protected": bool(d.preview_password_hash)
                    or is_pdf_file_encrypted(d.user_id, d.stored_filename),
                    "file_size": d.file_size,
                    "uploaded_at": d.uploaded_at.isoformat(),
                }
                for d in student_docs
            ],
        }

    def update_scholarship_documents(
        self,
        scholarship_id: int,
        payload: Dict[str, Any],
        admin_user: User,
    ) -> Dict[str, Any]:
        sch = self.scholarship_repo.get_by_id(scholarship_id)
        if sch is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Scholarship not found.")

        req_docs = payload.get("required_documents")
        if isinstance(req_docs, list):
            cleaned_docs = [str(x).strip() for x in req_docs if str(x).strip()]
            sch.required_documents_json = json.dumps(cleaned_docs)

        new_url = (payload.get("official_source_url") or "").strip()
        if new_url:
            sch.official_source_url = new_url
            sch.source_url = new_url

        guideline_text = (payload.get("guideline_text") or "").strip()
        if new_url or guideline_text:
            url_val = new_url or sch.official_source_url or "https://scholarships.gov.in"
            src = ScholarshipSource(
                scholarship_id=sch.id,
                source_url=url_val,
                source_title=sch.scholarship_name,
                source_type=payload.get("source_type") or "PORTAL",
                retrieved_at=utc_now(),
                last_verified_at=utc_now(),
                is_verified=True,
                raw_excerpt=(guideline_text or sch.description)[:1000],
                content_hash=hashlib.sha256(f"{sch.id}|{url_val}|{guideline_text}".encode("utf-8")).hexdigest(),
            )
            self.db.add(src)
            if sch.admin_approved:
                try:
                    ScholarshipVectorStore().index_scholarship(sch, extra_guideline_text=guideline_text)
                except Exception:
                    pass

        self.audit_repo.log(
            action="SCHOLARSHIP_DOCS_UPDATED",
            entity_type="SCHOLARSHIP",
            entity_id=sch.id,
            user_id=admin_user.id,
            details=f"Updated required documents/source for '{sch.scholarship_name}'",
        )
        self.db.commit()
        return self.list_documents_overview()

    def update_student_document_status(
        self, document_id: int, status_val: str, admin_user: User
    ) -> Dict[str, Any]:
        doc = self.db.scalar(select(StudentDocument).where(StudentDocument.id == document_id))
        if doc is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Student document not found.")
        allowed = {"Uploaded", "Needs review", "Extraction completed", "Processing"}
        if status_val not in allowed:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Invalid status. Allowed: {', '.join(allowed)}",
            )
        doc.status = status_val
        if status_val == "Extraction completed":
            doc.needs_confirmation = False
            doc.user_confirmed = True
        doc.updated_at = utc_now()
        self.audit_repo.log(
            action="ADMIN_REVIEWED_DOCUMENT",
            entity_type="STUDENT_DOCUMENT",
            entity_id=doc.id,
            user_id=admin_user.id,
            details=f"Admin set document #{doc.id} status to {status_val}",
        )
        self.db.commit()
        return {"id": doc.id, "status": doc.status, "user_confirmed": doc.user_confirmed}

    def get_student_document_preview(
        self,
        document_id: int,
        admin_user: User,
        provided_password: Optional[str] = None,
    ) -> tuple[str, str, str]:
        doc = self.db.scalar(select(StudentDocument).where(StudentDocument.id == document_id))
        if doc is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Student document not found.")
        file_path = resolve_private_upload_path(doc.user_id, doc.stored_filename)
        if file_path is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Document file is missing from storage.",
            )
        clean_pw = provided_password.strip() if provided_password and provided_password.strip() else None
        if doc.preview_password_hash:
            if not clean_pw:
                raise HTTPException(
                    status_code=status.HTTP_423_LOCKED,
                    detail="This document is password-protected. Enter the student's document password to preview it.",
                )
            if not verify_password(clean_pw, doc.preview_password_hash):
                raise HTTPException(
                    status_code=status.HTTP_423_LOCKED,
                    detail="Incorrect document password. Please verify and try again.",
                )
        self.audit_repo.log(
            action="ADMIN_PREVIEWED_DOCUMENT",
            entity_type="STUDENT_DOCUMENT",
            entity_id=document_id,
            user_id=admin_user.id,
            details=f"Admin previewed student document #{document_id} ({doc.original_filename})",
        )
        self.db.commit()
        return str(file_path), doc.mime_type or "application/octet-stream", doc.original_filename

    def delete_student_document(self, document_id: int, admin_user: User) -> Dict[str, Any]:
        doc = self.db.scalar(select(StudentDocument).where(StudentDocument.id == document_id))
        if doc is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Student document not found.")
        delete_private_upload(doc.user_id, doc.stored_filename)
        self.db.delete(doc)
        self.audit_repo.log(
            action="ADMIN_DELETED_DOCUMENT",
            entity_type="STUDENT_DOCUMENT",
            entity_id=document_id,
            user_id=admin_user.id,
            details=f"Admin deleted student document #{document_id}",
        )
        self.db.commit()
        return {"deleted": True, "document_id": document_id}

    def get_agent_monitoring(self, limit: int = 100) -> Dict[str, Any]:
        settings = get_settings()
        logs = list(
            self.db.scalars(
                select(AgentExecutionLog).order_by(AgentExecutionLog.created_at.desc()).limit(limit)
            ).all()
        )
        all_agents = [
            "OrchestrationAgent",
            "RequirementGatheringAgent",
            "StudentProfileAgent",
            "ScholarshipSearchAgent",
            "ScholarshipProcessingAgent",
            "EligibilityVerificationAgent",
            "RAGAgent",
            "DocumentAgent",
            "RecommendationAgent",
            "ApplicationDeadlineAgent",
        ]
        summary_map: Dict[str, Dict[str, int]] = {
            name: {"completed": 0, "failed": 0, "total_ms": 0} for name in all_agents
        }
        for row in logs:
            bucket = summary_map.setdefault(row.agent_name, {"completed": 0, "failed": 0, "total_ms": 0})
            if row.status == "failed":
                bucket["failed"] += 1
            else:
                bucket["completed"] += 1
            bucket["total_ms"] += int(row.duration_ms or 0)

        daily_limit = settings.RATE_LIMIT_REQUESTS_PER_MINUTE * 10
        summary = [
            {
                "agent_name": name,
                "runs": vals["completed"] + vals["failed"],
                "completed": vals["completed"],
                "failed": vals["failed"],
                "avg_ms": round(vals["total_ms"] / max(1, vals["completed"] + vals["failed"]))
                if (vals["completed"] + vals["failed"]) > 0
                else 0,
                "usage_limit": daily_limit,
                "utilization_pct": min(
                    100, round(((vals["completed"] + vals["failed"]) / max(1, daily_limit)) * 100, 1)
                ),
            }
            for name, vals in sorted(
                summary_map.items(), key=lambda kv: kv[1]["completed"] + kv[1]["failed"], reverse=True
            )
        ]

        return {
            "total_runs": len(logs),
            "limits": {
                "max_steps_per_request": settings.AGENT_MAX_STEPS,
                "max_retries": settings.AGENT_MAX_RETRIES,
                "rate_limit_rpm": settings.RATE_LIMIT_REQUESTS_PER_MINUTE,
                "daily_soft_limit": daily_limit,
                "gemini_configured": settings.gemini_configured,
                "tavily_configured": settings.tavily_configured,
            },
            "summary": summary,
            "logs": [
                {
                    "id": l.id,
                    "trace_id": l.trace_id,
                    "agent_name": l.agent_name,
                    "step_label": l.step_label,
                    "status": l.status,
                    "duration_ms": l.duration_ms,
                    "summary": l.summary,
                    "error_message": l.error_message,
                    "created_at": l.created_at.isoformat(),
                }
                for l in logs
            ],
        }

    def get_api_keys_usage(self) -> Dict[str, Any]:
        settings = get_settings()

        def _mask(val: str) -> str:
            cleaned = (val or "").strip()
            if not cleaned:
                return "Not Configured"
            if len(cleaned) <= 6:
                return "Configured (***)"
            return f"Configured (***{cleaned[-4:]})"

        total_agent_runs = self.db.scalar(select(func.count(AgentExecutionLog.id))) or 0
        rag_runs = (
            self.db.scalar(
                select(func.count(AgentExecutionLog.id)).where(AgentExecutionLog.agent_name == "RAGAgent")
            )
            or 0
        )
        tavily_sources = (
            self.db.scalar(
                select(func.count(ScholarshipSource.id)).where(ScholarshipSource.source_type == "TAVILY")
            )
            or 0
        )
        search_runs = (
            self.db.scalar(
                select(func.count(AgentExecutionLog.id)).where(
                    AgentExecutionLog.agent_name == "ScholarshipSearchAgent"
                )
            )
            or 0
        )
        otp_total = self.db.scalar(select(func.count(OtpVerification.id))) or 0
        docs_total = self.db.scalar(select(func.count(StudentDocument.id))) or 0

        categories = [
            {
                "category": "AI & LLM",
                "keys": [
                    {
                        "key_name": "GEMINI_API_KEY",
                        "status": "Active" if settings.gemini_configured else "Not Set",
                        "masked_value": _mask(settings.GEMINI_API_KEY),
                        "model": settings.GEMINI_MODEL,
                        "used": int(total_agent_runs) if settings.gemini_configured else 0,
                        "limit": 1500,
                        "limit_unit": "requests / day (free tier)",
                    },
                    {
                        "key_name": "GEMINI_EMBEDDING_MODEL",
                        "status": "Active" if settings.gemini_configured else "Local Vector Fallback",
                        "masked_value": settings.GEMINI_EMBEDDING_MODEL,
                        "model": settings.GEMINI_EMBEDDING_MODEL,
                        "used": int(rag_runs),
                        "limit": 1500,
                        "limit_unit": "embed calls / day",
                    },
                ],
            },
            {
                "category": "Web Search",
                "keys": [
                    {
                        "key_name": "TAVILY_API_KEY",
                        "status": "Active" if settings.tavily_configured else "Not Set",
                        "masked_value": _mask(settings.TAVILY_API_KEY),
                        "model": "Tavily Advanced Search",
                        "used": int(tavily_sources) if settings.tavily_configured else int(search_runs),
                        "limit": 1000,
                        "limit_unit": "searches / month",
                    },
                ],
            },
            {
                "category": "Email & OTP",
                "keys": [
                    {
                        "key_name": "SMTP_PASSWORD / SMTP_USER",
                        "status": "Active" if settings.smtp_configured else "Not Set",
                        "masked_value": f"{settings.SMTP_USER or 'Not set'} ({_mask(settings.SMTP_PASSWORD)})",
                        "model": f"{settings.SMTP_HOST}:{settings.SMTP_PORT}",
                        "used": int(otp_total),
                        "limit": 500,
                        "limit_unit": f"emails / day (max {settings.OTP_MAX_ATTEMPTS} tries, {settings.OTP_EXPIRE_MINUTES}m TTL)",
                    },
                ],
            },
            {
                "category": "Authentication & Rate Limits",
                "keys": [
                    {
                        "key_name": "JWT_SECRET_KEY",
                        "status": "Active",
                        "masked_value": _mask(settings.JWT_SECRET_KEY),
                        "model": settings.JWT_ALGORITHM,
                        "used": int(self.db.scalar(select(func.count(User.id))) or 0),
                        "limit": settings.RATE_LIMIT_REQUESTS_PER_MINUTE,
                        "limit_unit": f"API req / min ({settings.ACCESS_TOKEN_EXPIRE_MINUTES}m token TTL)",
                    },
                ],
            },
            {
                "category": "Document OCR & Storage",
                "keys": [
                    {
                        "key_name": "TESSERACT_CMD & Storage",
                        "status": f"{get_pdf_engine_name()} Active" + (" + Tesseract" if settings.TESSERACT_CMD else ""),
                        "masked_value": settings.TESSERACT_CMD or f"{get_pdf_engine_name()} PDF extraction",
                        "model": f"Max {settings.MAX_UPLOAD_SIZE_MB} MB / file",
                        "used": int(docs_total),
                        "limit": settings.MAX_UPLOAD_SIZE_MB,
                        "limit_unit": "MB max file size",
                    },
                ],
            },
        ]

        return {
            "generated_at": utc_now().isoformat(),
            "categories": categories,
            "summary_chart": [
                {"label": "AI / Agent Calls", "value": int(total_agent_runs)},
                {"label": "RAG Lookups", "value": int(rag_runs)},
                {"label": "Search Runs", "value": int(search_runs)},
                {"label": "OTP Emails", "value": int(otp_total)},
                {"label": "Uploaded Docs", "value": int(docs_total)},
            ],
        }

    def get_reports_analytics(self) -> Dict[str, Any]:
        students = self.user_repo.list_students()
        scholarships = self.scholarship_repo.list_all_admin()
        apps = list(self.db.scalars(select(Application)).all())
        today = date.today()

        by_education_level: Dict[str, int] = {}
        by_type: Dict[str, int] = {}
        active_count = 0
        expired_count = 0

        for s in scholarships:
            by_education_level[s.education_level] = by_education_level.get(s.education_level, 0) + 1
            stype = s.scholarship_type or "General"
            by_type[stype] = by_type.get(stype, 0) + 1
            if s.is_expired or (s.application_deadline and s.application_deadline < today):
                expired_count += 1
            else:
                active_count += 1

        profile_buckets = {"0%": 0, "1-49%": 0, "50-99%": 0, "100%": 0}
        for st in students:
            pct = st.profile.profile_completion if st.profile else 0
            if pct == 0:
                profile_buckets["0%"] += 1
            elif pct < 50:
                profile_buckets["1-49%"] += 1
            elif pct < 100:
                profile_buckets["50-99%"] += 1
            else:
                profile_buckets["100%"] += 1

        apps_by_status: Dict[str, int] = {}
        for a in apps:
            apps_by_status[a.status] = apps_by_status.get(a.status, 0) + 1

        return {
            "generated_at": utc_now().isoformat(),
            "totals": {
                "students": len(students),
                "scholarships": len(scholarships),
                "active_scholarships": active_count,
                "expired_scholarships": expired_count,
                "applications": len(apps),
            },
            "scholarships_by_education_level": by_education_level,
            "scholarships_by_type": by_type,
            "student_profile_completion": profile_buckets,
            "applications_by_status": apps_by_status,
        }
