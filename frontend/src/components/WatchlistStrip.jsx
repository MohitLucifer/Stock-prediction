import { ArrowDownRight, ArrowUpRight, X } from "lucide-react";
import { formatINR, formatPct, tickerName } from "../utils/format.js";

export default function WatchlistStrip({ items, onRemove }) {
  if (!items?.length) return null;

  return (
    <div className="card p-4">
      <h2 className="mb-3 text-sm font-semibold text-slate-300">Watchlist</h2>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {items.map((item) => {
          const up = item.change_pct >= 0;
          return (
            <div
              key={item.ticker}
              className="group relative rounded-xl border border-white/5 bg-base-700/50 p-3"
            >
              {onRemove && (
                <button
                  onClick={() => onRemove(item.ticker)}
                  title="Remove from watchlist"
                  className="absolute right-1.5 top-1.5 hidden rounded-md p-1 text-slate-500 transition hover:bg-white/10 hover:text-rose-400 group-hover:block"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
              <p className="text-sm font-semibold text-white">
                {tickerName(item.ticker)}
              </p>
              <p className="text-sm text-slate-300">{formatINR(item.close)}</p>
              <p
                className={`mt-1 flex items-center gap-0.5 text-xs font-medium ${
                  up ? "text-emerald-400" : "text-rose-400"
                }`}
              >
                {up ? (
                  <ArrowUpRight className="h-3.5 w-3.5" />
                ) : (
                  <ArrowDownRight className="h-3.5 w-3.5" />
                )}
                {formatPct(item.change_pct)}
              </p>
            </div>
          );
        })}
      </div>
    </div>
  );
}
