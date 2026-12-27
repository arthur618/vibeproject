"""Probe source media and atomically cache browser-ready representations."""

from __future__ import annotations

from contextlib import contextmanager
from datetime import datetime
import errno
import fcntl
import hashlib
import json
import logging
import math
import os
from pathlib import Path
import shutil
import subprocess
import tempfile
from threading import BoundedSemaphore, Lock
from time import monotonic, time
from typing import BinaryIO, Iterator

from fastapi import HTTPException
from PIL import Image, ImageOps

try:
    from pillow_heif import register_heif_opener
except ImportError:
    register_heif_opener = None

if register_heif_opener is not None:
    register_heif_opener(thumbnails=False)


PHOTO_EXTENSIONS = frozenset({
    ".avif", ".bmp", ".gif", ".heic", ".heif", ".jfif", ".jpeg", ".jpg",
    ".png", ".tif", ".tiff", ".webp",
})
VIDEO_EXTENSIONS = frozenset({
    ".3g2", ".3gp", ".asf", ".avi", ".flv", ".m2ts", ".m4v", ".mkv", ".mov",
    ".mp4", ".mpeg", ".mpg", ".mts", ".ogv", ".ts", ".webm", ".wmv",
})

_RASTER_FORMATS = ("AVIF", "BMP", "GIF", "HEIF", "JPEG", "PNG", "TIFF", "WEBP")
_VIDEO_FORMATS = "mov,mp4,m4a,3gp,3g2,mj2,matroska,webm,avi,mpeg,mpegts,asf,ogg,flv"
_PREVIEW_SIZE = 2048
_THUMB_SIZE = 512
_PLAYBACK_SIZE = 1280
_CACHE_LIMIT = 8 * 1024 ** 3
_CACHE_PRUNE_INTERVAL = 60
_CACHE_LAST_PRUNE: dict[Path, float] = {}
_CACHE_MAINTENANCE = Lock()
_PREVIEW_SLOTS = BoundedSemaphore(2)
_PLAYBACK_SLOTS = BoundedSemaphore(1)
_RENDER_LOCKS = {
    (variant, digit): Lock()
    for variant in ("thumb", "preview", "compatible")
    for digit in "0123456789abcdef"
}
_IMAGE_ERRORS = (OSError, ValueError, SyntaxError, Image.DecompressionBombError)
_LOG = logging.getLogger(__name__)


def _date(value: object) -> float | None:
    if not isinstance(value, str) or not value.strip():
        return None
    value = value.strip()
    if value[4:5] == ":" and value[7:8] == ":":
        value = value[:10].replace(":", "-") + value[10:]
    try:
        return datetime.fromisoformat(value).timestamp()
    except (ValueError, OverflowError, OSError):
        return None


def _photo_info(file: BinaryIO) -> dict:
    with Image.open(file, formats=_RASTER_FORMATS) as photo:
        exif = photo.getexif()
        width, height = photo.size
        if exif.get(274) in (5, 6, 7, 8):
            width, height = height, width
        result = {"width": width, "height": height}
        detail = exif.get_ifd(34665)
        for tag, offset in ((36867, 36881), (36868, 36882), (306, 36880)):
            stamp = detail.get(tag, exif.get(tag))
            zone = detail.get(offset, exif.get(offset))
            if isinstance(stamp, str) and isinstance(zone, str):
                stamp = stamp.strip() + zone.strip()
            taken = _date(stamp)
            if taken is not None:
                result["taken"] = taken
                break
        return result


def _video_input(file: BinaryIO) -> list[str]:
    # A seekable inherited descriptor keeps the opened source pinned. Limiting
    # input protocols and demuxers prevents uploaded playlists from being read.
    os.lseek(file.fileno(), 0, os.SEEK_SET)
    return [
        "-protocol_whitelist", "fd", "-format_whitelist", _VIDEO_FORMATS,
        "-fd", str(file.fileno()), "-i", "fd:",
    ]


