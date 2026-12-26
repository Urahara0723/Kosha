"""Reserve the maximum charge before any future Mindcase network request."""
import sqlite3
from contextlib import closing

LIMIT_PAISE = 20_000


def reserve(database, maximum_paise):
    if type(maximum_paise) is not int or maximum_paise <= 0:
        raise ValueError("A verified positive upper bound in paise is required")
    if not database or str(database) == ":memory:":
        raise ValueError("Use a persistent ledger")
    with closing(sqlite3.connect(database, uri=True)) as db, db:
        db.execute("BEGIN IMMEDIATE")
        db.execute("CREATE TABLE IF NOT EXISTS reservations (paise INTEGER NOT NULL)")
        spent = db.execute("SELECT COALESCE(SUM(paise),0) FROM reservations").fetchone()[0]
        if spent + maximum_paise > LIMIT_PAISE:
            raise PermissionError("Kosha Mindcase project limit reached")
        db.execute("INSERT INTO reservations VALUES (?)", (maximum_paise,))
        return LIMIT_PAISE - spent - maximum_paise
