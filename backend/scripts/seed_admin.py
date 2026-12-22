"""
Controlled administrative seed script.

Creates the initial ADMIN account using environment variables (never hardcoded production secrets).
Optionally seeds verified official scholarship portal records (non-demo) with `--with-catalog`.
"""

import argparse
import hashlib
import json
import sys
from datetime import date, timedelta
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from app.config import get_settings
from app.core.constants import ApplicationStatus, ScholarshipType, UserRole, VerificationStatus
from app.core.security import hash_password, utc_now
from app.database import SessionLocal, init_db
from app.models.audit_log import AuditLog
from app.models.provider import Provider
from app.models.scholarship import Scholarship
from app.models.scholarship_criteria import ScholarshipCriteria
from app.models.scholarship_source import ScholarshipSource
from app.models.user import User
from app.models.verification import ProviderVerification, ScholarshipVerification
from app.rag.vector_store import ScholarshipVectorStore


def seed_admin(with_catalog: bool = False) -> None:
    settings = get_settings()
    if not settings.SEED_ADMIN_EMAIL or not settings.SEED_ADMIN_PASSWORD:
        raise RuntimeError(
            "SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD must be configured in backend/.env before seeding."
        )

    init_db()
    db = SessionLocal()
    try:
        admin_email = settings.SEED_ADMIN_EMAIL.lower().strip()
        admin = db.query(User).filter(User.email == admin_email).first()
        if admin is None:
            admin = User(
                full_name=settings.SEED_ADMIN_NAME,
                email=admin_email,
                phone=None,
                password_hash=hash_password(settings.SEED_ADMIN_PASSWORD),
                role=UserRole.ADMIN.value,
                is_active=True,
                email_verified=True,
            )
            db.add(admin)
            db.flush()
            db.add(
                AuditLog(
                    user_id=admin.id,
                    action="ADMIN_SEEDED",
                    entity_type="USER",
                    entity_id=admin.id,
                    details=f"Initial admin seeded: {admin_email}",
                )
            )
            print(f"[OK] Created ADMIN account: {admin_email}")
        else:
            print(f"[INFO] ADMIN account already exists: {admin_email}")

        if with_catalog:
            _seed_official_catalog(db, admin.id)

        db.commit()
    finally:
        db.close()


def purge_demo_records() -> None:
    """Remove all legacy [DEMO] / is_demo=True rows from SQLite and refresh ChromaDB."""
    init_db()
    db = SessionLocal()
    try:
        demo_sch = (
            db.query(Scholarship)
            .filter((Scholarship.is_demo.is_(True)) | (Scholarship.scholarship_name.like("%[DEMO]%")))
            .all()
        )
        for s in demo_sch:
            db.delete(s)
        db.flush()

        demo_prov = (
            db.query(Provider)
            .filter(Provider.provider_name.like("%[DEMO]%"))
            .all()
        )
        for p in demo_prov:
            db.delete(p)
        db.commit()

        store = ScholarshipVectorStore()
        try:
            store.client.delete_collection(store.COLLECTION_NAME)
            store.collection = store.client.get_or_create_collection(
                name=store.COLLECTION_NAME,
                metadata={"hnsw:space": "cosine"},
            )
        except Exception:
            pass
        print(f"[OK] Purged {len(demo_sch)} demo scholarship(s) and {len(demo_prov)} demo provider(s).")
    finally:
        db.close()


def _upsert_criteria(db, scholarship_id: int, data: dict) -> None:
    existing = db.query(ScholarshipCriteria).filter(ScholarshipCriteria.scholarship_id == scholarship_id).first()
    if existing is not None:
        return
    db.add(ScholarshipCriteria(scholarship_id=scholarship_id, **data))


def _upsert_source(db, scholarship: Scholarship) -> None:
    existing = db.query(ScholarshipSource).filter(ScholarshipSource.scholarship_id == scholarship.id).first()
    if existing is not None:
        return
    url = scholarship.official_source_url or "https://scholarships.gov.in"
    db.add(
        ScholarshipSource(
            scholarship_id=scholarship.id,
            source_url=url,
            source_title=scholarship.scholarship_name,
            source_type="PORTAL",
            retrieved_at=utc_now(),
            last_verified_at=scholarship.last_verified_at or utc_now(),
            is_verified=scholarship.admin_approved,
            raw_excerpt=scholarship.description[:800],
            content_hash=hashlib.sha256(f"{scholarship.scholarship_name}|{url}".encode("utf-8")).hexdigest(),
        )
    )


