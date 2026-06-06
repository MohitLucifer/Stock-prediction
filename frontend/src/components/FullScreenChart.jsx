import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, CandlestickChart, Loader2, Minimize2 } from "lucide-react";
import CandleChart from "./CandleChart.jsx";
import TradingViewChart, { toTradingViewSymbol } from "./TradingViewChart.jsx";
import { fetchStrategies, runBacktest } from "../api.js";
import { tickerName } from "../utils/format.js";

const TV_WATCHLIST = ["NSE:NIFTY", "NSE:BANKNIFTY", "NSE:CNXIT"];

const FALLBACK = [
  { id: "supertrend", label: "Supertrend Flip" },
  { id: "macd_crossover", label: "MACD Crossover" },
  { id: "rsi_breakout", label: "RSI Breakout" },
  { id: "ema_pullback", label: "EMA Pullback" },
];

const PARAMS = { shortMa: 20, longMa: 50, rsiThreshold: 60, riskReward: 2 };

export default function FullScreenChart({ ticker, name, initialStrategy = "supertrend", onClose }) {
  const [view, setView] = useState("signals"); // "signals" | "tradingview"
  const [strategies, setStrategies] = useState(FALLBACK);
  const [strategy, setStrategy] = useState(initialStrategy);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  useEffect(() => {
    fetchStrategies()
      .then((res) => res.strategies?.length && setStrategies(res.strategies))
      .catch(() => {});
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await runBacktest({ ticker, strategy, ...PARAMS });
      if (res.error) setError(res.error);
      setResult(res);
    } catch (err) {
      setError(err.message || "Failed to load chart");
      setResult(null);
    } finally {
      setLoading(false);
    }
  }, [ticker, strategy]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-base-900">
      <div className="flex items-center justify-between border-b border-white/10 bg-base-800/80 px-4 py-2">
        <div className="flex items-center gap-3">
          <span className="text-sm font-bold text-white">{tickerName(ticker)}</span>
          {name && <span className="hidden text-xs text-slate-400 sm:inline">{name}</span>}
          {loading && view === "signals" && (
            <Loader2 className="h-4 w-4 animate-spin text-accent-glow" />
          )}
        </div>
        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-lg border border-white/10 bg-base-700/40 p-0.5">
            <button
              onClick={() => setView("signals")}
              className={`flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-medium transition ${
                view === "signals" ? "bg-accent text-white" : "text-slate-400 hover:text-slate-200"
              }`}
            >
              <CandlestickChart className="h-3.5 w-3.5" />
              Signals
            </button>
            <button
              onClick={() => setView("tradingview")}
              className={`rounded-md px-3 py-1 text-xs font-medium transition ${
                view === "tradingview" ? "bg-accent text-white" : "text-slate-400 hover:text-slate-200"
              }`}
            >
              TradingView
            </button>
          </div>

          {view === "signals" && (
            <select
              value={strategy}
              onChange={(e) => setStrategy(e.target.value)}
              className="rounded-lg border border-white/10 bg-base-700/60 px-3 py-1.5 text-sm text-white focus:border-accent/60 focus:outline-none"
            >
              {strategies.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
          )}

          <button
            onClick={onClose}
            title="Exit full screen (Esc)"
            className="flex items-center gap-1.5 rounded-lg border border-white/10 px-3 py-1.5 text-sm text-slate-300 transition hover:bg-white/5"
          >
            <Minimize2 className="h-4 w-4" />
            Exit
          </button>
        </div>
      </div>

      {error && view === "signals" && (
        <div className="flex items-start gap-2 border-b border-rose-500/20 bg-rose-500/10 px-4 py-2 text-sm text-rose-200">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="min-h-0 flex-1">
        {view === "tradingview" ? (
          <TradingViewChart
            symbol={toTradingViewSymbol(ticker)}
            watchlist={[toTradingViewSymbol(ticker), ...TV_WATCHLIST]}
          />
        ) : result?.candles?.length ? (
          <CandleChart
            candles={result.candles}
            buyMarkers={result.buy_markers}
            sellMarkers={result.sell_markers}
            levels={result.latest_levels}
            rsiThreshold={PARAMS.rsiThreshold}
          />
        ) : (
          <div className="grid h-full place-items-center text-sm text-slate-400">
            {loading ? "Loading candles…" : "No chart data for this symbol."}
          </div>
        )}
      </div>
    </div>
  );
}
