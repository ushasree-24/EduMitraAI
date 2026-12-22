from typing import Any, Dict, List, Optional
from fastapi import APIRouter, Body, Depends, Header, HTTPException, Query, status
from fastapi.responses import FileResponse, Response
from sqlalchemy.orm import Session

from app.database import get_db
from app.middleware.auth import require_admin
from app.models.user import User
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
from app.services.admin_service import AdminService

router = APIRouter(prefix="/api/admin", tags=["Administration"])


@router.get("/dashboard", response_model=AdminDashboardResponse)
def get_admin_dashboard(
    admin_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    return AdminService(db).get_dashboard()


@router.get("/students", response_model=List[AdminStudentResponse])
def list_students(
    admin_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    return AdminService(db).list_students()


@router.get("/students/{student_id}/photo")
def get_student_photo_admin(
    student_id: int,
    admin_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    path, media_type, filename = AdminService(db).get_student_profile_photo(student_id)
    return FileResponse(
        path=path,
        media_type=media_type,
        filename=filename,
        content_disposition_type="inline",
    )


@router.patch("/students/{student_id}/toggle-active", response_model=AdminStudentResponse)
def toggle_student_active(
    student_id: int,
    admin_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    return AdminService(db).toggle_student_active(student_id, admin_user)


@router.get("/providers", response_model=List[ProviderResponse])
def list_providers(
    admin_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    return AdminService(db).list_providers()


@router.post("/providers", response_model=ProviderResponse, status_code=status.HTTP_201_CREATED)
def create_provider(
    payload: ProviderCreate,
    admin_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    return AdminService(db).create_provider(payload, admin_user)


@router.get("/providers/{provider_id}", response_model=ProviderResponse)
def get_provider(
    provider_id: int,
    admin_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    return AdminService(db).get_provider(provider_id)


@router.post("/providers/{provider_id}/verify", response_model=ProviderResponse)
def verify_provider(
    provider_id: int,
    payload: ProviderVerifyRequest,
    admin_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    return AdminService(db).verify_provider(provider_id, payload, admin_user)


@router.get("/scholarships", response_model=List[ScholarshipResponse])
def list_all_scholarships_admin(
    admin_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    return AdminService(db).list_scholarships()


@router.post("/scholarships", response_model=ScholarshipResponse, status_code=status.HTTP_201_CREATED)
def create_scholarship(
    payload: ScholarshipCreate,
    admin_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    return AdminService(db).create_scholarship(payload, admin_user)


@router.put("/scholarships/{scholarship_id}", response_model=ScholarshipResponse)
def update_scholarship(
    scholarship_id: int,
    payload: ScholarshipUpdate,
    admin_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    return AdminService(db).update_scholarship(scholarship_id, payload, admin_user)


@router.delete("/scholarships/{scholarship_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_scholarship(
    scholarship_id: int,
    admin_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    AdminService(db).delete_scholarship(scholarship_id, admin_user)


@router.post("/scholarships/{scholarship_id}/approve", response_model=ScholarshipResponse)
def approve_scholarship(
    scholarship_id: int,
    payload: ScholarshipVerificationAction,
    admin_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    return AdminService(db).approve_scholarship(scholarship_id, payload, admin_user)


@router.post("/scholarships/{scholarship_id}/reject", response_model=ScholarshipResponse)
def reject_scholarship(
    scholarship_id: int,
    payload: ScholarshipVerificationAction,
    admin_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    return AdminService(db).reject_scholarship(scholarship_id, payload, admin_user)


@router.post("/scholarships/{scholarship_id}/request-info", response_model=ScholarshipResponse)
def request_more_info(
    scholarship_id: int,
    payload: ScholarshipVerificationAction,
    admin_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    return AdminService(db).request_more_info(scholarship_id, payload, admin_user)


@router.get("/audit-logs", response_model=List[AuditLogResponse])
def list_audit_logs(
    limit: int = Query(100, ge=1, le=500),
    admin_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    return AdminService(db).list_audit_logs(limit=limit)


@router.get("/criteria")
def list_admin_criteria(
    admin_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    return AdminService(db).list_criteria()


@router.put("/criteria/{scholarship_id}")
def upsert_admin_criteria(
    scholarship_id: int,
    payload: Dict[str, Any] = Body(...),
    admin_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    return AdminService(db).upsert_criteria(scholarship_id, payload, admin_user)


@router.get("/documents")
def list_admin_documents(
    admin_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    return AdminService(db).list_documents_overview()


@router.put("/documents/scholarship/{scholarship_id}")
def update_admin_scholarship_documents(
    scholarship_id: int,
    payload: Dict[str, Any] = Body(...),
    admin_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    return AdminService(db).update_scholarship_documents(scholarship_id, payload, admin_user)


@router.patch("/documents/student/{document_id}")
def update_admin_student_document(
    document_id: int,
    payload: Dict[str, Any] = Body(...),
    admin_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    return AdminService(db).update_student_document_status(
        document_id, str(payload.get("status") or ""), admin_user
    )


@router.get("/documents/student/{document_id}/preview")
def preview_admin_student_document(
    document_id: int,
    x_pdf_password: Optional[str] = Header(None, alias="X-PDF-Password"),
    admin_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    from pathlib import Path
    from app.document_processing.ocr_processor import decrypt_pdf_for_preview

    path, media_type, filename = AdminService(db).get_student_document_preview(
        document_id,
        admin_user,
        provided_password=x_pdf_password,
    )
    unlocked_bytes, lock_err = decrypt_pdf_for_preview(
        Path(path),
        pdf_password=x_pdf_password.strip() if x_pdf_password and x_pdf_password.strip() else None,
    )
    if lock_err is not None:
        raise HTTPException(status_code=status.HTTP_423_LOCKED, detail=lock_err)
    if unlocked_bytes is not None:
        return Response(
            content=unlocked_bytes,
            media_type="application/pdf",
            headers={"Content-Disposition": f'inline; filename="{filename}"'},
        )
    return FileResponse(
        path=path,
        media_type=media_type,
        filename=filename,
        content_disposition_type="inline",
    )


@router.delete("/documents/student/{document_id}")
def delete_admin_student_document(
    document_id: int,
    admin_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    return AdminService(db).delete_student_document(document_id, admin_user)


@router.get("/agent-logs")
def get_admin_agent_monitoring(
    limit: int = Query(100, ge=1, le=300),
    admin_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    return AdminService(db).get_agent_monitoring(limit=limit)


@router.get("/api-keys")
def get_admin_api_keys_usage(
    admin_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    return AdminService(db).get_api_keys_usage()


@router.get("/reports")
def get_admin_reports(
    admin_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    return AdminService(db).get_reports_analytics()
