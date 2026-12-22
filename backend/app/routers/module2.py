import asyncio
import json
import queue
import threading
from typing import Any, Dict, List, Optional
from fastapi import APIRouter, Depends, File, Form, Header, HTTPException, UploadFile, status
from fastapi.responses import FileResponse, Response, StreamingResponse
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload, sessionmaker

from app.agents.application_agent import ApplicationDeadlineAgent
from app.agents.document_agent import DocumentAgent
from app.agents.eligibility_agent import EligibilityVerificationAgent
from app.agents.orchestration_agent import OrchestrationAgent
from app.agents.recommendation_agent import RecommendationAgent
from app.agents.student_profile_agent import StudentProfileAgent
from app.core.constants import NotificationType, TrackerStatus, UserRole
from app.core.sanitizer import sanitize_text
from app.core.security import hash_password, utc_now, verify_password
from app.database import get_db
from app.document_processing.ocr_processor import (
    OCR_DISCLAIMER,
    decrypt_pdf_for_preview,
    delete_private_upload,
    is_pdf_file_encrypted,
    process_document_bytes,
    resolve_private_upload_path,
    save_private_upload,
    validate_upload_file,
)
from app.middleware.auth import require_student
from app.models.application import Application
from app.models.chat import ChatMessage, ChatSession
from app.models.notification import Notification
from app.models.scholarship import Scholarship
from app.models.student_document import StudentDocument
from app.models.student_profile import StudentProfile
from app.models.user import User
from app.notifications.deadline_service import generate_deadline_notifications
from app.repositories.audit_repo import AuditRepository
from app.schemas.module2 import (
    AgentChatRequest,
    AgentChatResponse,
    ApplicationCreateRequest,
    ApplicationResponse,
    ApplicationUpdateRequest,
    ChatMessageResponse,
    ChatSessionResponse,
    DocumentConfirmRequest,
    EligibilityCheckRequest,
    NotificationResponse,
    ProfileConfirmRequest,
    StudentDocumentResponse,
)
from app.schemas.student import StudentDashboardResponse, StudentProfileResponse, StudentProfileUpdate
from app.services.student_service import StudentService
from app.utils.profile_utils import compute_profile_completion

router = APIRouter(prefix="/api", tags=["Module 2 Student & Agent APIs"])


@router.get("/dashboard", response_model=StudentDashboardResponse)
def get_dashboard_alias(
    current_user: User = Depends(require_student),
    db: Session = Depends(get_db),
):
    return StudentService(db).get_dashboard(current_user)


@router.get("/profile", response_model=StudentProfileResponse)
def get_profile_alias(
    current_user: User = Depends(require_student),
    db: Session = Depends(get_db),
):
    return StudentService(db).get_profile(current_user)


@router.patch("/profile", response_model=StudentProfileResponse)
def patch_profile_alias(
    payload: StudentProfileUpdate,
    current_user: User = Depends(require_student),
    db: Session = Depends(get_db),
):
    return StudentService(db).update_profile(current_user, payload)


@router.post("/profile/photo", response_model=StudentProfileResponse)
async def upload_profile_photo(
    file: UploadFile = File(...),
    current_user: User = Depends(require_student),
    db: Session = Depends(get_db),
):
    data = await file.read()
    return StudentService(db).upload_profile_photo(
        current_user,
        file.filename or "photo.jpg",
        file.content_type,
        data,
    )


@router.get("/profile/photo")
def get_own_profile_photo(
    current_user: User = Depends(require_student),
    db: Session = Depends(get_db),
):
    path, media_type, filename = StudentService(db).get_profile_photo_file(current_user.id)
    return FileResponse(
        path=path,
        media_type=media_type,
        filename=filename,
        content_disposition_type="inline",
    )


@router.delete("/profile/photo", response_model=StudentProfileResponse)
def delete_own_profile_photo(
    current_user: User = Depends(require_student),
    db: Session = Depends(get_db),
):
    return StudentService(db).delete_profile_photo(current_user)


def _get_or_create_chat_session(db: Session, user_id: int, session_id: Optional[int], first_msg: str) -> ChatSession:
    if session_id is not None:
        session = db.scalar(
            select(ChatSession).where(ChatSession.id == session_id, ChatSession.user_id == user_id)
        )
        if session is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Chat session not found.")
        return session

    title = sanitize_text(first_msg, max_length=60) or "Scholarship Discovery Session"
    session = ChatSession(user_id=user_id, title=title)
    db.add(session)
    db.flush()
    return session


