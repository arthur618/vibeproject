"""Authenticated, seekable media responses and on-demand representations."""

from __future__ import annotations

from email.utils import formatdate
import hashlib
import os
from pathlib import Path
import re
from typing import BinaryIO, Iterator
from urllib.parse import quote

from fastapi import APIRouter, HTTPException, Request
from starlette.responses import Response, StreamingResponse
from starlette.types import Receive, Scope, Send

from .media_render import PHOTO_EXTENSIONS, VIDEO_EXTENSIONS, probe, render_cached


__all__ = ["PHOTO_EXTENSIONS", "VIDEO_EXTENSIONS", "probe", "router"]

router = APIRouter()

_INLINE_TYPES = {
    ".avif": "image/avif",
    ".gif": "image/gif",
    ".jfif": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".jpg": "image/jpeg",
    ".png": "image/png",
    ".webp": "image/webp",
    ".m4v": "video/mp4",
    ".mov": "video/quicktime",
    ".mp4": "video/mp4",
    ".ogv": "video/ogg",
    ".webm": "video/webm",
}
_ATTACHMENT_TYPES = {
    ".aac": "audio/aac",
    ".bmp": "image/bmp",
    ".flac": "audio/flac",
    ".heic": "image/heic",
    ".heif": "image/heif",
    ".m4a": "audio/mp4",
    ".mp3": "audio/mpeg",
    ".ogg": "audio/ogg",
    ".tif": "image/tiff",
    ".tiff": "image/tiff",
    ".wav": "audio/wav",
}

_RANGE = re.compile(r"([0-9]*)-([0-9]*)")
_CHUNK_SIZE = 1024 * 1024


def _content_disposition(name: str, attachment: bool) -> str:
    kind = "attachment" if attachment else "inline"
    # The ASCII fallback is safe inside a quoted header, while modern clients
    # use the encoded name, including its original Unicode characters.
    name = re.sub(r"[\x00-\x1f\x7f/\\]", "_", name)
    fallback = re.sub(r'[^\x20-\x7e]|[%"]', "_", name)
    return f"{kind}; filename=\"{fallback}\"; filename*=UTF-8''{quote(name, safe='')}"


class _UnsatisfiableRange(ValueError):
    pass


def _byte_range(value: str, size: int) -> tuple[int, int] | None:
    """Return inclusive bounds. Ignore unknown units and multi-range requests."""
    unit, equals, bounds = value.partition("=")
    if unit.strip().lower() != "bytes" or not equals or "," in bounds:
        return None
    match = _RANGE.fullmatch(bounds.strip())
    if match is None or size == 0:
        raise _UnsatisfiableRange
    first, last = match.groups()

    # An integer larger than any supported file is enough to evaluate a bound.
    def offset(digits: str) -> int:
        digits = digits.lstrip("0")
        return int(digits or "0") if len(digits) <= 20 else size + 1

    if not first:
        count = offset(last)
        if count == 0:
            raise _UnsatisfiableRange
        return max(0, size - count), size - 1
    start = offset(first)
    end = min(offset(last), size - 1) if last else size - 1
    if start > end:
        raise _UnsatisfiableRange
    return start, end


class _OpenFileResponse(StreamingResponse):
    """Keep the authorized descriptor open until transmission has stopped."""

    def __init__(self, file: BinaryIO, start: int, length: int, **kwargs):
        self.file = file
        super().__init__(self._chunks(start, length), **kwargs)

    def _chunks(self, start: int, length: int) -> Iterator[bytes]:
        end = start + length
        fd = self.file.fileno()
        while start < end:
            chunk = os.pread(fd, min(_CHUNK_SIZE, end - start), start)
            if not chunk:
                raise OSError("File was truncated during transmission")
            yield chunk
            start += len(chunk)

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        try:
            await super().__call__(scope, receive, send)
        finally:
            self.file.close()


def _serve(request: Request, file: BinaryIO, name: str, mime: str, attachment: bool = False) -> Response:
    """Take ownership of the descriptor and return its requested representation."""
    try:
        stat = os.fstat(file.fileno())
        size = stat.st_size
        version = (stat.st_dev, stat.st_ino, size, stat.st_mtime_ns, stat.st_ctime_ns)
        etag = '"' + hashlib.sha256(str(version).encode("ascii")).hexdigest() + '"'
        modified = formatdate(stat.st_mtime, usegmt=True)
        headers = {
            "Accept-Ranges": "bytes",
            "Cache-Control": "private, no-cache",
            "ETag": etag,
            "Last-Modified": modified,
            "X-Content-Type-Options": "nosniff",
        }
        none_match = request.headers.get("if-none-match")
        if none_match and any(tag.strip().removeprefix("W/") in (etag, "*") for tag in none_match.split(",")):
            file.close()
            return Response(status_code=304, headers=headers)

        headers["Content-Disposition"] = _content_disposition(name, attachment)
        start, end = 0, size - 1
        status = 200
        range_header = request.headers.get("range") if request.method == "GET" else None
        if_range = request.headers.get("if-range")
        if range_header and (if_range is None or if_range in (etag, modified)):
            try:
                selected = _byte_range(range_header, size)
            except _UnsatisfiableRange:
                file.close()
                headers["Content-Range"] = f"bytes */{size}"
                return Response(status_code=416, headers=headers)
            if selected:
                start, end = selected
                status = 206
                headers["Content-Range"] = f"bytes {start}-{end}/{size}"
        length = end - start + 1
        headers["Content-Length"] = str(length)
        if request.method == "HEAD" or not length:
            file.close()
            return Response(status_code=status, media_type=mime, headers=headers)
        return _OpenFileResponse(file, start, length, status_code=status, media_type=mime, headers=headers)
    except BaseException:
        file.close()
        raise


@router.get("/api/items/{id}/raw")
@router.head("/api/items/{id}/raw", include_in_schema=False)
def raw(request: Request, id: str, download: bool = False) -> Response:
    file, item = request.app.state.library.open_file(id)
    name = item["name"]
    suffix = Path(name).suffix.lower()
    inline = _INLINE_TYPES.get(suffix) if item["kind"] in {"photo", "video"} else None
    mime = inline or _ATTACHMENT_TYPES.get(suffix, "application/octet-stream")
    return _serve(request, file, name, mime, download or inline is None)


@router.get("/api/items/{id}/thumb")
@router.head("/api/items/{id}/thumb", include_in_schema=False)
def thumbnail(request: Request, id: str) -> Response:
    return _derived(request, id, "thumb")


@router.get("/api/items/{id}/preview")
@router.head("/api/items/{id}/preview", include_in_schema=False)
def preview(request: Request, id: str) -> Response:
    return _derived(request, id, "preview")


@router.get("/api/items/{id}/compatible")
@router.head("/api/items/{id}/compatible", include_in_schema=False)
def compatible(request: Request, id: str) -> Response:
    return _derived(request, id, "compatible")


def _derived(request: Request, id: str, variant: str) -> Response:
    library = request.app.state.library
    source, item = library.open_file(id)
    with source:
        kind = item["kind"]
        allowed = {
            "thumb": {"photo", "video"},
            "preview": {"photo"},
            "compatible": {"video"},
        }[variant]
        if kind not in allowed:
            raise HTTPException(415, "此文件类型不支持所请求的预览")
        cached = render_cached(library.state, source, item, variant)

    suffix, mime = (".mp4", "video/mp4") if variant == "compatible" else (".jpg", "image/jpeg")
    return _serve(request, cached, Path(item["name"]).stem + suffix, mime)
