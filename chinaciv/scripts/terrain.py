"""Pre-render the terrain cache. Requires Playwright and Chromium. Run from a trusted local checkout."""
from base64 import b64decode
from functools import partial
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
from threading import Thread
from shutil import which
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
server = ThreadingHTTPServer(("127.0.0.1", 0), partial(SimpleHTTPRequestHandler, directory=root))
Thread(target=server.serve_forever, daemon=True).start()
with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=which("chromium"))
    page = browser.new_page(viewport={"width":1440,"height":900})
    page.goto("http://127.0.0.1:%d/?build=paper" % server.server_port)
    page.wait_for_function("typeof window.exportTerrain === 'function'")
    value = page.evaluate("window.exportTerrain()")
    assert value.startswith("data:image/webp;base64,")
    (root/"data"/"terrain.webp").write_bytes(b64decode(value.split(",")[1]))
    browser.close()
server.shutdown()
