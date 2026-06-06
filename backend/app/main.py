"""IndiSwing AI — FastAPI entrypoint.

Decoupled REST API exposing swing-trade signals and watchlist quotes as clean
JSON, suitable for the React dashboard and future native iOS clients.
"""
from __future__ import annotations

import logging
import threading
from datetime import datetime, timezone

from fastapi import Depends, FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from sqlalchemy.orm import Session

from .auth_routes import router as auth_router
from .backtest import run_backtest
from .config import settings
from .data import fetch_many, latest_quote
from .db import get_db, init_db
from .deps import get_current_user
from .models import User
from .scanner import scan_watchlist, screen_universe
from .universe import get_universe
from .universe import search as search_stocks
from .schemas import SearchResponse, SignalsResponse, WatchlistResponse
from .strategies import STRATEGIES as STRATEGY_REGISTRY
from .watchlist_repo import add_ticker, list_tickers, normalise_ticker, remove_ticker

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")

app = FastAPI(
    title="IndiSwing AI",
    description="Swing Trading Suggestion API for the Indian Stock Market (NSE).",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router)


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


@app.on_event("startup")
def _startup() -> None:
    """Create database tables, then warm the market-data cache in the background
    so the first full screener scan returns quickly."""
    init_db()

    def _warm():
        try:
            tickers = [sym for sym, _ in get_universe()]
            fetch_many(tickers)
            logging.getLogger(__name__).info("Prewarmed cache for %d tickers", len(tickers))
        except Exception as exc:  # pragma: no cover - best effort
            logging.getLogger(__name__).warning("Cache prewarm failed: %s", exc)

    threading.Thread(target=_warm, daemon=True).start()


class TickerBody(BaseModel):
    ticker: str


@app.get("/api/health")
def health() -> dict:
    return {"status": "ok"}


@app.get("/api/signals", response_model=SignalsResponse)
def get_signals(
    refresh: bool = Query(False, description="Bypass the data cache and re-fetch."),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> SignalsResponse:
    """Analyse the user's watchlist and return all active swing-trade signals."""
    signals = scan_watchlist(list_tickers(db, user), force_refresh=refresh)

    avg_rr = (
        round(sum(s["risk_reward"] for s in signals) / len(signals), 2)
        if signals
        else 0.0
    )

    return SignalsResponse(
        generated_at=_now_iso(),
        count=len(signals),
        average_risk_reward=avg_rr,
        signals=signals,
    )


@app.get("/api/watchlist", response_model=WatchlistResponse)
def get_watchlist(
    refresh: bool = Query(False, description="Bypass the data cache and re-fetch."),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> WatchlistResponse:
    """Return the user's tracked tickers with latest close and daily % change."""
    items = []
    for ticker in list_tickers(db, user):
        quote = latest_quote(ticker, force_refresh=refresh)
        if quote:
            items.append(quote)
    return WatchlistResponse(generated_at=_now_iso(), items=items)


@app.post("/api/watchlist")
def add_to_watchlist(
    body: TickerBody,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    """Add a ticker to the user's watchlist (validates that data exists)."""
    ticker = normalise_ticker(body.ticker)
    if not ticker:
        raise HTTPException(status_code=400, detail="Ticker is required.")
    if latest_quote(ticker) is None:
        raise HTTPException(
            status_code=404,
            detail=f"No market data found for '{ticker}'. Check the symbol.",
        )
    return {"watchlist": add_ticker(db, user, ticker)}


@app.delete("/api/watchlist/{ticker}")
def remove_from_watchlist(
    ticker: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    """Remove a ticker from the user's watchlist."""
    return {"watchlist": remove_ticker(db, user, ticker)}


@app.get("/api/search", response_model=SearchResponse)
def search(
    q: str = Query(..., min_length=1, description="Symbol or company name fragment."),
    limit: int = Query(10, ge=1, le=25),
) -> SearchResponse:
    """Search the NSE universe by symbol or company name."""
    return SearchResponse(query=q, results=search_stocks(q, limit=limit))


@app.get("/api/strategies")
def strategies() -> dict:
    """List the strategy identifiers available to the simulator/screener."""
    return {
        "strategies": [
            {"id": k, "label": v["label"], "description": v["description"]}
            for k, v in STRATEGY_REGISTRY.items()
        ]
    }


@app.get("/api/screener")
def screener(
    strategy: str = Query("supertrend", description="Strategy id to scan for."),
    limit: int = Query(500, ge=1, le=500, description="Max tickers to scan."),
    lookback: int = Query(5, ge=1, le=20, description="Trading days to look back for a trigger."),
    refresh: bool = Query(False),
) -> dict:
    """Scan the NSE universe for stocks recently triggering the chosen strategy."""
    if strategy not in STRATEGY_REGISTRY:
        raise HTTPException(status_code=400, detail=f"Unknown strategy '{strategy}'.")
    universe = get_universe()
    tickers = [sym for sym, _ in universe][:limit]
    names = {sym: name for sym, name in universe}
    signals = screen_universe(tickers, strategy, lookback=lookback, force_refresh=refresh)
    for s in signals:
        s["name"] = names.get(s["ticker"], "")
    return {
        "generated_at": _now_iso(),
        "strategy": strategy,
        "strategy_label": STRATEGY_REGISTRY[strategy]["label"],
        "scanned": len(tickers),
        "count": len(signals),
        "signals": signals,
    }


@app.get("/api/backtest")
def backtest(
    ticker: str = Query(..., description="Yahoo NSE symbol, e.g. RELIANCE.NS"),
    strategy: str = Query("supertrend"),
    short_ma: int = Query(20, ge=2, le=200),
    long_ma: int = Query(50, ge=3, le=400),
    rsi_threshold: float = Query(60.0, ge=1, le=99),
    risk_reward: float = Query(2.0, ge=0.5, le=10),
    refresh: bool = Query(False),
) -> dict:
    """Backtest a strategy on a single ticker and return chart-ready results."""
    return run_backtest(
        ticker,
        strategy=strategy,
        short_ma=short_ma,
        long_ma=long_ma,
        rsi_threshold=rsi_threshold,
        risk_reward=risk_reward,
        force_refresh=refresh,
    )
