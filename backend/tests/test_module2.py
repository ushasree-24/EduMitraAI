import io
import json
from datetime import date, timedelta
from pathlib import Path
from unittest.mock import patch

import pypdf
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.agents.eligibility_agent import EligibilityVerificationAgent
from app.agents.rag_agent import RAGAgent
from app.agents.scholarship_processing_agent import ScholarshipProcessingAgent
from app.agents.scholarship_search_agent import ScholarshipSearchAgent
from app.config import get_settings
from app.core.constants import ApplicationStatus, ScholarshipType, UserRole, VerificationStatus
from app.core.security import hash_password, utc_now
from app.database import Base, get_db
from app.main import app
from app.models.provider import Provider
from app.models.scholarship import Scholarship
from app.models.scholarship_criteria import ScholarshipCriteria
from app.models.user import User
from app.rag.vector_store import ScholarshipVectorStore


def _make_synthetic_pdf_bytes(text: str) -> bytes:
    """Create a minimal valid single-page PDF containing the given text."""
    try:
        import pymupdf  # type: ignore

        doc = pymupdf.open()
        page = doc.new_page()
        page.insert_text((72, 72), text)
        pdf_bytes = doc.tobytes()
        doc.close()
        return pdf_bytes
    except ImportError:
        lines = text.splitlines() or [""]
        escaped_ops = ["BT", "/F1 12 Tf", "72 720 Td"]
        for idx, line in enumerate(lines):
            safe = line.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")
            if idx > 0:
                escaped_ops.append("0 -16 Td")
            escaped_ops.append(f"({safe}) Tj")
        escaped_ops.append("ET")
        stream_data = "\n".join(escaped_ops).encode("latin-1", errors="replace")

        objects = [
            b"1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
            b"2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
            (
                b"3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] "
                b"/Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>\nendobj\n"
            ),
            b"4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n",
            (
                f"5 0 obj\n<< /Length {len(stream_data)} >>\nstream\n".encode("ascii")
                + stream_data
                + b"\nendstream\nendobj\n"
            ),
        ]

        out = bytearray(b"%PDF-1.4\n")
        offsets = [0]
        for obj in objects:
            offsets.append(len(out))
            out.extend(obj)
        xref_start = len(out)
        out.extend(f"xref\n0 {len(offsets)}\n".encode("ascii"))
        out.extend(b"0000000000 65535 f \n")
        for off in offsets[1:]:
            out.extend(f"{off:010d} 00000 n \n".encode("ascii"))
        out.extend(
            f"trailer\n<< /Size {len(offsets)} /Root 1 0 R >>\nstartxref\n{xref_start}\n%%EOF\n".encode("ascii")
        )
        return bytes(out)


def _make_encrypted_pdf_bytes(text: str, user_pw: str, owner_pw: str) -> bytes:
    """Create a password-protected AES-256 PDF containing the given text."""
    try:
        import pymupdf  # type: ignore

        pdf = pymupdf.open()
        page = pdf.new_page()
        page.insert_text((72, 72), text)
        encrypted_bytes = pdf.tobytes(
            encryption=pymupdf.PDF_ENCRYPT_AES_256,
            user_pw=user_pw,
            owner_pw=owner_pw,
        )
        pdf.close()
        return encrypted_bytes
    except ImportError:
        raw = _make_synthetic_pdf_bytes(text)
        reader = pypdf.PdfReader(io.BytesIO(raw))
        writer = pypdf.PdfWriter()
        writer.append(reader)
        writer.encrypt(user_password=user_pw, owner_password=owner_pw, algorithm="AES-256")
        buf = io.BytesIO()
        writer.write(buf)
        return buf.getvalue()


