import { ChevronLeft, ChevronRight } from "lucide-react";

function Slider({ label, value, min, max, step = 1, onChange }) {
  return (
    <div>
      <div className="mb-1 flex items-center justify-between">
        <label className="text-xs font-medium text-slate-400">{label}</label>
        <span className="rounded-md bg-base-700/70 px-2 py-0.5 text-xs font-semibold text-white">
          {value}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-base-600 accent-accent"
      />
    </div>
  );
}

export default function SimulatorControls({
  strategies,
  params,
  onChange,
  disabled,
}) {
  const idx = Math.max(
    0,
    strategies.findIndex((s) => s.id === params.strategy)
  );
  const current = strategies[idx] || { id: params.strategy, label: params.strategy };

  const cycle = (dir) => {
    if (!strategies.length) return;
    const next = (idx + dir + strategies.length) % strategies.length;
    onChange({ ...params, strategy: strategies[next].id });
  };

  return (
    <div className="card space-y-5 p-5">
      <div>
        <label className="mb-2 block text-xs font-medium text-slate-400">Strategy</label>
        <div className="flex items-center gap-2">
          <button
            onClick={() => cycle(-1)}
            disabled={disabled}
            className="grid h-9 w-9 place-items-center rounded-lg border border-white/10 bg-base-700/60 text-slate-300 transition hover:bg-base-600 disabled:opacity-50"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <div className="flex-1 rounded-lg border border-white/10 bg-base-700/40 py-2 text-center text-sm font-semibold text-white">
            {current.label}
          </div>
          <button
            onClick={() => cycle(1)}
            disabled={disabled}
            className="grid h-9 w-9 place-items-center rounded-lg border border-white/10 bg-base-700/60 text-slate-300 transition hover:bg-base-600 disabled:opacity-50"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Slider
          label="Short MA"
          value={params.shortMa}
          min={2}
          max={100}
          onChange={(v) => onChange({ ...params, shortMa: v })}
        />
        <Slider
          label="Long MA"
          value={params.longMa}
          min={5}
          max={250}
          onChange={(v) => onChange({ ...params, longMa: v })}
        />
        <Slider
          label="RSI Threshold"
          value={params.rsiThreshold}
          min={10}
          max={90}
          onChange={(v) => onChange({ ...params, rsiThreshold: v })}
        />
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-400">
            Risk : Reward
          </label>
          <div className="flex items-center gap-2">
            <span className="text-sm text-slate-400">1 :</span>
            <input
              type="number"
              min={0.5}
              max={10}
              step={0.5}
              value={params.riskReward}
              onChange={(e) =>
                onChange({ ...params, riskReward: Number(e.target.value) })
              }
              className="w-full rounded-lg border border-white/10 bg-base-700/50 px-3 py-1.5 text-sm text-white focus:border-accent/60 focus:outline-none"
            />
          </div>
        </div>
      </div>

      {current.description && (
        <p className="text-xs text-slate-500">{current.description}</p>
      )}
    </div>
  );
}
