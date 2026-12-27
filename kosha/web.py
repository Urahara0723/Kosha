"""Run the private local demo with python -m kosha.web."""
import json
from .products import search
from .ranking import rank
from .live import offers_for, amount, matches_name, alternative_packs
from .voice import TYPES, transcribe, speak
from .shopping import shopping_plan
from .languages import LANGUAGES, SPOKEN
import webbrowser
from urllib.request import build_opener, ProxyHandler
from .intent import NoRedirect
import sys
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from threading import BoundedSemaphore, Thread
from .intent import ROOT, DEMO, CATALOG, extract, quote

PORTS = (8765, 8767, 8768)
BUILD = str(max(path.stat().st_mtime_ns for path in [*(ROOT / "kosha").glob("*.py"), *(ROOT / "web").glob("*.js"), *(ROOT / "web").glob("*.css"), ROOT / "web/index.html"]))


def existing(port, preview):
    try:
        opener = build_opener(ProxyHandler({}), NoRedirect)
        with opener.open(f"http://127.0.0.1:{port}/kosha-health", timeout=.7) as reply:
            data = json.loads(reply.read(1024))
        return (data.get("app") == "kosha" and data.get("build") == BUILD
                and data.get("preview") == preview and (preview or data.get("voice")))
    except (OSError, ValueError, AttributeError):
        return False


busy = BoundedSemaphore(1)
product_slots = BoundedSemaphore(5)


