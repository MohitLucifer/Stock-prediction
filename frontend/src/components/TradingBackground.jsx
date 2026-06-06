import { useEffect, useRef } from "react";

// Theme colors (orange → pink/purple).
const GREEN = [249, 115, 22]; // orange  (up candles / wave start)
const BLUE = [217, 70, 239]; // magenta-purple (down candles / wave end)

function lerp(a, b, t) {
  return a + (b - a) * t;
}
function rgba([r, g, b], a) {
  return `rgba(${r | 0}, ${g | 0}, ${b | 0}, ${a})`;
}

/**
 * Full-screen animated background: layered flowing "wave mesh" lines plus a
 * scrolling candlestick chart, both in the green→blue theme. Sits behind all
 * content. Honors prefers-reduced-motion (renders a single static frame).
 *
 * `interactive` adds a cursor-following glow (used on the auth page).
 */
export default function TradingBackground({ interactive = false }) {
  const canvasRef = useRef(null);
  const glowRef = useRef(null);
  const rafRef = useRef(0);
  const candlesRef = useRef([]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let w = 0;
    let h = 0;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      seedCandles();
    };

    // --- Candlestick model (random walk) ---
    const CANDLE_W = 14;
    const GAP = 8;
    function makeCandle(prevClose) {
      const open = prevClose;
      const drift = (Math.random() - 0.48) * 18;
      const close = Math.max(20, open + drift);
      const high = Math.max(open, close) + Math.random() * 10;
      const low = Math.min(open, close) - Math.random() * 10;
      return { open, high, low, close };
    }
    function seedCandles() {
      const count = Math.ceil(w / (CANDLE_W + GAP)) + 4;
      const arr = [];
      let prev = h * 0.55;
      for (let i = 0; i < count; i++) {
        const c = makeCandle(prev);
        prev = c.close;
        arr.push(c);
      }
      candlesRef.current = arr;
    }

    let shift = 0;
    const drawCandles = (time) => {
      const arr = candlesRef.current;
      if (!arr.length) return;
      const step = CANDLE_W + GAP;
      if (!reduce) {
        shift += 0.45;
        if (shift >= step) {
          shift -= step;
          const last = arr[arr.length - 1];
          arr.push(makeCandle(last.close));
          arr.shift();
        }
      }
      const baseY = h; // candles anchored toward the lower area
      for (let i = 0; i < arr.length; i++) {
        const c = arr[i];
        const x = i * step - shift;
        const up = c.close >= c.open;
        const col = up ? GREEN : BLUE;
        const yScale = 0.6;
        const toY = (v) => baseY - v * yScale;
        const alpha = 0.14;
        ctx.strokeStyle = rgba(col, alpha + 0.06);
        ctx.fillStyle = rgba(col, alpha);
        ctx.lineWidth = 1.5;
        // wick
        ctx.beginPath();
        ctx.moveTo(x + CANDLE_W / 2, toY(c.high));
        ctx.lineTo(x + CANDLE_W / 2, toY(c.low));
        ctx.stroke();
        // body
        const yO = toY(c.open);
        const yC = toY(c.close);
        const top = Math.min(yO, yC);
        const bodyH = Math.max(2, Math.abs(yC - yO));
        ctx.fillRect(x, top, CANDLE_W, bodyH);
        ctx.strokeRect(x, top, CANDLE_W, bodyH);
      }
    };

    const LINES = 34;
    const drawWaves = (time) => {
      const t = reduce ? 0 : time * 0.0006;
      const centerY = h * 0.42;
      const step = Math.max(8, Math.floor(w / 120));
      for (let i = 0; i < LINES; i++) {
        const o = i / LINES;
        ctx.beginPath();
        for (let x = -step; x <= w + step; x += step) {
          const nx = x / w;
          const y =
            centerY +
            Math.sin(nx * 5.5 + t + o * 3.2) * (38 + o * 70) +
            Math.sin(nx * 2.3 - t * 0.8 + o * 5) * 26 +
            (o - 0.5) * 150;
          if (x <= -step) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        const col = [
          lerp(GREEN[0], BLUE[0], o),
          lerp(GREEN[1], BLUE[1], o),
          lerp(GREEN[2], BLUE[2], o),
        ];
        ctx.strokeStyle = rgba(col, 0.13);
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    };

    const render = (time) => {
      ctx.clearRect(0, 0, w, h);
      drawWaves(time);
      drawCandles(time);
      if (!reduce) rafRef.current = requestAnimationFrame(render);
    };

    resize();
    window.addEventListener("resize", resize);
    if (reduce) render(0);
    else rafRef.current = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(rafRef.current);
      window.removeEventListener("resize", resize);
    };
  }, []);

  // Cursor-follow glow + publish cursor position to CSS vars (--mx/--my) so the
  // global body backdrop tint reacts to the mouse across the whole app.
  useEffect(() => {
    const el = glowRef.current;
    let raf = 0;
    const move = (e) => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const root = document.documentElement;
        root.style.setProperty("--mx", `${e.clientX}px`);
        root.style.setProperty("--my", `${e.clientY}px`);
        if (el) {
          const strength = interactive ? 0.2 : 0.13;
          el.style.background = `radial-gradient(440px circle at ${e.clientX}px ${e.clientY}px, rgba(251,146,60,${strength}), rgba(217,70,239,${strength * 0.7}) 42%, transparent 72%)`;
        }
      });
    };
    window.addEventListener("pointermove", move);
    return () => {
      window.removeEventListener("pointermove", move);
      cancelAnimationFrame(raf);
    };
  }, [interactive]);

  return (
    <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      {/* Fluid gradient blobs */}
      <div className="absolute -left-1/4 top-[-10%] h-[60vh] w-[60vh] rounded-full bg-accent/20 blur-[120px] animate-fluid-1" />
      <div className="absolute right-[-15%] top-[5%] h-[55vh] w-[55vh] rounded-full bg-accent2/20 blur-[120px] animate-fluid-2" />
      <div className="absolute bottom-[-20%] left-1/3 h-[50vh] w-[50vh] rounded-full bg-accent/10 blur-[120px] animate-fluid-1" />

      {/* Animated waves + candlesticks */}
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />

      {/* Cursor-follow glow (active app-wide; stronger on the auth page) */}
      <div ref={glowRef} className="absolute inset-0 transition-[background] duration-100" />
    </div>
  );
}