@pytest.fixture()
def env_setup(tmp_path: Path, monkeypatch):
    db_file = tmp_path / "test_module2.db"
    upload_dir = tmp_path / "uploads"
    chroma_dir = tmp_path / "chroma"
    monkeypatch.setenv("UPLOAD_STORAGE_DIR", str(upload_dir))
    monkeypatch.setenv("CHROMA_PERSIST_DIR", str(chroma_dir))
    get_settings.cache_clear()

    # Reset per-IP sliding-window rate limiter buckets between isolated tests
    mw = app.middleware_stack
    while mw is not None:
        if hasattr(mw, "_hits"):
            mw._hits.clear()
        mw = getattr(mw, "app", None)

    engine = create_engine(
        f"sqlite:///{db_file}",
        connect_args={"check_same_thread": False},
        future=True,
    )
    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine, future=True)
    Base.metadata.create_all(bind=engine)

    def override_get_db():
        db = TestingSessionLocal()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db

    db = TestingSessionLocal()
    admin = User(
        full_name="Test Admin",
        email="admin@test.edu",
        password_hash=hash_password("Admin@1234!"),
        role=UserRole.ADMIN.value,
        is_active=True,
    )
    db.add(admin)
    db.flush()

    provider = Provider(
        provider_name="[DEMO] Telangana Education Board",
        provider_type="Government",
        official_website="https://telanganaepass.cgg.gov.in",
        verification_status=VerificationStatus.VERIFIED.value,
    )
    db.add(provider)
    db.flush()

    today = date.today()
    s_eligible = Scholarship(
        scholarship_name="[DEMO] Telangana Engineering Merit Grant",
        provider_id=provider.id,
        description="Synthetic engineering grant for Telangana B.Tech students including final-year applicants.",
        benefits="INR 50,000 annual tuition support",
        scholarship_amount=50000.0,
        education_level="Undergraduate",
        course="B.Tech / B.E.",
        scholarship_category="Merit-cum-Means",
        scholarship_type=ScholarshipType.STATE_GOV.value,
        eligibility_summary="Telangana domicile, Undergraduate B.Tech, CGPA >= 7.5, family income <= INR 500,000. Final-year students may apply.",
        application_start_date=today - timedelta(days=5),
        application_deadline=today + timedelta(days=10),
        required_documents_json=json.dumps(["Academic marks memo", "Income certificate", "Domicile certificate"]),
        geographic_restrictions="Telangana",
        official_source_url="https://telanganaepass.cgg.gov.in",
        source_url="https://telanganaepass.cgg.gov.in",
        last_verified_at=utc_now(),
        is_expired=False,
        verification_status=VerificationStatus.VERIFIED.value,
        admin_approved=True,
        application_status=ApplicationStatus.OPEN.value,
        is_demo=True,
    )
    s_expired = Scholarship(
        scholarship_name="[DEMO] Expired National Grant",
        provider_id=provider.id,
        description="Expired synthetic grant for testing deadline detection.",
        benefits="INR 20,000",
        scholarship_amount=20000.0,
        education_level="Undergraduate",
        course="B.Tech",
        scholarship_category="Merit",
        scholarship_type=ScholarshipType.CENTRAL_GOV.value,
        eligibility_summary="Closed deadline test record.",
        application_deadline=today - timedelta(days=5),
        required_documents_json=json.dumps(["Academic marks memo"]),
        geographic_restrictions="All India",
        official_source_url="https://scholarships.gov.in",
        source_url="https://scholarships.gov.in",
        last_verified_at=utc_now(),
        is_expired=True,
        verification_status=VerificationStatus.VERIFIED.value,
        admin_approved=True,
        application_status=ApplicationStatus.CLOSED.value,
        is_demo=True,
    )
    db.add_all([s_eligible, s_expired])
    db.flush()

    db.add(
        ScholarshipCriteria(
            scholarship_id=s_eligible.id,
            education_levels_json=json.dumps(["Undergraduate"]),
            courses_json=json.dumps(["B.Tech", "B.E.", "Engineering"]),
            min_cgpa=7.5,
            max_family_income=500000.0,
            allowed_states_json=json.dumps(["Telangana"]),
            mandatory_conditions_json=json.dumps(["Final-year students may apply with bonafide"]),
        )
    )
    db.add(
        ScholarshipCriteria(
            scholarship_id=s_expired.id,
            education_levels_json=json.dumps(["Undergraduate"]),
            min_cgpa=6.0,
        )
    )
    db.commit()
    ids = {"active_id": s_eligible.id, "expired_id": s_expired.id}
    db.close()

    with TestClient(app) as test_client:
        yield test_client, TestingSessionLocal, ids

    app.dependency_overrides.clear()
    engine.dispose()
    get_settings.cache_clear()


def _register_and_login(client: TestClient, email: str, name: str = "Student Test") -> dict:
    captured = {}

    def fake_send(to_email: str, otp_code: str, purpose: str, recipient_name: str = "Student"):
        captured["otp"] = otp_code

    with patch("app.services.auth_service.EmailService.send_otp_email", side_effect=fake_send):
        otp_req = client.post(
            "/api/auth/register/request-otp",
            json={"email": email, "full_name": name},
        )
        assert otp_req.status_code == 200
        reg = client.post(
            "/api/auth/register",
            json={
                "full_name": name,
                "email": email,
                "phone": "9876543210",
                "password": "Password@123",
                "confirm_password": "Password@123",
                "agree_to_terms": True,
                "otp_code": captured["otp"],
            },
        )
    assert reg.status_code == 201
    login = client.post("/api/auth/login", json={"email": email, "password": "Password@123"})
    assert login.status_code == 200
    return {"Authorization": f"Bearer {login.json()['access_token']}"}


