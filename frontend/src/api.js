// Thin API client. In dev, Vite proxies /api to the FastAPI backend.
// In production set VITE_API_BASE to the deployed API origin.
const BASE = import.meta.env.VITE_API_BASE || "";
const TOKEN_KEY = "indiswing_token";

let authToken = localStorage.getItem(TOKEN_KEY) || null;
let onUnauthorized = null;

export function setToken(token) {
  authToken = token;
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

export function getToken() {
  return authToken;
}

// Lets the auth layer react to expired/invalid tokens (e.g. force logout).
export function setUnauthorizedHandler(fn) {
  onUnauthorized = fn;
}

function authHeaders(extra = {}) {
  return authToken ? { ...extra, Authorization: `Bearer ${authToken}` } : extra;
}

function handleStatus(res) {
  if (res.status === 401 && onUnauthorized) onUnauthorized();
}

async function getJson(path) {
  const res = await fetch(`${BASE}${path}`, { headers: authHeaders() });
  if (!res.ok) {
    handleStatus(res);
    const data = await res.json().catch(() => ({}));
    throw new Error(data.detail || `Request failed (${res.status}): ${path}`);
  }
  return res.json();
}

async function sendJson(path, method, body) {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: authHeaders(body ? { "Content-Type": "application/json" } : {}),
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    handleStatus(res);
    throw new Error(data.detail || `Request failed (${res.status})`);
  }
  return data;
}

// --- Auth ------------------------------------------------------------------
export function signup(email, password) {
  return sendJson(`/api/auth/signup`, "POST", { email, password });
}

export function login(email, password) {
  return sendJson(`/api/auth/login`, "POST", { email, password });
}

export function fetchMe() {
  return getJson(`/api/auth/me`);
}

export function forgotPassword(email) {
  return sendJson(`/api/auth/forgot-password`, "POST", { email });
}

export function resetPassword(email, code, newPassword) {
  return sendJson(`/api/auth/reset-password`, "POST", {
    email,
    code,
    new_password: newPassword,
  });
}

// --- App data --------------------------------------------------------------
export function fetchSignals({ refresh = false } = {}) {
  return getJson(`/api/signals${refresh ? "?refresh=true" : ""}`);
}

export function fetchWatchlist({ refresh = false } = {}) {
  return getJson(`/api/watchlist${refresh ? "?refresh=true" : ""}`);
}

export function searchStocks(query) {
  return getJson(`/api/search?q=${encodeURIComponent(query)}`);
}

export function fetchStrategies() {
  return getJson(`/api/strategies`);
}

export function runBacktest({
  ticker,
  strategy,
  shortMa,
  longMa,
  rsiThreshold,
  riskReward,
}) {
  const params = new URLSearchParams({
    ticker,
    strategy,
    short_ma: shortMa,
    long_ma: longMa,
    rsi_threshold: rsiThreshold,
    risk_reward: riskReward,
  });
  return getJson(`/api/backtest?${params.toString()}`);
}

export function addToWatchlist(ticker) {
  return sendJson(`/api/watchlist`, "POST", { ticker });
}

export function removeFromWatchlist(ticker) {
  return sendJson(`/api/watchlist/${encodeURIComponent(ticker)}`, "DELETE");
}

export function runScreener({ strategy, lookback = 5, refresh = false } = {}) {
  const params = new URLSearchParams({ strategy, lookback });
  if (refresh) params.set("refresh", "true");
  return getJson(`/api/screener?${params.toString()}`);
}
