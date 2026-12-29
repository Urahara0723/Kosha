import sqlite3
import tempfile
import unittest
from concurrent.futures import ThreadPoolExecutor
from contextlib import closing
from pathlib import Path
from unittest.mock import patch
from kosha import products
from kosha.mindcase_budget import reserve, accounted, public_spent, ReservationLimit
from kosha.provision_judges import provision


class JudgeBudget(unittest.TestCase):
    def setUp(self):
        root = tempfile.TemporaryDirectory()
        self.addCleanup(root.cleanup)
        self.path = Path(root.name)/"ledger.db"
        reserve(self.path, 35000)
        provision(self.path)

    def test_atomic(self):
        reserve(self.path, 19900, public=True)
        def attempt(_):
            try:
                return reserve(self.path, 100, public=True)
            except ReservationLimit:
                return -1
        with ThreadPoolExecutor(6) as pool:
            self.assertEqual(sorted(pool.map(attempt, range(6))), [-1]*5+[0])
        with closing(sqlite3.connect(self.path)) as db:
            self.assertEqual((accounted(db),public_spent(db)),(55000,20000))

    def test_no_reset(self):
        reserve(self.path,100,public=True)
        with self.assertRaises(sqlite3.OperationalError):
            provision(self.path)
        with closing(sqlite3.connect(self.path)) as db:
            self.assertEqual(public_spent(db),100)

    def test_no_request_when_exhausted(self):
        reserve(self.path,20000,public=True)
        with patch.object(products,'PUBLIC',True), patch.object(products,'DB',self.path), patch.object(products,'CACHE',{}), patch.object(products,'call') as network:
            self.assertEqual(products.search('Milk','110065')['ceilingPaise'],20000)
            network.assert_not_called()

    def test_project_cap_wins(self):
        reserve(self.path,19999)
        with self.assertRaises(ReservationLimit):
            reserve(self.path,100,public=True)
        with closing(sqlite3.connect(self.path)) as db:
            self.assertEqual(public_spent(db),0)

    def test_no_creation(self):
        with self.assertRaises(sqlite3.OperationalError):
            provision(self.path.with_name('missing.db'))
