from datetime import date, timedelta
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.agents.eligibility_agent import EligibilityVerificationAgent
from app.agents.scholarship_processing_agent import ScholarshipProcessingAgent
from app.agents.scholarship_search_agent import ScholarshipSearchAgent
from app.database import get_db
from app.middleware.auth import require_student
from app.models.saved_scholarship import SavedScholarship
from app.models.scholarship import Scholarship
from app.models.user import User
from app.schemas.module2 import SaveScholarshipRequest, ScholarshipSearchRequest
from app.schemas.scholarship import ScholarshipListResponse, ScholarshipResponse
from app.services.scholarship_service import ScholarshipService

router = APIRouter(prefix="/api/scholarships", tags=["Scholarships"])


@router.get("", response_model=ScholarshipListResponse)
def list_verified_scholarships(
    q: Optional[str] = Query(None, description="Search keyword"),
    education_level: Optional[str] = Query(None),
    course: Optional[str] = Query(None),
    scholarship_category: Optional[str] = Query(None),
    provider_type: Optional[str] = Query(None),
    scholarship_type: Optional[str] = Query(None),
    location: Optional[str] = Query(None),
    deadline_before: Optional[date] = Query(None),
    deadline_window: Optional[str] = Query(None, description="7d, 30d, 60d, active"),
    db: Session = Depends(get_db),
):
    effective_deadline = deadline_before
    if effective_deadline is None and deadline_window:
        today = date.today()
        if deadline_window == "7d":
            effective_deadline = today + timedelta(days=7)
        elif deadline_window == "30d":
            effective_deadline = today + timedelta(days=30)
        elif deadline_window == "60d":
            effective_deadline = today + timedelta(days=60)

    base = ScholarshipService(db).list_public_scholarships(
        q=q,
        education_level=education_level,
        course=course,
        scholarship_category=scholarship_category,
        provider_type=provider_type,
        deadline_before=effective_deadline,
    )

    items = base.items
    if scholarship_type:
        items = [
            s
            for s in items
            if s.scholarship_type and scholarship_type.lower() in s.scholarship_type.lower()
        ]
    if location:
        loc_lower = location.strip().lower()
        items = [
            s
            for s in items
            if not s.geographic_restrictions
            or s.geographic_restrictions.lower() in {"all india", "pan india", "national", "any"}
            or loc_lower in s.geographic_restrictions.lower()
        ]
    if deadline_window == "active":
        today = date.today()
        items = [
            s
            for s in items
            if not s.is_expired and (s.application_deadline is None or s.application_deadline >= today)
        ]

    return ScholarshipListResponse(items=items, total=len(items))


@router.post("/search")
def search_scholarships_intelligent(
    payload: ScholarshipSearchRequest,
    current_user: User = Depends(require_student),
    db: Session = Depends(get_db),
):
    search_agent = ScholarshipSearchAgent(db)
    processing_agent = ScholarshipProcessingAgent(db)
    elig_agent = EligibilityVerificationAgent(db)

    local_items = search_agent.search_local_verified(
        q=payload.query or None,
        education_level=payload.education_level,
        course=payload.course,
        scholarship_category=payload.scholarship_category,
        scholarship_type=payload.scholarship_type,
        state_filter=payload.location,
        include_unverified=payload.include_unverified,
    )

    web_notice = None
    newly_stored: List[dict] = []
    if payload.include_web_search:
        tavily_res = search_agent.search_tavily_web(payload.query or "India student scholarship")
        if tavily_res["status"] != "ok":
            web_notice = tavily_res["message"]
        if tavily_res["results"]:
            newly_stored = processing_agent.persist_unverified_discoveries(tavily_res["results"])
            db.commit()

    combined = local_items + (newly_stored if payload.include_unverified else [])
    ids = [item["id"] for item in combined]
    elig_list = elig_agent.evaluate_for_student(current_user.id, scholarship_ids=ids) if ids else []
    db.commit()

    ev_map = {e["scholarship_id"]: e for e in elig_list}
    for item in combined:
        ev = ev_map.get(item["id"])
        if ev:
            item["eligibility_status"] = ev["status"]
            item["eligibility_explanation"] = ev["explanation"]
            item["match_score"] = ev["match_score"]

    return {
        "items": combined,
        "total": len(combined),
        "new_unverified_stored": len(newly_stored),
        "web_search_notice": web_notice,
    }


@router.post("/save")
def save_scholarship(
    payload: SaveScholarshipRequest,
    current_user: User = Depends(require_student),
    db: Session = Depends(get_db),
):
    sch = db.scalar(select(Scholarship).where(Scholarship.id == payload.scholarship_id))
    if sch is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Scholarship not found.")

    existing = db.scalar(
        select(SavedScholarship).where(
            SavedScholarship.user_id == current_user.id,
            SavedScholarship.scholarship_id == payload.scholarship_id,
        )
    )
    if existing is not None:
        if payload.notes is not None:
            existing.notes = payload.notes
            db.commit()
        return {"saved": True, "scholarship_id": payload.scholarship_id, "message": "Scholarship already saved."}

    entry = SavedScholarship(
        user_id=current_user.id,
        scholarship_id=payload.scholarship_id,
        notes=payload.notes,
    )
    db.add(entry)
    db.commit()
    return {"saved": True, "scholarship_id": payload.scholarship_id, "message": "Scholarship saved."}


@router.get("/saved")
def list_saved_scholarships(
    current_user: User = Depends(require_student),
    db: Session = Depends(get_db),
):
    rows = list(
        db.scalars(
            select(SavedScholarship)
            .options(joinedload(SavedScholarship.scholarship).joinedload(Scholarship.provider))
            .where(SavedScholarship.user_id == current_user.id)
            .order_by(SavedScholarship.saved_at.desc())
        ).all()
    )
    items = []
    for row in rows:
        sch_data = ScholarshipResponse.model_validate(row.scholarship).model_dump(mode="json")
        sch_data["saved_at"] = row.saved_at.isoformat()
        sch_data["saved_notes"] = row.notes
        items.append(sch_data)
    return {"items": items, "total": len(items)}


@router.delete("/saved/{scholarship_id}", status_code=status.HTTP_200_OK)
def unsave_scholarship(
    scholarship_id: int,
    current_user: User = Depends(require_student),
    db: Session = Depends(get_db),
):
    existing = db.scalar(
        select(SavedScholarship).where(
            SavedScholarship.user_id == current_user.id,
            SavedScholarship.scholarship_id == scholarship_id,
        )
    )
    if existing is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Saved scholarship not found.")
    db.delete(existing)
    db.commit()
    return {"saved": False, "scholarship_id": scholarship_id}


@router.get("/{scholarship_id}", response_model=ScholarshipResponse)
def get_verified_scholarship_detail(
    scholarship_id: int,
    db: Session = Depends(get_db),
):
    return ScholarshipService(db).get_public_scholarship_detail(scholarship_id)
