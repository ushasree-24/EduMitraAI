import smtplib
from email.message import EmailMessage
from fastapi import HTTPException, status

from app.config import get_settings


class EmailService:
    """Sends transactional OTP verification emails via configured SMTP (Gmail App Password)."""

    @staticmethod
    def send_otp_email(to_email: str, otp_code: str, purpose: str, recipient_name: str = "Student") -> None:
        settings = get_settings()
        if not settings.smtp_configured:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="Email OTP service is not configured. Set SMTP_USER and SMTP_PASSWORD in backend/.env.",
            )

        from_email = (settings.SMTP_FROM_EMAIL or settings.SMTP_USER).strip()
        smtp_user = settings.SMTP_USER.strip()
        smtp_password = settings.SMTP_PASSWORD.replace(" ", "").strip()

        if purpose == "RESET_PASSWORD":
            subject = "Password Reset OTP — Scholarship Discovery Agent"
            heading = "Reset Your Password"
            action_line = "Use the one-time password (OTP) below to reset your Student Portal password."
        else:
            subject = "Verify Your Email (OTP) — Scholarship Discovery Agent"
            heading = "Verify Your Email Address"
            action_line = "Use the one-time password (OTP) below to complete your student account registration."

        msg = EmailMessage()
        msg["Subject"] = subject
        msg["From"] = f"{settings.SMTP_FROM_NAME} <{from_email}>"
        msg["To"] = to_email

        plain_text = (
            f"Hello {recipient_name},\n\n"
            f"{action_line}\n\n"
            f"Your 6-digit OTP is: {otp_code}\n\n"
            f"This code expires in {settings.OTP_EXPIRE_MINUTES} minutes. "
            "If you did not request this, please ignore this email.\n\n"
            "— Scholarship Eligibility Discovery Agent"
        )
        html_body = f"""
        <div style="font-family: Inter, Arial, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; background: #F5F8FD; border-radius: 16px;">
          <div style="background: #FFFFFF; border: 1px solid #E2E8F0; border-radius: 12px; padding: 28px;">
            <p style="font-size: 12px; font-weight: 700; color: #2563EB; text-transform: uppercase; letter-spacing: 0.06em; margin: 0 0 8px;">
              Scholarship Discovery Agent
            </p>
            <h2 style="color: #123B70; margin: 0 0 12px; font-size: 20px;">{heading}</h2>
            <p style="color: #475569; font-size: 14px; line-height: 1.6; margin: 0 0 20px;">
              Hello {recipient_name},<br/>{action_line}
            </p>
            <div style="background: #EEF4FB; border: 1px dashed #2563EB; border-radius: 10px; padding: 16px; text-align: center; margin-bottom: 20px;">
              <span style="font-size: 28px; font-weight: 800; letter-spacing: 8px; color: #123B70;">{otp_code}</span>
            </div>
            <p style="color: #64748B; font-size: 12px; line-height: 1.5; margin: 0;">
              This code is valid for <strong>{settings.OTP_EXPIRE_MINUTES} minutes</strong>. Never share your OTP with anyone.
            </p>
          </div>
        </div>
        """

        msg.set_content(plain_text)
        msg.add_alternative(html_body, subtype="html")

        try:
            with smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT, timeout=15) as server:
                server.ehlo()
                server.starttls()
                server.ehlo()
                server.login(smtp_user, smtp_password)
                server.send_message(msg)
        except Exception as exc:
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail=f"Failed to send verification email via SMTP ({type(exc).__name__}).",
            )
