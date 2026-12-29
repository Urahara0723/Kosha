"""Local Mindcase searches. Each request reserves once per supported store."""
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
from .locations import validate_pin, coverage, resolve
from .live import PRODUCE, PRODUCE_LOOKUP
from .mindcase_budget import ReservationLimit, reserve, LIMIT_PAISE, accounted
from contextlib import closing

PUBLIC = False
DB = ROOT / ".local" / "mindcase.sqlite3"
STORES = ("blinkit", "zepto", "instamart")
CACHE = {}
_STORE_POOL = ThreadPoolExecutor(max_workers=6)
_LOCKS = [Lock() for _ in range(128)]
LIMIT = 3
DEEP_LIMIT = 10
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
    if params is None:
        url += "?expand=options"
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
    original = re.sub(r"\bcountry dellight\b", "Country Delight", " ".join(query.split()), flags=re.I)
    value = original.rstrip(".!?\u0964")
    value = re.sub(r"^(?:(?:um+|uh+|please|mujhe|bhai|i want|i need|show me|find me|can you find|\u092e\u0941\u091d\u0947)[, ]+)+", "", value, flags=re.I)
    value = re.sub(r"(?:[, ]+(?:please|chahiye|dikhao|ka price|ki price|\u091a\u093e\u0939\u093f\u090f))+$", "", value, flags=re.I)
    term = value.strip() or original
    return PRODUCE_LOOKUP.get(term.casefold(), term)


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


_directories = {}
_directory_locks = {store: Lock() for store in STORES}


def directory(store, token):
    with _directory_locks[store]:
        prior = _directories.get(store)
        if prior and time.monotonic()-prior[0] < 600:
            return prior[1:]
        rate = call(store, token)
        params = rate["parameters"]
        cities = coverage(params)
        _directories[store] = time.monotonic(), rate, cities
        return rate, cities


def search(query, pin, *, cache_only=False, refresh=False):
    if not isinstance(query, str) or not 2 <= len(query.strip()) <= 90:
        raise ValueError("Enter one product.")
    validate_pin(pin)
    query = product_terms(query)
    if re.search(r"[\u0900-\u0dff]", query):
        raise ValueError("Enter an English product name. No store search was made.")
    cache_key = query.casefold(), pin
    with _LOCKS[hash(cache_key) % len(_LOCKS)]:
        return _lookup(query, pin, cache_key, cache_only, refresh=refresh and not cache_only)


def _lookup(query, pin, cache_key, cache_only, stores=STORES, limit=LIMIT, refresh=False):
    if not refresh and cache_key in CACHE:
        at, result = CACHE[cache_key]
        if time.monotonic() - at < 600:
            return dict(result, cached=True)
    if not DB.is_file():
        raise ValueError("Budget ledger unavailable. Search disabled.")
    prior = None if refresh else disk_cache(cache_key)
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
                from .mindcase_budget import public_spent, PUBLIC_LIMIT_PAISE
                if PUBLIC and public_spent(db) + STORE_RESERVE > PUBLIC_LIMIT_PAISE:
                    return dict(terms=query, stores={store: {"error": "Budget limit reached"} for store in stores},
                                cached=False, budgetBlocked=True, ceilingPaise=PUBLIC_LIMIT_PAISE)
                if reserved + STORE_RESERVE > LIMIT_PAISE:
                    return dict(terms=query, stores={store: {"error": "Budget limit reached"} for store in stores},
                                cached=False, budgetBlocked=True, ceilingPaise=LIMIT_PAISE)
    except sqlite3.Error:
        raise ValueError("Budget ledger unavailable. Search disabled.") from None
    token = api_key()

    def fetch(store):
        try:
            rate, cities = directory(store, token)
            if (rate.get("billing_model") != "per_record" or rate.get("price_from") is not False
                    or rate.get("price_per_record") != Decimal("0.0002")
                    or rate["parameters"]["maxResults"]["limit"] != "results"):
                return {"error": "Pricing changed. Search paused."}
            area = resolve(pin, cities)
            if not area:
                return {"unserved": True, "rows": []}
            # At most ten rows at USD 0.0002 = USD 0.002. Reserve a full rupee even on failure.
            reserve(DB.as_uri() + "?mode=rw", STORE_RESERVE, public=PUBLIC)
            d = call(store, token, dict(query=query, city=area["city"], pincode=area["pin"], maxResults=limit))
            if d.get("status") != "completed" or len(d["data"]) > limit:
                return {"error": "Store unavailable"}
            return {"location": area, "rows": listings(d["data"]), "usd": str(d.get("usd_charged","unknown"))}
        except ReservationLimit:
            return {"error": "Budget limit reached"}
        except (ValueError, OSError, KeyError, AttributeError, TypeError, sqlite3.Error):
            return {"error": "No verified response"}
    result = dict(terms=query, stores=dict(zip(stores, _STORE_POOL.map(fetch, stores))), cached=False)
    if any(info.get("error") == "Budget limit reached" for info in result["stores"].values()):
        result["budgetBlocked"] = True
        result["ceilingPaise"] = LIMIT_PAISE
    if not result.get("budgetBlocked") and any("rows" in info for info in result["stores"].values()):
        CACHE[cache_key] = time.monotonic(), result
        disk_cache(cache_key, result)
    return result


def expanded_terms(query):
    # Only broaden retrieval. Ranking still checks the original product and brand.
    q = query.casefold()
    if query in PRODUCE:
        return PRODUCE[query][0]
    if "country delight" in q and "protein" in q and "milk" in q and not re.search(
            r"\b(chocolate|coffee|flavou?red|strawberry|vanilla)\b", q):
        return "Country Delight Cow Milk"
    return {"cold drink": "Soft drink", "soft drink": "Cold drink",
            "chips": "Potato chips", "biscuit": "Biscuits", "chocolate": "Chocolate bar"}.get(q, query)


def expand_store(query, pin, store, *, cached_only=False):
    if store not in STORES:
        raise ValueError("Choose a supported store.")
    validate_pin(pin)
    terms = expanded_terms(query)
    key = ("deep", terms.casefold(), pin, store, DEEP_LIMIT)
    with _LOCKS[hash(key) % len(_LOCKS)]:
        if cached_only:
            prior = disk_cache(key)
            return dict(stores=prior[1], cached=True) if prior else None
        return _lookup(terms, pin, key, False, (store,), DEEP_LIMIT)


def merge_rows(new, old):
    seen = set()
    for row in new + old:
        key = (row["name"].casefold(), row["pack"])
        if key not in seen:
            seen.add(key)
            yield row
