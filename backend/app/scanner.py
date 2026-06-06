"""Live signal engine.

Evaluates strategies on the *latest* candle. Used by:
* the watchlist scanner (all strategies across the user's watchlist), and
* the screener (one strategy across the whole NSE universe).

Every buy signal carries ATR-based risk levels (default 1:2 R:R).
"""
from __future__ import annotations

import logging
from typing import Dict, List, Optional

import pandas as pd

from . import strategies as strat
from .config import settings
from .data import fetch_history, fetch_many

logger = logging.getLogger(__name__)


def _risk_levels(entry: float, atr_value: float) -> dict:
    """Compute SL/Target from ATR with the configured multipliers (1:2 R:R)."""
    stop_loss = entry - settings.atr_stop_multiplier * atr_value
    target = entry + settings.atr_target_multiplier * atr_value
    risk = entry - stop_loss
    reward = target - entry
    rr = round(reward / risk, 2) if risk > 0 else 0.0
    return {
        "entry": round(entry, 2),
        "stop_loss": round(stop_loss, 2),
        "target": round(target, 2),
        "atr": round(atr_value, 2),
        "risk_reward": rr,
    }


def _enriched(raw: pd.DataFrame) -> Optional[pd.DataFrame]:
    if raw.empty or len(raw) < 2:
        return None
    df = strat.enrich(raw, short_ma=settings.ema_fast, long_ma=settings.ema_mid)
    df = df.dropna(subset=strat.WARMUP_COLUMNS)
    if len(df) < 2:
        return None
    return df


def _signals_from_df(ticker: str, df: pd.DataFrame, strategy_ids: List[str],
                     lookback: int = 1) -> List[dict]:
    """Build signals for a frame.

    ``lookback`` controls how recent a trigger must be: 1 means it must fire on
    the last candle (today); a larger window surfaces signals that triggered in
    the last few sessions (used by the screener).
    """
    out: List[dict] = []
    last_idx = len(df) - 1
    for sid in strategy_ids:
        series = strat.signal_series(
            df, sid, {"rsi_threshold": settings.rsi_breakout_level}
        ).to_numpy()
        # Most recent trigger within the lookback window.
        hit = None
        for i in range(last_idx, max(last_idx - lookback, -1), -1):
            if series[i]:
                hit = i
                break
        if hit is None:
            continue
        row = df.iloc[hit]
        out.append(
            {
                "ticker": ticker,
                "strategy": strat.strategy_label(sid),
                "strategy_code": sid,
                "date_triggered": df.index[hit].strftime("%Y-%m-%d"),
                "days_ago": int(last_idx - hit),
                **_risk_levels(float(row["Close"]), float(row["atr"])),
            }
        )
    return out


def scan_ticker(ticker: str, *, strategy_ids: Optional[List[str]] = None,
                force_refresh: bool = False) -> List[dict]:
    """Run the given strategies (default: all) on a ticker's latest candle."""
    raw = fetch_history(ticker, force_refresh=force_refresh)
    df = _enriched(raw)
    if df is None:
        return []
    return _signals_from_df(ticker, df, strategy_ids or list(strat.STRATEGIES.keys()))


def scan_watchlist(tickers: List[str], *, force_refresh: bool = False) -> List[dict]:
    """Scan the given watchlist tickers with all strategies."""
    all_signals: List[dict] = []
    for ticker in tickers:
        try:
            all_signals.extend(scan_ticker(ticker, force_refresh=force_refresh))
        except Exception as exc:  # one bad ticker shouldn't sink the whole scan
            logger.exception("Error scanning %s: %s", ticker, exc)
    return all_signals


def screen_universe(tickers: List[str], strategy: str, *,
                    lookback: int = 5, force_refresh: bool = False) -> List[dict]:
    """Scan many tickers for a single strategy's recent buy signals.

    A stock is reported if the strategy triggered within the last ``lookback``
    trading sessions, so a fresh, actionable buy list is surfaced even on quiet
    days. Results are sorted most-recent-first.
    """
    frames: Dict[str, pd.DataFrame] = fetch_many(tickers, force_refresh=force_refresh)
    results: List[dict] = []
    for ticker in tickers:
        raw = frames.get(ticker)
        if raw is None:
            continue
        try:
            df = _enriched(raw)
            if df is None:
                continue
            results.extend(_signals_from_df(ticker, df, [strategy], lookback=lookback))
        except Exception as exc:
            logger.warning("Screener error on %s: %s", ticker, exc)
    results.sort(key=lambda s: s.get("days_ago", 0))
    return results
