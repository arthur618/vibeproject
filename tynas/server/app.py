"""Single-process ASGI service. The web shell contains no user data."""
import asyncio
import secrets
import time
from collections import deque
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, HTTPException, Request, Response
from fastapi.concurrency import run_in_threadpool
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from starlette.datastructures import MutableHeaders

from . import media, storage
from .config import Config

COOKIE = "tynas_session"
WEEK = 7 * 86400


class Gate:
    """Enforce access before dispatch, without buffering streamed file bodies."""

    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http":
            return await self.app(scope, receive, send)

        request = Request(scope)
        path = scope["path"]
        is_api = path.startswith("/api/")
        origin_secure = request.url.scheme == "https"

        async def secure(message):
            if message["type"] == "http.response.start":
                h = MutableHeaders(scope=message)
                h["X-Content-Type-Options"] = "nosniff"
                h["Referrer-Policy"] = "no-referrer"
                h["X-Frame-Options"] = "DENY"
                h["Content-Security-Policy"] = (
                    "default-src 'self'; img-src 'self' blob:; media-src 'self' blob:; "
                    "style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; "
                    "object-src 'none'; base-uri 'none'; form-action 'self'"
                )
                h.setdefault("Cache-Control", "no-store" if is_api else "no-cache")
            await send(message)

        def reject(status, detail):
            return JSONResponse({"detail": detail}, status)(scope, receive, secure)

        if is_api:
            if request.method not in {"GET", "HEAD"}:
                # No CORS. Cross-origin HTML forms cannot add this header.
                if request.headers.get("x-tynas") != "1" or request.headers.get("sec-fetch-site") == "cross-site":
                    return await reject(403, "请求来源无效")
                length = request.headers.get("content-length", "")
                if not length and (request.method == "DELETE" or path.endswith(("/logout", "/scan", "/restore", "/finish"))):
                    length = "0"
                if not length.isdecimal() or len(length) > 10:
                    return await reject(411, "请提供内容长度")
                if int(length) > (8388608 if request.method == "PUT" else 32768):
                    return await reject(413, "请求过大，请分片上传")
            if path != "/api/login":
                sid = request.cookies.get(COOKIE, "")
                if request.app.state.sessions.get(sid, 0) <= time.monotonic():
                    return await reject(401, "请登录家庭资料库")
                if path not in {"/api/session", "/api/logout"}:
                    try:
                        await run_in_threadpool(request.app.state.config.check)
                    except HTTPException as error:
                        return await reject(error.status_code, error.detail)
        scope["tynas.secure"] = origin_secure
        await self.app(scope, receive, secure)


def create_app(config: Config):
    library = storage.Library(config.root, config.state, config.check)

    @asynccontextmanager
    async def lifespan(app):
        library.start()
        try:
            yield
        finally:
            library.stop()

    app = FastAPI(lifespan=lifespan, docs_url=None, redoc_url=None, openapi_url=None)
    app.add_middleware(Gate)
    app.state.library = library
    app.state.config = config
    sessions = app.state.sessions = {}
    failures = deque()
    verify_lock = asyncio.Lock()

    @app.post("/api/login")
    async def login(request: Request, response: Response):
        try:
            data = await request.json()
            password = data.get("password") if isinstance(data, dict) else None
            if not isinstance(password, str) or not 1 <= len(password) <= 256:
                raise ValueError
            password.encode()
        except (ValueError, RecursionError):
            raise HTTPException(400, "请输入家庭密码") from None
        async with verify_lock:
            now = time.monotonic()
            while failures and failures[0] < now - 60:
                failures.popleft()
            if len(failures) >= 10:
                raise HTTPException(429, "尝试次数过多，请稍后再试")
            if not await run_in_threadpool(config.verify, password):
                failures.append(now)
                raise HTTPException(401, "家庭密码错误")
            sid = secrets.token_urlsafe(32)
            sessions.pop(request.cookies.get(COOKIE), None)
            for old, expiry in list(sessions.items()):
                if expiry <= now:
                    del sessions[old]
            while len(sessions) >= 64:
                sessions.pop(next(iter(sessions)))
            sessions[sid] = now + WEEK
        response.set_cookie(COOKIE, sid, max_age=WEEK, secure=request.scope["tynas.secure"],
                            httponly=True, samesite="strict")
        return {"ok": True}

    @app.get("/api/session")
    async def session():
        return {"ok": True}

    @app.post("/api/logout")
    async def logout(request: Request, response: Response):
        sessions.pop(request.cookies.get(COOKIE), None)
        response.delete_cookie(COOKIE, secure=request.scope["tynas.secure"], httponly=True, samesite="strict")
        response.headers["Clear-Site-Data"] = '"cache"'
        return {"ok": True}

    app.include_router(storage.router)
    app.include_router(media.router)
    app.mount("/", StaticFiles(directory=Path(__file__).resolve().parent.parent / "web", html=True))
    return app
