"""Standalone judge process. Expose only through the authenticated HTTPS proxy."""
import os
import re
import sqlite3
from pathlib import Path
from contextlib import closing
from http.server import ThreadingHTTPServer

from . import products, streaming, web
from .mindcase_budget import accounted, public_spent


class JudgeApp(web.App):
    def do_GET(self):
        if self.headers.get("Host") != self.server.domain:
            return self.reply(403, {})
        if self.path == "/voice-port":
            return self.reply(200, {"port": "secure"})
        if self.path.startswith(("/voice-session/", "/agent-widget")):
            return self.reply(404, {})
        if self.path == "/":
            self.path = "/market"
        super().do_GET()

    def do_POST(self):
        if (self.headers.get("Host") != self.server.domain
                or self.headers.get("Origin") != "https://" + self.server.domain
                or self.headers.get("Sec-Fetch-Site") != "same-origin"):
            return self.reply(403, {})
        # Delegate only a verified same-origin request to the local handler.
        host = f"127.0.0.1:{self.server.server_port}"
        self.headers.replace_header("Host", host)
        self.headers.replace_header("Origin", "http://" + host)
        super().do_POST()


def main():
    domain = os.environ["KOSHA_DOMAIN"]
    if not re.fullmatch(r"[a-z0-9.-]+", domain) or not all(
        os.environ.get(k, "").strip() for k in ("SARVAM_API_KEY", "MINDCASE_API_KEY")
    ):
        raise RuntimeError("Configure domain and private server keys.")
    products.DB = Path("/var/lib/kosha/mindcase.sqlite3")
    products.PUBLIC = True
    with closing(sqlite3.connect(products.DB.as_uri()+"?mode=rw", uri=True)) as db:
        if accounted(db) < 35000 or public_spent(db) > accounted(db):
            raise RuntimeError("Check the transferred project ledger.")
    with ThreadingHTTPServer(("127.0.0.1", 8765), JudgeApp) as server:
        server.domain = domain
        server.preview = False
        server.voice_port = streaming.start(8765, web.busy, public_origin="https://"+domain)
        server.serve_forever()


if __name__ == "__main__":
    main()