@router.post("/agents/chat")
async def chat_with_agents(
    payload: AgentChatRequest,
    current_user: User = Depends(require_student),
    db: Session = Depends(get_db),
):
    session = _get_or_create_chat_session(db, current_user.id, payload.session_id, payload.message)
    history_rows = list(
        db.scalars(
            select(ChatMessage)
            .where(ChatMessage.session_id == session.id, ChatMessage.user_id == current_user.id)
            .order_by(ChatMessage.created_at.asc())
        ).all()
    )
    history = [{"role": m.role, "content": m.content} for m in history_rows[-10:]]

    user_msg = ChatMessage(
        session_id=session.id,
        user_id=current_user.id,
        role="user",
        content=sanitize_text(payload.message, max_length=2000),
    )
    db.add(user_msg)
    db.commit()

    if payload.stream:
        event_queue: "queue.Queue[Dict[str, Any]]" = queue.Queue()
        user_id = current_user.id
        sess_id = session.id
        WorkerSession = sessionmaker(
            autocommit=False, autoflush=False, bind=db.get_bind(), future=True
        )

        def _worker():
            worker_db = WorkerSession()
            try:
                def _cb(ev: Dict[str, Any]):
                    event_queue.put({"type": "step", "data": ev})

                orchestrator = OrchestrationAgent(worker_db, event_cb=_cb)
                state = orchestrator.execute(
                    user_id=user_id,
                    session_id=sess_id,
                    query=payload.message,
                    history=history,
                    target_scholarship_id=payload.target_scholarship_id,
                    include_web_search=payload.include_web_search,
                )
                response_payload = AgentChatResponse(
                    session_id=sess_id,
                    trace_id=state.get("trace_id", ""),
                    intent=state.get("intent", "discover"),
                    reply=state.get("final_response", ""),
                    execution_events=state.get("execution_events") or [],
                    scholarships=state.get("candidate_scholarships") or [],
                    eligibility_results=state.get("eligibility_results") or [],
                    recommendations=state.get("recommendations") or [],
                    rag_sources=state.get("rag_sources") or [],
                    document_checklist=state.get("document_checklist"),
                    application_guidance=state.get("application_guidance"),
                    proposed_profile_updates=state.get("proposed_profile_updates") or {},
                    follow_up_questions=state.get("follow_up_questions") or [],
                    blocked_capabilities=state.get("blocked_capabilities") or [],
                )
                meta = response_payload.model_dump(mode="json")
                meta.pop("reply", None)
                assistant_msg = ChatMessage(
                    session_id=sess_id,
                    user_id=user_id,
                    role="assistant",
                    content=response_payload.reply,
                    intent=response_payload.intent,
                    metadata_json=json.dumps(meta),
                )
                worker_db.add(assistant_msg)
                sess_row = worker_db.scalar(select(ChatSession).where(ChatSession.id == sess_id))
                if sess_row is not None:
                    sess_row.updated_at = utc_now()
                worker_db.commit()
                event_queue.put({"type": "result", "data": response_payload.model_dump(mode="json")})
            except Exception as exc:
                worker_db.rollback()
                event_queue.put({"type": "error", "data": {"detail": str(exc)}})
            finally:
                worker_db.close()
                event_queue.put({"type": "done", "data": {}})

        threading.Thread(target=_worker, daemon=True).start()

        async def _sse_generator():
            while True:
                try:
                    item = event_queue.get_nowait()
                except queue.Empty:
                    await asyncio.sleep(0.03)
                    continue
                ev_type = item["type"]
                yield f"event: {ev_type}\ndata: {json.dumps(item['data'])}\n\n"
                if ev_type == "done":
                    break

        return StreamingResponse(_sse_generator(), media_type="text/event-stream")

    orchestrator = OrchestrationAgent(db)
    state = orchestrator.execute(
        user_id=current_user.id,
        session_id=session.id,
        query=payload.message,
        history=history,
        target_scholarship_id=payload.target_scholarship_id,
        include_web_search=payload.include_web_search,
    )
    response_payload = AgentChatResponse(
        session_id=session.id,
        trace_id=state.get("trace_id", ""),
        intent=state.get("intent", "discover"),
        reply=state.get("final_response", ""),
        execution_events=state.get("execution_events") or [],
        scholarships=state.get("candidate_scholarships") or [],
        eligibility_results=state.get("eligibility_results") or [],
        recommendations=state.get("recommendations") or [],
        rag_sources=state.get("rag_sources") or [],
        document_checklist=state.get("document_checklist"),
        application_guidance=state.get("application_guidance"),
        proposed_profile_updates=state.get("proposed_profile_updates") or {},
        follow_up_questions=state.get("follow_up_questions") or [],
        blocked_capabilities=state.get("blocked_capabilities") or [],
    )
    meta = response_payload.model_dump(mode="json")
    meta.pop("reply", None)
    assistant_msg = ChatMessage(
        session_id=session.id,
        user_id=current_user.id,
        role="assistant",
        content=response_payload.reply,
        intent=response_payload.intent,
        metadata_json=json.dumps(meta),
    )
    db.add(assistant_msg)
    session.updated_at = utc_now()
    db.commit()
    return response_payload


