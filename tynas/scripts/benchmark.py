#!/usr/bin/env python3
"""Benchmark a disposable TyNAS instance over real loopback HTTP."""

import argparse
from contextlib import contextmanager
import hashlib
from http.client import HTTPConnection
from io import BytesIO
import json
from pathlib import Path
import platform
import random
import re
import secrets
from http.cookies import SimpleCookie
import sqlite3
import statistics
import subprocess
import sys
import tempfile
import time

from PIL import Image


PROJECT = Path(__file__).resolve().parents[1]
MIB = 1024 ** 2
CHUNK = 4 * MIB
PAYLOAD_SIZE = 64 * MIB
PHOTO_COUNT = 96


@contextmanager
def serve(state: Path, log: Path):
    with log.open("wb") as output:
        process = subprocess.Popen(
            [sys.executable, "-m", "server", "--state", str(state), "serve", "--port", "0"],
            cwd=PROJECT, stdout=output, stderr=subprocess.STDOUT,
        )
    try:
        deadline = time.monotonic() + 20
        while process.poll() is None and time.monotonic() < deadline:
            match = re.search(r"http://127\.0\.0\.1:([0-9]+)", log.read_text(errors="replace"))
            if match:
                client = HTTPConnection("127.0.0.1", int(match[1]), timeout=30)
                try:
                    yield client
                finally:
                    client.close()
                return
            time.sleep(0.02)
        raise RuntimeError(log.read_text(errors="replace"))
    finally:
        if process.poll() is None:
            process.terminate()
            try:
                process.wait(timeout=10)
            except subprocess.TimeoutExpired:
                process.kill()
                process.wait()


def request(client, method, path, *, payload=None, headers=None, status=200):
    client.request(method, path, body=payload, headers=headers or {})
    response = client.getresponse()
    if response.status != status:
        raise RuntimeError(f"{method} {path}: HTTP {response.status} {response.read()[:256]!r}")
    return response


def measure(operation, count):
    times = []
    for _ in range(count):
        start = time.perf_counter()
        operation()
        times.append((time.perf_counter() - start) * 1000)
    p95 = statistics.quantiles(times, n=100, method="inclusive")[94] if count > 1 else times[0]
    return {"samples": count, "median_ms": round(statistics.median(times), 2), "p95_ms": round(p95, 2)}


def seed_photos(volume):
    with BytesIO() as jpeg:
        Image.new("RGB", (1200, 800), "#557b8b").save(jpeg, "JPEG")
        photo = jpeg.getvalue()
    for index in range(PHOTO_COUNT):
        folder = volume / f"album-{index // 12:02d}"
        folder.mkdir(exist_ok=True)
        (folder / f"photo-{index:03d}.jpg").write_bytes(photo)


def seed_simulated_rows(state, count):
    def rows():
        for index in range(count):
            parent = f"synthetic-{index // 500:04d}"
            name = f"synthetic-{index:08d}.jpg"
            yield (f"synthetic-{index}", f"{parent}/{name}", parent, name, "photo", str(index), 8192,
                   (1700000000 + index) * 1_000_000_000, 1700000000 + index, 1)

    with sqlite3.connect(state / "library.sqlite3") as db:
        db.executemany(
            "INSERT INTO items (id,path,parent,name,kind,inode,size,mtime,taken,probed) VALUES (?,?,?,?,?,?,?,?,?,?)",
            rows(),
        )


