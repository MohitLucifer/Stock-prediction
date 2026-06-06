import { useEffect, useMemo, useRef, useState } from "react";
import {
  ColorType,
  CrosshairMode,
  LineStyle,
  createChart,
} from "lightweight-charts";
import { Eraser, Minus } from "lucide-react";

const BASE_OPTS = {
  layout: {
    background: { type: ColorType.Solid, color: "#0f1623" },
    textColor: "#94a3b8",
    fontSize: 11,
  },
  grid: {
    vertLines: { color: "rgba(255,255,255,0.04)" },
    horzLines: { color: "rgba(255,255,255,0.04)" },
  },
  crosshair: { mode: CrosshairMode.Normal },
  rightPriceScale: { borderColor: "rgba(255,255,255,0.1)" },
  timeScale: { borderColor: "rgba(255,255,255,0.1)", rightOffset: 4 },
};

const DEFAULT_INDICATORS = {
  maShort: true,
  maLong: true,
  bollinger: false,
  supertrend: true,
  volume: true,
  rsi: true,
  macd: false,
};

const TOGGLES = [
  ["maShort", "MA 20"],
  ["maLong", "MA 50"],
  ["supertrend", "Supertrend"],
  ["bollinger", "Bollinger"],
  ["volume", "Volume"],
  ["rsi", "RSI"],
  ["macd", "MACD"],
];

function lineData(candles, key) {
  return candles
    .filter((c) => c[key] != null)
    .map((c) => ({ time: c.date, value: c[key] }));
}