def test_dashboard_incomplete_profile_and_missing_eligibility(env_setup):
    client, _sf, ids = env_setup
    headers = _register_and_login(client, "incomplete@student.edu", "Kiran Rao")

    dash = client.get("/api/dashboard", headers=headers)
    assert dash.status_code == 200
    body = dash.json()
    assert body["student_name"] == "Kiran Rao"
    assert body["profile_completion"] == 0
    assert body["eligible_scholarships"] == 0

    # With incomplete profile, active scholarship MUST be Insufficient information (never Eligible)
    elig = client.post("/api/eligibility/check", headers=headers, json={"scholarship_id": ids["active_id"]})
    assert elig.status_code == 200
    res = elig.json()["results"][0]
    assert res["status"] == "Insufficient information"
    assert len(res["missing_fields"]) > 0


def test_eligible_ineligible_and_expired_detection(env_setup):
    client, _sf, ids = env_setup
    headers = _register_and_login(client, "eligible@student.edu", "Priya Reddy")

    # Fill eligible profile
    upd = client.patch(
        "/api/profile",
        headers=headers,
        json={
            "state": "Telangana",
            "education_level": "Undergraduate",
            "course": "B.Tech",
            "cgpa": 8.7,
            "annual_family_income": 350000,
        },
    )
    assert upd.status_code == 200

    # Active scholarship -> Eligible; Expired scholarship -> Not eligible
    elig_active = client.post("/api/eligibility/check", headers=headers, json={"scholarship_id": ids["active_id"]})
    assert elig_active.json()["results"][0]["status"] == "Eligible"

    elig_expired = client.post("/api/eligibility/check", headers=headers, json={"scholarship_id": ids["expired_id"]})
    assert elig_expired.json()["results"][0]["status"] == "Not eligible"
    assert "deadline" in elig_expired.json()["results"][0]["explanation"].lower()

    # Make student ineligible via high income
    client.patch("/api/profile", headers=headers, json={"annual_family_income": 900000})
    elig_high_inc = client.post("/api/eligibility/check", headers=headers, json={"scholarship_id": ids["active_id"]})
    assert elig_high_inc.json()["results"][0]["status"] == "Not eligible"


def test_search_deduplication_and_tavily_failure_fallback(env_setup):
    client, SessionFactory, _ids = env_setup
    headers = _register_and_login(client, "searcher@student.edu")

    # Duplicate detection in ScholarshipProcessingAgent
    db = SessionFactory()
    proc = ScholarshipProcessingAgent(db)
    raw = [
        {"title": "Duplicate Portal Grant", "url": "https://scholarships.gov.in/dup-1", "raw_excerpt": "Telangana B.Tech grant 2027-03-01"},
        {"title": "Duplicate Portal Grant", "url": "https://scholarships.gov.in/dup-1", "raw_excerpt": "Telangana B.Tech grant 2027-03-01"},
    ]
    stored = proc.persist_unverified_discoveries(raw)
    db.commit()
    assert len(stored) == 1
    assert stored[0]["admin_approved"] is False
    db.close()

    # Tavily API failure handled gracefully without fabricating results
    with patch.object(
        ScholarshipSearchAgent,
        "search_tavily_web",
        return_value={
            "results": [],
            "status": "error",
            "message": "Tavily web search encountered an error (ConnectionError); falling back to verified local records.",
        },
    ):
        res = client.post(
            "/api/scholarships/search",
            headers=headers,
            json={"query": "Telangana engineering", "include_web_search": True},
        )
        assert res.status_code == 200
        data = res.json()
        assert data["total"] >= 1
        assert "falling back" in (data["web_search_notice"] or "").lower()


