from datetime import timedelta
from pathlib import Path
from unittest.mock import patch

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.core.security import utc_now
from app.database import Base, get_db
from app.main import app
from app.models.otp_code import OtpVerification


@pytest.fixture()
def otp_client(tmp_path: Path):
    db_file = tmp_path / "test_otp.db"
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
    with TestClient(app) as client:
        yield client, TestingSessionLocal
    app.dependency_overrides.clear()
    engine.dispose()


def test_registration_otp_and_forgot_password_flow(otp_client):
    client, SessionFactory = otp_client
    sent = {}

    def fake_send(to_email: str, otp_code: str, purpose: str, recipient_name: str = "Student"):
        sent["email"] = to_email
        sent["otp"] = otp_code
        sent["purpose"] = purpose

    with patch("app.services.auth_service.EmailService.send_otp_email", side_effect=fake_send):
        # 1. Cannot register without requesting OTP first
        bad_reg = client.post(
            "/api/auth/register",
            json={
                "full_name": "Prajwal Test",
                "email": "prajwal@test.edu",
                "phone": "9876543210",
                "password": "Password@123",
                "confirm_password": "Password@123",
                "agree_to_terms": True,
                "otp_code": "123456",
            },
        )
        assert bad_reg.status_code == 400

        # 2. Request registration OTP
        req = client.post(
            "/api/auth/register/request-otp",
            json={"email": "prajwal@test.edu", "full_name": "Prajwal Test"},
        )
        assert req.status_code == 200
        assert sent["purpose"] == "REGISTER"

        # 3. Wrong OTP increments attempts and fails
        wrong = client.post(
            "/api/auth/register",
            json={
                "full_name": "Prajwal Test",
                "email": "prajwal@test.edu",
                "phone": "9876543210",
                "password": "Password@123",
                "confirm_password": "Password@123",
                "agree_to_terms": True,
                "otp_code": "000000" if sent["otp"] != "000000" else "999999",
            },
        )
        assert wrong.status_code == 400

        # 4. Valid OTP succeeds
        good = client.post(
            "/api/auth/register",
            json={
                "full_name": "Prajwal Test",
                "email": "prajwal@test.edu",
                "phone": "9876543210",
                "password": "Password@123",
                "confirm_password": "Password@123",
                "agree_to_terms": True,
                "otp_code": sent["otp"],
            },
        )
        assert good.status_code == 201
        assert good.json()["email_verified"] is True

        # 5. Forgot password OTP request & reset
        fp_req = client.post(
            "/api/auth/forgot-password/request-otp",
            json={"email": "prajwal@test.edu"},
        )
        assert fp_req.status_code == 200
        assert sent["purpose"] == "RESET_PASSWORD"

        fp_reset = client.post(
            "/api/auth/forgot-password/reset",
            json={
                "email": "prajwal@test.edu",
                "otp_code": sent["otp"],
                "new_password": "NewPassword@456",
                "confirm_password": "NewPassword@456",
            },
        )
        assert fp_reset.status_code == 200

    # 6. Old password fails, new password succeeds
    old_login = client.post(
        "/api/auth/login",
        json={"email": "prajwal@test.edu", "password": "Password@123"},
    )
    assert old_login.status_code == 401

    new_login = client.post(
        "/api/auth/login",
        json={"email": "prajwal@test.edu", "password": "NewPassword@456"},
    )
    assert new_login.status_code == 200

    # 7. Expired OTP rejected
    with patch("app.services.auth_service.EmailService.send_otp_email", side_effect=fake_send):
        client.post("/api/auth/forgot-password/request-otp", json={"email": "prajwal@test.edu"})
        db = SessionFactory()
        row = db.query(OtpVerification).filter(OtpVerification.is_used.is_(False)).first()
        row.expires_at = utc_now() - timedelta(minutes=1)
        db.commit()
        db.close()

        exp_res = client.post(
            "/api/auth/forgot-password/reset",
            json={
                "email": "prajwal@test.edu",
                "otp_code": sent["otp"],
                "new_password": "Another@Password1",
                "confirm_password": "Another@Password1",
            },
        )
        assert exp_res.status_code == 400
        assert "expired" in exp_res.json()["detail"].lower()
