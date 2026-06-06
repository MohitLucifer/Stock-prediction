import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Loader2, Search, X } from "lucide-react";
import { searchStocks } from "../api.js";
import { tickerName } from "../utils/format.js";

export default function StockSearch({ onSelect, selected }) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [active, setActive] = useState(-1);
  const [menuPos, setMenuPos] = useState(null);
  const boxRef = useRef(null);
  const menuRef = useRef(null);

  // Position the portal menu directly under the search box.
  const updateMenuPos = useCallback(() => {
    if (!boxRef.current) return;
    const r = boxRef.current.getBoundingClientRect();
    setMenuPos({ top: r.bottom + 8, left: r.left, width: r.width });
  }, []);

  useLayoutEffect(() => {
    if (open) updateMenuPos();
  }, [open, results, updateMenuPos]);

  useEffect(() => {
    if (!open) return;
    const onMove = () => updateMenuPos();
    window.addEventListener("resize", onMove);
    window.addEventListener("scroll", onMove, true);
    return () => {
      window.removeEventListener("resize", onMove);
      window.removeEventListener("scroll", onMove, true);
    };
  }, [open, updateMenuPos]);

  useEffect(() => {
    const handleClick = (e) => {
      const inBox = boxRef.current && boxRef.current.contains(e.target);
      const inMenu = menuRef.current && menuRef.current.contains(e.target);
      if (!inBox && !inMenu) setOpen(false);
    };
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  useEffect(() => {
    const q = query.trim();
    if (q.length < 1) {
      setResults([]);
      return;
    }
    let cancelled = false;
    setLoading(true);
    const t = setTimeout(async () => {
      try {
        const res = await searchStocks(q);
        if (!cancelled) {
          setResults(res.results || []);
          setOpen(true);
          setActive(-1);
        }
      } catch {
        if (!cancelled) setResults([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 200);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [query]);

  const choose = (item) => {
    onSelect(item);
    setQuery("");
    setResults([]);
    setOpen(false);
  };

  // Allow using any NSE symbol even if it's not in the curated list.
  const rawSymbol = query.trim().toUpperCase().replace(/\s+/g, "");
  const customTicker = rawSymbol.includes(".") ? rawSymbol : `${rawSymbol}.NS`;
  const showCustom =
    rawSymbol.length >= 2 &&
    !results.some((r) => r.ticker.toUpperCase() === customTicker);
  const chooseCustom = () =>
    choose({ ticker: customTicker, name: "Custom NSE symbol" });

  const onKeyDown = (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      if (active >= 0 && results[active]) choose(results[active]);
      else if (showCustom) chooseCustom();
      return;
    }
    if (!open || results.length === 0) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((a) => Math.min(a + 1, results.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => Math.max(a - 1, 0));
    } else if (e.key === "Escape") {
      setOpen(false);
    }
  };

  return (
    <div ref={boxRef} className="relative z-50 w-full max-w-md">
      <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-base-800/80 px-3 py-2.5 focus-within:border-accent/60">
        <Search className="h-4 w-4 shrink-0 text-slate-400" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onFocus={() => results.length && setOpen(true)}
          onKeyDown={onKeyDown}
          placeholder={
            selected ? `${tickerName(selected.ticker)} — change stock…` : "Search NSE stocks (e.g. RELIANCE, Infosys)…"
          }
          className="w-full bg-transparent text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none"
        />
        {loading ? (
          <Loader2 className="h-4 w-4 animate-spin text-slate-400" />
        ) : query ? (
          <button onClick={() => setQuery("")} className="text-slate-500 hover:text-slate-300">
            <X className="h-4 w-4" />
          </button>
        ) : null}
      </div>

      {open &&
        menuPos &&
        (results.length > 0 || showCustom) &&
        createPortal(
          <ul
            ref={menuRef}
            style={{
              position: "fixed",
              top: menuPos.top,
              left: menuPos.left,
              width: menuPos.width,
              zIndex: 9999,
            }}
            className="max-h-72 overflow-auto rounded-xl border border-white/10 bg-base-800 p-1 shadow-2xl shadow-black/60"
          >
            {results.map((item, i) => (
              <li key={item.ticker}>
                <button
                  onMouseEnter={() => setActive(i)}
                  onClick={() => choose(item)}
                  className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm transition ${
                    active === i ? "bg-accent/20" : "hover:bg-white/5"
                  }`}
                >
                  <span className="font-medium text-white">{tickerName(item.ticker)}</span>
                  <span className="ml-3 truncate text-xs text-slate-400">{item.name}</span>
                </button>
              </li>
            ))}
            {showCustom && (
              <li>
                <button
                  onMouseEnter={() => setActive(-1)}
                  onClick={chooseCustom}
                  className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm transition hover:bg-white/5"
                >
                  <span className="font-medium text-accent-glow">
                    Use “{tickerName(customTicker)}”
                  </span>
                  <span className="ml-3 text-xs text-slate-500">any NSE symbol</span>
                </button>
              </li>
            )}
          </ul>,
          document.body
        )}
    </div>
  );
}