@router.post("/agents/profile-confirm")
def confirm_agent_profile_updates(
    payload: ProfileConfirmRequest,
    current_user: User = Depends(require_student),
    db: Session = Depends(get_db),
):
    agent = StudentProfileAgent(db)
    try:
        result = agent.apply_confirmed_updates(
            user_id=current_user.id,
            updates=payload.updates,
            confirmed=payload.confirmed,
        )
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc))

    AuditRepository(db).log(
        action="AI_PROFILE_CONFIRMED",
        entity_type="STUDENT_PROFILE",
        entity_id=current_user.id,
        user_id=current_user.id,
        details=f"Confirmed profile fields: {', '.join(result['applied'].keys())}",
    )
    db.commit()
    return result


@router.get("/chat/history", response_model=List[ChatSessionResponse])
def get_chat_history(
    current_user: User = Depends(require_student),
    db: Session = Depends(get_db),
):
    sessions = list(
        db.scalars(
            select(ChatSession)
            .options(joinedload(ChatSession.messages))
            .where(ChatSession.user_id == current_user.id)
            .order_by(ChatSession.updated_at.desc())
        )
        .unique()
        .all()
    )
    out: List[ChatSessionResponse] = []
    for sess in sessions:
        msgs: List[ChatMessageResponse] = []
        for m in sess.messages:
            meta = {}
            if m.metadata_json:
                try:
                    meta = json.loads(m.metadata_json)
                except (json.JSONDecodeError, TypeError):
                    meta = {}
            msgs.append(
                ChatMessageResponse(
                    id=m.id,
                    session_id=m.session_id,
                    role=m.role,
                    content=m.content,
                    intent=m.intent,
                    metadata=meta,
                    created_at=m.created_at,
                )
            )
        out.append(
            ChatSessionResponse(
                id=sess.id,
                title=sess.title,
                created_at=sess.created_at,
                updated_at=sess.updated_at,
                messages=msgs,
            )
        )
    return out


@router.post("/eligibility/check")
def check_eligibility(
    payload: EligibilityCheckRequest,
    current_user: User = Depends(require_student),
    db: Session = Depends(get_db),
):
    ids = [payload.scholarship_id] if payload.scholarship_id is not None else None
    if payload.scholarship_id is not None:
        sch = db.scalar(select(Scholarship).where(Scholarship.id == payload.scholarship_id))
        if sch is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Scholarship not found.")

    agent = EligibilityVerificationAgent(db)
    results = agent.evaluate_for_student(
        user_id=current_user.id,
        scholarship_ids=ids,
        use_llm_explanation=payload.use_llm_explanation,
    )
    db.commit()
    return {"results": results, "total": len(results)}


@router.get("/recommendations")
def get_recommendations(
    current_user: User = Depends(require_student),
    db: Session = Depends(get_db),
):
    agent = RecommendationAgent(db)
    items = agent.generate_for_student(current_user.id)
    db.commit()
    return {
        "items": items,
        "total": len(items),
        "scoring_note": "Match scores reflect how well each scholarship fits your profile, deadlines, and ready documents (not award probability).",
    }


