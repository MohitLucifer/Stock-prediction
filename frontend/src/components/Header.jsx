import { LogOut, RefreshCw, TrendingUp } from "lucide-react";

export default function Header({ onRefresh, loading, lastUpdated, error, user, onLogout }) {
  const statusColor = error
    ? "bg-rose-500"
    : loading
    ? "bg-amber-400 animate-pulse"
    : "bg-emerald-400";
  const statusText = error ? "Error" : loading ? "Refreshing…" : "Live";

  return (
    <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-center gap-3">
        <div className="grid h-11 w-11 place-items-center rounded-xl bg-accent/20 ring-1 ring-accent/40">
          <TrendingUp className="h-6 w-6 text-accent-glow" />
        </div>
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-white">
            IndiSwing <span className="text-accent-glow">AI</span>
          </h1>
          <p className="text-xs text-slate-400">
            NSE Swing Trade Signals · ATR Risk Management
          </p>
        </div>
      </div>

      <div className="flex items-center gap-3">
        <div className="flex items-center gap-2 rounded-full border border-white/10 bg-base-800/80 px-3 py-1.5 text-xs">
          <span className={`h-2 w-2 rounded-full ${statusColor}`} />
          <span className="text-slate-300">{statusText}</span>
          {lastUpdated && !loading && !error && (
            <span className="text-slate-500">· {lastUpdated}</span>
          )}
        </div>

        <button
          onClick={onRefresh}
          disabled={loading}
          className="flex items-center gap-2 rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-white shadow-lg shadow-accent/30 transition hover:bg-accent-glow disabled:cursor-not-allowed disabled:opacity-60"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </button>

        {user && (
          <div className="flex items-center gap-2 rounded-full border border-white/10 bg-base-800/80 py-1 pl-3 pr-1 text-xs">
            <span className="hidden max-w-[14ch] truncate text-slate-300 sm:inline" title={user.email}>
              {user.email}
            </span>
            <button
              onClick={onLogout}
              title="Log out"
              className="flex items-center gap-1 rounded-full bg-white/5 px-2.5 py-1 text-slate-300 transition hover:bg-white/10 hover:text-white"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Log out</span>
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
