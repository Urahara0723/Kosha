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

    def call(self, path, origin=None, payload=None):
        conn = HTTPConnection(*self.server.server_address, timeout=3)
        self.addCleanup(conn.close)
        conn.request("GET" if path == "/" else "POST", path, json.dumps(payload or {'text':'milk'}),
                     {"Origin": origin or self.origin, "Content-Type": "application/json"})
        res = conn.getresponse()
        return res.status, res.read().decode()

    @patch("kosha.sarvam_tools.read_photo", return_value="Milk 2 L, eggs 6")
    @patch("kosha.intent.chat_json")
    def test_photo_and_instruction(self, model, read):
        model.return_value = (dict(goal="List", items=[dict(name="Milk", quantity="2 L")]), 4)
        photo = dict(mime="image/png", data="YWJj")
        body = dict(text="skip eggs", photo=photo)
        status, result = self.call("/photo-plan", payload=body)
        self.assertEqual(status, 200, result)
        self.assertEqual(json.loads(model.call_args.args[0]), dict(instruction="skip eggs", photo_text=read.return_value))
        self.assertEqual(len(json.loads(result)["shopping"]["items"]), 1)
        self.assertEqual(self.call("/photo-plan", payload=dict(body,photo=dict(photo,data="!")))[0], 400)
        self.server.preview = True
        self.assertEqual(self.call("/photo-plan", payload=body)[0], 503)
        self.assertEqual(self.call("/photo-ask", payload=body)[0], 503)
        read.assert_called_once()

    @patch("kosha.sarvam_tools.read_photo", return_value="Eggs 6")
    @patch("kosha.ask.chat_json")
    def test_chat_photo(self, model, read):
        model.return_value = (dict(answer="The photo lists six eggs."), 4)
        body = dict(action="edit", plan=dict(goal="List",items=[dict(name="Milk",quantity="2 L")]),
                    message="What is on the list?", photo=dict(mime="image/jpeg",data="YWJj"))
        status, result = self.call("/photo-ask",payload=body)
        self.assertEqual(status, 200, result)
        self.assertEqual(json.loads(model.call_args.args[0])["photo_text"], read.return_value)
        self.assertNotIn("shopping",json.loads(result))

    @patch("kosha.web.search")
    def test_swap_excludes_old_variant_before_ranking(self, search):
        rows = [dict(name=n, price=2000, available=True, pack="100 g")
                for n in ["Britannia MARIE Biscuit", "Good Day Biscuit"]]
        search.return_value = dict(stores={"zepto": dict(rows=rows)})
        status, body = self.call("/products", payload=dict(
            query="Biscuit", quantity="1 pack", excludeVariant="Marie"))
        self.assertEqual(status, 200)
        self.assertEqual([o["name"] for o in json.loads(body)["offers"]], ["Good Day Biscuit"])
        self.assertNotIn("MARIE", body)
        self.assertEqual(len(rows), 2)
        search.assert_called_once()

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

    def test_targeted_milk_lookup(self):
        from kosha import products
        from decimal import Decimal
        from pathlib import Path
        import tempfile, sqlite3
        query = "Country Delight High Protein Milk"
        plain = "Country Delight High Protein Low Fat Cow Milk"
        chocolate = "Country Delight 25 g High Protein Chocolate Milk"
        def listing(name):
            return dict(productName=name, price=45, inStock=True, packSize="450 ml")
        def api(store, token, params=None):
            if params is None:
                return dict(billing_model="per_record", price_from=False,
                            price_per_record=Decimal("0.0002"), parameters={"maxResults":{"limit":"results"},
                            "pincode":{"options":[{"value":"110065","parent":"New Delhi"}]}})
            calls.append((store, params["query"], params["maxResults"]))
            if params["maxResults"] == 10:
                return dict(status="completed",data=[listing(plain),listing(chocolate),listing(plain)])
            return dict(status="completed",data=[listing(plain if store=="zepto" else chocolate)])
        calls=[]
        with tempfile.TemporaryDirectory() as tmp, patch.object(products,"DB",Path(tmp)/"test.db"), \
                patch.object(products,"_directories",{}),patch.object(products,"CACHE",{}), \
                patch.object(products,"api_key",return_value="test"),patch.object(products,"call",side_effect=api), \
                patch("kosha.ranking.decide",return_value=(set(range(10)),set(),"price")):
            products.DB.touch()
            body=dict(query=query,pin="110065",quantity="1 pack",rank=True)
            def run():
                status, raw = self.call("/products",payload=body)
                self.assertEqual(status,200,raw)
                return json.loads(raw)
            first=run()
            self.assertEqual(first["expandable"],["blinkit","instamart"])
            self.assertEqual([o["store"] for o in first["offers"]],["zepto"])
            self.assertEqual(first["alternatives"][0]["difference"],"Different milk variant")
            body["expandStore"]="blinkit"
            second=run()
            self.assertEqual(calls[3:],[("blinkit","Country Delight Cow Milk",10)])
            self.assertEqual(sorted(o["store"] for o in second["offers"]),["blinkit","zepto"])
            products.CACHE.clear()
            self.assertEqual(run()["expandable"],["instamart"])
            self.assertEqual(len(calls),4)
            db=sqlite3.connect(products.DB)
            self.assertEqual(products.accounted(db),400)
            db.close()
