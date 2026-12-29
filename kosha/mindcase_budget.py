"""Reserve the maximum charge before any future Mindcase network request."""
import sqlite3
from contextlib import closing

LIMIT_PAISE = 55_000
PUBLIC_LIMIT_PAISE = 20_000


class ReservationLimit(PermissionError):
    """The next store attempt exceeds the shared ceiling."""


def accounted(db):
    """Only replace reservations covered by a recorded billing checkpoint."""
    gross = db.execute("SELECT COALESCE(SUM(paise),0) FROM reservations").fetchone()[0]
    if not db.execute("SELECT 1 FROM sqlite_master WHERE type='table' AND name='billing_checkpoint'").fetchone():
        return gross
    row = db.execute("SELECT through_id, reported_paise FROM billing_checkpoint WHERE id=1").fetchone()
    if not row:
        return gross
    through, reported = row
    count, covered = db.execute("SELECT COUNT(*),SUM(paise) FROM reservations WHERE rowid<=?", (through,)).fetchone()
    if count != through or covered != through*100 or not 0 < reported <= covered:
        raise ValueError("Budget ledger checkpoint mismatch. Search disabled.")
    return gross - covered + reported


def public_spent(db):
    row = db.execute("SELECT paise FROM public_budget WHERE id=1").fetchone()
    if not row or type(row[0]) is not int or not 0 <= row[0] <= PUBLIC_LIMIT_PAISE:
        raise ValueError("Public budget unavailable")
    return row[0]


def reserve(database, maximum_paise, *, public=False):
    if type(maximum_paise) is not int or maximum_paise <= 0:
        raise ValueError("A verified positive upper bound in paise is required")
    if not database or str(database) == ":memory:":
        raise ValueError("Use a persistent ledger")
    with closing(sqlite3.connect(database, uri=True)) as db, db:
        db.execute("BEGIN IMMEDIATE")
        if not public:
            db.execute("CREATE TABLE IF NOT EXISTS reservations (paise INTEGER NOT NULL)")
        spent = accounted(db)
        if spent + maximum_paise > LIMIT_PAISE:
            raise ReservationLimit("Kosha Mindcase project limit reached")
        if public:
            used = public_spent(db)
            if used + maximum_paise > PUBLIC_LIMIT_PAISE:
                raise ReservationLimit("Demo limit reached")
            db.execute("UPDATE public_budget SET paise=paise+? WHERE id=1", (maximum_paise,))
        db.execute("INSERT INTO reservations VALUES (?)", (maximum_paise,))
        if public:
            return min(LIMIT_PAISE-spent, PUBLIC_LIMIT_PAISE-used) - maximum_paise
        return LIMIT_PAISE - spent - maximum_paise