def test_llm_failure_fallback_and_rag_with_sources(env_setup):
    client, SessionFactory, ids = env_setup
    headers = _register_and_login(client, "rag@student.edu")

    # Test RAG indexing + grounded answer with source references using ephemeral ChromaDB
    db = SessionFactory()
    store = ScholarshipVectorStore(ephemeral=True)
    sch = db.query(Scholarship).filter(Scholarship.id == ids["active_id"]).first()
    store.index_scholarship(sch)

    rag = RAGAgent(db, vector_store=store)
    with patch("app.agents.rag_agent.get_gemini_llm", side_effect=RuntimeError("LLM API unavailable")):
        # Even if LLM fails or throws, RAG returns grounded fallback or safe error handling
        with patch("app.agents.rag_agent.get_gemini_llm", return_value=None):
            ans = rag.answer_question("Can a final-year student apply?", scholarship_id=ids["active_id"])
            assert ans["grounded"] is True
            assert len(ans["sources"]) >= 1
            assert "Telangana" in ans["sources"][0]["title"]

    # LLM failure during EligibilityVerificationAgent falls back cleanly to deterministic explanation
    with patch("app.agents.eligibility_agent.get_gemini_llm") as mock_llm:
        mock_llm.return_value.invoke.side_effect = RuntimeError("Gemini quota exceeded")
        elig_agent = EligibilityVerificationAgent(db)
        out = elig_agent.evaluate_for_student(user_id=2, scholarship_ids=[ids["active_id"]], use_llm_explanation=True)
        assert len(out) == 1
        assert out[0]["status"] in {"Insufficient information", "Eligible", "Not eligible", "Potentially eligible"}
    db.close()

    # Full Multi-Agent Orchestrator chat + SSE stream + history
    chat_res = client.post(
        "/api/agents/chat",
        headers=headers,
        json={"message": "I want to apply for a scholarship in Telangana for B.Tech with CGPA 8.5"},
    )
    assert chat_res.status_code == 200
    payload = chat_res.json()
    assert payload["intent"] in {"discover", "general"}
    assert len(payload["execution_events"]) > 0
    assert "state" in payload["proposed_profile_updates"] or "cgpa" in payload["proposed_profile_updates"]

    # Confirm profile updates via endpoint
    confirm = client.post(
        "/api/agents/profile-confirm",
        headers=headers,
        json={"updates": payload["proposed_profile_updates"], "confirmed": True},
    )
    assert confirm.status_code == 200
    assert confirm.json()["profile_completion"] > 0

    # SSE stream endpoint emits real step and result frames
    sse = client.post(
        "/api/agents/chat",
        headers=headers,
        json={"message": "Show scholarships with upcoming deadlines.", "session_id": payload["session_id"], "stream": True},
    )
    assert sse.status_code == 200
    assert "event: step" in sse.text
    assert "event: result" in sse.text

    hist = client.get("/api/chat/history", headers=headers)
    assert hist.status_code == 200
    assert len(hist.json()) == 1
    assert len(hist.json()[0]["messages"]) == 4


def test_document_upload_ocr_and_unauthorized_isolation(env_setup):
    client, _sf, ids = env_setup
    headers_a = _register_and_login(client, "student_a@student.edu", "Student A")
    headers_b = _register_and_login(client, "student_b@student.edu", "Student B")

    pdf_bytes = _make_synthetic_pdf_bytes(
        "OFFICIAL MARKS MEMO\nStudent Name: Student A\nCGPA: 8.95\nState: Telangana\nAnnual Income: INR 320000"
    )

    # Reject invalid file extension
    bad_up = client.post(
        "/api/documents/upload",
        headers=headers_a,
        files={"file": ("script.exe", b"MZ1234", "application/octet-stream")},
    )
    assert bad_up.status_code == 400

    # Upload valid synthetic PDF
    up = client.post(
        "/api/documents/upload",
        headers=headers_a,
        files={"file": ("marks_memo.pdf", pdf_bytes, "application/pdf")},
    )
    assert up.status_code == 201
    doc = up.json()
    assert doc["extracted_fields"].get("cgpa") == 8.95
    assert "authenticity" in doc["ocr_disclaimer"].lower()

    # Unauthorized access: Student B cannot confirm or delete Student A's document
    unauth_confirm = client.post(
        f"/api/documents/{doc['id']}/confirm",
        headers=headers_b,
        json={"confirmed_fields": {"cgpa": 9.9}, "apply_to_profile": False},
    )
    assert unauth_confirm.status_code == 404

    unauth_del = client.delete(f"/api/documents/{doc['id']}", headers=headers_b)
    assert unauth_del.status_code == 404

    # Student A confirms and syncs extracted fields to profile
    conf = client.post(
        f"/api/documents/{doc['id']}/confirm",
        headers=headers_a,
        json={"confirmed_fields": doc["extracted_fields"], "apply_to_profile": True},
    )
    assert conf.status_code == 200
    assert conf.json()["user_confirmed"] is True

    # Checklist reflects uploaded document
    chk = client.get(f"/api/documents/checklist/{ids['active_id']}", headers=headers_a)
    assert chk.status_code == 200
    assert chk.json()["readiness_percent"] > 0

    # Student A deletes document
    dele = client.delete(f"/api/documents/{doc['id']}", headers=headers_a)
    assert dele.status_code == 200


