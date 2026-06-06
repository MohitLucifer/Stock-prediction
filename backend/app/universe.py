"""NSE stock universe used by search and the screener.

Loads the official NIFTY 500 constituents (~500 liquid stocks) from NSE Indices,
caching the CSV to disk so restarts are instant and resilient to network/outage.
Falls back to the bundled curated list when the remote and cache are both
unavailable. The curated list is always merged in so popular tickers are present
even if the index reshuffles.
"""
from __future__ import annotations

import csv
import io
import logging
import os
import threading
import time
from typing import List, Tuple

from .nse_stocks import NSE_UNIVERSE as CURATED

logger = logging.getLogger(__name__)

NIFTY500_URL = "https://niftyindices.com/IndexConstituent/ind_nifty500list.csv"
NSE_EQUITY_URL = "https://archives.nseindia.com/content/equities/EQUITY_L.csv"

_DATA_DIR = os.path.join(os.path.dirname(__file__), "..", "data")
_CACHE_FILE = os.path.join(_DATA_DIR, "nifty500.csv")
_EQUITY_CACHE_FILE = os.path.join(_DATA_DIR, "nse_equity.csv")
_CACHE_TTL = 24 * 60 * 60  # refresh the index list at most once a day
_FILE_MAX_AGE = 7 * 24 * 60 * 60  # accept a disk cache up to a week old

_lock = threading.Lock()
_universe: List[Tuple[str, str]] | None = None
_loaded_at = 0.0

_search_lock = threading.Lock()
_search_universe: List[Tuple[str, str]] | None = None
_search_loaded_at = 0.0


def _parse_csv(text: str) -> List[Tuple[str, str]]:
    rows: List[Tuple[str, str]] = []
    reader = csv.DictReader(io.StringIO(text))
    for r in reader:
        sym = (r.get("Symbol") or "").strip().upper()
        name = (r.get("Company Name") or "").strip()
        if sym:
            rows.append((f"{sym}.NS", name or sym))
    return rows


def _parse_equity_csv(text: str) -> List[Tuple[str, str]]:
    """Parse NSE's full EQUITY_L.csv (SYMBOL, NAME OF COMPANY, SERIES, ...)."""
    reader = csv.reader(io.StringIO(text))
    header = next(reader, None)
    if not header:
        return []
    cols = [c.strip().upper() for c in header]
    try:
        si = cols.index("SYMBOL")
        ni = cols.index("NAME OF COMPANY")
    except ValueError:
        return []

    # EQUITY_L.csv is the full equity master; we don't filter by series so even
    # trade-to-trade (BE/BZ) names remain searchable. Yahoo fetches that lack
    # data simply degrade gracefully downstream.
    rows: List[Tuple[str, str]] = []
    for r in reader:
        if len(r) <= si:
            continue
        sym = r[si].strip().upper()
        name = r[ni].strip() if ni < len(r) else sym
        if sym:
            rows.append((f"{sym}.NS", name or sym))
    return rows


def _fetch_url(url: str, marker: str) -> str | None:
    try:
        from curl_cffi import requests  # imported lazily; optional dependency

        resp = requests.get(url, impersonate="chrome", timeout=25)
        if resp.status_code == 200 and marker in resp.text:
            return resp.text
    except Exception as exc:
        logger.warning("Remote fetch failed for %s: %s", url, exc)
    return None


def _fetch_remote() -> str | None:
    return _fetch_url(NIFTY500_URL, "Symbol")


def _read_file(path: str) -> str | None:
    try:
        age = time.time() - os.path.getmtime(path)
        if age <= _FILE_MAX_AGE:
            with open(path, "r", encoding="utf-8") as fh:
                return fh.read()
    except OSError:
        pass
    return None


def _write_file(path: str, text: str) -> None:
    try:
        os.makedirs(_DATA_DIR, exist_ok=True)
        with open(path, "w", encoding="utf-8") as fh:
            fh.write(text)
    except OSError:
        pass


def _read_cache_file() -> str | None:
    return _read_file(_CACHE_FILE)


def _write_cache_file(text: str) -> None:
    _write_file(_CACHE_FILE, text)


def _merge(primary: List[Tuple[str, str]]) -> List[Tuple[str, str]]:
    """Merge a primary list with the curated list, deduped by ticker."""
    seen = {}
    for ticker, name in primary:
        seen[ticker] = name
    for ticker, name in CURATED:
        seen.setdefault(ticker, name)
    return sorted(seen.items(), key=lambda x: x[0])


def _load() -> None:
    global _universe, _loaded_at
    now = time.time()
    if _universe is not None and (now - _loaded_at) < _CACHE_TTL:
        return

    text = _read_cache_file()
    if text is None:
        text = _fetch_remote()
        if text:
            _write_cache_file(text)

    if text:
        parsed = _parse_csv(text)
        if parsed:
            _universe = _merge(parsed)
            _loaded_at = now
            logger.info("Universe loaded: %d tickers", len(_universe))
            return

    # Last resort: curated list only.
    _universe = list(CURATED)
    _loaded_at = now
    logger.info("Universe fell back to curated list: %d tickers", len(_universe))


def _load_search() -> None:
    """Load the full NSE equity list (~2,300 stocks) for comprehensive search."""
    global _search_universe, _search_loaded_at
    now = time.time()
    if _search_universe is not None and (now - _search_loaded_at) < _CACHE_TTL:
        return

    text = _read_file(_EQUITY_CACHE_FILE)
    if text is None:
        text = _fetch_url(NSE_EQUITY_URL, "SYMBOL")
        if text:
            _write_file(_EQUITY_CACHE_FILE, text)

    if text:
        parsed = _parse_equity_csv(text)
        if parsed:
            _search_universe = _merge(parsed)
            _search_loaded_at = now
            logger.info("Search universe loaded: %d tickers", len(_search_universe))
            return

    # Fall back to the (smaller) index universe so search still works.
    _search_universe = get_universe()
    _search_loaded_at = now
    logger.info("Search universe fell back to index universe: %d", len(_search_universe))


def get_universe() -> List[Tuple[str, str]]:
    """Index universe (NIFTY 500) used by the screener."""
    with _lock:
        _load()
        return list(_universe)


def get_search_universe() -> List[Tuple[str, str]]:
    """Full NSE universe used by the search box."""
    with _search_lock:
        _load_search()
        return list(_search_universe)


def search(query: str, limit: int = 10) -> List[dict]:
    """Case-insensitive search over symbol and company name (full NSE)."""
    q = (query or "").strip().lower()
    if not q:
        return []

    results = []
    for symbol, name in get_search_universe():
        sym_plain = symbol.replace(".NS", "").lower()
        name_l = name.lower()
        if q in sym_plain or q in name_l:
            if sym_plain == q:
                score = 3
            elif sym_plain.startswith(q) or name_l.startswith(q):
                score = 2
            else:
                score = 1
            results.append((score, {"ticker": symbol, "name": name}))

    results.sort(key=lambda x: (-x[0], x[1]["ticker"]))
    return [r[1] for r in results[:limit]]