def _video_info(file: BinaryIO) -> dict:
    try:
        result = subprocess.run(
            [
                "ffprobe", "-v", "error", "-of", "json", "-show_entries",
                "format=duration:format_tags=creation_time,com.apple.quicktime.creationdate:"
                "stream=codec_type,codec_name,pix_fmt,width,height,duration:"
                "stream_tags=creation_time,rotate:stream_disposition=attached_pic:"
                "stream_side_data=rotation",
                *_video_input(file),
            ],
            pass_fds=(file.fileno(),), capture_output=True, check=True, timeout=8,
        )
        return json.loads(result.stdout)
    except (OSError, subprocess.SubprocessError, ValueError):
        return {}


def _video_stream(info: dict) -> dict:
    return next((
        stream for stream in info.get("streams", [])
        if stream.get("codec_type") == "video" and not stream.get("disposition", {}).get("attached_pic")
    ), {})


def _duration(info: dict, stream: dict) -> float | None:
    for value in (info.get("format", {}).get("duration"), stream.get("duration")):
        try:
            number = float(value)
        except (TypeError, ValueError):
            continue
        if math.isfinite(number) and number >= 0:
            return number
    return None


def _video_metadata(file: BinaryIO) -> dict:
    info = _video_info(file)
    stream = _video_stream(info)
    rotation = next((row["rotation"] for row in stream.get("side_data_list", []) if "rotation" in row), None)
    if rotation is None:
        rotation = stream.get("tags", {}).get("rotate", 0)
    result = {}
    width, height = stream.get("width"), stream.get("height")
    if width and height:
        try:
            if float(rotation) % 180 == 90:
                width, height = height, width
        except (ValueError, TypeError):
            pass
        result.update(width=width, height=height)
    duration = _duration(info, stream)
    if duration is not None:
        result["duration"] = duration
    format_tags = info.get("format", {}).get("tags", {})
    for value in (
        format_tags.get("com.apple.quicktime.creationdate"),
        format_tags.get("creation_time"),
        stream.get("tags", {}).get("creation_time"),
    ):
        stamp = _date(value)
        if stamp is not None:
            result["taken"] = stamp
            break
    return result


def probe(path: Path, kind: str, *, file: BinaryIO | None = None) -> dict:
    """Return available media metadata without failing the library scan."""
    if kind not in {"photo", "video"}:
        return {}
    try:
        if file is None:
            with path.open("rb") as source:
                return probe(path, kind, file=source)
        fd = file.fileno()
        # Subprocesses and duplicated descriptors share the underlying
        # offset. Preserve it without altering the caller's read-ahead buffer.
        position = os.lseek(fd, 0, os.SEEK_CUR)
        try:
            # Pillow's TIFF decoder may close its input. Give it a duplicate
            # so the scanner can keep its verified source descriptor open.
            if kind == "photo":
                with os.fdopen(os.dup(fd), "rb") as source:
                    return _photo_info(source)
            return _video_metadata(file)
        finally:
            os.lseek(fd, position, os.SEEK_SET)
    except _IMAGE_ERRORS:
        return {}


def _scale(size: int, *, even: bool = False) -> str:
    filter_ = f"scale='min(iw,{size})':'min(ih,{size})':force_original_aspect_ratio=decrease"
    return filter_ + ":force_divisible_by=2" if even else filter_


def _ffmpeg(file: BinaryIO, output: Path, *, input_options: tuple[str, ...] = (),
            output_options: tuple[str, ...], timeout: int) -> None:
    try:
        subprocess.run(
            [
                "ffmpeg", "-nostdin", "-hide_banner", "-loglevel", "error", "-y",
                "-filter_threads", "1", "-threads", "2", *input_options,
                *_video_input(file), *output_options, str(output),
            ],
            pass_fds=(file.fileno(),), stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
            check=True, timeout=timeout,
        )
    except FileNotFoundError as exc:
        raise HTTPException(503, "服务器未安装 FFmpeg，暂时无法处理视频") from exc
    except subprocess.TimeoutExpired as exc:
        raise HTTPException(504, "视频处理超时，请下载原文件播放") from exc
    except subprocess.CalledProcessError as exc:
        raise HTTPException(422, "无法读取此视频，请下载原文件播放") from exc


