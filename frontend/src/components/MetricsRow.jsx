import { Gauge, Layers, TrendingUp } from "lucide-react";

function MetricCard({ icon: Icon, label, value, sub, accent }) {
  return (
    <div className="card p-5">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
            {label}
          </p>
          <p className="mt-2 text-3xl font-bold text-white">{value}</p>
          {sub && <p className="mt-1 text-xs text-slate-400">{sub}</p>}
        </div>
        <div className={`grid h-10 w-10 place-items-center rounded-lg ${accent}`}>
          <Icon className="h-5 w-5" />
        </div>
      </div>
    </div>
  );
}

export default function MetricsRow({ signals, averageRR, bullishCount, total }) {
  const sentiment =
    total === 0
      ? "—"
      : bullishCount / total >= 0.6
      ? "Bullish"
      : bullishCount / total <= 0.4
      ? "Cautious"
      : "Neutral";

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
      <MetricCard
        icon={Layers}
        label="Total Active Signals"
        value={signals}
        sub="Across all strategies"
        accent="bg-accent/20 text-accent-glow"
      />
      <MetricCard
        icon={Gauge}
        label="Average Risk / Reward"
        value={averageRR ? `1 : ${averageRR}` : "—"}
        sub="ATR-based targets"
        accent="bg-emerald-500/20 text-emerald-300"
      />
      <MetricCard
        icon={TrendingUp}
        label="Market Sentiment Filter"
        value={sentiment}
        sub={`${bullishCount}/${total} stocks up today`}
        accent="bg-accent2/20 text-accent2-glow"
      />
    </div>
  );
}
