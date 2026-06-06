"""Market-data access layer.

Wraps yfinance with a tiny in-memory TTL cache so repeated dashboard refreshes
don't hammer the upstream API and stay within rate limits.
"""
from __future__ import annotations

import logging
import threading
import time
from typing import Dict, List, Optional, Tuple

import pandas as pd
import yfinance as yf

from .config import settings

logger = logging.getLogger(__name__)

# ticker -> (timestamp_fetched, dataframe)
_cache: Dict[str, Tuple[float, pd.DataFrame]] = {}
_lock = threading.Lock()


def _normalise(df: pd.DataFrame) -> pd.DataFrame:
    """Flatten yfinance output to a clean single-index OHLCV frame."""
    if df is None or df.empty:
        return pd.DataFrame()

    # yfinance can return a MultiIndex column frame when given a single ticker
    # with certain options; collapse it to the price level.
    if isinstance(df.columns, pd.MultiIndex):
        df.columns = df.columns.get_level_values(0)

    keep = ["Open", "High", "Low", "Close", "Volume"]
    available = [c for c in keep if c in df.columns]
    df = df[available].copy()
    df = df.dropna(how="any")
    return df


def fetch_history(ticker: str, *, force_refresh: bool = False) -> pd.DataFrame:
    """Return ~1y of daily OHLCV candles for a ticker, with caching."""
    now = time.time()
    if not force_refresh:
        with _lock:
            cached = _cache.get(ticker)
        if cached and (now - cached[0]) < settings.cache_ttl_seconds:
            return cached[1]

    try:
        raw = yf.download(
            ticker,
            period=settings.history_period,
            interval=settings.history_interval,
            auto_adjust=False,
            progress=False,
            threads=False,
        )
    except Exception as exc:  # network/parse failures shouldn't crash the scan
        logger.warning("Failed to fetch %s: %s", ticker, exc)
        raw = pd.DataFrame()

    df = _normalise(raw)
    if not df.empty:
        with _lock:
            _cache[ticker] = (now, df)
    return df


def _chunks(items: List[str], size: int):
    for i in range(0, len(items), size):
        yield items[i:i + size]


def fetch_many(tickers: List[str], *, force_refresh: bool = False,
               chunk_size: int = 100) -> Dict[str, pd.DataFrame]:
    """Batch-download history for many tickers, populating the per-ticker cache.

    Far faster than sequential fetches for the screener: yfinance pulls a whole
    chunk in one request. Cached tickers are skipped unless force_refresh.
    """
    now = time.time()
    needed: List[str] = []
    for t in tickers:
        with _lock:
            cached = _cache.get(t)
        if force_refresh or not cached or (now - cached[0]) >= settings.cache_ttl_seconds:
            needed.append(t)

    for chunk in _chunks(needed, chunk_size):
        try:
            raw = yf.download(
                chunk,
                period=settings.history_period,
                interval=settings.history_interval,
                auto_adjust=False,
                progress=False,
                threads=True,
                group_by="ticker",
            )
        except Exception as exc:
            logger.warning("Batch fetch failed for %s: %s", chunk, exc)
            continue

        for t in chunk:
            try:
                if len(chunk) > 1 and isinstance(raw.columns, pd.MultiIndex):
                    sub = raw[t] if t in raw.columns.get_level_values(0) else None
                else:
                    sub = raw
                df = _normalise(sub) if sub is not None else pd.DataFrame()
                if not df.empty:
                    with _lock:
                        _cache[t] = (now, df)
            except Exception:
                continue

    result: Dict[str, pd.DataFrame] = {}
    with _lock:
        for t in tickers:
            if t in _cache:
                result[t] = _cache[t][1]
    return result


def latest_quote(ticker: str, *, force_refresh: bool = False) -> Optional[dict]:
    """Return latest close and daily % change for a ticker."""
    df = fetch_history(ticker, force_refresh=force_refresh)
    if df.empty or len(df) < 2:
        return None

    last = df.iloc[-1]
    prev = df.iloc[-2]
    last_close = float(last["Close"])
    prev_close = float(prev["Close"])
    change_pct = ((last_close - prev_close) / prev_close * 100.0) if prev_close else 0.0

    return {
        "ticker": ticker,
        "close": round(last_close, 2),
        "change_pct": round(change_pct, 2),
        "date": df.index[-1].strftime("%Y-%m-%d"),
    }
