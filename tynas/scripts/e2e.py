"""Run against disposable local storage and real Chromium. No home data needed."""
import os
import secrets
import shutil
import socket
import sys
import tempfile
import threading
import time
from pathlib import Path

import uvicorn
from PIL import Image
from playwright.sync_api import expect, sync_playwright

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from server.app import create_app
from server.config import Config


def check(browser, base, password, volume, temp):
    errors = []
    page = browser.new_page(viewport={"width": 1280, "height": 830})
    page.set_default_timeout(8000)
    page.on("pageerror", lambda err: errors.append(str(err)))
    page.goto(base)
    q = page.locator
    q(".secret input").fill(password)
    q("#signin .primary").click()
    expect(q(".tile")).to_have_count(1)
    q(".entry").first.click()
    expect(q(".tn-content img")).to_be_visible()
    q('[data-viewer="favorite"]').click()
    expect(q('[data-viewer="favorite"]')).to_have_attribute("aria-pressed", "true")
    page.keyboard.press("Escape")
    q('#mainnav a[href="#favorite"]').click()
    expect(q(".tile .loved")).to_be_visible()
    q('#mainnav a[href="#files"]').click()
    q('[data-do="mkdir"]').click()
    q("#modal input").fill("收件箱")
    q("#modal .primary").click()
    q('[title="收件箱"]').click()
    expect(q(".crumbs")).to_contain_text("收件箱")
    file = temp / "a <test>.bin"
    contents = os.urandom(8 * 1024 * 1024 + 35)
    file.write_bytes(contents)
    with page.expect_file_chooser() as chooser:
        q("#upload").click()
    chooser.value.set_files(str(file))
    expect(q(".tn-summary strong")).to_have_text("已上传 1 个文件", timeout=20000)
    q('[data-queue="close"]').click()
    expect(q(".line")).to_have_count(1)
    assert (volume / "收件箱" / file.name).read_bytes() == contents
    # Re-select after reload. The server must verify the previously uploaded
    # bytes before accepting a completed receipt without sending chunks.
    page.reload()
    with page.expect_response(lambda r: "/digests?" in r.url) as verified:
        with page.expect_file_chooser() as chooser:
            q("#upload").click()
        chooser.value.set_files(str(file))
    assert verified.value.status == 200
    expect(q(".tn-summary strong")).to_have_text("已上传 1 个文件", timeout=20000)
    q('[data-queue="close"]').click()
    expect(q(".line")).to_have_count(1)
    q('[data-do="options"]').click()
    q('[data-do="rename"]').click()
    q("#modal input").fill("素材.bin")
    q("#modal .primary").click()
    expect(q(".caption b")).to_have_text("素材.bin")
    q('[data-do="options"]').click()
    with page.expect_download() as event:
        q("#modal a[download]").click()
    assert event.value.path().read_bytes() == contents
    q('[data-do="delete"]').click()
    q("#modal .danger").click()
    expect(q(".line")).to_have_count(0)
    q('#mainnav a[href="#trash"]').click()
    q('.tile-actions [data-do="restore"]').click()
    expect(q(".line")).to_have_count(0)
    assert (volume / "收件箱" / "素材.bin").read_bytes() == contents
    q('#mainnav a[href="#files"]').click()
    q(".search input").fill("素材")
    expect(q(".caption b")).to_have_count(1)
    expect(q(".caption b")).to_have_text("素材.bin")
    q('[data-do="select"]').click()
    q(".line .entry").first.click()
    q('#selection [data-do="move"]').click()
    q('.picker-list button').filter(has_text="样片").click()
    q('#modal .primary').click()
    expect(q("#modal")).not_to_be_visible()
    assert (volume / "样片" / "素材.bin").read_bytes() == contents
    assert not (volume / "收件箱" / "素材.bin").exists()
    q(".settings").click()
    q('[data-do="logout"]').click()
    expect(q("#login")).to_be_visible()
    assert page.request.get(base + "/api/stats").status == 401
    page.evaluate("navigator.serviceWorker.ready.then(() => true)")
    cached = page.evaluate("caches.open('tynas-offline-v1').then(c=>c.keys()).then(rs=>rs.map(r=>new URL(r.url).pathname))")
    assert sorted(cached) == ["/logo.svg", "/offline.html"]
    page.context.set_offline(True)
    page.reload()
    expect(q("h2")).to_have_text("暂时无法连接家庭存储")
    page.context.set_offline(False)
    page.close()
    for width in (320, 390, 820):
        page = browser.new_page(viewport={"width": width, "height": 820}, is_mobile=True, has_touch=True)
        page.on("pageerror", lambda err: errors.append(str(err)))
        page.goto(base)
        q = page.locator
        q(".secret input").fill(password)
        q("#signin .primary").tap()
        expect(q(".tile")).to_have_count(1)
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        q("#upload").tap()
        expect(q(".tn-queue")).to_be_visible()
        with page.expect_file_chooser() as chooser:
            q('[data-queue="media"]').tap()
        chooser.value.set_files(str(volume / "样片" / "原图.jpg"))
        expect(q(".tn-summary strong")).to_have_text("已上传 1 个文件")
        q('[data-queue="close"]').tap()
        expect(q(".tile")).to_have_count(2)
        q(".tile .entry").first.tap()
        expect(q(".tn-content img")).to_be_visible()
        q('[data-viewer="close"]').tap()
        q('#bottom a[href="#albums"]').tap()
        expect(q(".albums a")).to_have_count(1)
        q(".albums a").first.tap()
        expect(q(".heading h1")).to_have_text("样片")
        q("#mobile-settings").tap()
        q('[data-do="logout"]').tap()
        expect(q("#login")).to_be_visible()
        page.close()
        # The next mobile run sees the same starting library.
        (volume / "原图.jpg").unlink()
        app.state.library.scan()
    assert not errors, errors


if __name__ == "__main__":
    with tempfile.TemporaryDirectory() as folder, socket.socket() as sock, sync_playwright() as playwright:
        temp = Path(folder)
        volume = temp / "raid"
        (volume / "样片").mkdir(parents=True)
        Image.new("RGB", (1200, 800), "teal").save(volume / "样片" / "原图.jpg")
        password = secrets.token_urlsafe()
        app = create_app(Config.initialize(temp / "state", volume, password))
        app.state.library.scan()
        sock.bind(("127.0.0.1", 0))
        server = uvicorn.Server(uvicorn.Config(app, log_level="error"))
        thread = threading.Thread(target=server.run, kwargs={"sockets": [sock]}, daemon=True)
        thread.start()
        try:
            for _ in range(150):
                if server.started:
                    break
                time.sleep(.02)
            browser = playwright.chromium.launch(executable_path=os.getenv("CHROMIUM") or shutil.which("chromium"))
            check(browser, "http://127.0.0.1:" + str(sock.getsockname()[1]), password, volume, temp)
            browser.close()
            print("PASS: login, preview, favorite, upload, rename, download, restore, search, mobile and logout")
        finally:
            server.should_exit = True
            thread.join(10)