def transfer(client, session):
    rng = random.Random(2025)
    chunks = [rng.randbytes(CHUNK) for _ in range(PAYLOAD_SIZE // CHUNK)]
    expected = hashlib.sha256()
    for part in chunks:
        expected.update(part)

    json_headers = {**session, "Content-Type": "application/json"}
    initiation = {"folder": "", "name": "benchmark.bin", "size": PAYLOAD_SIZE, "modified": time.time(),
                  "key": "benchmark-file"}
    start = time.perf_counter()
    upload = json.loads(request(client, "POST", "/api/uploads", payload=json.dumps(initiation),
                                headers=json_headers).read())
    if upload["offset"] != 0:
        raise RuntimeError("Unexpected initial upload offset")
    path = f"/api/uploads/{upload['id']}"
    chunk_headers = {**session, "Content-Type": "application/octet-stream"}
    for index, part in enumerate(chunks):
        result = json.loads(request(client, "PUT", f"{path}?offset={index * CHUNK}", payload=part,
                                    headers=chunk_headers).read())
        if result["offset"] != (index + 1) * CHUNK:
            raise RuntimeError("Unexpected chunk acknowledgement")
    item = json.loads(request(client, "POST", f"{path}/finish", payload=b"", headers=session).read())
    upload_seconds = time.perf_counter() - start

    raw = f"/api/items/{item['id']}/raw"
    digest = hashlib.sha256()
    size = 0
    start = time.perf_counter()
    with request(client, "GET", raw, headers=session) as response:
        while chunk := response.read(MIB):
            digest.update(chunk)
            size += len(chunk)
    download_seconds = time.perf_counter() - start
    if size != PAYLOAD_SIZE or digest.digest() != expected.digest():
        raise RuntimeError("Downloaded bytes differ from the uploaded test data")
    partial = request(client, "GET", raw, headers={**session, "Range": f"bytes={CHUNK - 4}-{CHUNK + 3}"}, status=206)
    if partial.read() != chunks[0][-4:] + chunks[1][:4]:
        raise RuntimeError("Byte range did not cross the upload chunk boundary correctly")

    return {"payload_mib": PAYLOAD_SIZE // MIB, "chunk_mib": CHUNK // MIB,
            "upload_seconds": round(upload_seconds, 3), "upload_mib_per_s": round(PAYLOAD_SIZE / MIB / upload_seconds, 1),
            "download_seconds": round(download_seconds, 3), "download_mib_per_s": round(PAYLOAD_SIZE / MIB / download_seconds, 1),
            "sha256_verified": True, "cross_chunk_byte_range_verified": True}


def benchmark(client, state, password, samples, simulated):
    result = {"anonymous_listing_denied": measure(lambda: request(client, "GET", "/api/items", status=401).read(), samples)}
    start = time.perf_counter()
    login = request(client, "POST", "/api/login", payload=json.dumps({"password": password}),
                    headers={"Content-Type": "application/json", "X-Tynas": "1"})
    cookies = SimpleCookie(login.getheader("Set-Cookie"))
    session = {"Cookie": f"tynas_session={cookies['tynas_session'].value}", "X-Tynas": "1"}
    login.read()
    result["login_ms"] = round((time.perf_counter() - start) * 1000, 2)
    result["cross_site_write_denied"] = measure(lambda: request(
        client, "POST", "/api/scan", payload=b"", headers={**session, "Sec-Fetch-Site": "cross-site"}, status=403
    ).read(), samples)

    def read(path):
        return request(client, "GET", path, headers=session).read()

    deadline = time.monotonic() + 30
    while time.monotonic() < deadline:
        stats = json.loads(read("/api/stats"))
        if stats["photos"] == PHOTO_COUNT and not stats["scanning"]:
            break
        time.sleep(0.05)
    else:
        raise RuntimeError("The initial photo scan did not settle")
    listing = "/api/items?view=media&limit=80"
    items = json.loads(read(listing))
    if items["total"] != PHOTO_COUNT or len(items["items"]) != 80:
        raise RuntimeError("The real photo listing is incomplete")
    photo_id = items["items"][0]["id"]
    thumb = f"/api/items/{photo_id}/thumb"
    if not read(thumb).startswith(b"\xff\xd8"):
        raise RuntimeError("Could not warm a JPEG thumbnail")
    result["real_photos"] = PHOTO_COUNT
    result["warm_thumbnail"] = measure(lambda: read(thumb), samples)
    result["listing_80_of_real_photos"] = measure(lambda: read(listing), samples)
    result["transfer"] = transfer(client, session)

    if simulated:
        seed_simulated_rows(state, simulated)
        result["simulated_photo_rows"] = simulated
        if json.loads(read(listing))["total"] != PHOTO_COUNT + simulated:
            raise RuntimeError("The simulated catalogue is incomplete")
        result["listing_80_with_simulated_rows"] = measure(lambda: read(listing), samples)
        result["stats_with_simulated_rows"] = measure(lambda: read("/api/stats"), samples)
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--samples", type=int, default=30, help="requests per latency metric (default: 30)")
    parser.add_argument("--simulated-rows", nargs="?", const=100_000, type=int, default=0,
                        help="add synthetic SQLite photo rows for listing and stats (default if given: 100000)")
    args = parser.parse_args()
    if not 1 <= args.samples <= 200 or not 0 <= args.simulated_rows <= 1_000_000:
        parser.error("samples must be 1–200 and simulated rows must be 0–1000000")

    sys.path.insert(0, str(PROJECT))
    from server.config import Config

    password = secrets.token_urlsafe(18)
    with tempfile.TemporaryDirectory(prefix="tynas-benchmark-") as directory:
        root = Path(directory)
        volume, state = root / "volume", root / "state"
        volume.mkdir()
        Config.initialize(state, volume, password)
        seed_photos(volume)
        with serve(state, root / "server.log") as client:
            result = benchmark(client, state, password, args.samples, args.simulated_rows)
    result["environment"] = {"platform": platform.platform(), "python": platform.python_version(),
                             "sqlite": sqlite3.sqlite_version, "transport": "HTTP loopback"}
    print(json.dumps(result, indent=2))


if __name__ == "__main__":
    main()
