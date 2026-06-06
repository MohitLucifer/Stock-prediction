# IndiSwing AI — Swing Trading Suggestion App (NSE)

A production-grade, full-stack swing-trading signal app for the **Indian Stock
Market (NSE)**. A decoupled **FastAPI** backend fetches EOD market data, runs two
algorithmic strategies with strict **ATR-based risk management (1:2 R:R)**, and
exposes clean JSON. A **React + Vite + Tailwind** dashboard renders the signals.

The JSON-only API is designed so the same endpoints can later power a native
**Swift iOS** client without changes.

Users sign up / log in with **email + password**; sessions are stateless
**JWTs returned in the JSON body** (no cookies, no server-rendered HTML).
Watchlists are **per-user** and stored in a relational database
(**PostgreSQL** in production, SQLite locally).

```
Stock+prediction/
├── backend/
│   ├── app/
│   │   ├── __init__.py
│   │   ├── config.py        # Env-driven settings (incl. DB & JWT)
│   │   ├── db.py            # SQLAlchemy engine/session/Base
│   │   ├── models.py       # User & WatchlistTicker ORM models
│   │   ├── security.py     # bcrypt hashing + JWT create/decode
│   │   ├── deps.py         # get_current_user (Bearer auth)
│   │   ├── auth_routes.py  # /api/auth signup, login, me
│   │   ├── watchlist_repo.py # Per-user watchlist persistence
│   │   ├── indicators.py    # EMA, SMA, RSI, ATR (pandas/NumPy)
│   │   ├── data.py          # yfinance fetch + TTL cache + quotes
│   │   ├── scanner.py       # Strategy engine + risk levels
│   │   ├── schemas.py       # Pydantic request/response models
│   │   └── main.py          # FastAPI app & endpoints
│   ├── requirements.txt
│   └── .env.example
├── frontend/
│   ├── src/
│   │   ├── components/      # Header, MetricsRow, SignalTable, WatchlistStrip
│   │   ├── utils/format.js
│   │   ├── api.js
│   │   ├── App.jsx
│   │   ├── main.jsx
│   │   └── index.css
│   ├── index.html
│   ├── package.json
│   ├── vite.config.js
│   ├── tailwind.config.js
│   └── postcss.config.js
└── README.md
```

## Strategies

All strategies share ATR-based risk management:
- Entry = trigger candle Close
- Stop-Loss = Entry − (2 × ATR14)
- Target = Entry + (riskReward × 2 × ATR14) → default **1:2** risk-to-reward

**Supertrend Flip** — the Supertrend (ATR 10, ×3) flips from bearish to bullish
(a clear buy call popular with Indian swing traders).

**MACD Crossover** — MACD line crosses above its signal line while price holds
above the Long MA.

**RSI Breakout** — price above the Long MA, RSI(14) crosses the threshold from
below, and trigger-candle volume ≥ 1.5× the 20-day volume SMA.

**EMA Pullback** — uptrend (Close > 200 EMA), Short MA > Long MA, price pulls
back to the Short MA on a bullish candle.

## API

| Method | Path                      | Auth | Description                                           |
| ------ | ------------------------- | :--: | ----------------------------------------------------- |
| POST   | `/api/auth/signup`        |  –   | Create account `{ "email", "password" }` → JWT        |
| POST   | `/api/auth/login`         |  –   | Log in `{ "email", "password" }` → JWT                |
| GET    | `/api/auth/me`            |  ✓   | Current user from the Bearer token                    |
| GET    | `/api/signals`            |  ✓   | Active signals across *your* watchlist (all strategies)|
| GET    | `/api/watchlist`          |  ✓   | *Your* tracked tickers with latest close & daily %     |
| POST   | `/api/watchlist`          |  ✓   | Add a ticker `{ "ticker": "DMART" }` (validated)      |
| DELETE | `/api/watchlist/{ticker}` |  ✓   | Remove a ticker from your watchlist                   |
| GET    | `/api/search?q=`          |  –   | Search the NSE universe by symbol or name             |
| GET    | `/api/strategies`         |  –   | Available strategies with descriptions                |
| GET    | `/api/screener?strategy=` |  –   | Scan the universe for recent signals (`lookback` days)|
| GET    | `/api/backtest?ticker=`   |  –   | Backtest a strategy on one ticker (tunable params)    |
| GET    | `/api/health`             |  –   | Liveness probe                                        |

Authenticated endpoints expect an `Authorization: Bearer <token>` header. The
token is returned in the JSON body of signup/login and stored client-side
(localStorage) — no cookies. Add `?refresh=true` to bypass the data cache.
Interactive docs: `/docs`.

New accounts are seeded with a default starter watchlist. The Simulator accepts
any NSE symbol (type e.g. `DMART` and pick “Use DMART”), not only the curated
search list.

The search/screener universe is the **NIFTY 500** (auto-loaded from NSE Indices
and cached to `backend/data/nifty500.csv`, with a curated fallback). The screener
scans all ~500 stocks; the market-data cache is pre-warmed at startup so the
first scan is fast, and the Simulator chart marks **Buy**, **Target-hit**, and
**Stop-hit** exits.

## Run the backend

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

Backend runs at `http://localhost:8000` (Swagger UI at `/docs`).

## Run the frontend

```bash
cd frontend
npm install
npm run dev
```

Dashboard runs at `http://localhost:5173` and proxies `/api` to the backend.

## Configuration

All strategy parameters, the database, and JWT auth are environment-driven —
copy `backend/.env.example` to `backend/.env` and adjust. Key variables:

| Variable             | Default                      | Notes                                            |
| -------------------- | ---------------------------- | ------------------------------------------------ |
| `DATABASE_URL`       | SQLite at `backend/data/app.db` | Set to a PostgreSQL URL in production (`postgres://` is auto-normalised). |
| `JWT_SECRET`         | `dev-insecure-change-me`     | **Must** be a long random string in production.  |
| `JWT_EXPIRE_MINUTES` | `10080` (7 days)             | Access-token lifetime.                           |
| `CORS_ORIGINS`       | localhost:5173               | Comma-separated allowed frontend origins.        |

Tables are created automatically on startup (`init_db`). No code changes are
needed to re-tune thresholds or track different tickers.

## Deploy to Render

A [`render.yaml`](./render.yaml) blueprint provisions a PostgreSQL database, the
FastAPI backend, and the static React frontend:

1. Push this repo to GitHub and create a new **Blueprint** in Render.
2. Render auto-creates the DB and injects `DATABASE_URL`; `JWT_SECRET` is
   generated automatically.
3. After the static site gets a URL, set the backend's `CORS_ORIGINS` to that
   origin and the frontend's `VITE_API_BASE` to the backend's URL, then redeploy.

The backend start command is `uvicorn app.main:app --host 0.0.0.0 --port $PORT`.

## Disclaimer

For educational purposes only. This is **not** investment advice. Market data is
End-of-Day via Yahoo Finance and may be delayed or inaccurate.