def _poster(file: BinaryIO, output: Path, item: dict) -> None:
    duration = item.get("duration")
    seek = min(5.0, duration * 0.1) if duration and duration >= 1 else 0
    options = ("-map", "0:V:0", "-frames:v", "1", "-vf", _scale(_THUMB_SIZE), "-q:v", "3")
    if seek:
        try:
            _ffmpeg(file, output, input_options=("-ss", str(seek)), output_options=options, timeout=15)
            if output.stat().st_size:
                return
        except HTTPException as exc:
            if exc.status_code != 422:
                raise
    _ffmpeg(file, output, output_options=options, timeout=15)


def _compatible(file: BinaryIO, output: Path) -> None:
    info = _video_info(file)
    video = _video_stream(info)
    audio = next((stream for stream in info.get("streams", []) if stream.get("codec_type") == "audio"), {})
    copy_video = (
        video.get("codec_name") == "h264"
        and video.get("pix_fmt") in {"yuv420p", "yuvj420p"}
        and os.fstat(file.fileno()).st_size <= _CACHE_LIMIT
    )
    copy_audio = not audio or audio.get("codec_name") == "aac"
    video_options = ("-c:v", "copy") if copy_video else (
        "-vf", _scale(_PLAYBACK_SIZE, even=True), "-c:v", "libx264", "-preset", "veryfast",
        "-crf", "23", "-pix_fmt", "yuv420p", "-threads", "2",
    )
    audio_options = ("-c:a", "copy") if copy_audio else ("-c:a", "aac", "-ac", "2", "-b:a", "128k")
    _ffmpeg(
        file, output, timeout=900,
        output_options=(
            "-map", "0:V:0", "-map", "0:a:0?", "-map_metadata", "-1", "-map_chapters", "-1",
            *video_options, *audio_options, "-movflags", "+faststart",
        ),
    )


def _sips(file: BinaryIO, output: Path, suffix: str, size: int) -> None:
    sips = shutil.which("sips")
    if sips is None:
        raise HTTPException(503, "服务器未安装 HEIC 解码器，暂时无法预览此照片")
    with tempfile.NamedTemporaryFile(dir=output.parent, prefix=".render-", suffix=suffix) as original:
        file.seek(0)
        shutil.copyfileobj(file, original)
        original.flush()
        subprocess.run(
            [sips, "--resampleHeightWidthMax", str(size), "--setProperty", "format", "jpeg",
             original.name, "--out", str(output)],
            stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, check=True, timeout=20,
        )


def _photo(file: BinaryIO, output: Path, item: dict, size: int) -> None:
    suffix = Path(item["name"]).suffix.lower()
    if suffix in {".heic", ".heif"} and register_heif_opener is None:
        _sips(file, output, suffix, size)
        return
    with Image.open(file, formats=_RASTER_FORMATS) as photo:
        # JPEG can downsample during decoding, which avoids loading the full
        # pixel grid for a thumbnail. Orient the resulting pixels using EXIF.
        photo.draft("RGB", (size, size))
        photo.thumbnail((size, size), Image.Resampling.LANCZOS)
        im = ImageOps.exif_transpose(photo)
        if "A" in im.getbands() or "transparency" in im.info:
            foreground = im.convert("RGBA")
            im = Image.new("RGB", foreground.size, "white")
            im.paste(foreground, mask=foreground.getchannel("A"))
        else:
            im = im.convert("RGB")
        im.save(output, format="JPEG", quality=86, optimize=True)


def _version(file: BinaryIO) -> tuple[int, ...]:
    stat = os.fstat(file.fileno())
    return (stat.st_dev, stat.st_ino, stat.st_size, stat.st_mtime_ns, stat.st_ctime_ns)


@contextmanager
def _cache_lock(cache: Path, variant: str, key: str) -> Iterator[None]:
    # A fixed set of lock files is also safe when more than one worker runs.
    stripe = key[0]
    with _RENDER_LOCKS[variant, stripe], (cache / f".lock-{variant}-{stripe}").open("ab") as lock:
        fcntl.flock(lock.fileno(), fcntl.LOCK_EX)
        yield


