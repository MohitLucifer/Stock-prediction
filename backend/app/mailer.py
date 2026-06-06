"""Minimal SMTP email sender with a development console fallback.

If SMTP isn't configured (no ``SMTP_HOST``), emails are logged to the server
console instead of sent — so the password-reset flow stays fully testable in
local development without an email provider.
"""
from __future__ import annotations

import logging
import smtplib
from email.message import EmailMessage

from .config import settings

logger = logging.getLogger(__name__)


def send_email(to: str, subject: str, body: str) -> bool:
    """Send a plaintext email. Returns True if handed off (or logged in dev)."""
    if not settings.smtp_configured:
        logger.warning(
            "SMTP not configured — email to %s NOT sent. Subject: %s\n%s",
            to,
            subject,
            body,
        )
        return True  # treated as success so dev flow continues

    msg = EmailMessage()
    msg["From"] = settings.smtp_from
    msg["To"] = to
    msg["Subject"] = subject
    msg.set_content(body)

    try:
        with smtplib.SMTP(settings.smtp_host, settings.smtp_port, timeout=15) as server:
            if settings.smtp_use_tls:
                server.starttls()
            if settings.smtp_user:
                server.login(settings.smtp_user, settings.smtp_password)
            server.send_message(msg)
        logger.info("Sent email to %s (subject=%s)", to, subject)
        return True
    except Exception as exc:  # pragma: no cover - network/provider dependent
        logger.error("Failed to send email to %s: %s", to, exc)
        return False


def send_otp_email(to: str, code: str, expire_minutes: int) -> bool:
    subject = "Your IndiSwing AI password reset code"
    body = (
        f"Your password reset code is: {code}\n\n"
        f"It expires in {expire_minutes} minutes. If you didn't request this, "
        f"you can safely ignore this email.\n\n— IndiSwing AI"
    )
    return send_email(to, subject, body)
