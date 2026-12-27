"""Exercise the real SQLite index, POSIX moves and disk-backed upload protocol."""

import os
import hashlib
from concurrent.futures import ThreadPoolExecutor
from unittest.mock import patch

import pytest
from fastapi import FastAPI, HTTPException
from fastapi.testclient import TestClient
from PIL import Image

from server import storage


@pytest.fixture
def client(tmp_path):
    root = tmp_path / "volume"
    root.mkdir()
    app = FastAPI()
    app.state.library = storage.Library(root, tmp_path / "state", lambda: None)
    app.include_router(storage.router)
    with TestClient(app) as c:
        yield c


def listing(client, **params):
    response = client.get("/api/items", params=params)
    assert response.status_code == 200, response.text
    return response.json()["items"]


def restart(client):
    library = client.app.state.library
    client.app.state.library = storage.Library(library.root, library.state, library.check)
    return client.app.state.library


def test_scan_albums_search_and_incremental_probe(client):
    lib = client.app.state.library
    root = lib.root
    (root / "旅行" / "day1").mkdir(parents=True)
    (root / ".private").mkdir()
    (root / ".private" / "hidden.jpg").touch()
    (root / ".DS_Store").touch()
    (root / "旅行" / "day1" / "hello_%.TXT").touch()
    (root / "旅行" / "day1" / "clip.MOV").touch()
    paths = ["top.JPG", "旅行/pic.JPG", "旅行/day1/morning.JPG", "旅行/day1/dusk.JPG"]
    for i, filename in enumerate(paths):
        Image.new("RGB", (i + 10, 5)).save(root / filename)
        os.utime(root / filename, (1000 + i, 1000 + i))
    lib.scan()
    stats = client.get("/api/stats").json()
    assert stats["photos"] == 4 and stats["videos"] == 1 and stats["files"] == 1
    assert stats["total"] >= stats["free"] > 0
    assert not stats["scanning"]
    assert [x["path"] for x in listing(client, view="photo", sort="oldest", limit=2, offset=1)] == paths[1:3]
    assert [x["name"] for x in listing(client, view="files")] == ["旅行", "top.JPG"]
    assert len(listing(client, view="album", folder="旅行")) == 1
    assert [x["name"] for x in listing(client, view="files", q="O_%.txt")] == ["hello_%.TXT"]
    albums = client.get("/api/albums", params={"limit": 1}).json()
    assert albums["total"] == 2
    match = client.get("/api/albums", params={"q": "旅行/DAY"}).json()
    assert match["total"] == 1 and match["items"][0]["path"] == "旅行/day1"
    album = albums["items"][0]
    assert album["path"] == "旅行/day1" and album["count"] == 3
    assert album["cover"]["name"] == "dusk.JPG" and album["cover"]["width"] == 13
    item_id = album["cover"]["id"]
    assert client.patch(f"/api/items/{item_id}", json={"favorite": True}).json()["favorite"]
    root.joinpath("top.JPG").unlink()
    lib = restart(client)
    with patch.object(storage.media, "probe", wraps=storage.media.probe) as probe:
        lib.scan()
        probe.assert_not_called()
        Image.new("RGB", (12, 7)).save(root / paths[-1])
        lib.scan()
        probe.assert_called_once()
    assert len(listing(client, view="photo")) == 3
    assert listing(client, view="favorite")[0]["height"] == 7