def _prune_cache(cache: Path, keep: Path, *, force: bool = False) -> None:
    with _CACHE_MAINTENANCE:
        now = monotonic()
        last = _CACHE_LAST_PRUNE.get(cache, -math.inf)
        if not force and now - last < _CACHE_PRUNE_INTERVAL:
            return
        _CACHE_LAST_PRUNE[cache] = now

        try:
            with (cache / ".prune").open("ab") as lock:
                fcntl.flock(lock.fileno(), fcntl.LOCK_EX)
                _evict_old_entries(cache, keep)
        except OSError:
            _LOG.warning("Unable to prune the media cache", exc_info=True)


def _evict_old_entries(cache: Path, keep: Path) -> None:
    candidates = []
    total = 0
    stale = time() - 86400
    for entry in cache.glob("*/*"):
        try:
            stat = entry.stat()
        except FileNotFoundError:
            continue
        if entry.name.startswith(".render-"):
            if stat.st_mtime < stale:
                entry.unlink(missing_ok=True)
        elif entry.suffix in {".jpg", ".mp4"}:
            total += stat.st_size
            if entry != keep:
                candidates.append((stat.st_mtime_ns, stat.st_size, entry))

    if total <= _CACHE_LIMIT:
        return
    for _, size, entry in sorted(candidates):
        entry.unlink(missing_ok=True)
        total -= size
        if total <= _CACHE_LIMIT:
            break


def render_cached(state: Path, file: BinaryIO, item: dict, variant: str) -> BinaryIO:
    """Return an open representation, which survives eviction while streaming."""
    version = _version(file)
    suffix = Path(item["name"]).suffix.lower()
    key = hashlib.sha256(repr((version, item["kind"], suffix, variant)).encode()).hexdigest()
    cache = state / "media-v1"
    destination = cache / key[:2] / (key[2:] + (".mp4" if variant == "compatible" else ".jpg"))
    try:
        return destination.open("rb")
    except FileNotFoundError:
        pass

    try:
        destination.parent.mkdir(parents=True, exist_ok=True)
        with _cache_lock(cache, variant, key):
            try:
                return destination.open("rb")
            except FileNotFoundError:
                pass
            slots = _PLAYBACK_SLOTS if variant == "compatible" else _PREVIEW_SLOTS
            with slots, tempfile.NamedTemporaryFile(
                dir=destination.parent, prefix=".render-", suffix=destination.suffix, delete=False,
            ) as temporary:
                output = Path(temporary.name)
                try:
                    if variant == "compatible":
                        _compatible(file, output)
                    elif item["kind"] == "video":
                        _poster(file, output, item)
                    else:
                        _photo(file, output, item, _THUMB_SIZE if variant == "thumb" else _PREVIEW_SIZE)
                    size = output.stat().st_size
                    if not size:
                        raise HTTPException(422, "无法生成预览")
                    if size > _CACHE_LIMIT:
                        raise HTTPException(413, "兼容版本超出缓存容量，请下载原文件播放")
                    if _version(file) != version:
                        raise HTTPException(409, "文件已修改，请刷新后重试")
                    cached = output.open("rb")
                    try:
                        output.replace(destination)
                        _prune_cache(cache, destination, force=variant == "compatible")
                        return cached
                    except BaseException:
                        cached.close()
                        raise
                finally:
                    output.unlink(missing_ok=True)
    except OSError as exc:
        if exc.errno in {errno.ENOSPC, errno.EDQUOT}:
            raise HTTPException(507, "预览缓存空间不足") from exc
        if exc.errno in {errno.EACCES, errno.EIO, errno.EROFS}:
            raise HTTPException(503, "无法访问预览缓存或原文件") from exc
        raise HTTPException(422, "无法生成预览，请下载原文件查看") from exc
    except (_IMAGE_ERRORS + (subprocess.SubprocessError,)) as exc:
        raise HTTPException(422, "无法生成预览，请下载原文件查看") from exc
