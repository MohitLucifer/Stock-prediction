import { CalendarDays, Inbox, ShieldAlert, Target } from "lucide-react";
import { formatINR, tickerName } from "../utils/format.js";

function StrategyBadge({ code, name }) {
  const styles =
    code === "A"
      ? "bg-indigo-500/15 text-indigo-300 ring-indigo-500/30"
      : "bg-fuchsia-500/15 text-fuchsia-300 ring-fuchsia-500/30";
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium ring-1 ${styles}`}
    >
      <span className="font-bold">{code}</span>
      {name}
    </span>
  );
}

function EmptyState() {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-16 text-center">
      <div className="grid h-14 w-14 place-items-center rounded-2xl bg-base-700/60">
        <Inbox className="h-7 w-7 text-slate-500" />
      </div>
      <div>
        <p className="font-semibold text-slate-200">No active signals right now</p>
        <p className="mt-1 text-sm text-slate-400">
          No stocks in the watchlist meet the strategy conditions today. Try
          refreshing after market close.
        </p>
      </div>
    </div>
  );
}

export default function SignalTable({ signals }) {
  return (
    <div className="card overflow-hidden">
      <div className="flex items-center justify-between border-b border-white/5 px-5 py-4">
        <h2 className="text-sm font-semibold text-slate-200">
          Active Buy Recommendations
        </h2>
        <span className="text-xs text-slate-400">{signals.length} signals</span>
      </div>

      {signals.length === 0 ? (
        <EmptyState />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs uppercase tracking-wider text-slate-400">
                <th className="px-5 py-3 font-medium">Stock</th>
                <th className="px-5 py-3 font-medium">Strategy</th>
                <th className="px-5 py-3 text-right font-medium">Entry</th>
                <th className="px-5 py-3 text-right font-medium">
                  <span className="inline-flex items-center gap-1">
                    <ShieldAlert className="h-3.5 w-3.5" /> Stop-Loss
                  </span>
                </th>
                <th className="px-5 py-3 text-right font-medium">
                  <span className="inline-flex items-center gap-1">
                    <Target className="h-3.5 w-3.5" /> Target
                  </span>
                </th>
                <th className="px-5 py-3 text-right font-medium">R:R</th>
                <th className="px-5 py-3 text-right font-medium">
                  <span className="inline-flex items-center gap-1">
                    <CalendarDays className="h-3.5 w-3.5" /> Triggered
                  </span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {signals.map((s, i) => (
                <tr
                  key={`${s.ticker}-${s.strategy_code}-${i}`}
                  className="transition hover:bg-white/[0.02]"
                >
                  <td className="px-5 py-4">
                    <p className="font-semibold text-white">
                      {tickerName(s.ticker)}
                    </p>
                    <p className="text-xs text-slate-500">{s.ticker}</p>
                  </td>
                  <td className="px-5 py-4">
                    <StrategyBadge code={s.strategy_code} name={s.strategy} />
                  </td>
                  <td className="px-5 py-4 text-right font-semibold text-white">
                    {formatINR(s.entry)}
                  </td>
                  <td className="px-5 py-4 text-right font-semibold text-rose-400">
                    {formatINR(s.stop_loss)}
                  </td>
                  <td className="px-5 py-4 text-right font-semibold text-emerald-400">
                    {formatINR(s.target)}
                  </td>
                  <td className="px-5 py-4 text-right text-slate-300">
                    1:{s.risk_reward}
                  </td>
                  <td className="px-5 py-4 text-right text-slate-400">
                    {s.date_triggered}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