def test_subtree_rename_trash_restore_and_collision(client):
    lib = client.app.state.library
    root = lib.root
    (root / "图_%/abc").mkdir(parents=True)
    (root / "图_%/abc/report.txt").write_text("original")
    (root / "图_%2").mkdir()
    lib.scan()
    folder, other = listing(client, view="files", sort="name")
    child = listing(client, view="files", q="report")[0]
    url = "/api/items/" + folder["id"]
    assert client.patch(url, json={"name": other["name"]}).status_code == 409
    assert client.patch(url, json={"name": "new"}).json()["path"] == "new"
    assert listing(client, view="files", folder="new/abc")[0]["id"] == child["id"]
    assert client.delete(url).is_success
    assert not (root / "new").exists()
    with pytest.raises(HTTPException) as exc:
        lib.resolve(child["id"])
    assert exc.value.status_code == 404
    lib = restart(client)
    lib.scan()
    assert [x["id"] for x in listing(client, view="trash")] == [folder["id"]]
    assert [x["id"] for x in listing(client, view="files")] == [other["id"]]
    (root / "new").write_text("collision")
    assert client.post(url + "/restore").json()["path"] == "new (1)"
    assert (root / "new").read_text() == "collision"
    assert lib.resolve(child["id"])[0].read_text() == "original"
    assert listing(client, view="files", folder="new (1)/abc")[0]["path"] == "new (1)/abc/report.txt"


def test_interrupted_move_replays_on_restart(client):
    lib = client.app.state.library
    (lib.root / "doc.txt").write_text("keep")
    lib.scan()
    item_id = listing(client, view="files")[0]["id"]
    with patch.object(lib, "_apply_move", side_effect=RuntimeError("simulated crash")):
        with pytest.raises(RuntimeError, match="simulated crash"):
            lib.relocate(item_id, "trash")
    assert not (lib.root / "doc.txt").exists()
    restarted = restart(client)
    restarted.scan()
    assert listing(client, view="trash")[0]["id"] == item_id
    restarted.relocate(item_id, "restore")
    assert (lib.root / "doc.txt").read_text() == "keep"


UPLOAD = dict(name="report.bin", size=6, folder="", modified=1700000000, key="client-1")
BINARY = {"Content-Type": "application/octet-stream"}


def test_upload_resume_after_restart_and_lost_completion(client):
    lib = client.app.state.library
    (lib.root / "report.bin").write_bytes(b"original")
    task = client.post("/api/uploads", json=UPLOAD).json()
    url = "/api/uploads/" + task["id"]
    assert task["offset"] == 0
    assert client.put(url + "?offset=0", content=b"abc", headers=BINARY).json() == {"offset": 3}
    assert client.put(url + "?offset=0", content=b"abc", headers=BINARY).status_code == 409
    assert client.put(url + "?offset=3", content=b"defg", headers=BINARY).status_code == 413
    assert client.post(url + "/finish").status_code == 409
    assert client.post("/api/uploads", json={**UPLOAD, "size": 7}).status_code == 409
    lib = restart(client)
    lib.scan()
    assert len(listing(client, view="files")) == 1
    assert client.post("/api/uploads", json=UPLOAD).json() == {**task, "offset": 3}
    assert client.get(url + "/digests?start=0&end=3").json() == [hashlib.sha256(b"abc").hexdigest()]
    assert client.get(url + "/digests?start=0&end=4").status_code == 409
    assert client.get(url + "/digests?start=0&end=67108865").status_code == 400
    assert client.put(url + "?offset=3", content=b"def", headers=BINARY).json() == {"offset": 6}
    result = client.post(url + "/finish").json()
    assert client.get(url + "/digests?start=0&end=6").json() == [hashlib.sha256(b"abcdef").hexdigest()]
    assert result["name"] == "report (1).bin" and result["modified"] == 1700000000
    assert (lib.root / "report.bin").read_bytes() == b"original"
    assert client.post("/api/uploads", json=UPLOAD).json() == {**task, "offset": 6}
    assert client.post(url + "/finish").json() == result
    assert client.delete(url).is_success
    assert (lib.root / result["path"]).read_bytes() == b"abcdef"
    (lib.root / result["path"]).unlink()
    retry = client.post("/api/uploads", json=UPLOAD).json()
    assert retry["offset"] == 0 and retry["id"] != task["id"]


def test_upload_concurrent_chunk_and_cancel(client):
    task = client.post("/api/uploads", json=UPLOAD).json()
    url = "/api/uploads/" + task["id"]
    with ThreadPoolExecutor(2) as pool:
        codes = pool.map(lambda part: client.put(url + "?offset=0", content=part, headers=BINARY).status_code,
                         [b"123", b"456"])
        assert sorted(codes) == [200, 409]
    assert client.post("/api/uploads", json=UPLOAD).json()["offset"] == 3
    assert client.delete(url).is_success
    assert client.post(url + "/finish").status_code == 404
    assert client.post("/api/uploads", json=UPLOAD).json()["offset"] == 0


