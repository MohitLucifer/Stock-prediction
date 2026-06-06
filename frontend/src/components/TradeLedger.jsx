import { formatINR } from "../utils/format.js";

function ResultBadge({ result }) {
  const styles = {
    Win: "bg-emerald-500/15 text-emerald-300 ring-emerald-500/30",
    Loss: "bg-rose-500/15 text-rose-300 ring-rose-500/30",
    Open: "bg-amber-500/15 text-amber-300 ring-amber-500/30",
  }[result];
  return (
    <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ${styles}`}>
      {result}
    </span>
  );
}

function Stat({ label, value, tone }) {
  return (
    <div className="text-center">
      <p className="text-xs uppercase tracking-wider text-slate-400">{label}</p>
      <p className={`mt-1 text-2xl font-bold ${tone || "text-white"}`}>{value}</p>
    </div>
  );
}

export default function TradeLedger({ trades, stats }) {
  return (
    <div className="space-y-5">
      <div className="card overflow-hidden">
        <div className="border-b border-white/5 px-5 py-3 text-sm font-semibold text-slate-200">
          Signal History
        </div>
        {trades.length === 0 ? (
          <p className="px-5 py-10 text-center text-sm text-slate-400">
            No signals generated for these parameters. Try lowering the RSI
            threshold or changing the strategy.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs uppercase tracking-wider text-slate-400">
                  <th className="px-5 py-3 font-medium">Date</th>
                  <th className="px-5 py-3 font-medium">Result</th>
                  <th className="px-5 py-3 text-right font-medium">Entry</th>
                  <th className="px-5 py-3 text-right font-medium">SL</th>
                  <th className="px-5 py-3 text-right font-medium">Target</th>
                  <th className="px-5 py-3 text-right font-medium">P/L</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {trades.map((t, i) => (
                  <tr key={`${t.date}-${i}`} className="hover:bg-white/[0.02]">
                    <td className="px-5 py-3 text-slate-300">{t.date}</td>
                    <td className="px-5 py-3">
                      <ResultBadge result={t.result} />
                    </td>
                    <td className="px-5 py-3 text-right text-white">{formatINR(t.entry)}</td>
                    <td className="px-5 py-3 text-right text-rose-400">{formatINR(t.stop_loss)}</td>
                    <td className="px-5 py-3 text-right text-emerald-400">{formatINR(t.target)}</td>
                    <td
                      className={`px-5 py-3 text-right font-semibold ${
                        t.profit > 0 ? "text-emerald-400" : t.profit < 0 ? "text-rose-400" : "text-slate-300"
                      }`}
                    >
                      {t.profit > 0 ? "+" : ""}
                      {formatINR(t.profit)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="card grid grid-cols-3 gap-3 px-5 py-5">
        <Stat label="Total Signals" value={stats.total} />
        <Stat
          label="Win Rate"
          value={`${stats.win_rate}%`}
          tone={stats.win_rate >= 50 ? "text-emerald-400" : "text-amber-400"}
        />
        <Stat
          label="Avg P/L"
          value={`${stats.avg_profit > 0 ? "+" : ""}${formatINR(stats.avg_profit)}`}
          tone={stats.avg_profit >= 0 ? "text-emerald-400" : "text-rose-400"}
        />
      </div>
    </div>
  );
}