class App(BaseHTTPRequestHandler):
    def reply(self, status, body, mime="application/json"):
        data = body if isinstance(body, bytes) else json.dumps(body).encode()
        self.send_response(status)
        self.send_header("Content-Type", mime if mime.startswith(("image/", "font/")) else mime + "; charset=utf-8")
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Frame-Options", "DENY")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):
        if self.path == "/kosha-health":
            preview = getattr(self.server, "preview", False)
            body = json.dumps(dict(app="kosha", build=BUILD, preview=preview,
                                   voice=bool(getattr(self.server, "voice_port", None)))).encode()
            self.send_response(200)
            origin = self.headers.get("Origin","")
            if origin.rpartition(":")[0] in ("http://127.0.0.1","http://localhost") and origin.rpartition(":")[2].isdigit():
                self.send_header("Access-Control-Allow-Origin",origin)
            self.send_header("Content-Type","application/json")
            self.send_header("Cache-Control","no-store")
            self.send_header("Content-Length",str(len(body)))
            self.end_headers()
            self.wfile.write(body)
            return
        if self.path == "/voice-port":
            return self.reply(200, {"port": getattr(self.server, "voice_port", None)})
        if self.path == "/capture.js":
            return self.reply(200, (ROOT / "web/capture.js").read_bytes(), "text/javascript")
        if self.path in ("/fonts/bricolagegrotesque.woff2", "/fonts/instrumentsans.woff2"):
            return self.reply(200, (ROOT / "web" / self.path[1:]).read_bytes(), "font/woff2")
        if self.path in ("/style.css", "/app.js", "/basket.webp", "/market.webp", "/market.css"):
            mime = {".css": "text/css", ".js": "text/javascript", ".webp": "image/webp"}
            file = ROOT / "web" / self.path[1:]
            if file.is_file():
                return self.reply(200, file.read_bytes(), mime[file.suffix])
        if self.path in ("/", "/market"):
            page = (ROOT / "web" / "index.html").read_text(encoding="utf-8")
            if self.path == "/market":
                page = page.replace("</head>", '<link rel="stylesheet" href="/market.css"></head>')
                page = page.replace('href="/" class="brand"', 'href="/market" class="brand"')
                page = page.replace('src="/basket.webp"', 'src="/market.webp"')
            page = page.replace("/*KOSHA_SERVER*/false", "true")
            page = page.replace("/*ASK_LANGS*/{}", json.dumps(dict(names=LANGUAGES, spoken=sorted(SPOKEN))))
            sample = dict(quote(DEMO), live=False, tokens=None)
            page = page.replace("/*SAMPLE*/null", json.dumps(sample))
            catalogue = {k: v[:2] for k, v in CATALOG.items()}
            page = page.replace("/*CATALOG*/null", json.dumps(catalogue))
            if getattr(self.server, "preview", False):
                page = page.replace("const preview=false", "const preview=true")
            return self.reply(200, page.encode(), "text/html")
        self.reply(404, {})

    def do_POST(self):
        try:
            n = int(self.headers.get("Content-Length", "0"))
        except ValueError:
            n = 0
        voice = self.path == "/voice"
        mime = self.headers.get_content_type()
        if not 0 < n <= (1_000_000 if voice else 24000 if self.path == "/ask" else 12000 if self.path == "/speak" else 4096):
            return self.reply(400, {"error": "Check your request length."})
        # Consume the bounded body before rejecting a request to avoid TCP resets on Windows.
        raw = self.rfile.read(n)
        hosts = {f"{h}:{self.server.server_port}" for h in ("localhost", "127.0.0.1")}
        host = self.headers.get("Host")
        if (host not in hosts or self.headers.get("Origin") != "http://" + host
                or (mime not in TYPES if voice else self.headers.get("Content-Type") != "application/json")
                or self.path not in ("/ask", "/sample", "/plan", "/basket", "/voice", "/products", "/speak")):
            return self.reply(403, {"error": "Open Kosha from the local server."})
        if self.path in ("/ask", "/voice", "/plan", "/products", "/speak") and getattr(self.server, "preview", False):
            return self.reply(503, {"error": "Preview only. Run Start-Kosha.cmd to enable live requests."})
        gate = product_slots if self.path == "/products" else busy
        if not gate.acquire(timeout=.3 if self.path in ("/ask", "/speak") else 0):
            return self.reply(429, {"error": "A request is already running."})
        try:
            if voice:
                return self.reply(200, {"transcript": transcribe(raw, mime)})
            body = json.loads(raw)
            if self.path == "/ask":
                from .ask import ask
                return self.reply(200, ask(body))
            if self.path == "/speak":
                if not isinstance(body, dict):
                    raise ValueError("Invalid speech request.")
                return self.reply(200, speak(body.get("text"), body.get("language")))
            if self.path == "/products":
                if not isinstance(body, dict):
                    raise ValueError("Enter a product.")
                qty = body.get("quantity")
                if qty is not None and (not isinstance(qty, str) or len(qty)>60 or not qty.strip()):
                    raise ValueError("Use g, kg, ml, L, pieces or packs to compare this item.")
                result = search(body.get("query"), body.get("pin"), cache_only=body.get("cacheOnly") is True)
                terms = result.get("terms", body["query"])
                stores = {store: dict(info, rows=[dict(row, matches=matches_name(terms, row["name"]))
                          for row in info.get("rows", [])]) for store, info in result["stores"].items()}
                result = dict(result, stores=stores)
                if qty is not None:
                    result["offers"] = rank(terms, qty, result, body) if body.get("rank") else offers_for(terms, qty, result, result)
                    if not result["offers"]:
                        result["alternatives"] = alternative_packs(terms, result, body.get("brand"))
                        if not amount(qty):
                            result["reason"] = "Cannot verify the requested quantity against store pack sizes."
                return self.reply(200, result)
            if self.path == "/basket":
                return self.reply(200, dict(quote(body), live=False, tokens=None))
            text = body.get("text") if isinstance(body, dict) else None
            if not isinstance(text, str) or not 1 <= len(text.strip()) <= 400:
                raise ValueError("Describe your shopping list in up to 400 characters.")
            live = self.path == "/plan"
            intent, tokens = extract(text) if live else (DEMO, None)
            if live and isinstance(intent, dict) and ("goal" in intent or intent.get("question")):
                return self.reply(200, dict(shopping_plan(intent), tokens=tokens))
            self.reply(200, dict(quote(intent), live=live, tokens=tokens))
        except ValueError as exc:
            self.reply(400, {"error": str(exc)})
        except RuntimeError as exc:
            self.reply(502, {"error": str(exc)})
        finally:
            gate.release()


if __name__ == "__main__":
    if sys.platform == "win32":
        ThreadingHTTPServer.allow_reuse_address = False
    preview = "--preview" in sys.argv
    for port in PORTS:
        try:
            server = ThreadingHTTPServer(("127.0.0.1", port), App)
            break
        except OSError as exc:
            if exc.errno not in (48, 98, 10048, 10013):
                raise
            if "--fresh" not in sys.argv and existing(port, preview):
                url = f"http://127.0.0.1:{port}/market"
                print("Kosha already running:", url, flush=True)
                if "--open" in sys.argv:
                    webbrowser.open(url)
                sys.exit(0)
    else:
        server = ThreadingHTTPServer(("127.0.0.1", 0), App)
    with server:
        server.preview = "--preview" in sys.argv
        if not server.preview:
            try:
                from .streaming import start
                server.voice_port = start(server.server_port, busy)
            except ImportError:
                print("Voice needs python -m pip install -r requirements-voice.txt")
        url = f"http://127.0.0.1:{server.server_port}/market"
        print("Kosha", url, flush=True)
        if "--open" in sys.argv:
            Thread(target=webbrowser.open, args=(url,), daemon=True).start()
        server.serve_forever()
