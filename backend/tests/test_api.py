from pathlib import Path
from unittest.mock import patch
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.core.constants import UserRole
from app.core.security import hash_password
from app.database import Base, get_db
from app.main import app
from app.models.user import User


@pytest.fixture()
def client(tmp_path: Path):
    db_file = tmp_path / "test_scholarship.db"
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

    # Seed one test admin account inside isolated test database
    db = TestingSessionLocal()
    admin = User(
        full_name="Test Admin",
        email="admin@test.edu",
        password_hash=hash_password("Admin@1234!"),
        role=UserRole.ADMIN.value,
        is_active=True,
    )
    db.add(admin)
    db.commit()
    db.close()

    with TestClient(app) as test_client:
        yield test_client

    app.dependency_overrides.clear()
    engine.dispose()


def test_student_registration_login_and_rbac(client: TestClient):
    captured = {}

    def fake_send_otp(to_email: str, otp_code: str, purpose: str, recipient_name: str = "Student"):
        captured["otp"] = otp_code

    with patch("app.services.auth_service.EmailService.send_otp_email", side_effect=fake_send_otp):
        otp_req = client.post(
            "/api/auth/register/request-otp",
            json={"email": "ananya@student.edu", "full_name": "Ananya Sharma"},
        )
        assert otp_req.status_code == 200

        # Register student with verified OTP
        reg = client.post(
            "/api/auth/register",
            json={
                "full_name": "Ananya Sharma",
                "email": "ananya@student.edu",
                "phone": "9876543210",
                "password": "Student@1234",
                "confirm_password": "Student@1234",
                "agree_to_terms": True,
                "otp_code": captured["otp"],
            },
        )
    assert reg.status_code == 201
    assert reg.json()["role"] == "STUDENT"
    assert reg.json()["email_verified"] is True
    assert "password_hash" not in reg.json()

    # Duplicate email blocked
    dup = client.post(
        "/api/auth/register",
        json={
            "full_name": "Ananya Duplicate",
            "email": "ananya@student.edu",
            "phone": "9876543210",
            "password": "Student@1234",
            "confirm_password": "Student@1234",
            "agree_to_terms": True,
            "otp_code": "123456",
        },
    )
    assert dup.status_code == 409

    # Student cannot log into admin portal
    bad_admin = client.post(
        "/api/auth/admin/login",
        json={"email": "ananya@student.edu", "password": "Student@1234"},
    )
    assert bad_admin.status_code == 403

    # Student login succeeds
    login = client.post(
        "/api/auth/login",
        json={"email": "ananya@student.edu", "password": "Student@1234"},
    )
    assert login.status_code == 200
    student_token = login.json()["access_token"]
    headers = {"Authorization": f"Bearer {student_token}"}

    # Student cannot access admin routes
    admin_dash = client.get("/api/admin/dashboard", headers=headers)
    assert admin_dash.status_code == 403

    # Student profile update recalculates completion
    profile_put = client.put(
        "/api/student/profile",
        headers=headers,
        json={
            "state": "Telangana",
            "city": "Karimnagar",
            "education_level": "Undergraduate",
            "course": "B.Tech",
            "cgpa": 8.6,
        },
    )
    assert profile_put.status_code == 200
    assert profile_put.json()["profile_completion"] == 50

    dash = client.get("/api/student/dashboard", headers=headers)
    assert dash.status_code == 200
    assert dash.json()["student_name"] == "Ananya Sharma"


def test_verified_scholarship_workflow_and_contact(client: TestClient):
    # Admin login
    admin_login = client.post(
        "/api/auth/admin/login",
        json={"email": "admin@test.edu", "password": "Admin@1234!"},
    )
    assert admin_login.status_code == 200
    admin_headers = {"Authorization": f"Bearer {admin_login.json()['access_token']}"}

    # Create provider (starts PENDING)
    prov = client.post(
        "/api/admin/providers",
        headers=admin_headers,
        json={
            "provider_name": "[DEMO] Test Foundation",
            "provider_type": "Trust / Foundation",
            "official_website": "https://example.org",
            "registration_number": "REG-100",
        },
    )
    assert prov.status_code == 201
    provider_id = prov.json()["id"]

    # Create scholarship (starts PENDING, admin_approved=False)
    sch = client.post(
        "/api/admin/scholarships",
        headers=admin_headers,
        json={
            "scholarship_name": "[DEMO] Merit Scholarship",
            "provider_id": provider_id,
            "description": "Demonstration scholarship for automated API testing.",
            "scholarship_amount": 25000,
            "education_level": "Undergraduate",
            "course": "B.Tech",
            "scholarship_category": "Merit",
            "eligibility_summary": "Demo CGPA >= 8.0",
            "official_source_url": "https://example.org/merit",
            "is_demo": True,
        },
    )
    assert sch.status_code == 201
    scholarship_id = sch.json()["id"]

    # Must NOT appear in public verified endpoint before verification + approval
    pub_before = client.get("/api/scholarships")
    assert pub_before.status_code == 200
    assert pub_before.json()["total"] == 0

    # Cannot approve scholarship before provider is verified
    premature_approve = client.post(
        f"/api/admin/scholarships/{scholarship_id}/approve",
        headers=admin_headers,
        json={
            "verification_type": "Official URL Check",
            "evidence_description": "Checked official website.",
        },
    )
    assert premature_approve.status_code == 400

    # Verify provider first
    verify_prov = client.post(
        f"/api/admin/providers/{provider_id}/verify",
        headers=admin_headers,
        json={
            "verification_method": "Registry Lookup",
            "evidence_url": "https://example.org/reg",
            "verification_result": "VERIFIED",
        },
    )
    assert verify_prov.status_code == 200
    assert verify_prov.json()["verification_status"] == "VERIFIED"

    # Now approve scholarship with evidence
    approve = client.post(
        f"/api/admin/scholarships/{scholarship_id}/approve",
        headers=admin_headers,
        json={
            "verification_type": "Official Notice Check",
            "evidence_description": "Verified official circular PDF.",
            "evidence_url": "https://example.org/merit",
        },
    )
    assert approve.status_code == 200
    assert approve.json()["admin_approved"] is True

    # Now visible on public scholarships endpoint
    pub_after = client.get("/api/scholarships")
    assert pub_after.status_code == 200
    assert pub_after.json()["total"] == 1

    # Contact form stores submission
    contact = client.post(
        "/api/contact",
        json={
            "name": "Rahul Verma",
            "email": "rahul@example.com",
            "subject": "Verification Question",
            "message": "How long does provider verification usually take?",
        },
    )
    assert contact.status_code == 201
    assert contact.json()["email"] == "rahul@example.com"
