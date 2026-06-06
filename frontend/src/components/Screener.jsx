import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, Loader2, Maximize2, Radar, Search } from "lucide-react";
import { fetchStrategies, runScreener } from "../api.js";
import { formatINR, tickerName } from "../utils/format.js";
import FullScreenChart from "./FullScreenChart.jsx";

const FALLBACK = [
  { id: "supertrend", label: "Supertrend Flip" },
  { id: "macd_crossover", label: "MACD Crossover" },
  { id: "rsi_breakout", label: "RSI Breakout" },
  { id: "ema_pullback", label: "EMA Pullback" },
];

function freshness(days) {
  if (days <= 0) return "Today";
  if (days === 1) return "Yesterday";
  return `${days}d ago`;
}

export default function Screener({ onOpenStock }) {
  const [strategies, setStrategies] = useState(FALLBACK);
  const [strategy, setStrategy] = useState("supertrend");
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [fullscreenStock, setFullscreenStock] = useState(null);

  useEffect(() => {
    fetchStrategies()
      .then((res) => res.strategies?.length && setStrategies(res.strategies))
      .catch(() => {});
  }, []);

  const scan = useCallback(
    async (refresh = false) => {
      setLoading(true);
      setError(null);
      try {
        const res = await runScreener({ strategy, lookback: 5, refresh });
        setData(res);
      } catch (err) {
        setError(err.message || "Screener failed");
      } finally {
        setLoading(false);
      }
    },
    [strategy]
  );

  useEffect(() => {
    scan(false);
  }, [scan]);

  const current = strategies.find((s) => s.id === strategy);

  return (
    <div className="space-y-5">
      <div className="card p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="grid h-10 w-10 place-items-center rounded-lg bg-accent/15 text-accent-glow">
              <Radar className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-white">Market Screener</h2>
              <p className="text-xs text-slate-400">
                Scans the NIFTY 500{data ? ` (${data.scanned} stocks)` : ""} for buy
                signals in the last 5 sessions.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={strategy}
              onChange={(e) => setStrategy(e.target.value)}
              disabled={loading}
              className="rounded-lg border border-white/10 bg-base-700/60 px-3 py-2 text-sm text-white focus:border-accent/60 focus:outline-none"
            >
              {strategies.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
            <button
              onClick={() => scan(true)}
              disabled={loading}
              className="flex items-center gap-2 rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-white shadow-lg shadow-accent/30 transition hover:bg-accent-glow disabled:opacity-60"
            >
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Search className="h-4 w-4" />
              )}
              Scan
            </button>
          </div>
        </div>
        {current?.description && (
          <p className="mt-3 text-xs text-slate-500">{current.description}</p>
        )}
      </div>

      {error && (
        <div className="flex items-start gap-3 rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-rose-200">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="card overflow-hidden">
        <div className="flex items-center justify-between border-b border-white/5 px-5 py-3">
          <h3 className="text-sm font-semibold text-slate-200">
            {data ? `${data.count} buy signals` : "Results"}
          </h3>
          {data && (
            <span className="text-xs text-slate-400">
              scanned {data.scanned} · {data.strategy_label}
            </span>
          )}
        </div>

        {loading && !data ? (
          <div className="flex items-center justify-center gap-2 py-16 text-sm text-slate-400">
            <Loader2 className="h-4 w-4 animate-spin" /> Scanning the market…
          </div>
        ) : !data || data.signals.length === 0 ? (
          <p className="px-5 py-12 text-center text-sm text-slate-400">
            No stocks triggered this strategy in the last 5 sessions. Try another
            strategy or scan again.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs uppercase tracking-wider text-slate-400">
                  <th className="px-5 py-3 font-medium">Stock</th>
                  <th className="px-5 py-3 font-medium">Triggered</th>
                  <th className="px-5 py-3 text-right font-medium">Entry</th>
                  <th className="px-5 py-3 text-right font-medium">SL</th>
                  <th className="px-5 py-3 text-right font-medium">Target</th>
                  <th className="px-5 py-3 text-right font-medium">R:R</th>
                  <th className="px-5 py-3 text-right font-medium"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {data.signals.map((s, i) => (
                  <tr key={`${s.ticker}-${i}`} className="hover:bg-white/[0.02]">
                    <td className="px-5 py-3">
                      <p className="font-semibold text-white">{tickerName(s.ticker)}</p>
                      <p className="truncate text-xs text-slate-500">{s.name}</p>
                    </td>
                    <td className="px-5 py-3">
                      <span className="rounded-full bg-base-700/70 px-2.5 py-0.5 text-xs text-slate-300">
                        {freshness(s.days_ago)}
                      </span>
                      <span className="ml-2 text-xs text-slate-500">{s.date_triggered}</span>
                    </td>
                    <td className="px-5 py-3 text-right font-semibold text-white">{formatINR(s.entry)}</td>
                    <td className="px-5 py-3 text-right text-rose-400">{formatINR(s.stop_loss)}</td>
                    <td className="px-5 py-3 text-right text-emerald-400">{formatINR(s.target)}</td>
                    <td className="px-5 py-3 text-right text-slate-300">1:{s.risk_reward}</td>
                    <td className="px-5 py-3">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          onClick={() => onOpenStock({ ticker: s.ticker, name: s.name })}
                          className="rounded-lg border border-white/10 px-3 py-1 text-xs text-accent-glow transition hover:bg-accent/10"
                        >
                          Analyze
                        </button>
                        <button
                          onClick={() => setFullscreenStock({ ticker: s.ticker, name: s.name })}
                          title="Open full-screen chart"
                          className="flex items-center gap-1 rounded-lg border border-white/10 px-2.5 py-1 text-xs text-slate-300 transition hover:bg-white/5 hover:text-white"
                        >
                          <Maximize2 className="h-3.5 w-3.5" />
                          Chart
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {fullscreenStock && (
        <FullScreenChart
          ticker={fullscreenStock.ticker}
          name={fullscreenStock.name}
          onClose={() => setFullscreenStock(null)}
        />
      )}
    </div>
  );
}