def test_save_application_tracking_and_deadline_notifications(env_setup):
    client, _sf, ids = env_setup
    headers = _register_and_login(client, "tracker@student.edu", "Tracker User")

    # Save scholarship
    save = client.post("/api/scholarships/save", headers=headers, json={"scholarship_id": ids["active_id"]})
    assert save.status_code == 200
    saved_list = client.get("/api/scholarships/saved", headers=headers)
    assert saved_list.status_code == 200
    assert saved_list.json()["total"] == 1

    # Application tracking
    app_create = client.post(
        "/api/applications",
        headers=headers,
        json={"scholarship_id": ids["active_id"], "status": "Preparing documents"},
    )
    assert app_create.status_code == 201
    app_id = app_create.json()["id"]

    app_patch = client.patch(
        f"/api/applications/{app_id}",
        headers=headers,
        json={"status": "Applied", "notes": "Submitted on ePASS"},
    )
    assert app_patch.status_code == 200
    assert app_patch.json()["status"] == "Applied"
    assert app_patch.json()["applied_at"] is not None

    # Deadline notifications (active_id has deadline in 10 days -> notification generated)
    notifs = client.get("/api/notifications", headers=headers)
    assert notifs.status_code == 200
    items = notifs.json()
    assert len(items) >= 1
    assert items[0]["is_read"] is False

    mark = client.patch(f"/api/notifications/{items[0]['id']}/read", headers=headers)
    assert mark.status_code == 200
    assert mark.json()["is_read"] is True

    # Recommendations endpoint returns scored list
    recs = client.get("/api/recommendations", headers=headers)
    assert recs.status_code == 200
    assert recs.json()["total"] >= 1
    assert "not award probability" in recs.json()["scoring_note"].lower()


def test_concurrent_eligibility_check_and_btech_oc_normalization(env_setup):
    from concurrent.futures import ThreadPoolExecutor

    client, _sf, ids = env_setup
    headers = _register_and_login(client, "concurrent@student.edu", "Prajwal Test")

    upd = client.patch(
        "/api/profile",
        headers=headers,
        json={
            "education_level": "Undergraduate",
            "course": "Btech",
            "branch": "cse",
            "academic_year": "4th year",
            "state": "TELANGANA",
            "city": "Karimnagar",
            "cgpa": 8.0,
            "annual_family_income": 120000,
            "category": "OC",
        },
    )
    assert upd.status_code == 200

    # Parallel calls simulating React StrictMode / simultaneous checks must not 500 on UNIQUE constraint
    with ThreadPoolExecutor(max_workers=4) as pool:
        responses = list(
            pool.map(
                lambda _: client.post("/api/eligibility/check", headers=headers, json={}),
                range(4),
            )
        )
    assert all(r.status_code == 200 for r in responses)
    active_res = next(r for r in responses[0].json()["results"] if r["scholarship_id"] == ids["active_id"])
    assert active_res["status"] == "Eligible"


def test_student_approved_application_notifies_admin_with_message(env_setup):
    from app.core.constants import UserRole
    from app.core.security import hash_password
    from app.models.user import User

    client, SessionLocal, ids = env_setup
    student_headers = _register_and_login(client, "winner@student.edu", "Winner Student")

    # Seed an active admin in the isolated DB and log in as Admin
    db = SessionLocal()
    admin_user = User(
        full_name="Test Admin",
        email="approvaladmin@test.edu",
        password_hash=hash_password("Admin@1234!"),
        role=UserRole.ADMIN.value,
        is_active=True,
        email_verified=True,
    )
    db.add(admin_user)
    db.commit()
    db.close()

    admin_login = client.post(
        "/api/auth/admin/login",
        json={"email": "approvaladmin@test.edu", "password": "Admin@1234!"},
    )
    assert admin_login.status_code == 200
    admin_headers = {"Authorization": f"Bearer {admin_login.json()['access_token']}"}

    # Student starts tracking application and marks it Approved with a message
    app_create = client.post(
        "/api/applications",
        headers=student_headers,
        json={"scholarship_id": ids["active_id"], "status": "Applied"},
    )
    assert app_create.status_code == 201
    app_id = app_create.json()["id"]

    msg = "I got scholarship regarding Telangana Merit Grant"
    app_patch = client.patch(
        f"/api/applications/{app_id}",
        headers=student_headers,
        json={"status": "Approved", "admin_message": msg},
    )
    assert app_patch.status_code == 200
    body = app_patch.json()
    assert body["status"] == "Approved"
    assert body["admin_message"] == msg
    assert body["admin_notified_at"] is not None

    # Admin dashboard receives the student's approval message and audit log
    admin_dash = client.get("/api/admin/dashboard", headers=admin_headers)
    assert admin_dash.status_code == 200
    dash_data = admin_dash.json()
    approvals = dash_data["student_approval_messages"]
    assert len(approvals) == 1
    assert approvals[0]["student_name"] == "Winner Student"
    assert approvals[0]["admin_message"] == msg
    assert any(a["action"] == "STUDENT_SCHOLARSHIP_APPROVED" for a in dash_data["recent_activities"])