export default function CandleChart({ candles, buyMarkers, sellMarkers, levels, rsiThreshold = 60 }) {
  const [indicators, setIndicators] = useState(DEFAULT_INDICATORS);
  const [lineMode, setLineMode] = useState(false);

  const wrapRef = useRef(null);
  const mainElRef = useRef(null);
  const rsiElRef = useRef(null);
  const macdElRef = useRef(null);

  const chartsRef = useRef([]);
  const candleSeriesRef = useRef(null);
  const drawnLinesRef = useRef([]);
  const lineModeRef = useRef(false);

  useEffect(() => {
    lineModeRef.current = lineMode;
  }, [lineMode]);

  const markers = useMemo(() => {
    const m = [];
    (buyMarkers || []).forEach((b) =>
      m.push({ time: b.date, position: "belowBar", color: "#22c55e", shape: "arrowUp", text: "BUY" })
    );
    (sellMarkers || []).forEach((s) =>
      m.push({
        time: s.date,
        position: "aboveBar",
        color: s.result === "Win" ? "#34d399" : "#f43f5e",
        shape: "arrowDown",
        text: s.result === "Win" ? "T" : "SL",
      })
    );
    m.sort((a, b) => (a.time < b.time ? -1 : a.time > b.time ? 1 : 0));
    return m;
  }, [buyMarkers, sellMarkers]);

  // Build / rebuild charts when data or indicator selection changes.
  useEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap || !candles?.length) return undefined;

    chartsRef.current.forEach((c) => c.chart.remove());
    chartsRef.current = [];
    drawnLinesRef.current = [];

    const W = wrap.clientWidth || 800;
    const H = wrap.clientHeight || 480;
    const subCount = (indicators.rsi ? 1 : 0) + (indicators.macd ? 1 : 0);
    const subH = Math.min(150, Math.max(96, Math.floor(H * 0.22)));
    const mainH = Math.max(160, H - subCount * subH - subCount * 6);

    // ---- Main price chart ----
    if (mainElRef.current) mainElRef.current.style.height = `${mainH}px`;
    const main = createChart(mainElRef.current, { ...BASE_OPTS, width: W, height: mainH });
    const candleSeries = main.addCandlestickSeries({
      upColor: "#22c55e",
      downColor: "#ef4444",
      wickUpColor: "#22c55e",
      wickDownColor: "#ef4444",
      borderVisible: false,
    });
    candleSeries.setData(
      candles.map((c) => ({ time: c.date, open: c.open, high: c.high, low: c.low, close: c.close }))
    );
    candleSeriesRef.current = candleSeries;
    chartsRef.current.push({ chart: main, el: mainElRef.current, kind: "main" });

    if (indicators.maShort) {
      const s = main.addLineSeries({ color: "#38bdf8", lineWidth: 1, priceLineVisible: false });
      s.setData(lineData(candles, "ma_short"));
    }
    if (indicators.maLong) {
      const s = main.addLineSeries({ color: "#f59e0b", lineWidth: 1, priceLineVisible: false });
      s.setData(lineData(candles, "ma_long"));
    }
    if (indicators.supertrend) {
      const s = main.addLineSeries({ color: "#a855f7", lineWidth: 2, priceLineVisible: false });
      s.setData(lineData(candles, "supertrend"));
    }
    if (indicators.bollinger) {
      const up = main.addLineSeries({ color: "rgba(148,163,184,0.6)", lineWidth: 1, priceLineVisible: false });
      up.setData(lineData(candles, "bb_upper"));
      const mid = main.addLineSeries({ color: "rgba(148,163,184,0.35)", lineWidth: 1, lineStyle: LineStyle.Dotted, priceLineVisible: false });
      mid.setData(lineData(candles, "bb_mid"));
      const lo = main.addLineSeries({ color: "rgba(148,163,184,0.6)", lineWidth: 1, priceLineVisible: false });
      lo.setData(lineData(candles, "bb_lower"));
    }
    if (indicators.volume) {
      const vol = main.addHistogramSeries({
        priceFormat: { type: "volume" },
        priceScaleId: "vol",
        priceLineVisible: false,
        lastValueVisible: false,
      });
      vol.setData(
        candles.map((c) => ({
          time: c.date,
          value: c.volume,
          color: c.close >= c.open ? "rgba(34,197,94,0.35)" : "rgba(239,68,68,0.35)",
        }))
      );
      main.priceScale("vol").applyOptions({ scaleMargins: { top: 0.82, bottom: 0 } });
    }

    candleSeries.setMarkers(markers);

    if (levels) {
      candleSeries.createPriceLine({ price: levels.entry, color: "#cbd5e1", lineWidth: 1, lineStyle: LineStyle.Dashed, axisLabelVisible: true, title: "Entry" });
      candleSeries.createPriceLine({ price: levels.stop_loss, color: "#f43f5e", lineWidth: 1, lineStyle: LineStyle.Dashed, axisLabelVisible: true, title: "Stop" });
      candleSeries.createPriceLine({ price: levels.target, color: "#34d399", lineWidth: 1, lineStyle: LineStyle.Dashed, axisLabelVisible: true, title: "Target" });
    }

    // ---- RSI pane ----
    if (indicators.rsi && rsiElRef.current) {
      rsiElRef.current.style.height = `${subH}px`;
      const rsiChart = createChart(rsiElRef.current, { ...BASE_OPTS, width: W, height: subH });
      const rsi = rsiChart.addLineSeries({ color: "#c084fc", lineWidth: 1, priceLineVisible: false });
      rsi.setData(lineData(candles, "rsi"));
      rsi.createPriceLine({ price: rsiThreshold, color: "rgba(168,85,247,0.5)", lineStyle: LineStyle.Dashed, lineWidth: 1, axisLabelVisible: true, title: "thr" });
      rsi.createPriceLine({ price: 70, color: "rgba(244,63,94,0.35)", lineStyle: LineStyle.Dotted, lineWidth: 1 });
      rsi.createPriceLine({ price: 30, color: "rgba(52,211,153,0.35)", lineStyle: LineStyle.Dotted, lineWidth: 1 });
      chartsRef.current.push({ chart: rsiChart, el: rsiElRef.current, kind: "rsi" });
    }

    // ---- MACD pane ----
    if (indicators.macd && macdElRef.current) {
      macdElRef.current.style.height = `${subH}px`;
      const macdChart = createChart(macdElRef.current, { ...BASE_OPTS, width: W, height: subH });
      const hist = macdChart.addHistogramSeries({ priceLineVisible: false, lastValueVisible: false });
      hist.setData(
        candles.filter((c) => c.macd_hist != null).map((c) => ({
          time: c.date,
          value: c.macd_hist,
          color: c.macd_hist >= 0 ? "rgba(34,197,94,0.5)" : "rgba(239,68,68,0.5)",
        }))
      );
      const macdLine = macdChart.addLineSeries({ color: "#38bdf8", lineWidth: 1, priceLineVisible: false });
      macdLine.setData(lineData(candles, "macd"));
      const sig = macdChart.addLineSeries({ color: "#f59e0b", lineWidth: 1, priceLineVisible: false });
      sig.setData(lineData(candles, "macd_signal"));
      chartsRef.current.push({ chart: macdChart, el: macdElRef.current, kind: "macd" });
    }

    // ---- Sync time scales across panes ----
    const charts = chartsRef.current.map((c) => c.chart);
    let syncing = false;
    charts.forEach((src) => {
      src.timeScale().subscribeVisibleLogicalRangeChange((range) => {
        if (syncing || !range) return;
        syncing = true;
        charts.forEach((c) => {
          if (c !== src) c.timeScale().setVisibleLogicalRange(range);
        });
        syncing = false;
      });
    });

    // ---- Horizontal-line drawing tool ----
    main.subscribeClick((param) => {
      if (!lineModeRef.current || !param.point) return;
      const price = candleSeries.coordinateToPrice(param.point.y);
      if (price == null) return;
      const pl = candleSeries.createPriceLine({
        price,
        color: "#eab308",
        lineWidth: 1,
        lineStyle: LineStyle.Solid,
        axisLabelVisible: true,
        title: "",
      });
      drawnLinesRef.current.push(pl);
    });

    main.timeScale().fitContent();

    return () => {
      chartsRef.current.forEach((c) => c.chart.remove());
      chartsRef.current = [];
      candleSeriesRef.current = null;
    };
  }, [candles, indicators, markers, levels, rsiThreshold]);

  // Resize handling without a full rebuild.
  useEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap) return undefined;
    const ro = new ResizeObserver(() => {
      const W = wrap.clientWidth || 800;
      const H = wrap.clientHeight || 480;
      const subs = chartsRef.current.filter((c) => c.kind !== "main");
      const subH = Math.min(150, Math.max(96, Math.floor(H * 0.22)));
      const mainH = Math.max(160, H - subs.length * subH - subs.length * 6);
      chartsRef.current.forEach((c) => {
        const h = c.kind === "main" ? mainH : subH;
        if (c.el) c.el.style.height = `${h}px`;
        c.chart.applyOptions({ width: W, height: h });
      });
    });
    ro.observe(wrap);
    return () => ro.disconnect();
  }, []);

  const clearLines = () => {
    if (candleSeriesRef.current) {
      drawnLinesRef.current.forEach((pl) => candleSeriesRef.current.removePriceLine(pl));
    }
    drawnLinesRef.current = [];
  };

  const toggle = (key) => setIndicators((s) => ({ ...s, [key]: !s[key] }));

  return (
    <div className="flex h-full flex-col">
      <div className="flex flex-wrap items-center gap-2 border-b border-white/10 px-3 py-2">
        <span className="mr-1 text-xs font-medium text-slate-400">Indicators:</span>
        {TOGGLES.map(([key, label]) => (
          <button
            key={key}
            onClick={() => toggle(key)}
            className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
              indicators[key]
                ? "bg-accent/20 text-accent-glow ring-1 ring-accent/40"
                : "bg-base-700/50 text-slate-400 hover:text-slate-200"
            }`}
          >
            {label}
          </button>
        ))}
        <span className="mx-1 h-4 w-px bg-white/10" />
        <button
          onClick={() => setLineMode((v) => !v)}
          title="Draw horizontal lines (click on the chart)"
          className={`flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition ${
            lineMode ? "bg-amber-500/20 text-amber-300 ring-1 ring-amber-500/40" : "bg-base-700/50 text-slate-400 hover:text-slate-200"
          }`}
        >
          <Minus className="h-3.5 w-3.5" /> Line
        </button>
        <button
          onClick={clearLines}
          className="flex items-center gap-1 rounded-md bg-base-700/50 px-2.5 py-1 text-xs font-medium text-slate-400 transition hover:text-slate-200"
        >
          <Eraser className="h-3.5 w-3.5" /> Clear
        </button>
      </div>

      <div ref={wrapRef} className="min-h-0 flex-1 p-1">
        <div ref={mainElRef} className="w-full" />
        {indicators.rsi && (
          <div className="mt-1.5">
            <div className="px-2 text-[10px] uppercase tracking-wider text-fuchsia-300/70">RSI 14</div>
            <div ref={rsiElRef} className="w-full" />
          </div>
        )}
        {indicators.macd && (
          <div className="mt-1.5">
            <div className="px-2 text-[10px] uppercase tracking-wider text-sky-300/70">MACD 12·26·9</div>
            <div ref={macdElRef} className="w-full" />
          </div>
        )}
      </div>
    </div>
  );
}
