"""Pydantic response models — the JSON contract consumed by web/iOS clients."""
from __future__ import annotations

from typing import List

from pydantic import BaseModel, EmailStr, Field


class Signal(BaseModel):
    ticker: str = Field(..., examples=["RELIANCE.NS"])
    strategy: str = Field(..., examples=["20/50/200 EMA Pullback"])
    strategy_code: str = Field(..., examples=["A"])
    date_triggered: str = Field(..., examples=["2026-06-05"])
    entry: float
    stop_loss: float
    target: float
    atr: float
    risk_reward: float


class WatchlistItem(BaseModel):
    ticker: str
    close: float
    change_pct: float
    date: str


class SignalsResponse(BaseModel):
    generated_at: str
    count: int
    average_risk_reward: float
    signals: List[Signal]


class WatchlistResponse(BaseModel):
    generated_at: str
    items: List[WatchlistItem]


class SearchResult(BaseModel):
    ticker: str
    name: str


class SearchResponse(BaseModel):
    query: str
    results: List[SearchResult]


# --- Auth ------------------------------------------------------------------
class SignupRequest(BaseModel):
    email: EmailStr
    password: str = Field(..., min_length=8, max_length=128)


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(..., min_length=1, max_length=128)


class UserResponse(BaseModel):
    id: int
    email: EmailStr


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    expires_in: int  # seconds
    user: UserResponse


class ForgotPasswordRequest(BaseModel):
    email: EmailStr


class ResetPasswordRequest(BaseModel):
    email: EmailStr
    code: str = Field(..., min_length=4, max_length=12)
    new_password: str = Field(..., min_length=8, max_length=128)


class MessageResponse(BaseModel):
    message: str