def _to_doc_response(doc: StudentDocument) -> StudentDocumentResponse:
    fields = {}
    comp = {}
    if doc.extracted_fields_json:
        try:
            fields = json.loads(doc.extracted_fields_json)
        except (json.JSONDecodeError, TypeError):
            fields = {}
    if doc.comparison_json:
        try:
            comp = json.loads(doc.comparison_json)
        except (json.JSONDecodeError, TypeError):
            comp = {}
    return StudentDocumentResponse(
        id=doc.id,
        document_type=doc.document_type,
        original_filename=doc.original_filename,
        mime_type=doc.mime_type,
        file_size=doc.file_size,
        status=doc.status,
        extracted_fields=fields,
        comparison=comp,
        needs_confirmation=doc.needs_confirmation,
        user_confirmed=doc.user_confirmed,
        is_password_protected=bool(doc.preview_password_hash) or is_pdf_file_encrypted(doc.user_id, doc.stored_filename),
        ocr_disclaimer=doc.ocr_disclaimer,
        uploaded_at=doc.uploaded_at,
        updated_at=doc.updated_at,
    )


@router.post("/documents/upload", response_model=StudentDocumentResponse, status_code=status.HTTP_201_CREATED)
async def upload_document(
    file: UploadFile = File(...),
    document_type: Optional[str] = Form(None),
    pdf_password: Optional[str] = Form(None),
    confirm_pdf_password: Optional[str] = Form(None),
    current_user: User = Depends(require_student),
    db: Session = Depends(get_db),
):
    data = await file.read()
    try:
        ext, mime = validate_upload_file(file.filename or "", file.content_type, data)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc))

    clean_pw = pdf_password.strip() if pdf_password and pdf_password.strip() else None
    clean_confirm = (
        confirm_pdf_password.strip()
        if confirm_pdf_password is not None and confirm_pdf_password.strip()
        else None
    )
    if clean_pw and confirm_pdf_password is not None and clean_pw != clean_confirm:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Document password and confirm password do not match.",
        )

    profile = db.scalar(select(StudentProfile).where(StudentProfile.user_id == current_user.id))
    try:
        ocr_res = process_document_bytes(
            data,
            ext,
            provided_type=document_type,
            profile=profile,
            pdf_password=clean_pw,
        )
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc))

    stored_name, _path, file_hash = save_private_upload(current_user.id, ext, data)
    comp_payload = dict(ocr_res.comparison)
    if ocr_res.ocr_engine_note:
        comp_payload["engine_note"] = ocr_res.ocr_engine_note

    password_hash = hash_password(clean_pw) if clean_pw else None
    if password_hash and not ocr_res.is_encrypted_pdf:
        comp_payload["engine_note"] = (
            f"{comp_payload.get('engine_note', 'Processed')}. Document protected with upload password for preview."
        ).strip()

    doc = StudentDocument(
        user_id=current_user.id,
        document_type=ocr_res.detected_type,
        original_filename=sanitize_text(file.filename or "document", max_length=200),
        stored_filename=stored_name,
        mime_type=mime,
        file_size=len(data),
        file_hash=file_hash,
        status=ocr_res.status,
        extracted_text=ocr_res.extracted_text[:4000] if ocr_res.extracted_text else None,
        extracted_fields_json=json.dumps(ocr_res.extracted_fields),
        comparison_json=json.dumps(comp_payload),
        needs_confirmation=ocr_res.needs_confirmation,
        user_confirmed=False,
        preview_password_hash=password_hash,
        ocr_disclaimer=OCR_DISCLAIMER,
    )
    db.add(doc)
    db.flush()
    AuditRepository(db).log(
        action="DOCUMENT_UPLOADED",
        entity_type="STUDENT_DOCUMENT",
        entity_id=doc.id,
        user_id=current_user.id,
        details=f"Uploaded '{doc.document_type}' ({doc.status})",
    )
    db.commit()
    db.refresh(doc)
    return _to_doc_response(doc)


@router.get("/documents", response_model=List[StudentDocumentResponse])
def list_documents(
    current_user: User = Depends(require_student),
    db: Session = Depends(get_db),
):
    docs = list(
        db.scalars(
            select(StudentDocument)
            .where(StudentDocument.user_id == current_user.id)
            .order_by(StudentDocument.uploaded_at.desc())
        ).all()
    )
    return [_to_doc_response(d) for d in docs]


