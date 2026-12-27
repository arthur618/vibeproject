"""POSIX operations anchored at a verified volume descriptor (macOS and Linux)."""

import ctypes
import errno
import os
import stat
import sys
from contextlib import contextmanager

from fastapi import HTTPException


def validate_name(name: str) -> str:
    # Dotfiles include volume markers, our private staging area and Finder metadata.
    if (not name or name.startswith(".") or "/" in name or "\\" in name
            or any(ord(c) < 32 or ord(c) == 127 for c in name)
            or len(name.encode("utf-8", "surrogatepass")) > 255
            or any(0xD800 <= ord(c) <= 0xDFFF for c in name)):
        raise HTTPException(400, "文件名无效，不能使用隐藏名称、路径分隔符或控制字符")
    return name


def validate_folder(path: str) -> str:
    if path:
        for part in path.split("/"):
            validate_name(part)
    return path


DIR_FLAGS = os.O_DIRECTORY | os.O_NOFOLLOW | os.O_RDONLY


@contextmanager
def directory(root: int, path: str, *, create=False):
    """Walk validated relative components, rejecting symlinks and nested mounts."""
    fd = os.dup(root)
    try:
        device = os.fstat(root).st_dev
        for part in path.split("/") if path else ():
            if part in ("", ".", ".."):
                raise HTTPException(400, "无效的目录路径")
            if create:
                try:
                    os.mkdir(part, 0o700, dir_fd=fd)
                except FileExistsError:
                    pass
            child = os.open(part, DIR_FLAGS, dir_fd=fd)
            os.close(fd)
            fd = child
            if os.fstat(fd).st_dev != device:
                raise HTTPException(403, "不能跨磁盘访问")
        yield fd
    finally:
        os.close(fd)


def regular_file(fd: int, name: str, inode: int | None = None) -> os.stat_result:
    info = os.stat(name, dir_fd=fd, follow_symlinks=False)
    if not stat.S_ISREG(info.st_mode) or info.st_dev != os.fstat(fd).st_dev:
        raise HTTPException(403, "只支持本盘普通文件")
    if inode is not None and info.st_ino != inode:
        raise HTTPException(409, "文件已更改，请重新扫描")
    return info


# POSIX rename(2) can overwrite an existing file. Checking for existence first
# races with Finder, other programs and concurrent uploads.
_libc = ctypes.CDLL(None, use_errno=True)
if sys.platform == "darwin":
    _rename = _libc.renameatx_np
    _exclusive = 0x00000004  # RENAME_EXCL
else:
    _rename = getattr(_libc, "renameat2", None)
    _exclusive = 0x00000001  # RENAME_NOREPLACE


def move(src_fd: int, src: str, dst_fd: int, dst: str):
    if _rename is None:
        raise OSError(errno.ENOTSUP, "Atomic exclusive rename unavailable")
    if _rename(src_fd, os.fsencode(src), dst_fd, os.fsencode(dst), _exclusive) != 0:
        error = ctypes.get_errno()
        raise OSError(error, os.strerror(error))
