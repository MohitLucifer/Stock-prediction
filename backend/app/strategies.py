"""Unified swing-trade strategy registry.

Each strategy is expressed as a vectorised boolean Series over an enriched OHLCV
frame: ``True`` on candles that produce a fresh BUY trigger. The same series
powers three consumers:

* the backtester (iterates the series to open/close historical trades),
* the live scanner (checks the last candle of the watchlist), and
* the screener (checks the last candle across the whole universe).
"""
from __future__ import annotations

from typing import Callable, Dict

import pandas as pd

from . import indicators as ind
from .config import settings

# Columns that must be non-NaN for a candle to be tradable.
WARMUP_COLUMNS = [
    "ma_short", "ma_long", "ma_trend", "atr", "rsi", "vol_sma",
    "macd", "macd_signal",
]


def enrich(df: pd.DataFrame, *, short_ma: int, long_ma: int) -> pd.DataFrame:
    """Attach every indicator any strategy might need."""
    out = df.copy()
    close = out["Close"]
    out["ma_short"] = ind.ema(close, short_ma)
    out["ma_long"] = ind.ema(close, long_ma)
    out["ma_trend"] = ind.ema(close, max(long_ma * 4, settings.ema_slow))
    out["rsi"] = ind.rsi(close, settings.rsi_period)
    out["atr"] = ind.atr(out["High"], out["Low"], close, settings.atr_period)
    out["vol_sma"] = ind.sma(out["Volume"], settings.volume_sma_period)

    macd_line, signal_line, hist = ind.macd(close)
    out["macd"] = macd_line
    out["macd_signal"] = signal_line
    out["macd_hist"] = hist

    st_line, st_dir = ind.supertrend(out["High"], out["Low"], close)
    out["supertrend"] = st_line
    out["supertrend_dir"] = st_dir

    bb_u, bb_m, bb_l = ind.bollinger(close)
    out["bb_upper"] = bb_u
    out["bb_mid"] = bb_m
    out["bb_lower"] = bb_l
    return out


def _ema_pullback(df: pd.DataFrame, params: dict) -> pd.Series:
    cond = (
        (df["Close"] > df["ma_trend"])
        & (df["ma_short"] > df["ma_long"])
        & (df["Low"] <= df["ma_short"] * (1.0 + settings.ema_pullback_threshold))
        & (df["Close"] > df["ma_long"])
        & (df["Close"] > df["Open"])
    )
    return cond.fillna(False)


def _rsi_breakout(df: pd.DataFrame, params: dict) -> pd.Series:
    thr = params.get("rsi_threshold", settings.rsi_breakout_level)
    cond = (
        (df["Close"] > df["ma_long"])
        & (df["rsi"] > thr)
        & (df["rsi"].shift(1) <= thr)
        & (df["Volume"] >= settings.volume_multiplier * df["vol_sma"])
    )
    return cond.fillna(False)


def _supertrend_flip(df: pd.DataFrame, params: dict) -> pd.Series:
    cond = (df["supertrend_dir"] == 1) & (df["supertrend_dir"].shift(1) == -1)
    return cond.fillna(False)


def _macd_crossover(df: pd.DataFrame, params: dict) -> pd.Series:
    cond = (
        (df["macd"] > df["macd_signal"])
        & (df["macd"].shift(1) <= df["macd_signal"].shift(1))
        & (df["Close"] > df["ma_long"])
    )
    return cond.fillna(False)


# id -> metadata + signal function. Order matters: first = default in the UI.
STRATEGIES: Dict[str, dict] = {
    "supertrend": {
        "label": "Supertrend Flip",
        "description": "Clear buy call: the Supertrend (ATR 10, ×3) flips from red "
                       "to green — trend turns bullish.",
        "fn": _supertrend_flip,
    },
    "macd_crossover": {
        "label": "MACD Crossover",
        "description": "MACD line crosses above its signal line while price holds "
                       "above the Long MA — momentum turns up.",
        "fn": _macd_crossover,
    },
    "rsi_breakout": {
        "label": "RSI Breakout",
        "description": "Price above Long MA, RSI crosses the threshold from below, "
                       "with volume ≥ 1.5× its 20-day average.",
        "fn": _rsi_breakout,
    },
    "ema_pullback": {
        "label": "EMA Pullback",
        "description": "Uptrend (Close > 200 EMA), Short MA > Long MA, price pulls "
                       "back to the Short MA on a bullish candle.",
        "fn": _ema_pullback,
    },
}


def signal_series(df: pd.DataFrame, strategy: str, params: dict) -> pd.Series:
    """Boolean Series of fresh BUY triggers for a strategy over the frame."""
    meta = STRATEGIES.get(strategy) or STRATEGIES["supertrend"]
    fn: Callable = meta["fn"]
    return fn(df, params or {})


def strategy_label(strategy: str) -> str:
    meta = STRATEGIES.get(strategy)
    return meta["label"] if meta else strategy