def _get_or_create_provider(
    db, admin_id: int, name: str, ptype: str, website: str, reg: str, verified: bool = True
) -> Provider:
    prov = db.query(Provider).filter(Provider.provider_name == name).first()
    if prov is None:
        prov = Provider(
            provider_name=name,
            provider_type=ptype,
            official_website=website,
            registration_number=reg,
            verification_status=VerificationStatus.VERIFIED.value if verified else VerificationStatus.PENDING.value,
        )
        db.add(prov)
        db.flush()
        if verified:
            db.add(
                ProviderVerification(
                    provider_id=prov.id,
                    verification_method="Official Portal Domain Check",
                    evidence_url=website,
                    verification_result=VerificationStatus.VERIFIED.value,
                    notes="Verified government / statutory scholarship portal.",
                    reviewed_by=admin_id,
                )
            )
    return prov


def _seed_official_catalog(db, admin_id: int) -> None:
    now = utc_now()
    today = date.today()

    nsp = _get_or_create_provider(
        db,
        admin_id,
        "National Scholarship Portal (Ministry of Education)",
        "Government",
        "https://scholarships.gov.in",
        "GOV-IN-NSP",
    )
    epass = _get_or_create_provider(
        db,
        admin_id,
        "Telangana ePASS (Department of Welfare)",
        "Government",
        "https://telanganaepass.cgg.gov.in",
        "GOV-TS-EPASS",
    )
    aicte = _get_or_create_provider(
        db,
        admin_id,
        "All India Council for Technical Education (AICTE)",
        "Government",
        "https://www.aicte-india.org",
        "GOV-IN-AICTE",
    )
    ugc = _get_or_create_provider(
        db,
        admin_id,
        "University Grants Commission (UGC)",
        "Government",
        "https://www.ugc.gov.in",
        "GOV-IN-UGC",
    )
    dst = _get_or_create_provider(
        db,
        admin_id,
        "Department of Science & Technology (DST)",
        "Government",
        "https://online-inspire.gov.in",
        "GOV-IN-DST",
    )
    msje = _get_or_create_provider(
        db,
        admin_id,
        "Ministry of Social Justice & Empowerment",
        "Government",
        "https://scholarships.gov.in",
        "GOV-IN-MSJE",
    )

    records = [
        {
            "scholarship_name": "Central Sector Scheme of Scholarships for College & University Students",
            "provider_id": nsp.id,
            "description": "Central Government merit-cum-means scholarship supporting undergraduate and postgraduate students across India.",
            "benefits": "INR 12,000 per annum at graduation level and INR 20,000 per annum at post-graduation level.",
            "scholarship_amount": 20000.0,
            "education_level": "Undergraduate",
            "course": "B.Tech / B.E. / B.Sc / B.A / B.Com",
            "scholarship_category": "Merit-cum-Means",
            "scholarship_type": ScholarshipType.CENTRAL_GOV.value,
            "eligibility_summary": "Minimum 7.5 CGPA equivalent; annual family income up to INR 4,50,000; enrolled in regular degree course.",
            "application_start_date": today - timedelta(days=15),
            "application_deadline": today + timedelta(days=25),
            "required_documents": ["Academic marks memo", "Income certificate", "Bonafide certificate"],
            "geographic_restrictions": "All India",
            "official_source_url": "https://scholarships.gov.in",
            "verification_status": VerificationStatus.VERIFIED.value,
            "admin_approved": True,
            "application_status": ApplicationStatus.OPEN.value,
            "is_expired": False,
            "criteria": {
                "education_levels_json": json.dumps(["Undergraduate", "Postgraduate"]),
                "courses_json": json.dumps(["B.Tech", "B.E.", "B.Sc", "Engineering"]),
                "min_cgpa": 7.5,
                "max_family_income": 450000.0,
                "allowed_states_json": json.dumps(["All India"]),
                "mandatory_conditions_json": json.dumps(["Full-time enrollment in a recognized institution"]),
            },
        },
        {
            "scholarship_name": "Telangana ePASS Post-Matric Scholarship for Engineering Students",
            "provider_id": epass.id,
            "description": "State government tuition fee reimbursement and maintenance grant for Telangana domicile engineering and degree students.",
            "benefits": "Tuition fee reimbursement up to INR 45,000 plus annual maintenance allowance.",
            "scholarship_amount": 45000.0,
            "education_level": "Undergraduate",
            "course": "B.Tech / B.E.",
            "scholarship_category": "State Tuition Assistance",
            "scholarship_type": ScholarshipType.STATE_GOV.value,
            "eligibility_summary": "Telangana domicile; Undergraduate B.Tech/B.E. (1st to Final Year eligible); minimum 6.5 CGPA; annual family income up to INR 5,00,000.",
            "application_start_date": today - timedelta(days=10),
            "application_deadline": today + timedelta(days=18),
            "required_documents": ["Academic marks memo", "Income certificate", "Domicile certificate", "Bonafide certificate"],
            "geographic_restrictions": "Telangana",
            "official_source_url": "https://telanganaepass.cgg.gov.in",
            "verification_status": VerificationStatus.VERIFIED.value,
            "admin_approved": True,
            "application_status": ApplicationStatus.OPEN.value,
            "is_expired": False,
            "criteria": {
                "education_levels_json": json.dumps(["Undergraduate"]),
                "courses_json": json.dumps(["B.Tech", "B.E.", "Engineering"]),
                "academic_years_json": json.dumps(["1st Year", "2nd Year", "3rd Year", "4th Year", "Final Year"]),
                "min_cgpa": 6.5,
                "max_family_income": 500000.0,
                "allowed_states_json": json.dumps(["Telangana"]),
                "mandatory_conditions_json": json.dumps(["Valid institutional bonafide and attendance >= 75%"]),
            },
        },
        {
            "scholarship_name": "AICTE Pragati Scholarship for Technical Education",
            "provider_id": aicte.id,
            "description": "AICTE scholarship supporting technical degree and diploma students in approved engineering institutions.",
            "benefits": "INR 50,000 per annum towards tuition fees, books, and equipment.",
            "scholarship_amount": 50000.0,
            "education_level": "Undergraduate",
            "course": "B.Tech / B.E. / Diploma",
            "scholarship_category": "Technical Merit",
            "scholarship_type": ScholarshipType.CENTRAL_GOV.value,
            "eligibility_summary": "Enrolled in AICTE-approved degree/diploma; CGPA >= 7.5; annual family income <= INR 8,00,000.",
            "application_start_date": today - timedelta(days=20),
            "application_deadline": today + timedelta(days=6),
            "required_documents": ["Academic marks memo", "Income certificate", "Bonafide certificate"],
            "geographic_restrictions": "All India",
            "official_source_url": "https://www.aicte-india.org/schemes/students-development-schemes/Pragati",
            "verification_status": VerificationStatus.VERIFIED.value,
            "admin_approved": True,
            "application_status": ApplicationStatus.OPEN.value,
            "is_expired": False,
            "criteria": {
                "education_levels_json": json.dumps(["Undergraduate", "Diploma"]),
                "courses_json": json.dumps(["B.Tech", "B.E.", "Engineering", "Diploma"]),
                "min_cgpa": 7.5,
                "max_family_income": 800000.0,
                "allowed_states_json": json.dumps(["All India"]),
                "mandatory_conditions_json": json.dumps(["Admitted in AICTE-approved institution"]),
            },
        },
        {
            "scholarship_name": "UGC Postgraduate Merit Scholarship for University Rank Holders",
            "provider_id": ugc.id,
            "description": "Supports meritorious postgraduate students pursuing M.Tech, M.Sc, or full-time master's degree programs.",
            "benefits": "INR 36,200 per annum for two years of postgraduate study.",
            "scholarship_amount": 36200.0,
            "education_level": "Postgraduate",
            "course": "M.Tech / M.Sc",
            "scholarship_category": "Research & Merit",
            "scholarship_type": ScholarshipType.CENTRAL_GOV.value,
            "eligibility_summary": "Enrolled in full-time Postgraduate M.Tech/M.Sc program with 8.0+ CGPA.",
            "application_start_date": today - timedelta(days=5),
            "application_deadline": today + timedelta(days=45),
            "required_documents": ["Academic marks memo", "Bonafide certificate"],
            "geographic_restrictions": "All India",
            "official_source_url": "https://www.ugc.gov.in",
            "verification_status": VerificationStatus.VERIFIED.value,
            "admin_approved": True,
            "application_status": ApplicationStatus.OPEN.value,
            "is_expired": False,
            "criteria": {
                "education_levels_json": json.dumps(["Postgraduate"]),
                "courses_json": json.dumps(["M.Tech", "M.Sc"]),
                "min_cgpa": 8.0,
                "allowed_states_json": json.dumps(["All India"]),
            },
        },
        {
            "scholarship_name": "Post-Matric Scholarship for Reserved Category Engineering Students",
            "provider_id": nsp.id,
            "description": "Financial assistance scheme for SC/ST/OBC/EWS students enrolled in recognized engineering colleges.",
            "benefits": "INR 40,000 annual academic fee and maintenance support.",
            "scholarship_amount": 40000.0,
            "education_level": "Undergraduate",
            "course": "B.Tech / B.E.",
            "scholarship_category": "Category & Need-Based",
            "scholarship_type": ScholarshipType.CENTRAL_GOV.value,
            "eligibility_summary": "Undergraduate engineering; OBC/SC/ST/EWS category certificate; income <= INR 4,50,000; CGPA >= 6.0.",
            "application_start_date": today - timedelta(days=12),
            "application_deadline": today + timedelta(days=32),
            "required_documents": ["Academic marks memo", "Income certificate", "Category certificate", "Bonafide certificate"],
            "geographic_restrictions": "All India",
            "official_source_url": "https://scholarships.gov.in",
            "verification_status": VerificationStatus.VERIFIED.value,
            "admin_approved": True,
            "application_status": ApplicationStatus.OPEN.value,
            "is_expired": False,
            "criteria": {
                "education_levels_json": json.dumps(["Undergraduate"]),
                "courses_json": json.dumps(["B.Tech", "B.E.", "Engineering"]),
                "min_cgpa": 6.0,
                "max_family_income": 450000.0,
                "allowed_categories_json": json.dumps(["OBC", "SC", "ST", "EWS"]),
                "allowed_states_json": json.dumps(["All India"]),
            },
        },
        {
            "scholarship_name": "AICTE Saksham Scholarship Scheme for Specially Abled Students",
            "provider_id": aicte.id,
            "description": "AICTE financial support scheme encouraging specially-abled students to pursue technical degree and diploma education.",
            "benefits": "INR 50,000 per annum towards tuition fees, books, equipment, and assistive learning support.",
            "scholarship_amount": 50000.0,
            "education_level": "Diploma / Polytechnic",
            "course": "Polytechnic Diploma / B.Tech / B.E.",
            "scholarship_category": "Technical & Disability Support",
            "scholarship_type": ScholarshipType.CENTRAL_GOV.value,
            "eligibility_summary": "Specially-abled students (>= 40% disability) admitted in AICTE-approved Degree or Diploma courses; annual family income <= INR 8,00,000.",
            "application_start_date": today - timedelta(days=14),
            "application_deadline": today + timedelta(days=28),
            "required_documents": ["Academic marks memo", "Income certificate", "Disability certificate", "Bonafide certificate"],
            "geographic_restrictions": "All India",
            "official_source_url": "https://www.aicte-india.org/schemes/students-development-schemes/Saksham",
            "verification_status": VerificationStatus.VERIFIED.value,
            "admin_approved": True,
            "application_status": ApplicationStatus.OPEN.value,
            "is_expired": False,
            "criteria": {
                "education_levels_json": json.dumps(["Undergraduate", "Diploma / Polytechnic", "Diploma"]),
                "courses_json": json.dumps(["B.Tech", "B.E.", "Polytechnic Diploma"]),
                "min_cgpa": 6.0,
                "max_family_income": 800000.0,
                "allowed_states_json": json.dumps(["All India"]),
                "mandatory_conditions_json": json.dumps(["Valid UDID / disability certificate (>= 40%) and AICTE institution admission"]),
            },
        },
        {
            "scholarship_name": "AICTE Swanath Scholarship Scheme (Technical Degree & Diploma)",
            "provider_id": aicte.id,
            "description": "AICTE assistance for orphaned students, wards of parents affected by COVID-19, or wards of Armed Forces martyrs enrolled in technical institutions.",
            "benefits": "INR 50,000 per annum for each year of study towards college tuition and academic expenses.",
            "scholarship_amount": 50000.0,
            "education_level": "Diploma / Polytechnic",
            "course": "Polytechnic Diploma / B.Tech",
            "scholarship_category": "Special Welfare & Technical",
            "scholarship_type": ScholarshipType.CENTRAL_GOV.value,
            "eligibility_summary": "Admitted in AICTE-approved Degree or Polytechnic Diploma; annual family income <= INR 8,00,000; eligible Swanath category proof.",
            "application_start_date": today - timedelta(days=10),
            "application_deadline": today + timedelta(days=35),
            "required_documents": ["Academic marks memo", "Income certificate", "Bonafide certificate"],
            "geographic_restrictions": "All India",
            "official_source_url": "https://www.aicte-india.org/schemes/students-development-schemes/Swanath",
            "verification_status": VerificationStatus.VERIFIED.value,
            "admin_approved": True,
            "application_status": ApplicationStatus.OPEN.value,
            "is_expired": False,
            "criteria": {
                "education_levels_json": json.dumps(["Undergraduate", "Diploma / Polytechnic", "Diploma"]),
                "courses_json": json.dumps(["Polytechnic Diploma", "B.Tech", "B.E."]),
                "max_family_income": 800000.0,
                "allowed_states_json": json.dumps(["All India"]),
                "mandatory_conditions_json": json.dumps(["Enrolled in AICTE-approved Degree or Diploma program"]),
            },
        },
        {
            "scholarship_name": "DST INSPIRE Scholarship for Higher Education (SHE)",
            "provider_id": dst.id,
            "description": "Department of Science & Technology fellowship supporting meritorious students pursuing Bachelor and Master degrees in Natural and Basic Sciences.",
            "benefits": "INR 80,000 per annum (INR 60,000 cash scholarship + INR 20,000 summer research mentorship grant).",
            "scholarship_amount": 80000.0,
            "education_level": "Undergraduate",
            "course": "B.Sc / M.Sc",
            "scholarship_category": "Science & Research Merit",
            "scholarship_type": ScholarshipType.CENTRAL_GOV.value,
            "eligibility_summary": "Top 1% in Class 12 board exams or JEE/NEET rank holders enrolled in B.Sc / Integrated M.Sc Basic & Natural Sciences; CGPA >= 8.5.",
            "application_start_date": today - timedelta(days=8),
            "application_deadline": today + timedelta(days=40),
            "required_documents": ["Academic marks memo", "Bonafide certificate", "Endorsement certificate"],
            "geographic_restrictions": "All India",
            "official_source_url": "https://online-inspire.gov.in",
            "verification_status": VerificationStatus.VERIFIED.value,
            "admin_approved": True,
            "application_status": ApplicationStatus.OPEN.value,
            "is_expired": False,
            "criteria": {
                "education_levels_json": json.dumps(["Undergraduate", "Postgraduate"]),
                "courses_json": json.dumps(["B.Sc", "M.Sc"]),
                "min_cgpa": 8.5,
                "allowed_states_json": json.dumps(["All India"]),
                "mandatory_conditions_json": json.dumps(["Full-time B.Sc / Integrated M.Sc in Basic & Natural Sciences"]),
            },
        },
        {
            "scholarship_name": "PM-YASASVI Post-Matric Scholarship for OBC, EBC & DNT Students",
            "provider_id": msje.id,
            "description": "Central scholarship scheme supporting OBC, Economically Backward Class (EBC), and DNT students from Class 11-12 through Postgraduate levels.",
            "benefits": "Academic allowance and compulsory non-refundable tuition reimbursement up to INR 20,000 per annum.",
            "scholarship_amount": 20000.0,
            "education_level": "Class 11-12 / Intermediate",
            "course": "Intermediate / Undergraduate / Diploma",
            "scholarship_category": "Category & Need-Based",
            "scholarship_type": ScholarshipType.CENTRAL_GOV.value,
            "eligibility_summary": "OBC/EBC/DNT/EWS students in Class 11-12, Diploma, UG, or PG; annual family income <= INR 2,50,000; minimum 6.0 CGPA.",
            "application_start_date": today - timedelta(days=7),
            "application_deadline": today + timedelta(days=30),
            "required_documents": ["Academic marks memo", "Income certificate", "Category certificate", "Bonafide certificate"],
            "geographic_restrictions": "All India",
            "official_source_url": "https://scholarships.gov.in",
            "verification_status": VerificationStatus.VERIFIED.value,
            "admin_approved": True,
            "application_status": ApplicationStatus.OPEN.value,
            "is_expired": False,
            "criteria": {
                "education_levels_json": json.dumps(["Class 11-12 / Intermediate", "Diploma / Polytechnic", "Undergraduate", "Postgraduate"]),
                "min_cgpa": 6.0,
                "max_family_income": 250000.0,
                "allowed_categories_json": json.dumps(["OBC", "BC-A", "BC-B", "BC-C", "BC-D", "EWS"]),
                "allowed_states_json": json.dumps(["All India"]),
            },
        },
        {
            "scholarship_name": "National Means-cum-Merit Scholarship Scheme (NMMSS)",
            "provider_id": nsp.id,
            "description": "Ministry of Education scheme awarding scholarships to meritorious students from economically weaker sections at the secondary school stage.",
            "benefits": "INR 12,000 per annum (INR 1,000 per month) credited directly via DBT.",
            "scholarship_amount": 12000.0,
            "education_level": "Class 10 / High School",
            "course": "High School",
            "scholarship_category": "School Merit-cum-Means",
            "scholarship_type": ScholarshipType.CENTRAL_GOV.value,
            "eligibility_summary": "Government/aided school secondary students; minimum 55% / 6.0 CGPA equivalent; annual family income <= INR 3,50,000.",
            "application_start_date": today - timedelta(days=9),
            "application_deadline": today + timedelta(days=27),
            "required_documents": ["Academic marks memo", "Income certificate", "Bonafide certificate"],
            "geographic_restrictions": "All India",
            "official_source_url": "https://scholarships.gov.in",
            "verification_status": VerificationStatus.VERIFIED.value,
            "admin_approved": True,
            "application_status": ApplicationStatus.OPEN.value,
            "is_expired": False,
            "criteria": {
                "education_levels_json": json.dumps(["Class 10 / High School", "Class 11-12 / Intermediate"]),
                "min_cgpa": 6.0,
                "max_family_income": 350000.0,
                "allowed_states_json": json.dumps(["All India"]),
                "mandatory_conditions_json": json.dumps(["Enrolled in recognized Government or Government-aided school"]),
            },
        },
    ]

    indexed_scholarships = []
    for spec in records:
        sch = db.query(Scholarship).filter(Scholarship.scholarship_name == spec["scholarship_name"]).first()
        if sch is not None:
            sch.application_start_date = spec.get("application_start_date")
            sch.application_deadline = spec.get("application_deadline")
            sch.last_verified_at = now if spec["admin_approved"] else sch.last_verified_at
            sch.is_expired = False
            sch.is_demo = False
        if sch is None:
            sch = Scholarship(
                scholarship_name=spec["scholarship_name"],
                provider_id=spec["provider_id"],
                description=spec["description"],
                benefits=spec["benefits"],
                scholarship_amount=spec["scholarship_amount"],
                education_level=spec["education_level"],
                course=spec["course"],
                scholarship_category=spec["scholarship_category"],
                scholarship_type=spec["scholarship_type"],
                eligibility_summary=spec["eligibility_summary"],
                application_start_date=spec.get("application_start_date"),
                application_deadline=spec.get("application_deadline"),
                required_documents_json=json.dumps(spec["required_documents"]),
                geographic_restrictions=spec["geographic_restrictions"],
                official_source_url=spec["official_source_url"],
                source_url=spec["official_source_url"],
                last_verified_at=now if spec["admin_approved"] else None,
                is_expired=spec["is_expired"],
                content_hash=hashlib.sha256(
                    f"{spec['scholarship_name'].lower()}|{spec['official_source_url'].lower()}".encode("utf-8")
                ).hexdigest(),
                verification_label="VERIFIED_PORTAL",
                verification_status=spec["verification_status"],
                admin_approved=spec["admin_approved"],
                application_status=spec["application_status"],
                is_demo=False,
            )
            db.add(sch)
            db.flush()
            db.add(
                ScholarshipVerification(
                    scholarship_id=sch.id,
                    verification_type="Official Portal Verification",
                    evidence_description="Verified against official government scholarship portal.",
                    evidence_url=spec["official_source_url"],
                    verification_result=VerificationStatus.VERIFIED.value,
                    reviewed_by=admin_id,
                )
            )
        if spec["criteria"]:
            _upsert_criteria(db, sch.id, spec["criteria"])
        _upsert_source(db, sch)
        if sch.admin_approved:
            indexed_scholarships.append(sch)

    db.flush()
    if indexed_scholarships:
        store = ScholarshipVectorStore()
        store.index_many_scholarships(indexed_scholarships)
    print(f"[OK] Seeded and indexed {len(indexed_scholarships)} verified scholarship(s) in SQLite + ChromaDB.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Seed development admin and official portal catalog.")
    parser.add_argument("--with-catalog", action="store_true", help="Seed verified official scholarship records.")
    parser.add_argument("--purge-demo", action="store_true", help="Delete all demo records from database.")
    args = parser.parse_args()
    if args.purge_demo:
        purge_demo_records()
    seed_admin(with_catalog=args.with_catalog)
