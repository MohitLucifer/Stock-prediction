import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, Gauge, LineChart, Loader2, Radar } from "lucide-react";
import Header from "./components/Header.jsx";
import MetricsRow from "./components/MetricsRow.jsx";
import SignalTable from "./components/SignalTable.jsx";
import WatchlistStrip from "./components/WatchlistStrip.jsx";
import StockSearch from "./components/StockSearch.jsx";
import Simulator from "./components/Simulator.jsx";
import Screener from "./components/Screener.jsx";
import AuthScreen from "./components/AuthScreen.jsx";
import TradingBackground from "./components/TradingBackground.jsx";
import { useAuth } from "./auth/AuthContext.jsx";
import {
  addToWatchlist,
  fetchSignals,
  fetchWatchlist,
  removeFromWatchlist,
} from "./api.js";

function Tabs({ tab, setTab }) {
  const items = [
    { id: "simulator", label: "Simulator", icon: LineChart },
    { id: "screener", label: "Screener", icon: Radar },
    { id: "scanner", label: "Watchlist", icon: Gauge },
  ];
  return (
    <div className="inline-flex rounded-xl border border-white/10 bg-base-800/70 p-1">
      {items.map(({ id, label, icon: Icon }) => (
        <button
          key={id}
          onClick={() => setTab(id)}
          className={`flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition ${
            tab === id ? "bg-accent text-white shadow" : "text-slate-400 hover:text-slate-200"
          }`}
        >
          <Icon className="h-4 w-4" />
          {label}
        </button>
      ))}
    </div>
  );
}

export default function App() {
  const { user, ready, logout } = useAuth();
  const [tab, setTab] = useState("simulator");
  const [selected, setSelected] = useState(null);

  // Watchlist scanner state.
  const [signals, setSignals] = useState([]);
  const [averageRR, setAverageRR] = useState(0);
  const [watchlist, setWatchlist] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);
  const [lastUpdated, setLastUpdated] = useState(null);
  const [scannerLoaded, setScannerLoaded] = useState(false);

  const loadScanner = useCallback(async (refresh = false) => {
    setLoading(true);
    setError(null);
    try {
      const [signalsRes, watchlistRes] = await Promise.all([
        fetchSignals({ refresh }),
        fetchWatchlist({ refresh }),
      ]);
      setSignals(signalsRes.signals || []);
      setAverageRR(signalsRes.average_risk_reward || 0);
      setWatchlist(watchlistRes.items || []);
      setLastUpdated(
        new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
      );
      setScannerLoaded(true);
    } catch (err) {
      setError(err.message || "Failed to load data");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (tab === "scanner" && !scannerLoaded) loadScanner(false);
  }, [tab, scannerLoaded, loadScanner]);

  const openInSimulator = (stock) => {
    setSelected(stock);
    setTab("simulator");
  };

  const handleAddWatchlist = async (stock) => {
    setNotice(null);
    try {
      await addToWatchlist(stock.ticker);
      setNotice(`Added ${stock.ticker.replace(/\.NS$/, "")} to your watchlist.`);
      await loadScanner(false);
    } catch (err) {
      setNotice(err.message || "Could not add stock.");
    }
  };

  const handleRemoveWatchlist = async (ticker) => {
    setWatchlist((w) => w.filter((it) => it.ticker !== ticker));
    try {
      await removeFromWatchlist(ticker);
      await loadScanner(false);
    } catch {
      loadScanner(false);
    }
  };

  const bullishCount = watchlist.filter((w) => w.change_pct >= 0).length;

  if (!ready) {
    return (
      <div className="grid min-h-screen place-items-center">
        <Loader2 className="h-6 w-6 animate-spin text-accent-glow" />
      </div>
    );
  }

  if (!user) {
    return <AuthScreen />;
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:py-10">
      <TradingBackground />
      <Header
        onRefresh={() => loadScanner(true)}
        loading={loading && tab === "scanner"}
        lastUpdated={lastUpdated}
        error={tab === "scanner" ? error : null}
        user={user}
        onLogout={logout}
      />

      <div className="mt-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <Tabs tab={tab} setTab={setTab} />
        <StockSearch onSelect={openInSimulator} selected={selected} />
      </div>

      <main className="mt-6 space-y-6">
        {tab === "simulator" && <Simulator selected={selected} />}

        {tab === "screener" && <Screener onOpenStock={openInSimulator} />}

        {tab === "scanner" && (
          <>
            {error && (
              <div className="flex items-start gap-3 rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-rose-200">
                <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
                <div>
                  <p className="font-semibold">Could not reach the signal engine.</p>
                  <p className="text-rose-300/80">
                    {error}. Make sure the FastAPI backend is running on port 8000.
                  </p>
                </div>
              </div>
            )}

            <div className="card flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-sm font-semibold text-slate-200">Add a stock to your watchlist</p>
                {notice && <p className="mt-0.5 text-xs text-slate-400">{notice}</p>}
              </div>
              <StockSearch onSelect={handleAddWatchlist} />
            </div>

            <MetricsRow
              signals={signals.length}
              averageRR={averageRR}
              bullishCount={bullishCount}
              total={watchlist.length}
            />
            <WatchlistStrip items={watchlist} onRemove={handleRemoveWatchlist} />
            <SignalTable signals={signals} />
          </>
        )}

        <footer className="pt-4 text-center text-xs text-slate-500">
          IndiSwing AI · For educational use only — not investment advice. Data
          via Yahoo Finance (EOD).
        </footer>
      </main>
    </div>
  );
}
