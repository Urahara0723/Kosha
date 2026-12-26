"""Local-only, explicit Mindcase product searches. Never retry automatically."""
import json
import os
import re
import sqlite3
import time
from concurrent.futures import ThreadPoolExecutor
from decimal import Decimal
from urllib.request import Request, build_opener

from .intent import ROOT, NoRedirect
from .mindcase_budget import reserve

DB = ROOT / ".local" / "mindcase.sqlite3"
STORES = ("blinkit", "zepto", "instamart")
CACHE = {}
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
        result.append(dict(name=row["productName"], pack=row.get("packSize") or "Pack unknown",
                           price=int(price * 100), available=row.get("inStock") is True
                           and row.get("stockCount") != 0))
    return sorted(result, key=lambda r: (not r["available"], r["price"]))


def search(query, pin):
    if not isinstance(query, str) or not 2 <= len(query.strip()) <= 90 or pin != "110065":
        raise ValueError("Enter one product and use New Delhi 110065.")
    query = " ".join(query.split())
    cache_key = query.casefold(), pin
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
    with ThreadPoolExecutor(max_workers=3) as pool:
        result = dict(stores=dict(zip(STORES, pool.map(fetch, STORES))), cached=False)
    CACHE[cache_key] = time.monotonic(), result
    return result
