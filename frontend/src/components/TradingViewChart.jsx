import { useEffect, useRef } from "react";

// Load TradingView's tv.js once and reuse the promise across mounts.
let tvPromise = null;
function loadTradingView() {
  if (typeof window !== "undefined" && window.TradingView) return Promise.resolve();
  if (tvPromise) return tvPromise;
  tvPromise = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://s3.tradingview.com/tv.js";
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("Failed to load TradingView"));
    document.body.appendChild(script);
  });
  return tvPromise;
}

let counter = 0;

/**
 * Embeds TradingView's Advanced Chart widget with the full toolset (drawing
 * tools, indicators list, timeframes, symbol search, watchlist).
 *
 * Note: the free widget caps active indicators at 2, so we pre-load none and
 * let the user add up to two of their own.
 */
export default function TradingViewChart({ symbol, watchlist = [], interval = "D", studies = [] }) {
  const idRef = useRef(`tv_${++counter}_${Date.now()}`);

  useEffect(() => {
    let cancelled = false;
    loadTradingView()
      .then(() => {
        if (cancelled || !window.TradingView) return;
        const el = document.getElementById(idRef.current);
        if (el) el.innerHTML = "";
        // eslint-disable-next-line no-new
        new window.TradingView.widget({
          autosize: true,
          symbol,
          interval,
          timezone: "Asia/Kolkata",
          theme: "dark",
          style: "1",
          locale: "en",
          toolbar_bg: "#0f1623",
          enable_publishing: false,
          allow_symbol_change: true,
          hide_side_toolbar: false,
          hide_top_toolbar: false,
          withdateranges: true,
          details: true,
          hotlist: true,
          calendar: false,
          studies,
          watchlist: watchlist.length ? watchlist : undefined,
          container_id: idRef.current,
        });
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [symbol, interval, JSON.stringify(watchlist), JSON.stringify(studies)]);

  return <div id={idRef.current} className="h-full w-full" />;
}

// Map our Yahoo-style "RELIANCE.NS" to a TradingView symbol "NSE:RELIANCE".
export function toTradingViewSymbol(ticker) {
  const base = ticker.replace(/\.NS$/i, "").toUpperCase().replace(/[^A-Z0-9]/g, "_");
  return `NSE:${base}`;
}
