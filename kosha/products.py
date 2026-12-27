"""Local-only, explicit Mindcase product searches. Never retry automatically."""
import json
import os
import re
import sqlite3
import time
from threading import Lock
from concurrent.futures import ThreadPoolExecutor
from decimal import Decimal
from urllib.request import Request, build_opener

from .intent import ROOT, NoRedirect
from .mindcase_budget import reserve, LIMIT_PAISE, accounted
from contextlib import closing

DB = ROOT / ".local" / "mindcase.sqlite3"
STORES = ("blinkit", "zepto", "instamart")
CACHE = {}
_STORE_POOL = ThreadPoolExecutor(max_workers=6)
_LOCKS = [Lock() for _ in range(128)]
LIMIT = 3
STORE_RESERVE = 100


def api_key():
    value = os.getenv("MINDCASE_API_KEY", "")
    if not value:
        for line in (ROOT / ".env").read_text(encoding="utf-8-sig").splitlines():
            if line.startswith("MINDCASE_API_KEY="):
                value = line.split("=", 1)[1].strip().strip('"')
    if not value:
        raise ValueError("Mindcase is not configured on this server.")
    return value


def call(store, token, params=None):
    url = "https://api.mindcase.co/v1/data/" + store + "/products"
    body = None
    if params:
        url += "/run?wait=true"
        body = json.dumps({"params": params}).encode()
    req = Request(url, data=body, headers={"Authorization": "Bearer " + token,
                                          "Content-Type": "application/json"})
    with build_opener(NoRedirect).open(req, timeout=60) as res:
        return json.load(res, parse_float=Decimal)


def listings(rows):
    result = []
    for row in rows:
        price = row.get("price")
        if not isinstance(price, (int, Decimal)) or isinstance(price, bool) or price <= 0:
            continue
        if not row.get("productName"):
            continue
        try:
            rating = float(row.get("rating") or row.get("averageRating"))
        except (ValueError, TypeError, OverflowError):
            rating = 0
        minutes = row.get("deliveryTimeMinutes", row.get("etaMinutes"))
        reviews = row.get("reviewCount")
        result.append(dict(minutes=minutes if type(minutes) is int and 0 < minutes <= 1440 else None,
                           reviews=reviews if type(reviews) is int and reviews >= 0 else None,
                           rating=rating if 0 < rating <= 5 else None, name=row["productName"], pack=row.get("packSize") or "Pack unknown",
                           price=int(price * 100), available=row.get("inStock") is True
                           and row.get("stockCount") != 0))
    return sorted(result, key=lambda r: (not r["available"], r["price"]))


def product_terms(query):
    """Remove request framing only from the lookup copy, preserving the product."""
    original = " ".join(query.split())
    value = original.rstrip(".!?\u0964")
    value = re.sub(r"^(?:(?:um+|uh+|please|mujhe|bhai|i want|i need|show me|find me|can you find|\u092e\u0941\u091d\u0947)[, ]+)+", "", value, flags=re.I)
    value = re.sub(r"(?:[, ]+(?:please|chahiye|dikhao|ka price|ki price|\u091a\u093e\u0939\u093f\u090f))+$", "", value, flags=re.I)
    return value.strip() or original


def disk_cache(cache_key, result=None):
    """Share normalized listings across local restarts without touching reservations."""
    import hashlib
    digest = hashlib.sha256(json.dumps(cache_key).encode()).hexdigest()
    path = DB.with_name("kosha-listings.sqlite3")
    now = time.time()
    try:
        with closing(sqlite3.connect(path)) as db, db:
            db.execute("CREATE TABLE IF NOT EXISTS prices (id TEXT PRIMARY KEY, at REAL, stores TEXT)")
            if result is not None:
                db.execute("DELETE FROM prices WHERE at <= ?", (now-600,))
                db.execute("INSERT OR REPLACE INTO prices VALUES (?,?,?)",
                           (digest, now, json.dumps(result["stores"])))
            else:
                row = db.execute("SELECT at, stores FROM prices WHERE id=?", (digest,)).fetchone()
                if row and 0 <= now-row[0] < 600:
                    return now-row[0], json.loads(row[1])
    except (sqlite3.Error, ValueError, TypeError):
        return None


def search(query, pin, *, cache_only=False):
    if not isinstance(query, str) or not 2 <= len(query.strip()) <= 90 or pin != "110065":
        raise ValueError("Enter one product and use New Delhi 110065.")
    query = product_terms(query)
    if re.search(r"[\u0900-\u0dff]", query):
        raise ValueError("Enter an English product name. No store search was made.")
    cache_key = query.casefold(), pin
    with _LOCKS[hash(cache_key) % len(_LOCKS)]:
        return _lookup(query, pin, cache_key, cache_only)


def _lookup(query, pin, cache_key, cache_only):
    if cache_key in CACHE:
        at, result = CACHE[cache_key]
        if time.monotonic() - at < 600:
            return dict(result, cached=True)
    if not DB.is_file():
        raise ValueError("Budget ledger unavailable. Search disabled.")
    prior = disk_cache(cache_key)
    if prior:
        age, stores = prior
        result = dict(terms=query, stores=stores, cached=True)
        CACHE[cache_key] = time.monotonic()-age, result
        return result
    if cache_only:
        raise ValueError("No recent prices. Use Retry missing prices to refresh this item.")
    # Skip even pricing metadata calls once no store attempt fits. The atomic
    # reservation remains authoritative when concurrent requests race.
    try:
        with closing(sqlite3.connect(DB.as_uri() + "?mode=ro", uri=True)) as db:
            if db.execute("SELECT 1 FROM sqlite_master WHERE type='table' AND name='reservations'").fetchone():
                reserved = accounted(db)
                if reserved + STORE_RESERVE > LIMIT_PAISE:
                    return dict(terms=query, stores={store: {"error": "Budget limit reached"} for store in STORES},
                                cached=False, budgetBlocked=True)
    except sqlite3.Error:
        raise ValueError("Budget ledger unavailable. Search disabled.") from None
    token = api_key()

    def fetch(store):
        try:
            rate = call(store, token)
            if (rate.get("billing_model") != "per_record" or rate.get("price_from") is not False
                    or rate.get("price_per_record") != Decimal("0.0002")
                    or rate["parameters"]["maxResults"]["limit"] != "results"):
                return {"error": "Pricing changed. Search paused."}
            # Three rows at USD 0.0002 = USD 0.0006. Reserve a full rupee even on failure.
            reserve(DB.as_uri() + "?mode=rw", STORE_RESERVE)
            d = call(store, token, dict(query=query, city="New Delhi", pincode=pin, maxResults=LIMIT))
            if d.get("status") != "completed" or len(d["data"]) > LIMIT:
                return {"error": "Store unavailable"}
            return {"rows": listings(d["data"]), "usd": str(d.get("usd_charged","unknown"))}
        except PermissionError:
            return {"error": "Budget limit reached"}
        except (ValueError, OSError, KeyError, AttributeError, TypeError, sqlite3.Error):
            return {"error": "No verified response"}
    result = dict(terms=query, stores=dict(zip(STORES, _STORE_POOL.map(fetch, STORES))), cached=False)
    if any(info.get("error") == "Budget limit reached" for info in result["stores"].values()):
        result["budgetBlocked"] = True
    if any("rows" in info for info in result["stores"].values()):
        CACHE[cache_key] = time.monotonic(), result
        if not result.get("budgetBlocked"):
            disk_cache(cache_key, result)
    return result
