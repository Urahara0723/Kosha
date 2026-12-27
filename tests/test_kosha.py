import json
import random
import tempfile
import unittest
from concurrent.futures import ThreadPoolExecutor
from itertools import product
from pathlib import Path

from kosha.mindcase_budget import reserve
from kosha.planner import plan


class PlannerTests(unittest.TestCase):
    def setUp(self):
        self.data = json.loads(Path("examples/breakfast.json").read_text(encoding="utf-8-sig"))

    def test_fees(self):
        result = plan(self.data)
        self.assertEqual(result["total"], 14500)
        self.assertEqual(result["remaining"], 500)
        self.assertEqual([i["store"] for i in result["basket"]], ["A", "A"])

    def test_brand_lock(self):
        self.data["items"][0]["brand"] = "Other"
        self.assertEqual(plan(self.data)["basket"][0]["store"], "C")

    def test_shortfall(self):
        self.data["budget"] = 12000
        self.assertEqual(plan(self.data)["shortfall"], 2500)

    def test_no_silent_drops(self):
        self.data["items"][1]["offers"] = self.data["items"][1]["offers"][2:]
        with self.assertRaises(ValueError):
            plan(self.data)

    def test_cost_against_exhaustive_search(self):
        rng = random.Random(42)
        for _ in range(100):
            fees = {s: rng.randrange(3000) for s in "ABC"}
            lines = [[{"store": s, "price": rng.randrange(10000), "available": True}
                      for s in fees] for _ in range(5)]
            expected = min(sum(o["price"] for o in cart) +
                           sum(fees[s] for s in {o["store"] for o in cart})
                           for cart in product(*lines))
            result = plan(dict(budget=20000, fees=fees,
                               items=[dict(item=str(i), offers=l) for i, l in enumerate(lines)]))
            self.assertEqual(result["total"], expected)


class BudgetTests(unittest.TestCase):
    def test_limit(self):
        with tempfile.TemporaryDirectory() as d:
            path = Path(d) / "ledger.sqlite"
            self.assertEqual(reserve(path, 24999), 1)
            self.assertEqual(reserve(path, 1), 0)
            with self.assertRaises(PermissionError):
                reserve(path, 1)

    def test_concurrent_requests(self):
        with tempfile.TemporaryDirectory() as d:
            def attempt(_):
                try:
                    reserve(Path(d) / "ledger.sqlite", 10000)
                    return True
                except PermissionError:
                    return False
            with ThreadPoolExecutor(max_workers=5) as pool:
                self.assertEqual(sum(pool.map(attempt, range(5))), 2)

    def test_unknown_price(self):
        for value in [0, -5, None, 1.2, True]:
            with self.assertRaises(ValueError):
                reserve("unused.sqlite", value)
