"""Offline end-to-end produce replay. Run python -m tests.produce_browser."""
import tempfile
from decimal import Decimal
from http.server import ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from unittest.mock import patch

from playwright.sync_api import sync_playwright
from kosha import products
from kosha.web import App

calls = []


def listing(name, price, pack="1 kg", stock=True):
    return dict(productName=name, price=price, packSize=pack, inStock=stock)


def fake(store, token, params=None):
    if not params:
        pin = "110065" if store == "zepto" else "842002"
        return dict(billing_model="per_record", price_from=False, price_per_record=Decimal("0.0002"),
                    parameters={"maxResults":{"limit":"results"}, "pincode":{"options":[{"value":pin,"parent":"City"}]}})
    query = params["query"]
    calls.append((store, query, params["maxResults"]))
    rows = {"Onion":[listing("Pyaz", 25)], "Tomato":[listing("Tomato", 30)],
            "Potato":[] if store=="blinkit" else [listing("New Potato", 20)],
            "Coriander Leaves":[listing("Dhania Powder", 100)] if store=="blinkit" else [listing("Coriander Leaves", 12, "1 bunch", False)],
            "Lemon":[listing("Lemon", 15, "4 pcs", False)],
            "Dhaniya":[listing("Dhaniya", 10, "1 bunch")], "Nimbu":[listing("Nimbu", 15, "4 pcs")]}
    return dict(status="completed",data=rows[query])


with sync_playwright() as play, tempfile.TemporaryDirectory() as tmp, patch.object(products,"call",fake), \
        patch.object(products,"api_key",return_value="test"), patch("kosha.ranking.decide",return_value=(set(range(20)),set(),"price")), \
        patch.object(products,"DB",Path(tmp)/"test.db"), patch.object(products,"CACHE",{}), patch.object(products,"_directories",{}):
    products.DB.touch()
    server = ThreadingHTTPServer(("127.0.0.1",0),App)
    server.preview=False
    Thread(target=server.serve_forever,daemon=True).start()
    browser=play.chromium.launch(channel="chrome",headless=True)
    for width in (1440,390):
        page=browser.new_page(viewport=dict(width=width,height=900))
        errors=[]
        page.on("pageerror",lambda e:errors.append(str(e)))
        page.set_default_timeout(6000)
        page.goto(f"http://127.0.0.1:{server.server_port}/market")
        page.evaluate("""deliveryPin='842002';showShopping({goal:'Vegetables',request:'Potato onion tomato coriander lemon',
          items:['Potato','Onion','Tomato','Coriander','Lemon'].map((name,i)=>({name,quantity:['1 kg','1 kg','1 kg','1 bunch','4 pieces'][i]})),
          owned:[],constraints:[]})""")
        page.wait_for_selector('.shopCard.instamart.leads')
        assert "Outside coverage" in page.inner_text(".shopCard.zepto")
        partial=page.inner_text(".shopCard.blinkit")
        assert "Partial subtotal" in partial and "55" in partial and "Different products" in partial, partial
        assert "100" in page.inner_text(".instamart .shopPrice")
        assert len(calls)==12 and calls[-2:]==[("instamart","Dhaniya",10),("instamart","Nimbu",10)],calls
        assert not errors,errors
        print(width, "passed",len(calls))
        page.close()
    browser.close()
    server.shutdown()
    server.server_close()
