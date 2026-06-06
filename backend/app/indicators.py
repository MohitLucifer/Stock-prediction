"""Vectorised technical-indicator implementations built on pandas/NumPy.

Implementing these directly (instead of pulling in TA-Lib) keeps the install
lightweight and the maths fully auditable.
"""
from __future__ import annotations

import numpy as np
import pandas as pd


def ema(series: pd.Series, period: int) -> pd.Series:
    """Exponential Moving Average."""
    return series.ewm(span=period, adjust=False, min_periods=period).mean()


def sma(series: pd.Series, period: int) -> pd.Series:
    """Simple Moving Average."""
    return series.rolling(window=period, min_periods=period).mean()


def rsi(close: pd.Series, period: int = 14) -> pd.Series:
    """Relative Strength Index using Wilder's smoothing."""
    delta = close.diff()
    gain = delta.clip(lower=0.0)
    loss = -delta.clip(upper=0.0)

    # Wilder's smoothing == EMA with alpha = 1/period.
    avg_gain = gain.ewm(alpha=1.0 / period, adjust=False, min_periods=period).mean()
    avg_loss = loss.ewm(alpha=1.0 / period, adjust=False, min_periods=period).mean()

    rs = avg_gain / avg_loss.replace(0.0, np.nan)
    rsi_values = 100.0 - (100.0 / (1.0 + rs))
    # When avg_loss is 0 the stock only rose -> RSI saturates at 100.
    rsi_values = rsi_values.where(avg_loss != 0.0, 100.0)
    return rsi_values


def atr(high: pd.Series, low: pd.Series, close: pd.Series, period: int = 14) -> pd.Series:
    """Average True Range using Wilder's smoothing."""
    prev_close = close.shift(1)
    true_range = pd.concat(
        [
            (high - low),
            (high - prev_close).abs(),
            (low - prev_close).abs(),
        ],
        axis=1,
    ).max(axis=1)
    return true_range.ewm(alpha=1.0 / period, adjust=False, min_periods=period).mean()


def bollinger(close: pd.Series, period: int = 20, mult: float = 2.0):
    """Bollinger Bands. Returns (upper, mid, lower)."""
    mid = sma(close, period)
    std = close.rolling(window=period, min_periods=period).std()
    upper = mid + mult * std
    lower = mid - mult * std
    return upper, mid, lower


def macd(close: pd.Series, fast: int = 12, slow: int = 26, signal: int = 9):
    """Moving Average Convergence Divergence. Returns (macd, signal, histogram)."""
    macd_line = ema(close, fast) - ema(close, slow)
    signal_line = macd_line.ewm(span=signal, adjust=False, min_periods=signal).mean()
    hist = macd_line - signal_line
    return macd_line, signal_line, hist


def supertrend(high: pd.Series, low: pd.Series, close: pd.Series,
               period: int = 10, multiplier: float = 3.0):
    """Supertrend (ATR-based trend filter).

    Returns (supertrend_line, direction) where direction is +1 for an uptrend
    (bullish) and -1 for a downtrend (bearish). A flip from -1 to +1 is the
    classic clear "buy" call popular with Indian swing traders.
    """
    atr_ = atr(high, low, close, period).to_numpy()
    h, l, c = high.to_numpy(), low.to_numpy(), close.to_numpy()
    n = len(c)
    hl2 = (h + l) / 2.0
    upper = hl2 + multiplier * atr_
    lower = hl2 - multiplier * atr_

    st = np.full(n, np.nan)
    direction = np.zeros(n, dtype=int)
    fu = np.full(n, np.nan)
    fl = np.full(n, np.nan)
    started = False

    for i in range(n):
        if np.isnan(atr_[i]):
            continue
        if not started:
            fu[i], fl[i] = upper[i], lower[i]
            direction[i], st[i] = 1, lower[i]
            started = True
            continue

        fu[i] = upper[i] if (upper[i] < fu[i - 1] or c[i - 1] > fu[i - 1]) else fu[i - 1]
        fl[i] = lower[i] if (lower[i] > fl[i - 1] or c[i - 1] < fl[i - 1]) else fl[i - 1]

        if st[i - 1] == fu[i - 1]:  # previously in a downtrend
            if c[i] <= fu[i]:
                st[i], direction[i] = fu[i], -1
            else:
                st[i], direction[i] = fl[i], 1
        else:  # previously in an uptrend
            if c[i] >= fl[i]:
                st[i], direction[i] = fl[i], 1
            else:
                st[i], direction[i] = fu[i], -1

    return pd.Series(st, index=close.index), pd.Series(direction, index=close.index)


def enrich(df: pd.DataFrame, *, ema_fast: int, ema_mid: int, ema_slow: int,
           rsi_period: int, atr_period: int, volume_sma_period: int) -> pd.DataFrame:
    """Attach all indicator columns required by the strategies to an OHLCV frame."""
    out = df.copy()
    out["ema_fast"] = ema(out["Close"], ema_fast)
    out["ema_mid"] = ema(out["Close"], ema_mid)
    out["ema_slow"] = ema(out["Close"], ema_slow)
    out["rsi"] = rsi(out["Close"], rsi_period)
    out["atr"] = atr(out["High"], out["Low"], out["Close"], atr_period)
    out["vol_sma"] = sma(out["Volume"], volume_sma_period)
    return out