@router.get("/documents/{document_id}/preview")
def preview_student_document(
    document_id: int,
    x_pdf_password: Optional[str] = Header(None, alias="X-PDF-Password"),
    current_user: User = Depends(require_student),
    db: Session = Depends(get_db),
):
    doc = db.scalar(
        select(StudentDocument).where(
            StudentDocument.id == document_id,
            StudentDocument.user_id == current_user.id,
        )
    )
    if doc is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Document not found.")
    file_path = resolve_private_upload_path(current_user.id, doc.stored_filename)
    if file_path is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Document file is missing from storage.")

    provided_pw = x_pdf_password.strip() if x_pdf_password and x_pdf_password.strip() else None
    if doc.preview_password_hash:
        if not provided_pw:
            raise HTTPException(
                status_code=status.HTTP_423_LOCKED,
                detail="This document is password-protected. Enter the document password to preview it.",
            )
        if not verify_password(provided_pw, doc.preview_password_hash):
            raise HTTPException(
                status_code=status.HTTP_423_LOCKED,
                detail="Incorrect document password. Please check and try again.",
            )

    unlocked_bytes, lock_err = decrypt_pdf_for_preview(file_path, pdf_password=provided_pw)
    if lock_err is not None:
        raise HTTPException(status_code=status.HTTP_423_LOCKED, detail=lock_err)
    if unlocked_bytes is not None:
        return Response(
            content=unlocked_bytes,
            media_type="application/pdf",
            headers={"Content-Disposition": f'inline; filename="{doc.original_filename}"'},
        )
    return FileResponse(
        path=str(file_path),
        media_type=doc.mime_type or "application/octet-stream",
        filename=doc.original_filename,
        content_disposition_type="inline",
    )


@router.post("/documents/{document_id}/confirm", response_model=StudentDocumentResponse)
def confirm_document_extraction(
    document_id: int,
    payload: DocumentConfirmRequest,
    current_user: User = Depends(require_student),
    db: Session = Depends(get_db),
):
    doc = db.scalar(
        select(StudentDocument).where(
            StudentDocument.id == document_id,
            StudentDocument.user_id == current_user.id,
        )
    )
    if doc is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Document not found.")

    if payload.confirmed_fields:
        doc.extracted_fields_json = json.dumps(payload.confirmed_fields)
    doc.user_confirmed = True
    doc.needs_confirmation = False
    doc.status = "Extraction completed"
    doc.updated_at = utc_now()

    if payload.apply_to_profile and payload.confirmed_fields:
        profile = db.scalar(select(StudentProfile).where(StudentProfile.user_id == current_user.id))
        if profile is not None:
            for field in ("cgpa", "annual_family_income", "category", "state", "academic_year"):
                if field in payload.confirmed_fields and payload.confirmed_fields[field] is not None:
                    setattr(profile, field, payload.confirmed_fields[field])
            profile.profile_completion = compute_profile_completion(profile)
            profile.updated_at = utc_now()

    db.commit()
    db.refresh(doc)
    return _to_doc_response(doc)


@router.delete("/documents/{document_id}", status_code=status.HTTP_200_OK)
def delete_document(
    document_id: int,
    current_user: User = Depends(require_student),
    db: Session = Depends(get_db),
):
    doc = db.scalar(
        select(StudentDocument).where(
            StudentDocument.id == document_id,
            StudentDocument.user_id == current_user.id,
        )
    )
    if doc is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Document not found.")

    delete_private_upload(current_user.id, doc.stored_filename)
    db.delete(doc)
    AuditRepository(db).log(
        action="DOCUMENT_DELETED",
        entity_type="STUDENT_DOCUMENT",
        entity_id=document_id,
        user_id=current_user.id,
        details=f"Deleted uploaded document #{document_id}",
    )
    db.commit()
    return {"deleted": True, "document_id": document_id}


@router.get("/documents/checklist/{scholarship_id}")
def get_document_checklist(
    scholarship_id: int,
    current_user: User = Depends(require_student),
    db: Session = Depends(get_db),
):
    try:
        checklist = DocumentAgent(db).generate_checklist(current_user.id, scholarship_id)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc))
    db.commit()
    return checklist


