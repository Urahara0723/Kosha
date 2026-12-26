import io
import json
import unittest
from copy import deepcopy
from unittest.mock import patch
from urllib.error import HTTPError

from kosha.intent import DEMO, SAMPLE, extract, quote


class ShoppingTests(unittest.TestCase):
    def test_demo(self):
        result = quote(DEMO)
        self.assertEqual((result["baseline"], result["total"], result["remaining"]), (16000, 14500, 500))
        self.assertTrue(result["basket"][0]["locked"])

    def test_multiple_packs(self):
        data = deepcopy(DEMO)
        data["items"][0]["packs"] = 2
        data["people"] = 4
        result = quote(data)
        self.assertEqual(result["people"], 4)
        self.assertEqual(result["shortfall"], 5500)

    def test_incomplete_constraints(self):
        for changes in ({"budget": None}, {"budget": True}, {"items": []},
                        {"question": "Which milk?"}, {"items": DEMO["items"] * 2}):
            with self.assertRaises(ValueError):
                quote(dict(DEMO, **changes))

    def test_no_silent_substitution(self):
        for changes in ({"brand": "Unknown"}, {"id": "butter"}, {"packs": 1.5},
                        {"packs": -1}, {"packs": False}):
            data = deepcopy(DEMO)
            data["items"][0].update(changes)
            with self.assertRaises(ValueError):
                quote(data)

    @patch("kosha.intent.key", return_value="test-only")
    @patch("kosha.intent.request.build_opener")
    def test_model_contract(self, opener, key):
        payload = {"choices": [{"message": {"content": json.dumps(DEMO)}}], "usage": {"total_tokens": 42}}
        opener.return_value.open.return_value = io.BytesIO(json.dumps(payload).encode())
        self.assertEqual(extract(SAMPLE), (DEMO, 42))
        req = opener.return_value.open.call_args.args[0]
        self.assertEqual(req.full_url, "https://api.sarvam.ai/v2/chat/completions")
        self.assertNotIn(b"test-only", req.data)

    @patch("kosha.intent.key", return_value="test-only")
    @patch("kosha.intent.request.build_opener")
    def test_no_fallback_on_auth_failure(self, opener, key):
        opener.return_value.open.side_effect = HTTPError("", 401, "private", {}, None)
        with self.assertRaisesRegex(RuntimeError, "401"):
            extract(SAMPLE)

    def test_individual_egg_counts(self):
        from kosha.intent import reconcile_eggs
        for text, packs in [("6 अंडे", 1), ("१२ अंडे", 2), ("18 eggs", 3), ("6 ande", 1)]:
            data = {"items": [{"id": "eggs", "packs": 6}]}
            self.assertEqual(reconcile_eggs(text, data)["items"][0]["packs"], packs)
        with self.assertRaises(ValueError):
            reconcile_eggs("7 eggs", {"items": [{"id": "eggs", "packs": 7}]})
