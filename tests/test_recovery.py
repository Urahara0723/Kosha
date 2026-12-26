import json
import unittest
from http.client import HTTPConnection
from http.server import ThreadingHTTPServer
from threading import Thread
from unittest.mock import patch
from kosha.web import App


class RecoveryTests(unittest.TestCase):
    def setUp(self):
        self.server = ThreadingHTTPServer(("127.0.0.1", 0), App)
        self.addCleanup(self.server.server_close)
        Thread(target=self.server.serve_forever, args=(0.02,), daemon=True).start()
        self.addCleanup(self.server.shutdown)
        self.origin = f"http://127.0.0.1:{self.server.server_port}"

    def call(self, path, origin=None):
        conn = HTTPConnection(*self.server.server_address, timeout=3)
        self.addCleanup(conn.close)
        conn.request("GET" if path == "/" else "POST", path, '{"text":"milk"}',
                     {"Origin": origin or self.origin, "Content-Type": "application/json"})
        res = conn.getresponse()
        return res.status, res.read().decode()

    @patch("kosha.web.extract", side_effect=RuntimeError("Cannot reach Sarvam."))
    def test_failure_does_not_block_sample(self, extract):
        status, body = self.call("/plan")
        self.assertEqual(status, 502)
        self.assertEqual(json.loads(body)["error"], "Cannot reach Sarvam.")
        self.assertEqual(json.loads(self.call("/sample")[1])["total"], 14500)

    @patch("kosha.web.extract")
    def test_preview_and_foreign_origins_never_call_provider(self, extract):
        self.assertEqual(self.call("/plan", "https://example.org")[0], 403)
        self.server.preview = True
        self.assertEqual(self.call("/plan")[0], 503)
        page = self.call("/")[1]
        self.assertIn("const preview=true", page)
        self.assertIn('"total": 14500', page)
        self.assertNotIn("SARVAM_API_KEY", page)
        extract.assert_not_called()
    @patch("kosha.web.extract")
    def test_preview_custom_basket(self, extract):
        self.server.preview = True
        conn = HTTPConnection(*self.server.server_address, timeout=3)
        self.addCleanup(conn.close)
        body = {"budget": 150, "items": [
            {"id": "milk", "packs": 2, "brand": "Amul"},
            {"id": "bread", "packs": 1}]}
        conn.request("POST", "/basket", json.dumps(body),
                     {"Origin": self.origin, "Content-Type": "application/json"})
        result = json.load(conn.getresponse())
        self.assertEqual(result["shortfall"], 5500)
        self.assertTrue(result["basket"][0]["locked"])
        self.assertFalse(result["live"])
        extract.assert_not_called()

    def test_assets(self):
        for name in ("basket.webp", "style.css", "app.js"):
            conn = HTTPConnection(*self.server.server_address, timeout=3)
            self.addCleanup(conn.close)
            conn.request("GET", "/" + name)
            response = conn.getresponse()
            self.assertEqual(response.status, 200)
            self.assertTrue(response.read())
        conn = HTTPConnection(*self.server.server_address, timeout=3)
        self.addCleanup(conn.close)
        conn.request("GET", "/.env")
        self.assertEqual(conn.getresponse().status, 404)
