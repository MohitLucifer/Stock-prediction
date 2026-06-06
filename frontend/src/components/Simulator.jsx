import { useCallback, useEffect, useMemo, useState } from "react";
import { AlertTriangle, LineChart, Loader2, Maximize2 } from "lucide-react";
import SimulatorChart from "./SimulatorChart.jsx";
import SimulatorControls from "./SimulatorControls.jsx";
import TradeLedger from "./TradeLedger.jsx";
import FullScreenChart from "./FullScreenChart.jsx";
import { fetchStrategies, runBacktest } from "../api.js";
import { tickerName } from "../utils/format.js";

const DEFAULT_PARAMS = {
  strategy: "supertrend",
  shortMa: 20,
  longMa: 50,
  rsiThreshold: 60,
  riskReward: 2,
};

const FALLBACK_STRATEGIES = [
  { id: "supertrend", label: "Supertrend Flip" },
  { id: "macd_crossover", label: "MACD Crossover" },
  { id: "rsi_breakout", label: "RSI Breakout" },
  { id: "ema_pullback", label: "EMA Pullback" },
];

export default function Simulator({ selected }) {
  const [strategies, setStrategies] = useState(FALLBACK_STRATEGIES);
  const [params, setParams] = useState(DEFAULT_PARAMS);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [fullscreen, setFullscreen] = useState(false);

  useEffect(() => {
    fetchStrategies()
      .then((res) => res.strategies?.length && setStrategies(res.strategies))
      .catch(() => {});
  }, []);

  const load = useCallback(async () => {
    if (!selected) return;
    setLoading(true);
    setError(null);
    try {
      const res = await runBacktest({ ticker: selected.ticker, ...params });
      if (res.error) setError(res.error);
      setResult(res);
    } catch (err) {
      setError(err.message || "Backtest failed");
      setResult(null);
    } finally {
      setLoading(false);
    }
  }, [selected, params]);

  // Re-run whenever the stock or parameters change (debounced for slider drags).
  useEffect(() => {
    if (!selected) return;
    const t = setTimeout(load, 250);
    return () => clearTimeout(t);
  }, [load, selected]);

  // Merge buy/sell markers into the candle series for the chart scatters.
  const chartData = useMemo(() => {
    if (!result?.candles) return [];
    const buys = new Map((result.buy_markers || []).map((b) => [b.date, b.price]));
    const sells = new Map((result.sell_markers || []).map((s) => [s.date, s]));
    return result.candles.map((c) => {
      const sell = sells.get(c.date);
      return {
        ...c,
        buyPrice: buys.has(c.date) ? buys.get(c.date) : null,
        winExit: sell && sell.result === "Win" ? sell.price : null,
        lossExit: sell && sell.result === "Loss" ? sell.price : null,
      };
    });
  }, [result]);

  if (!selected) {
    return (
      <div className="card flex flex-col items-center justify-center gap-3 py-20 text-center">
        <div className="grid h-14 w-14 place-items-center rounded-2xl bg-accent/15">
          <LineChart className="h-7 w-7 text-accent-glow" />
        </div>
        <div>
          <p className="font-semibold text-slate-200">Search a stock to begin</p>
          <p className="mt-1 max-w-sm text-sm text-slate-400">
            Pick any NSE stock above, choose a strategy, and tune the parameters
            to see where it would have signalled buys, with stop-loss and target
            levels.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-white">
            {tickerName(selected.ticker)}
            <span className="ml-2 text-sm font-normal text-slate-400">
              {selected.name}
            </span>
          </h2>
          <p className="text-xs text-slate-500">Swing Trade Simulator · backtest on ~2y EOD data</p>
        </div>
        {loading && <Loader2 className="h-5 w-5 animate-spin text-accent-glow" />}
      </div>

      {error && (
        <div className="flex items-start gap-3 rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-rose-200">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <div className="card p-5">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-300">Price &amp; Signals</h3>
              <button
                onClick={() => setFullscreen(true)}
                title="Open full-screen TradingView chart"
                className="flex items-center gap-1.5 rounded-lg border border-white/10 bg-base-700/50 px-3 py-1.5 text-xs font-medium text-slate-300 transition hover:bg-base-600 hover:text-white"
              >
                <Maximize2 className="h-3.5 w-3.5" />
                Full screen
              </button>
            </div>
            {chartData.length ? (
              <SimulatorChart
                data={chartData}
                levels={result?.latest_levels}
                rsiThreshold={params.rsiThreshold}
              />
            ) : (
              <div className="grid h-72 place-items-center text-sm text-slate-400">
                {loading ? "Loading price history…" : "No chart data."}
              </div>
            )}
          </div>
          {result && (
            <TradeLedger trades={result.trades} stats={result.stats} />
          )}
        </div>

        <div className="lg:col-span-1">
          <SimulatorControls
            strategies={strategies}
            params={params}
            onChange={setParams}
            disabled={loading}
          />
        </div>
      </div>

      {fullscreen && (
        <FullScreenChart
          ticker={selected.ticker}
          name={selected.name}
          onClose={() => setFullscreen(false)}
        />
      )}
    </div>
  );
}
