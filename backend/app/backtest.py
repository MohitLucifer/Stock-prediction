"""Historical strategy backtester powering the Swing Trade Simulator.

Given a ticker and tunable strategy parameters, this walks the full price
history one candle at a time, opens non-overlapping trades when the selected
strategy triggers, and resolves each trade forward as Win / Loss / Open. It
returns chart-ready series, the trade ledger, and summary statistics.
"""
from __future__ import annotations

from typing import List, Optional

import numpy as np

from . import strategies as strat
from .config import settings
from .data import fetch_history

# Backwards-compatible export used by /api/strategies.
STRATEGIES = {k: v["label"] for k, v in strat.STRATEGIES.items()}


def _round(value, ndigits: int = 2) -> float:
    if value is None or (isinstance(value, float) and (np.isnan(value) or np.isinf(value))):
        return 0.0
    return round(float(value), ndigits)


def _empty(ticker: str, strategy: str, message: str) -> dict:
    return {
        "ticker": ticker,
        "strategy": strategy,
        "strategy_label": strat.strategy_label(strategy),
        "candles": [],
        "trades": [],
        "buy_markers": [],
        "sell_markers": [],
        "latest_levels": None,
        "stats": {"total": 0, "win_rate": 0.0, "avg_profit": 0.0, "open": 0,
                  "wins": 0, "losses": 0},
        "error": message,
    }


def run_backtest(
    ticker: str,
    *,
    strategy: str = "supertrend",
    short_ma: int = 20,
    long_ma: int = 50,
    rsi_threshold: float = 60.0,
    risk_reward: float = 2.0,
    force_refresh: bool = False,
) -> dict:
    """Backtest one strategy on one ticker and return a chart-ready payload."""
    if strategy not in strat.STRATEGIES:
        strategy = "supertrend"

    raw = fetch_history(ticker, force_refresh=force_refresh)
    if raw.empty:
        return _empty(ticker, strategy, "No data available for this ticker.")

    df = strat.enrich(raw, short_ma=short_ma, long_ma=long_ma).dropna(
        subset=strat.WARMUP_COLUMNS
    )
    if len(df) < 2:
        return _empty(ticker, strategy, "Not enough history after indicator warm-up.")

    signal = strat.signal_series(df, strategy, {"rsi_threshold": rsi_threshold})

    trades: List[dict] = []
    buy_markers: List[dict] = []
    sell_markers: List[dict] = []
    latest_levels: Optional[dict] = None

    closes = df["Close"].to_numpy()
    highs = df["High"].to_numpy()
    lows = df["Low"].to_numpy()
    atrs = df["atr"].to_numpy()
    sig = signal.to_numpy()
    dates = [idx.strftime("%Y-%m-%d") for idx in df.index]

    in_trade = False
    entry = sl = target = 0.0
    entry_idx = 0

    for i in range(1, len(df)):
        if not in_trade:
            if sig[i]:
                atr_val = float(atrs[i])
                entry = float(closes[i])
                risk = settings.atr_stop_multiplier * atr_val
                sl = entry - risk
                target = entry + risk_reward * risk
                entry_idx = i
                in_trade = True
                buy_markers.append({"date": dates[i], "price": _round(entry)})
        else:
            result = exit_price = None
            # Conservative: if SL and target are both touched intraday, assume SL first.
            if lows[i] <= sl:
                result, exit_price = "Loss", sl
            elif highs[i] >= target:
                result, exit_price = "Win", target
            if result:
                trades.append(
                    {
                        "date": dates[entry_idx],
                        "exit_date": dates[i],
                        "result": result,
                        "entry": _round(entry),
                        "stop_loss": _round(sl),
                        "target": _round(target),
                        "profit": _round(exit_price - entry),
                    }
                )
                sell_markers.append(
                    {"date": dates[i], "price": _round(exit_price), "result": result}
                )
                in_trade = False

    if in_trade:
        last_close = float(closes[-1])
        trades.append(
            {
                "date": dates[entry_idx],
                "exit_date": None,
                "result": "Open",
                "entry": _round(entry),
                "stop_loss": _round(sl),
                "target": _round(target),
                "profit": _round(last_close - entry),
            }
        )
        latest_levels = {
            "entry": _round(entry),
            "stop_loss": _round(sl),
            "target": _round(target),
        }

    def _val(row, col, ndigits=2):
        return _round(row[col], ndigits) if col in row and not np.isnan(row[col]) else None

    candles = [
        {
            "date": idx.strftime("%Y-%m-%d"),
            "open": _round(row["Open"]),
            "high": _round(row["High"]),
            "low": _round(row["Low"]),
            "close": _round(row["Close"]),
            "volume": int(row["Volume"]) if not np.isnan(row["Volume"]) else 0,
            "ma_short": _val(row, "ma_short"),
            "ma_long": _val(row, "ma_long"),
            "supertrend": _val(row, "supertrend"),
            "supertrend_dir": int(row["supertrend_dir"]) if not np.isnan(row["supertrend_dir"]) else 0,
            "bb_upper": _val(row, "bb_upper"),
            "bb_mid": _val(row, "bb_mid"),
            "bb_lower": _val(row, "bb_lower"),
            "rsi": _val(row, "rsi", 1),
            "macd": _val(row, "macd", 3),
            "macd_signal": _val(row, "macd_signal", 3),
            "macd_hist": _val(row, "macd_hist", 3),
        }
        for idx, row in df.iterrows()
    ]

    closed = [t for t in trades if t["result"] in ("Win", "Loss")]
    wins = sum(1 for t in closed if t["result"] == "Win")
    losses = sum(1 for t in closed if t["result"] == "Loss")
    open_count = sum(1 for t in trades if t["result"] == "Open")
    win_rate = (wins / len(closed) * 100.0) if closed else 0.0
    avg_profit = (sum(t["profit"] for t in trades) / len(trades)) if trades else 0.0
    trades_sorted = sorted(trades, key=lambda t: t["date"], reverse=True)

    return {
        "ticker": ticker,
        "strategy": strategy,
        "strategy_label": strat.strategy_label(strategy),
        "candles": candles,
        "trades": trades_sorted,
        "buy_markers": buy_markers,
        "sell_markers": sell_markers,
        "latest_levels": latest_levels,
        "stats": {
            "total": len(trades),
            "wins": wins,
            "losses": losses,
            "open": open_count,
            "win_rate": _round(win_rate, 1),
            "avg_profit": _round(avg_profit),
        },
    }