def test_encrypted_pdf_upload_does_not_crash_and_unlocks_with_password(env_setup):
    client, _sf, _ids = env_setup
    headers = _register_and_login(client, "encrypted@student.edu", "Protected Pdf Student")

    encrypted_bytes = _make_encrypted_pdf_bytes(
        "Annual Family Income: INR 150000\nCGPA: 8.7\nState: Telangana",
        user_pw="SECRET123",
        owner_pw="OWNER123",
    )

    # Uploading encrypted PDF without password succeeds gracefully as Needs review (no 500)
    up_locked = client.post(
        "/api/documents/upload",
        headers=headers,
        files={"file": ("EAadhaar_sample.pdf", encrypted_bytes, "application/pdf")},
    )
    assert up_locked.status_code == 201
    locked_body = up_locked.json()
    assert locked_body["status"] == "Needs review"
    assert "password-protected" in (locked_body["comparison"].get("engine_note") or "").lower()

    # Uploading with the PDF password verifies & extracts fields cleanly
    up_unlocked = client.post(
        "/api/documents/upload",
        headers=headers,
        data={"pdf_password": "SECRET123", "confirm_pdf_password": "SECRET123"},
        files={"file": ("EAadhaar_sample.pdf", encrypted_bytes, "application/pdf")},
    )
    assert up_unlocked.status_code == 201
    unlocked_body = up_unlocked.json()
    assert unlocked_body["is_password_protected"] is True
    assert unlocked_body["extracted_fields"].get("annual_family_income") == 150000.0
    assert unlocked_body["extracted_fields"].get("cgpa") == 8.7

    # Wrong password on encrypted PDF upload fails verification with 400
    bad_pw = client.post(
        "/api/documents/upload",
        headers=headers,
        data={"pdf_password": "WRONGPW", "confirm_pdf_password": "WRONGPW"},
        files={"file": ("EAadhaar_sample.pdf", encrypted_bytes, "application/pdf")},
    )
    assert bad_pw.status_code == 400


def test_student_and_admin_document_preview_endpoints(env_setup):
    from app.core.constants import UserRole
    from app.core.security import hash_password
    from app.models.user import User

    client, SessionLocal, _ids = env_setup
    owner_headers = _register_and_login(client, "previewowner@student.edu", "Preview Owner")
    other_headers = _register_and_login(client, "previewother@student.edu", "Preview Other")

    db = SessionLocal()
    db.add(
        User(
            full_name="Preview Admin",
            email="previewadmin@test.edu",
            password_hash=hash_password("Admin@1234!"),
            role=UserRole.ADMIN.value,
            is_active=True,
            email_verified=True,
        )
    )
    db.commit()
    db.close()

    admin_login = client.post(
        "/api/auth/admin/login",
        json={"email": "previewadmin@test.edu", "password": "Admin@1234!"},
    )
    assert admin_login.status_code == 200
    admin_headers = {"Authorization": f"Bearer {admin_login.json()['access_token']}"}

    pdf_bytes = _make_synthetic_pdf_bytes("Marks Memo CGPA: 8.9 State: Telangana")

    up = client.post(
        "/api/documents/upload",
        headers=owner_headers,
        files={"file": ("marks_preview.pdf", pdf_bytes, "application/pdf")},
    )
    assert up.status_code == 201
    doc_id = up.json()["id"]

    # Owner can preview inline
    own_prev = client.get(f"/api/documents/{doc_id}/preview", headers=owner_headers)
    assert own_prev.status_code == 200
    assert own_prev.headers["content-type"].startswith("application/pdf")
    assert own_prev.content.startswith(b"%PDF")

    # Another student is isolated (404)
    other_prev = client.get(f"/api/documents/{doc_id}/preview", headers=other_headers)
    assert other_prev.status_code == 404

    # Admin can preview student uploaded document
    admin_prev = client.get(f"/api/admin/documents/student/{doc_id}/preview", headers=admin_headers)
    assert admin_prev.status_code == 200
    assert admin_prev.content.startswith(b"%PDF")


