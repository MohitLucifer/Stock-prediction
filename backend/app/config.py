"""Application configuration and tunable strategy parameters.

Values are sourced from environment variables where it makes sense so the
service can be configured per-deployment (e.g. US/EU infra, different
watchlists) without code changes.
"""
from __future__ import annotations

import os
from dataclasses import dataclass, field
from typing import List

# Load backend/.env (if present) into the environment before settings are read,
# so local dev works with a plain `uvicorn app.main:app` (no --env-file needed).
try:
    from dotenv import load_dotenv

    _ENV_PATH = os.path.join(os.path.dirname(__file__), "..", ".env")
    load_dotenv(_ENV_PATH)
except ImportError:  # python-dotenv not installed — env vars still work
    pass


def _csv_env(name: str, default: List[str]) -> List[str]:
    raw = os.getenv(name)
    if not raw:
        return default
    return [item.strip() for item in raw.split(",") if item.strip()]


# Default NSE watchlist (Yahoo Finance uses the ".NS" suffix for NSE tickers).
DEFAULT_WATCHLIST: List[str] = [
    "RELIANCE.NS",
    "TCS.NS",
    "INFY.NS",
    "HDFCBANK.NS",
    "ICICIBANK.NS",
    "BHARTIARTL.NS",
]


@dataclass(frozen=True)
class Settings:
    # Tickers to scan.
    watchlist: List[str] = field(default_factory=lambda: _csv_env("WATCHLIST", DEFAULT_WATCHLIST))

    # How much history to pull for indicator warm-up (200 EMA needs a long lookback).
    history_period: str = os.getenv("HISTORY_PERIOD", "2y")
    history_interval: str = os.getenv("HISTORY_INTERVAL", "1d")

    # Indicator periods.
    ema_fast: int = int(os.getenv("EMA_FAST", "20"))
    ema_mid: int = int(os.getenv("EMA_MID", "50"))
    ema_slow: int = int(os.getenv("EMA_SLOW", "200"))
    rsi_period: int = int(os.getenv("RSI_PERIOD", "14"))
    atr_period: int = int(os.getenv("ATR_PERIOD", "14"))
    volume_sma_period: int = int(os.getenv("VOLUME_SMA_PERIOD", "20"))

    # Strategy thresholds.
    ema_pullback_threshold: float = float(os.getenv("EMA_PULLBACK_THRESHOLD", "0.005"))  # 0.5%
    rsi_breakout_level: float = float(os.getenv("RSI_BREAKOUT_LEVEL", "60"))
    volume_multiplier: float = float(os.getenv("VOLUME_MULTIPLIER", "1.5"))

    # Risk management (1:2 risk-to-reward).
    atr_stop_multiplier: float = float(os.getenv("ATR_STOP_MULTIPLIER", "2.0"))
    atr_target_multiplier: float = float(os.getenv("ATR_TARGET_MULTIPLIER", "4.0"))

    # In-memory cache TTL (seconds) for fetched market data.
    cache_ttl_seconds: int = int(os.getenv("CACHE_TTL_SECONDS", "900"))

    # CORS origins for the frontend dev server / deployed app.
    cors_origins: List[str] = field(
        default_factory=lambda: _csv_env(
            "CORS_ORIGINS",
            ["http://localhost:5173", "http://127.0.0.1:5173"],
        )
    )

    # --- Database -----------------------------------------------------------
    # Render/Heroku-style PostgreSQL URL. Falls back to a local SQLite file so
    # the app runs out-of-the-box in development. The "postgres://" scheme that
    # some providers emit is normalised to "postgresql://" in db.py.
    database_url: str = os.getenv(
        "DATABASE_URL",
        f"sqlite:///{os.path.join(os.path.dirname(__file__), '..', 'data', 'app.db')}",
    )

    # --- Auth / JWT ---------------------------------------------------------
    jwt_secret: str = os.getenv("JWT_SECRET", "dev-insecure-change-me")
    jwt_algorithm: str = os.getenv("JWT_ALGORITHM", "HS256")
    jwt_expire_minutes: int = int(os.getenv("JWT_EXPIRE_MINUTES", str(60 * 24 * 7)))  # 7 days

    # --- Password-reset OTP -------------------------------------------------
    otp_length: int = int(os.getenv("OTP_LENGTH", "6"))
    otp_expire_minutes: int = int(os.getenv("OTP_EXPIRE_MINUTES", "10"))
    otp_max_attempts: int = int(os.getenv("OTP_MAX_ATTEMPTS", "5"))

    # --- Email (SMTP) -------------------------------------------------------
    # When SMTP is not configured, OTPs are logged to the server console so the
    # flow remains testable in development.
    smtp_host: str = os.getenv("SMTP_HOST", "")
    smtp_port: int = int(os.getenv("SMTP_PORT", "587"))
    smtp_user: str = os.getenv("SMTP_USER", "")
    smtp_password: str = os.getenv("SMTP_PASSWORD", "")
    smtp_from: str = os.getenv("SMTP_FROM", "IndiSwing AI <no-reply@indiswing.ai>")
    smtp_use_tls: bool = os.getenv("SMTP_USE_TLS", "true").lower() in ("1", "true", "yes")

    @property
    def smtp_configured(self) -> bool:
        return bool(self.smtp_host and self.smtp_from)


settings = Settings()