def _to_app_response(app_row: Application) -> ApplicationResponse:
    guidance = []
    progress = []
    if app_row.guidance_steps_json:
        try:
            guidance = json.loads(app_row.guidance_steps_json)
        except (json.JSONDecodeError, TypeError):
            guidance = []
    if app_row.checklist_progress_json:
        try:
            progress = json.loads(app_row.checklist_progress_json)
        except (json.JSONDecodeError, TypeError):
            progress = []
    return ApplicationResponse(
        id=app_row.id,
        scholarship_id=app_row.scholarship_id,
        scholarship_name=app_row.scholarship.scholarship_name,
        provider_name=app_row.scholarship.provider.provider_name if app_row.scholarship.provider else "Verified Provider",
        application_deadline=app_row.scholarship.application_deadline,
        status=app_row.status,
        official_portal_url=app_row.official_portal_url,
        guidance_steps=guidance,
        checklist_progress=progress,
        notes=app_row.notes,
        admin_message=app_row.admin_message,
        admin_notified_at=app_row.admin_notified_at,
        applied_at=app_row.applied_at,
        created_at=app_row.created_at,
        updated_at=app_row.updated_at,
    )


def _record_student_approval_message(
    db: Session,
    app_row: Application,
    scholarship: Scholarship,
    current_user: User,
    raw_message: Optional[str],
    force_notify: bool = False,
) -> None:
    """Persist the student's scholarship approval message and notify admins."""
    if app_row.status != TrackerStatus.APPROVED.value:
        return

    cleaned = sanitize_text(raw_message or "", max_length=1000).strip() if raw_message is not None else ""
    if not cleaned:
        if app_row.admin_message and not force_notify:
            return
        cleaned = app_row.admin_message or f"I got scholarship regarding {scholarship.scholarship_name}."

    app_row.admin_message = cleaned
    app_row.admin_notified_at = utc_now()

    AuditRepository(db).log(
        action="STUDENT_SCHOLARSHIP_APPROVED",
        entity_type="APPLICATION",
        entity_id=app_row.id,
        user_id=current_user.id,
        details=f"{current_user.full_name} ({current_user.email}) reported approval for '{scholarship.scholarship_name}': {cleaned}",
    )

    admins = list(
        db.scalars(
            select(User).where(User.role == UserRole.ADMIN.value, User.is_active.is_(True))
        ).all()
    )
    for admin_user in admins:
        db.add(
            Notification(
                user_id=admin_user.id,
                scholarship_id=scholarship.id,
                title=f"Student Approved: {scholarship.scholarship_name}",
                message=f"{current_user.full_name} ({current_user.email}): {cleaned}",
                notification_type=NotificationType.APPLICATION_UPDATE.value,
                severity="success",
            )
        )


@router.post("/applications", response_model=ApplicationResponse, status_code=status.HTTP_201_CREATED)
def create_or_track_application(
    payload: ApplicationCreateRequest,
    current_user: User = Depends(require_student),
    db: Session = Depends(get_db),
):
    valid_statuses = {s.value for s in TrackerStatus}
    if payload.status and payload.status not in valid_statuses:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid application status. Allowed: {', '.join(valid_statuses)}",
        )

    sch = db.scalar(
        select(Scholarship)
        .options(joinedload(Scholarship.provider))
        .where(Scholarship.id == payload.scholarship_id)
    )
    if sch is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Scholarship not found.")

    existing = db.scalar(
        select(Application)
        .options(joinedload(Application.scholarship).joinedload(Scholarship.provider))
        .where(
            Application.user_id == current_user.id,
            Application.scholarship_id == payload.scholarship_id,
        )
    )
    if existing is not None:
        was_approved = existing.status == TrackerStatus.APPROVED.value
        if payload.status:
            existing.status = payload.status
        if payload.notes is not None:
            existing.notes = payload.notes
        if payload.status == TrackerStatus.APPROVED.value or payload.admin_message is not None:
            _record_student_approval_message(
                db,
                existing,
                sch,
                current_user,
                payload.admin_message,
                force_notify=(not was_approved and existing.status == TrackerStatus.APPROVED.value)
                or (payload.admin_message is not None),
            )
        existing.updated_at = utc_now()
        db.commit()
        db.refresh(existing)
        return _to_app_response(existing)

    guidance = ApplicationDeadlineAgent(db).build_guidance(sch)
    checklist = DocumentAgent(db).generate_checklist(current_user.id, sch.id)

    app_row = Application(
        user_id=current_user.id,
        scholarship_id=sch.id,
        status=payload.status or TrackerStatus.NOT_STARTED.value,
        official_portal_url=sch.official_source_url or sch.source_url,
        guidance_steps_json=json.dumps(guidance["steps"]),
        checklist_progress_json=json.dumps(checklist["items"]),
        notes=payload.notes,
        applied_at=utc_now() if payload.status == TrackerStatus.APPLIED.value else None,
    )
    db.add(app_row)
    db.flush()
    if app_row.status == TrackerStatus.APPROVED.value:
        _record_student_approval_message(
            db,
            app_row,
            sch,
            current_user,
            payload.admin_message,
            force_notify=True,
        )
    db.commit()
    created = db.scalar(
        select(Application)
        .options(joinedload(Application.scholarship).joinedload(Scholarship.provider))
        .where(Application.id == app_row.id)
    )
    return _to_app_response(created)


