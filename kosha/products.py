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
from .mindcase_budget import reserve

DB = ROOT / ".local" / "mindcase.sqlite3"
STORES = ("blinkit", "zepto", "instamart")
CACHE = {}
_STORE_POOL = ThreadPoolExecutor(max_workers=6)
_LOCKS = [Lock() for _ in range(128)]
LIMIT = 5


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


def search(query, pin):
    if not isinstance(query, str) or not 2 <= len(query.strip()) <= 90 or pin != "110065":
        raise ValueError("Enter one product and use New Delhi 110065.")
    query = product_terms(query)
    if re.search(r"[\u0900-\u0dff]", query):
        raise ValueError("Enter an English product name. No store search was made.")
    cache_key = query.casefold(), pin
    with _LOCKS[hash(cache_key) % len(_LOCKS)]:
        return _lookup(query, pin, cache_key)


def _lookup(query, pin, cache_key):
    if cache_key in CACHE:
        at, result = CACHE[cache_key]
        if time.monotonic() - at < 600:
            return dict(result, cached=True)
    if not DB.is_file():
        raise ValueError("Budget ledger unavailable. Search disabled.")
    token = api_key()

    def fetch(store):
        try:
            rate = call(store, token)
            if (rate.get("billing_model") != "per_record" or rate.get("price_from") is not False
                    or rate.get("price_per_record") != Decimal("0.0002")
                    or rate["parameters"]["maxResults"]["limit"] != "results"):
                return {"error": "Pricing changed. Search paused."}
            # Five rows at USD 0.0002 = USD 0.001. Reserve a full rupee even on failure.
            reserve(DB.as_uri() + "?mode=rw", 100)
            d = call(store, token, dict(query=query, city="New Delhi", pincode=pin, maxResults=LIMIT))
            if d.get("status") != "completed" or len(d["data"]) > LIMIT:
                return {"error": "Store unavailable"}
            return {"rows": listings(d["data"]), "usd": str(d.get("usd_charged","unknown"))}
        except PermissionError:
            return {"error": "Budget limit reached"}
        except (ValueError, OSError, KeyError, AttributeError, TypeError, sqlite3.Error):
            return {"error": "No verified response"}
    result = dict(terms=query, stores=dict(zip(STORES, _STORE_POOL.map(fetch, STORES))), cached=False)
    CACHE[cache_key] = time.monotonic(), result
    return result
