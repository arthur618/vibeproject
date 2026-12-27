from concurrent.futures import ThreadPoolExecutor
from datetime import datetime
from io import BytesIO
import shutil
import subprocess
from threading import Barrier

from fastapi import FastAPI, HTTPException
from fastapi.testclient import TestClient
from PIL import Image
import pytest

from server import media, media_render


class TestLibrary:
    __test__ = False

    def __init__(self, root):
        self.state = root / "state"
        self.files = {}
        self.handles = []

    def add(self, key, path, kind, **metadata):
        self.files[key] = path, {"kind": kind, "name": path.name, **metadata}

    def open_file(self, key):
        try:
            path, item = self.files[key]
        except KeyError as exc:
            raise HTTPException(404, "文件不存在") from exc
        file = path.open("rb")
        self.handles.append(file)
        return file, item


@pytest.fixture
def app(tmp_path):
    app = FastAPI()
    app.include_router(media.router)
    app.state.library = TestLibrary(tmp_path)
    return app


@pytest.fixture
def clip(tmp_path, app):
    path = tmp_path / "假期.MOV"
    path.write_bytes(b"0123456789")
    app.state.library.add("clip", path, "video")
    return TestClient(app)


@pytest.mark.parametrize(("header", "status", "range_value", "body"), [
    ("bytes=2-5", 206, "bytes 2-5/10", b"2345"),
    ("bytes=6-", 206, "bytes 6-9/10", b"6789"),
    ("bytes=-3", 206, "bytes 7-9/10", b"789"),
    ("bytes=8-999", 206, "bytes 8-9/10", b"89"),
    ("bytes=-123456789012345678901", 206, "bytes 0-9/10", b"0123456789"),
    ("bytes=10-11", 416, "bytes */10", b""),
    ("bytes=5-4", 416, "bytes */10", b""),
    ("bytes=-0", 416, "bytes */10", b""),
    ("bytes=0-0,3-3", 200, None, b"0123456789"),
    ("custom=1-2", 200, None, b"0123456789"),
])
def test_byte_ranges(clip, header, status, range_value, body):
    response = clip.get("/api/items/clip/raw", headers={"Range": header})
    assert response.status_code == status
    assert response.headers.get("content-range") == range_value
    assert response.headers["accept-ranges"] == "bytes"
    assert int(response.headers["content-length"]) == len(body)
    assert response.content == body
    assert clip.app.state.library.handles[-1].closed


def test_unicode_name_head_and_revalidation(clip):
    response = clip.head("/api/items/clip/raw", headers={"Range": "bytes=0-1"})
    assert response.status_code == 200
    assert response.content == b""
    assert response.headers["content-length"] == "10"
    assert response.headers["content-type"] == "video/quicktime"
    assert "filename*=UTF-8''%E5%81%87%E6%9C%9F.MOV" in response.headers["content-disposition"]
    assert response.headers["content-disposition"].startswith("inline;")
    assert clip.app.state.library.handles[-1].closed

    etag = response.headers["etag"]
    response = clip.get("/api/items/clip/raw", headers={"Range": "bytes=0-1", "If-Range": etag})
    assert response.status_code == 206 and response.content == b"01"
    response = clip.get("/api/items/clip/raw", headers={"Range": "bytes=0-1", "If-Range": '"other"'})
    assert response.status_code == 200 and response.content == b"0123456789"
    response = clip.get("/api/items/clip/raw", headers={"If-None-Match": f"W/{etag}"})
    assert response.status_code == 304

    response = clip.get("/api/items/clip/raw?download=1")
    assert response.headers["content-disposition"].startswith("attachment;")


def test_active_content_downloads_as_attachment(app, tmp_path):
    path = tmp_path / "example.svg"
    path.write_text('<svg onload="alert(1)"></svg>')
    app.state.library.add("untrusted", path, "file")
    client = TestClient(app)
    response = client.get("/api/items/untrusted/raw")
    assert response.content == path.read_bytes()
    assert response.headers["content-disposition"].startswith("attachment;")
    assert response.headers["content-type"] == "application/octet-stream"
    assert response.headers["x-content-type-options"] == "nosniff"
    assert client.get("/api/items/untrusted/thumb").status_code == 415
    assert client.get("/api/items/missing/raw").status_code == 404


def test_stream_uses_opened_descriptor_after_path_replacement(app, tmp_path, monkeypatch):
    path = tmp_path / "original.mp4"
    path.write_bytes(b"original content")
    replacement = tmp_path / "replacement.mp4"
    replacement.write_bytes(b"unrelated replacement")
    app.state.library.add("original", path, "video")
    open_file = app.state.library.open_file

    def open_and_replace(key):
        file, item = open_file(key)
        replacement.replace(path)
        return file, item

    monkeypatch.setattr(app.state.library, "open_file", open_and_replace)
    response = TestClient(app).get("/api/items/original/raw", headers={"Range": "bytes=0-7"})
    assert response.status_code == 206
    assert response.content == b"original"