def test_no_symlinks_or_escape(client, tmp_path):
    lib = client.app.state.library
    (lib.root / "folder").mkdir()
    (lib.root / "folder" / "doc").write_text("original")
    lib.scan()
    item = listing(client, view="files", folder="folder")[0]
    outside = tmp_path / "outside"
    (lib.root / "folder").rename(outside)
    (lib.root / "folder").symlink_to(outside)
    (lib.root / "link").symlink_to(outside / "doc")
    with pytest.raises(HTTPException):
        lib.open_file(item["id"])
    assert client.delete("/api/items/" + item["id"]).status_code == 403
    for path in ("folder", "../outside", "/tmp", ".tynas/trash", "a//b", "x/../folder"):
        assert not client.post("/api/folders", json={"folder": path, "name": "bad"}).is_success
        assert not client.post("/api/uploads", json={**UPLOAD, "folder": path}).is_success
    for name in ("..", ".", ".tynas", "bad/name", "a\\b", "A\x00B"):
        assert not client.post("/api/folders", json={"name": name}).is_success
    (lib.root / ".tynas").symlink_to(outside)
    assert not client.post("/api/uploads", json=UPLOAD).is_success
    lib.scan()
    assert listing(client, view="files") == []
    assert list(outside.iterdir()) == [outside / "doc"]


def test_late_collision_does_not_overwrite(client):
    lib = client.app.state.library
    upload = client.post("/api/uploads", json={**UPLOAD, "size": 0}).json()
    original_move = storage.move

    def finder_race(source, src, target, dst):
        if dst == UPLOAD["name"]:
            (lib.root / dst).write_bytes(b"arrived during commit")
        original_move(source, src, target, dst)

    with patch.object(storage, "move", side_effect=finder_race):
        result = client.post("/api/uploads/" + upload["id"] + "/finish").json()
    assert result["name"] == "report (1).bin" and result["size"] == 0
    assert (lib.root / UPLOAD["name"]).read_bytes() == b"arrived during commit"


def test_move_during_scan_does_not_resurrect_item(client):
    lib = client.app.state.library
    Image.new("RGB", (7, 5)).save(lib.root / "photo.jpg")

    def during_probe(path, kind, *, file):
        item = listing(client)[0]
        assert client.delete("/api/items/" + item["id"]).is_success
        return {"width": 7, "height": 5}

    with patch.object(storage.media, "probe", side_effect=during_probe) as probe:
        lib.scan()
        probe.assert_called_once()
    assert not listing(client)
    deleted = listing(client, view="trash")[0]
    assert deleted["width"] == 7


def test_move_between_albums_preserves_data_id_and_favorite(client):
    lib = client.app.state.library
    (lib.root / "夏日").mkdir()
    (lib.root / "夏日/照片.jpg").write_bytes(b"original")
    (lib.root / "照片.jpg").write_bytes(b"second")
    lib.scan()
    folders = listing(client, view="folders")
    assert len(folders) == 1
    photo = listing(client, view="album", folder="夏日")[0]
    url = "/api/items/" + photo["id"]
    assert client.patch(url, json={"favorite": True}).is_success
    assert client.patch(url, json={"folder": "../"}).status_code == 400
    result = client.patch(url, json={"folder": ""}).json()
    assert result["favorite"] and result["name"] == "照片 (1).jpg"
    assert (lib.root / "照片.jpg").read_bytes() == b"second"
    assert (lib.root / "照片 (1).jpg").read_bytes() == b"original"
    assert client.patch(url, json={"folder": "夏日"}).is_success
    lib.scan()
    assert listing(client, view="favorite")[0]["path"] == "夏日/照片 (1).jpg"
    assert client.patch("/api/items/" + folders[0]["id"], json={"folder": "夏日"}).status_code == 400