def test_profile_photo_upload_preview_admin_view_and_delete(env_setup):
    import io
    from PIL import Image
    from app.core.constants import UserRole
    from app.core.security import hash_password
    from app.models.user import User

    client, SessionLocal, _ids = env_setup
    student_headers = _register_and_login(client, "photostudent@student.edu", "Photo Student")

    db = SessionLocal()
    db.add(
        User(
            full_name="Photo Admin",
            email="photoadmin@test.edu",
            password_hash=hash_password("Admin@1234!"),
            role=UserRole.ADMIN.value,
            is_active=True,
            email_verified=True,
        )
    )
    db.commit()
    db.close()

    admin_login = client.post(
        "/api/auth/admin/login",
        json={"email": "photoadmin@test.edu", "password": "Admin@1234!"},
    )
    assert admin_login.status_code == 200
    admin_headers = {"Authorization": f"Bearer {admin_login.json()['access_token']}"}

    buf = io.BytesIO()
    Image.new("RGB", (60, 60), color=(37, 99, 235)).save(buf, format="PNG")
    png_bytes = buf.getvalue()

    # Upload PNG profile photo
    up = client.post(
        "/api/profile/photo",
        headers=student_headers,
        files={"file": ("passport.png", png_bytes, "image/png")},
    )
    assert up.status_code == 200
    assert up.json()["has_profile_photo"] is True
    student_id = up.json()["user_id"]

    # Reject non-image upload as 400
    bad = client.post(
        "/api/profile/photo",
        headers=student_headers,
        files={"file": ("resume.pdf", b"%PDF-1.4\n", "application/pdf")},
    )
    assert bad.status_code == 400

    # Student can view own photo
    own_photo = client.get("/api/profile/photo", headers=student_headers)
    assert own_photo.status_code == 200
    assert own_photo.headers["content-type"].startswith("image/png")

    # Admin can view student photo
    adm_photo = client.get(f"/api/admin/students/{student_id}/photo", headers=admin_headers)
    assert adm_photo.status_code == 200
    assert adm_photo.headers["content-type"].startswith("image/png")

    # Delete photo removes it cleanly
    dele = client.delete("/api/profile/photo", headers=student_headers)
    assert dele.status_code == 200
    assert dele.json()["has_profile_photo"] is False
    assert client.get("/api/profile/photo", headers=student_headers).status_code == 404


def test_encrypted_pdf_unlocked_preview_and_admin_mime_type(env_setup):
    from app.core.constants import UserRole
    from app.core.security import hash_password
    from app.models.user import User

    client, SessionLocal, _ids = env_setup
    headers = _register_and_login(client, "lockpreview@student.edu", "Lock Preview Student")

    db = SessionLocal()
    db.add(
        User(
            full_name="MIME Admin",
            email="mimeadmin@test.edu",
            password_hash=hash_password("Admin@1234!"),
            role=UserRole.ADMIN.value,
            is_active=True,
            email_verified=True,
        )
    )
    db.commit()
    db.close()

    admin_login = client.post(
        "/api/auth/admin/login",
        json={"email": "mimeadmin@test.edu", "password": "Admin@1234!"},
    )
    assert admin_login.status_code == 200
    admin_headers = {"Authorization": f"Bearer {admin_login.json()['access_token']}"}

    encrypted_bytes = _make_encrypted_pdf_bytes(
        "Protected EAadhaar Content",
        user_pw="PASS999",
        owner_pw="OWN999",
    )

    # 1) Uploaded without password -> preview requires X-PDF-Password (423), then succeeds (200)
    up_locked = client.post(
        "/api/documents/upload",
        headers=headers,
        files={"file": ("locked_doc.pdf", encrypted_bytes, "application/pdf")},
    )
    assert up_locked.status_code == 201
    locked_id = up_locked.json()["id"]

    assert client.get(f"/api/documents/{locked_id}/preview", headers=headers).status_code == 423
    unlocked_prev = client.get(
        f"/api/documents/{locked_id}/preview",
        headers={**headers, "X-PDF-Password": "PASS999"},
    )
    assert unlocked_prev.status_code == 200
    assert unlocked_prev.content.startswith(b"%PDF")

    # 2) Uploaded WITH password -> stays password-protected for BOTH Student and Admin previews!
    bad_confirm = client.post(
        "/api/documents/upload",
        headers=headers,
        data={"pdf_password": "PASS999", "confirm_pdf_password": "MISMATCH"},
        files={"file": ("unlocked_doc.pdf", encrypted_bytes, "application/pdf")},
    )
    assert bad_confirm.status_code == 400

    up_protected = client.post(
        "/api/documents/upload",
        headers=headers,
        data={"pdf_password": "PASS999", "confirm_pdf_password": "PASS999"},
        files={"file": ("protected_doc.pdf", encrypted_bytes, "application/pdf")},
    )
    assert up_protected.status_code == 201
    protected_id = up_protected.json()["id"]
    assert up_protected.json()["is_password_protected"] is True

    # Student preview without/wrong password returns 423; with correct password returns 200
    assert client.get(f"/api/documents/{protected_id}/preview", headers=headers).status_code == 423
    assert client.get(
        f"/api/documents/{protected_id}/preview",
        headers={**headers, "X-PDF-Password": "WRONG"},
    ).status_code == 423
    assert client.get(
        f"/api/documents/{protected_id}/preview",
        headers={**headers, "X-PDF-Password": "PASS999"},
    ).status_code == 200

    # Admin preview on password-protected document ALSO requires the password (423 -> 200)
    assert client.get(
        f"/api/admin/documents/student/{protected_id}/preview",
        headers=admin_headers,
    ).status_code == 423
    assert client.get(
        f"/api/admin/documents/student/{protected_id}/preview",
        headers={**admin_headers, "X-PDF-Password": "PASS999"},
    ).status_code == 200

    # Admin documents overview includes mime_type and is_password_protected
    admin_docs = client.get("/api/admin/documents", headers=admin_headers)
    assert admin_docs.status_code == 200
    assert all("mime_type" in row and "is_password_protected" in row for row in admin_docs.json()["student_documents"])


