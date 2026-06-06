"""Authentication routes: signup, login, and current-user lookup.

Decoupled and JSON-oriented — the JWT is returned in the response body so any
client (web, native iOS) can store and replay it via the Authorization header.
No cookies, no server-rendered HTML.
"""
from __future__ import annotations

import logging
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from .config import settings
from .db import get_db
from .deps import get_current_user
from .mailer import send_otp_email
from .models import PasswordResetOTP, User
from .schemas import (
    ForgotPasswordRequest,
    LoginRequest,
    MessageResponse,
    ResetPasswordRequest,
    SignupRequest,
    TokenResponse,
    UserResponse,
)
from .security import (
    create_access_token,
    generate_otp,
    hash_otp,
    hash_password,
    verify_otp,
    verify_password,
)
from .watchlist_repo import seed_default

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/auth", tags=["auth"])

# Generic message — never reveals whether an email is registered.
_FORGOT_OK = "If an account exists for that email, a reset code has been sent."


def _token_for(user: User) -> TokenResponse:
    token = create_access_token(user.id)
    return TokenResponse(
        access_token=token,
        expires_in=settings.jwt_expire_minutes * 60,
        user=UserResponse(id=user.id, email=user.email),
    )


@router.post("/signup", response_model=TokenResponse, status_code=status.HTTP_201_CREATED)
def signup(body: SignupRequest, db: Session = Depends(get_db)) -> TokenResponse:
    email = body.email.lower().strip()
    existing = db.scalar(select(User).where(User.email == email))
    if existing is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists.",
        )
    user = User(email=email, password_hash=hash_password(body.password))
    db.add(user)
    db.commit()
    db.refresh(user)
    # Give new users the default starter watchlist.
    seed_default(db, user)
    return _token_for(user)


@router.post("/login", response_model=TokenResponse)
def login(body: LoginRequest, db: Session = Depends(get_db)) -> TokenResponse:
    email = body.email.lower().strip()
    user = db.scalar(select(User).where(User.email == email))
    if user is None or not verify_password(body.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password.",
        )
    return _token_for(user)


@router.get("/me", response_model=UserResponse)
def me(user: User = Depends(get_current_user)) -> UserResponse:
    return UserResponse(id=user.id, email=user.email)


@router.post("/forgot-password", response_model=MessageResponse)
def forgot_password(body: ForgotPasswordRequest, db: Session = Depends(get_db)) -> MessageResponse:
    """Email a one-time reset code if the account exists.

    Always returns the same generic message so the endpoint can't be used to
    enumerate which emails are registered.
    """
    email = body.email.lower().strip()
    user = db.scalar(select(User).where(User.email == email))
    if user is not None:
        # Invalidate any outstanding codes, then issue a fresh one.
        for otp in user.reset_otps:
            if not otp.used:
                otp.used = True
        code = generate_otp(settings.otp_length)
        expires = datetime.now(timezone.utc) + timedelta(minutes=settings.otp_expire_minutes)
        db.add(PasswordResetOTP(user_id=user.id, code_hash=hash_otp(code), expires_at=expires))
        db.commit()
        send_otp_email(user.email, code, settings.otp_expire_minutes)
    return MessageResponse(message=_FORGOT_OK)


@router.post("/reset-password", response_model=MessageResponse)
def reset_password(body: ResetPasswordRequest, db: Session = Depends(get_db)) -> MessageResponse:
    """Verify the OTP and set a new password."""
    invalid = HTTPException(
        status_code=status.HTTP_400_BAD_REQUEST,
        detail="Invalid or expired reset code.",
    )
    email = body.email.lower().strip()
    user = db.scalar(select(User).where(User.email == email))
    if user is None:
        raise invalid

    otp = db.scalar(
        select(PasswordResetOTP)
        .where(PasswordResetOTP.user_id == user.id, PasswordResetOTP.used.is_(False))
        .order_by(PasswordResetOTP.id.desc())
    )
    if otp is None:
        raise invalid

    now = datetime.now(timezone.utc)
    expires_at = otp.expires_at
    if expires_at.tzinfo is None:  # SQLite returns naive datetimes
        expires_at = expires_at.replace(tzinfo=timezone.utc)

    if expires_at < now:
        otp.used = True
        db.commit()
        raise invalid

    if otp.attempts >= settings.otp_max_attempts:
        otp.used = True
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many attempts. Request a new reset code.",
        )

    if not verify_otp(body.code.strip(), otp.code_hash):
        otp.attempts += 1
        db.commit()
        raise invalid

    user.password_hash = hash_password(body.new_password)
    otp.used = True
    db.commit()
    return MessageResponse(message="Password updated. You can now log in.")
