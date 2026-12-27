import pytest
from fastapi.testclient import TestClient

from server.app import create_app
from server.config import Config, MARKER

PASSWORD = "testing only 3319"
HEADERS = {"X-Tynas": "1"}


@pytest.fixture
def cfg(tmp_path):
    volume = tmp_path / "raid"
    volume.mkdir()
    return Config.initialize(tmp_path / "ssd", volume, PASSWORD)


def test_login_and_logout(cfg):
    app = create_app(cfg)
    with TestClient(app, base_url="https://localhost") as client:
        assert client.get("/api/stats").status_code == 401
        assert client.get("/api/items/1/raw").status_code == 401
        assert client.get("/api/albums").status_code == 401
        assert client.post("/api/login", json={"password": PASSWORD}).status_code == 403
        client.headers.update(HEADERS)
        assert client.post("/api/login", json={"password": "wrong"}).status_code == 401
        login = client.post("/api/login", json={"password": PASSWORD})
        assert login.is_success
        cookie = login.headers["set-cookie"]
        assert all(s in cookie for s in ["HttpOnly", "Secure", "SameSite=strict"])
        assert client.get("/api/stats").status_code == 200
        assert client.post("/api/scan", headers={"sec-fetch-site": "cross-site"}).status_code == 403
        assert client.post("/api/logout").is_success
        assert client.get("/api/stats", headers={"cookie": cookie.split(";")[0]}).status_code == 401


def test_offline_fails_closed(cfg):
    with TestClient(create_app(cfg), headers=HEADERS) as client:
        assert client.post("/api/login", json={"password": PASSWORD}).is_success
        original = cfg.root.rename(cfg.root.with_name("detached"))
        assert client.get("/api/items").status_code == 503
        assert not cfg.root.exists()
        cfg.root.mkdir()
        (cfg.root / MARKER).write_text("a" * 64)
        assert client.post("/api/folders", json={"name": "oops"}).status_code == 503
        assert not (cfg.root / "oops").exists()
        cfg.root.rename(cfg.root.with_name("stranger"))
        original.rename(cfg.root)
        assert client.get("/api/stats").is_success


def test_config(cfg):
    with pytest.raises(ValueError):
        Config.initialize(cfg.root / "state", cfg.root, PASSWORD)
    with pytest.raises(ValueError):
        Config.initialize(cfg.state, cfg.root, PASSWORD)
    with pytest.raises(ValueError):
        cfg.set_password("short")
    changed = cfg.set_password("a different password")
    assert not changed.verify(PASSWORD)
    assert changed.verify("a different password")
    assert (cfg.state / "config.json").stat().st_mode & 0o077 == 0