@router.patch("/applications/{application_id}", response_model=ApplicationResponse)
def update_application(
    application_id: int,
    payload: ApplicationUpdateRequest,
    current_user: User = Depends(require_student),
    db: Session = Depends(get_db),
):
    app_row = db.scalar(
        select(Application)
        .options(joinedload(Application.scholarship).joinedload(Scholarship.provider))
        .where(Application.id == application_id, Application.user_id == current_user.id)
    )
    if app_row is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Application record not found.")

    was_approved = app_row.status == TrackerStatus.APPROVED.value
    if payload.status is not None:
        valid_statuses = {s.value for s in TrackerStatus}
        if payload.status not in valid_statuses:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Invalid application status. Allowed: {', '.join(valid_statuses)}",
            )
        app_row.status = payload.status
        if payload.status == TrackerStatus.APPLIED.value and app_row.applied_at is None:
            app_row.applied_at = utc_now()

    if payload.notes is not None:
        app_row.notes = payload.notes
    if payload.checklist_progress is not None:
        app_row.checklist_progress_json = json.dumps(payload.checklist_progress)
    if app_row.status == TrackerStatus.APPROVED.value and (not was_approved or payload.admin_message is not None):
        _record_student_approval_message(
            db,
            app_row,
            app_row.scholarship,
            current_user,
            payload.admin_message,
            force_notify=(not was_approved) or (payload.admin_message is not None),
        )
    app_row.updated_at = utc_now()

    db.commit()
    db.refresh(app_row)
    return _to_app_response(app_row)


@router.get("/applications", response_model=List[ApplicationResponse])
def list_applications(
    current_user: User = Depends(require_student),
    db: Session = Depends(get_db),
):
    rows = list(
        db.scalars(
            select(Application)
            .options(joinedload(Application.scholarship).joinedload(Scholarship.provider))
            .where(Application.user_id == current_user.id)
            .order_by(Application.updated_at.desc())
        ).all()
    )
    return [_to_app_response(r) for r in rows]


@router.get("/notifications", response_model=List[NotificationResponse])
def list_notifications(
    current_user: User = Depends(require_student),
    db: Session = Depends(get_db),
):
    generate_deadline_notifications(db, current_user.id)
    db.commit()
    rows = list(
        db.scalars(
            select(Notification)
            .where(Notification.user_id == current_user.id)
            .order_by(Notification.is_read.asc(), Notification.created_at.desc())
        ).all()
    )
    return [
        NotificationResponse(
            id=n.id,
            scholarship_id=n.scholarship_id,
            title=n.title,
            message=n.message,
            notification_type=n.notification_type,
            severity=n.severity,
            is_read=n.is_read,
            due_date=n.due_date,
            created_at=n.created_at,
        )
        for n in rows
    ]


@router.patch("/notifications/{notification_id}/read", response_model=NotificationResponse)
def mark_notification_read(
    notification_id: int,
    current_user: User = Depends(require_student),
    db: Session = Depends(get_db),
):
    notif = db.scalar(
        select(Notification).where(
            Notification.id == notification_id,
            Notification.user_id == current_user.id,
        )
    )
    if notif is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Notification not found.")
    notif.is_read = True
    db.commit()
    db.refresh(notif)
    return NotificationResponse(
        id=notif.id,
        scholarship_id=notif.scholarship_id,
        title=notif.title,
        message=notif.message,
        notification_type=notif.notification_type,
        severity=notif.severity,
        is_read=notif.is_read,
        due_date=notif.due_date,
        created_at=notif.created_at,
    )


@router.post("/notifications/refresh")
def refresh_deadline_notifications(
    current_user: User = Depends(require_student),
    db: Session = Depends(get_db),
):
    created = generate_deadline_notifications(db, current_user.id)
    db.commit()
    return {"created_count": len(created)}
