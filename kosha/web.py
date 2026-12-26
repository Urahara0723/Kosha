"""Run the private local demo with python -m kosha.web."""
import json
import webbrowser
import sys
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from threading import BoundedSemaphore
from .intent import ROOT, DEMO, extract, quote

busy = BoundedSemaphore(1)


class App(BaseHTTPRequestHandler):
    def reply(self, status, body, mime="application/json"):
        data = body if isinstance(body, bytes) else json.dumps(body).encode()
        self.send_response(status)
        self.send_header("Content-Type", mime + "; charset=utf-8")
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Frame-Options", "DENY")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):
        if self.path == "/":
            page = (ROOT / "web" / "index.html").read_text(encoding="utf-8")
            sample = dict(quote(DEMO), live=False, tokens=None)
            page = page.replace("/*SAMPLE*/null", json.dumps(sample))
            if getattr(self.server, "preview", False):
                page = page.replace("const preview=false", "const preview=true")
            return self.reply(200, page.encode(), "text/html")
        self.reply(404, {})

    def do_POST(self):
        hosts = {f"{h}:{self.server.server_port}" for h in ("localhost", "127.0.0.1")}
        host = self.headers.get("Host")
        if (host not in hosts or self.headers.get("Origin") != "http://" + host
                or self.headers.get("Content-Type") != "application/json"
                or self.path not in ("/sample", "/plan")):
            return self.reply(403, {"error": "Open Kosha from the local server."})
        if self.path == "/plan" and getattr(self.server, "preview", False):
            return self.reply(503, {"error": "Preview only. Run Start-Kosha.cmd to enable live requests."})
        if not busy.acquire(False):
            return self.reply(429, {"error": "A request is already running."})
        try:
            n = int(self.headers.get("Content-Length", "0"))
            if not 0 < n <= 4096:
                raise ValueError("Check your request length.")
            body = json.loads(self.rfile.read(n))
            text = body.get("text") if isinstance(body, dict) else None
            if not isinstance(text, str) or not 1 <= len(text.strip()) <= 400:
                raise ValueError("Describe your shopping list in up to 400 characters.")
            live = self.path == "/plan"
            intent, tokens = extract(text) if live else (DEMO, None)
            self.reply(200, dict(quote(intent), live=live, tokens=tokens))
        except ValueError as exc:
            self.reply(400, {"error": str(exc)})
        except RuntimeError as exc:
            self.reply(502, {"error": str(exc)})
        finally:
            busy.release()


if __name__ == "__main__":
    try:
        server = ThreadingHTTPServer(("127.0.0.1", 8765), App)
    except OSError as exc:
        if exc.errno not in (48, 98, 10048):
            raise
        server = ThreadingHTTPServer(("127.0.0.1", 0), App)
    with server:
        server.preview = "--preview" in sys.argv
        url = f"http://127.0.0.1:{server.server_port}/"
        print("Kosha", url, flush=True)
        if "--open" in sys.argv:
            webbrowser.open(url)
        server.serve_forever()
