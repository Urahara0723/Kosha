"""One-time migration of the existing ledger, never a budget reset."""
import sqlite3
from contextlib import closing
from pathlib import Path
from .mindcase_budget import accounted, LIMIT_PAISE


def provision(path):
    with closing(sqlite3.connect(Path(path).resolve().as_uri()+"?mode=rw", uri=True)) as db, db:
        db.execute("BEGIN IMMEDIATE")
        spent = accounted(db)
        if not 35000 <= spent <= LIMIT_PAISE:
            raise ValueError("Verify the original Kosha ledger first.")
        db.execute("CREATE TABLE public_budget (id INTEGER PRIMARY KEY CHECK(id=1), "
                   "paise INTEGER NOT NULL CHECK(paise BETWEEN 0 AND 20000))")
        db.execute("INSERT INTO public_budget VALUES (1,0)")


if __name__ == "__main__":
    provision("/var/lib/kosha/mindcase.sqlite3")
