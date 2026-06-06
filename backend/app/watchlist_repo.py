"""User-scoped watchlist persistence backed by the relational database.

Replaces the legacy global ``watchlist_store`` (JSON file). Each user owns their
own set of tickers via the ``watchlist_tickers`` table.
"""
from __future__ import annotations

from typing import List

from sqlalchemy import select
from sqlalchemy.orm import Session

from .config import settings
from .models import User, WatchlistTicker


def normalise_ticker(ticker: str) -> str:
    """Uppercase and ensure an NSE Yahoo suffix (``.NS``) when none is present."""
    t = (ticker or "").strip().upper()
    if not t:
        return ""
    if "." not in t:
        t = f"{t}.NS"
    return t


def list_tickers(db: Session, user: User) -> List[str]:
    rows = db.scalars(
        select(WatchlistTicker.ticker)
        .where(WatchlistTicker.user_id == user.id)
        .order_by(WatchlistTicker.id)
    ).all()
    return list(rows)


def add_ticker(db: Session, user: User, ticker: str) -> List[str]:
    t = normalise_ticker(ticker)
    if t:
        exists = db.scalar(
            select(WatchlistTicker).where(
                WatchlistTicker.user_id == user.id, WatchlistTicker.ticker == t
            )
        )
        if exists is None:
            db.add(WatchlistTicker(user_id=user.id, ticker=t))
            db.commit()
    return list_tickers(db, user)


def remove_ticker(db: Session, user: User, ticker: str) -> List[str]:
    t = normalise_ticker(ticker)
    row = db.scalar(
        select(WatchlistTicker).where(
            WatchlistTicker.user_id == user.id, WatchlistTicker.ticker == t
        )
    )
    if row is not None:
        db.delete(row)
        db.commit()
    return list_tickers(db, user)


def seed_default(db: Session, user: User) -> None:
    """Give brand-new users the default starter watchlist."""
    for ticker in settings.watchlist:
        t = normalise_ticker(ticker)
        if t:
            db.add(WatchlistTicker(user_id=user.id, ticker=t))
    db.commit()