def test_assistant_exact_qa_and_out_of_catalog_handling(env_setup):
    client, _SessionFactory, _ids = env_setup
    headers = _register_and_login(client, "qastudent@student.edu")

    # Exact factual question on income limit (not in preset prompt list)
    income_res = client.post(
        "/api/agents/chat",
        headers=headers,
        json={"message": "What is the maximum family income for Telangana Engineering scholarship?"},
    )
    assert income_res.status_code == 200
    income_data = income_res.json()
    assert income_data["intent"] == "rag_qa"
    assert "500,000" in income_data["reply"]
    assert "External Tool Notice" not in income_data["reply"]

    # Out-of-catalog scholarship question states honestly it is not in verified catalog
    unknown_res = client.post(
        "/api/agents/chat",
        headers=headers,
        json={"message": "Tell me about MITACS Globalink scholarship"},
    )
    assert unknown_res.status_code == 200
    unknown_data = unknown_res.json()
    assert "could not find" in unknown_data["reply"].lower()
    assert unknown_data["rag_sources"] == []

    # Unmatched discover query does not fabricate or return irrelevant scholarships
    mbbs_res = client.post(
        "/api/agents/chat",
        headers=headers,
        json={"message": "Are there any scholarships for MBBS medical students?"},
    )
    assert mbbs_res.status_code == 200
    mbbs_data = mbbs_res.json()
    assert mbbs_data["scholarships"] == []
    assert "no verified scholarships matching" in mbbs_data["reply"].lower()


def test_profile_mandatory_fields_enforcement(env_setup):
    client, _SessionFactory, _ids = env_setup
    headers = _register_and_login(client, "mandatoryprofile@student.edu", "Kiran Kumar")

    # Rejects incomplete profile when require_all=True
    incomplete_res = client.patch(
        "/api/profile",
        headers=headers,
        json={"full_name": "Kiran Kumar", "state": "Telangana", "require_all": True},
    )
    assert incomplete_res.status_code == 400
    assert "mandatory" in incomplete_res.json()["detail"].lower()

    # Accepts complete profile when all mandatory fields are supplied
    complete_res = client.patch(
        "/api/profile",
        headers=headers,
        json={
            "full_name": "Kiran Kumar",
            "phone": "9876543210",
            "date_of_birth": "2004-08-12",
            "gender": "Male",
            "category": "General / OC",
            "state": "Telangana",
            "city": "Karimnagar",
            "education_level": "Undergraduate",
            "course": "B.Tech",
            "branch": "Computer Science & Engineering (CSE)",
            "institution": "JNTU Hyderabad",
            "academic_year": "4th Year",
            "cgpa": 8.6,
            "annual_family_income": 250000,
            "require_all": True,
        },
    )
    assert complete_res.status_code == 200
    assert complete_res.json()["profile_completion"] == 100
