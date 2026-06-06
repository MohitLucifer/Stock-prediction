import {
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Scatter,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatINR } from "../utils/format.js";

function ChartTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  const point = payload[0]?.payload || {};
  return (
    <div className="rounded-lg border border-white/10 bg-base-900/95 px-3 py-2 text-xs shadow-xl">
      <p className="mb-1 font-medium text-slate-300">{label}</p>
      <p className="text-white">Close: {formatINR(point.close)}</p>
      {point.rsi != null && <p className="text-fuchsia-300">RSI: {point.rsi}</p>}
      {point.buyPrice != null && (
        <p className="font-semibold text-emerald-400">BUY @ {formatINR(point.buyPrice)}</p>
      )}
      {point.winExit != null && (
        <p className="font-semibold text-emerald-300">SELL (Target) @ {formatINR(point.winExit)}</p>
      )}
      {point.lossExit != null && (
        <p className="font-semibold text-rose-400">SELL (Stop) @ {formatINR(point.lossExit)}</p>
      )}
    </div>
  );
}

function thinTicks(data, count = 6) {
  if (data.length <= count) return data.map((d) => d.date);
  const step = Math.floor(data.length / count);
  return data.filter((_, i) => i % step === 0).map((d) => d.date);
}

export default function SimulatorChart({ data, levels, rsiThreshold }) {
  if (!data?.length) return null;
  const ticks = thinTicks(data);

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-400">
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-[#22c55e]" /> Buy
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 bg-[#34d399]" style={{ clipPath: "polygon(50% 0, 100% 100%, 0 100%)" }} /> Target hit
        </span>
        <span className="flex items-center gap-1.5">
          <span className="font-bold text-[#f43f5e]">✕</span> Stop hit
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-0.5 w-4 bg-[#38bdf8]" /> Short MA
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-0.5 w-4 bg-[#f59e0b]" /> Long MA
        </span>
      </div>
      {/* Price + MAs + trade levels + buy markers */}
      <div className="h-72 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={data} margin={{ top: 10, right: 16, bottom: 0, left: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
            <XAxis
              dataKey="date"
              ticks={ticks}
              tick={{ fill: "#94a3b8", fontSize: 11 }}
              tickFormatter={(d) => d.slice(5)}
              stroke="rgba(255,255,255,0.1)"
            />
            <YAxis
              domain={["auto", "auto"]}
              tick={{ fill: "#94a3b8", fontSize: 11 }}
              stroke="rgba(255,255,255,0.1)"
              width={52}
              tickFormatter={(v) => `₹${v}`}
            />
            <Tooltip content={<ChartTooltip />} />

            {levels && (
              <ReferenceLine
                y={levels.target}
                stroke="#34d399"
                strokeDasharray="6 4"
                label={{ value: "Target", fill: "#34d399", fontSize: 11, position: "right" }}
              />
            )}
            {levels && (
              <ReferenceLine
                y={levels.stop_loss}
                stroke="#60a5fa"
                strokeDasharray="6 4"
                label={{ value: "Stop", fill: "#60a5fa", fontSize: 11, position: "right" }}
              />
            )}

            <Line type="monotone" dataKey="ma_long" stroke="#f59e0b" strokeWidth={1} dot={false} opacity={0.5} name="Long MA" />
            <Line type="monotone" dataKey="ma_short" stroke="#38bdf8" strokeWidth={1} dot={false} opacity={0.5} name="Short MA" />
            <Line type="monotone" dataKey="close" stroke="#f8fafc" strokeWidth={1.8} dot={false} name="Close" />
            <Scatter dataKey="buyPrice" fill="#22c55e" shape="circle" name="Buy" />
            <Scatter dataKey="winExit" fill="#34d399" shape="triangle" name="Target hit" />
            <Scatter dataKey="lossExit" fill="#f43f5e" shape="cross" name="Stop hit" />
          </ComposedChart>
        </ResponsiveContainer>
      </div>

      {/* RSI subplot */}
      <div className="h-24 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={data} margin={{ top: 4, right: 16, bottom: 0, left: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
            <XAxis dataKey="date" ticks={ticks} tick={{ fill: "#64748b", fontSize: 10 }} tickFormatter={(d) => d.slice(5)} stroke="rgba(255,255,255,0.1)" />
            <YAxis domain={[0, 100]} ticks={[30, 50, 70]} tick={{ fill: "#64748b", fontSize: 10 }} stroke="rgba(255,255,255,0.1)" width={52} />
            <Tooltip content={<ChartTooltip />} />
            <ReferenceLine y={rsiThreshold} stroke="#a855f7" strokeDasharray="4 4" opacity={0.6} />
            <Line type="monotone" dataKey="rsi" stroke="#c084fc" strokeWidth={1.4} dot={false} name="RSI" />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