def test_oriented_preview_and_capture_time(app, tmp_path):
    source = tmp_path / "相片.jpg"
    exif = Image.Exif()
    exif[274] = 6  # Rotate 90° clockwise.
    exif[36867] = "2024:06:30 14:20:15"
    exif[36881] = "+08:00"
    Image.new("RGB", (2400, 1200), "red").save(source, exif=exif)
    app.state.library.add("photo", source, "photo")
    client = TestClient(app)

    expected = datetime.fromisoformat("2024-06-30T14:20:15+08:00").timestamp()
    with source.open("rb") as file:
        file.read(11)
        assert media.probe(source, "photo", file=file) == {"width": 1200, "height": 2400, "taken": expected}
        assert file.tell() == 11
        assert file.read() == source.read_bytes()[11:]

    for variant, expected_size in (("thumb", (256, 512)), ("preview", (1024, 2048))):
        response = client.get(f"/api/items/photo/{variant}?v=1")
        assert response.status_code == 200
        assert response.headers["content-type"] == "image/jpeg"
        with Image.open(BytesIO(response.content)) as image:
            assert image.size == expected_size
            assert len(image.getexif()) == 0


def test_concurrent_thumbnail_requests_share_cache(app, tmp_path, monkeypatch):
    source = tmp_path / "photo.png"
    Image.new("RGBA", (1400, 800), "red").save(source)
    app.state.library.add("photo", source, "photo")
    render = media_render._photo
    calls = []

    def count_render(*args, **kwargs):
        calls.append(1)
        return render(*args, **kwargs)

    monkeypatch.setattr(media_render, "_photo", count_render)
    barrier = Barrier(5)

    def get_thumb(_):
        barrier.wait(timeout=10)
        return TestClient(app).get("/api/items/photo/thumb")

    with ThreadPoolExecutor(max_workers=5) as executor:
        results = list(executor.map(get_thumb, range(5)))
    assert [result.status_code for result in results] == [200] * 5
    assert len({result.content for result in results}) == 1
    assert len(calls) == 1

    Image.new("RGBA", (1400, 800), "blue").save(source)
    response = TestClient(app).get("/api/items/photo/thumb")
    assert response.status_code == 200
    assert response.content != results[0].content
    assert len(calls) == 2


def test_cache_eviction_preserves_active_response(tmp_path, monkeypatch):
    monkeypatch.setattr(media_render, "_CACHE_LIMIT", 48)
    monkeypatch.setattr(media_render, "_CACHE_PRUNE_INTERVAL", 0)

    def render_marker(file, output, item, size):
        output.write_bytes(file.read())

    monkeypatch.setattr(media_render, "_photo", render_marker)
    first = tmp_path / "first.jpg"
    second = tmp_path / "second.jpg"
    first.write_bytes(b"A" * 32)
    second.write_bytes(b"B" * 32)
    state = tmp_path / "state"

    with first.open("rb") as a, second.open("rb") as b:
        with media_render.render_cached(state, a, {"kind": "photo", "name": first.name}, "thumb") as active:
            with media_render.render_cached(state, b, {"kind": "photo", "name": second.name}, "thumb") as new:
                assert [path.read_bytes() for path in state.rglob("*.jpg")] == [b"B" * 32]
                assert active.read() == b"A" * 32
                assert new.read() == b"B" * 32


def test_heic_thumbnail(app, tmp_path):
    heif = pytest.importorskip("pillow_heif")
    source = tmp_path / "iphone.HEIC"
    heif.from_pillow(Image.new("RGB", (640, 320), "teal")).save(source)
    app.state.library.add("heic", source, "photo")
    assert media.probe(source, "photo") == {"width": 640, "height": 320}
    response = TestClient(app).get("/api/items/heic/thumb")
    assert response.status_code == 200
    with Image.open(BytesIO(response.content)) as image:
        assert image.format == "JPEG"
        assert image.size == (512, 256)


def test_video_probe_poster_and_seekable_compatible(app, tmp_path):
    if not shutil.which("ffmpeg") or not shutil.which("ffprobe"):
        pytest.skip("FFmpeg and ffprobe are required")

    source = tmp_path / "iphone.mov"
    subprocess.run(
        [
            "ffmpeg", "-v", "error", "-f", "lavfi", "-i", "testsrc2=size=320x240:rate=10",
            "-t", "1.2", "-c:v", "mpeg4", "-metadata", "creation_time=2025-07-22T05:12:58Z", str(source),
        ],
        check=True, timeout=20,
    )
    metadata = media.probe(source, "video")
    assert metadata == {"width": 320, "height": 240, "duration": 1.2, "taken": 1753161178.0}
    app.state.library.add("movie", source, "video", **metadata)
    client = TestClient(app)

    poster = client.get("/api/items/movie/thumb")
    assert poster.status_code == 200
    with Image.open(BytesIO(poster.content)) as image:
        assert image.format == "JPEG"
        assert image.size == (320, 240)

    partial = client.get("/api/items/movie/compatible", headers={"Range": "bytes=0-31"})
    assert partial.status_code == 206
    assert partial.headers["content-type"] == "video/mp4"
    assert partial.headers["content-range"].startswith("bytes 0-31/")
    assert partial.content[4:8] == b"ftyp"
    full = client.get("/api/items/movie/compatible")
    assert full.status_code == 200
    assert full.content.startswith(partial.content)
    assert full.content.index(b"moov") < full.content.index(b"mdat")
    output = next(app.state.library.state.rglob("*.mp4"))
    with output.open("rb") as file:
        assert media_render._video_stream(media_render._video_info(file))["codec_name"] == "h264"
