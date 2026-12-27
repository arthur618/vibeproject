"""Local SSD index and volume-backed library operations for one NAS process."""

import errno
import hashlib
import logging
import os
import sqlite3
import stat
import threading
import uuid
from contextlib import contextmanager
from itertools import islice
from pathlib import Path
from typing import BinaryIO, Callable, Literal

from fastapi import APIRouter, HTTPException, Query, Request
from fastapi.concurrency import run_in_threadpool
from pydantic import BaseModel, ConfigDict, Field

from . import media
from .storage_fs import DIR_FLAGS, directory, move, regular_file, validate_folder, validate_name

log = logging.getLogger(__name__)
TRASH = ".tynas/trash"
STAGING = ".tynas/uploads"
MAX_CHUNK = 8 * 1024 * 1024
SCAN_INTERVAL = 300

_SCHEMA = """
PRAGMA journal_mode=WAL;
CREATE TABLE IF NOT EXISTS items (
    id TEXT PRIMARY KEY, path TEXT NOT NULL, parent TEXT NOT NULL, name TEXT NOT NULL,
    kind TEXT NOT NULL, inode TEXT NOT NULL, size INTEGER NOT NULL, mtime INTEGER NOT NULL,
    taken REAL NOT NULL, width INTEGER, height INTEGER, duration REAL, probed INTEGER NOT NULL,
    favorite INTEGER NOT NULL DEFAULT 0, trash TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS live_path ON items(path) WHERE trash IS NULL;
CREATE INDEX IF NOT EXISTS folders ON items(parent, name COLLATE NOCASE) WHERE trash IS NULL;
CREATE INDEX IF NOT EXISTS albums ON items(parent,kind,taken DESC,id DESC)
    WHERE trash IS NULL AND kind IN ('photo','video');
CREATE INDEX IF NOT EXISTS timeline ON items(taken,id)
    WHERE trash IS NULL AND kind IN ('photo','video');
CREATE INDEX IF NOT EXISTS favorites ON items(taken,id) WHERE trash IS NULL AND favorite=1;
CREATE INDEX IF NOT EXISTS kinds ON items(kind,taken,id) WHERE trash IS NULL;
CREATE INDEX IF NOT EXISTS pending_probe ON items(id) WHERE probed=0 AND trash IS NULL;
CREATE INDEX IF NOT EXISTS trashed ON items(trash) WHERE trash IS NOT NULL;
CREATE TABLE IF NOT EXISTS uploads (
    id TEXT PRIMARY KEY, client_key TEXT UNIQUE, folder TEXT, name TEXT, size INTEGER,
    modified REAL, inode TEXT, completed_mtime INTEGER
);
CREATE TABLE IF NOT EXISTS moves (
    id TEXT PRIMARY KEY, action TEXT, src TEXT, dst TEXT, inode TEXT
);
"""

# A replacement at the same path is a new item. Changed files keep their ID
# and favorite, but stale EXIF and video metadata must be discarded.
_INDEX = """
INSERT INTO items (id,path,parent,name,kind,inode,size,mtime,taken,probed)
VALUES (?,?,?,?,?,?,?,?,?,?)
ON CONFLICT(path) WHERE trash IS NULL DO UPDATE SET
    id=CASE WHEN inode=excluded.inode THEN id ELSE excluded.id END,
    favorite=CASE WHEN inode=excluded.inode THEN favorite ELSE 0 END,
    kind=excluded.kind,inode=excluded.inode,size=excluded.size,mtime=excluded.mtime,
    taken=excluded.taken,probed=excluded.probed,width=NULL,height=NULL,duration=NULL
WHERE inode<>excluded.inode OR mtime<>excluded.mtime OR size<>excluded.size OR kind<>excluded.kind
"""


def _kind(name: str, info: os.stat_result) -> str:
    if stat.S_ISDIR(info.st_mode):
        return "folder"
    suffix = os.path.splitext(name)[1].lower()
    if suffix in media.PHOTO_EXTENSIONS:
        return "photo"
    if suffix in media.VIDEO_EXTENSIONS:
        return "video"
    return "file"


def _record(path: str, info: os.stat_result, item_id=None):
    parent, name = os.path.split(path)
    kind = _kind(name, info)
    size = 0 if kind == "folder" else info.st_size
    return (item_id or uuid.uuid4().hex, path, parent, name, kind, str(info.st_ino),
            size, info.st_mtime_ns, info.st_mtime, kind in ("file", "folder"))


def _item(row: sqlite3.Row) -> dict:
    result = {k: row[k] for k in ("id", "path", "name", "kind", "size", "taken",
                                  "width", "height", "duration")}
    result.update(modified=row["mtime"] / 1e9, favorite=bool(row["favorite"]))
    return result


def _get(db, item_id, *, trashed=False):
    row = db.execute("SELECT * FROM items WHERE id=?", (item_id,)).fetchone()
    if row is None or row["trash"] != (item_id if trashed else None):
        raise HTTPException(404, "找不到该项目")
    return row


@contextmanager
def _storage_errors():
    try:
        yield
    except sqlite3.Error as exc:
        log.exception("Library index error")
        raise HTTPException(503, "无法读写本地索引") from exc
    except OSError as exc:
        if exc.errno == errno.ENOENT:
            raise HTTPException(404, "文件或文件夹不存在") from exc
        if exc.errno in (errno.ELOOP, errno.ENOTDIR, errno.EACCES, errno.EPERM, errno.EROFS):
            raise HTTPException(403, "路径不安全或无权访问") from exc
        if exc.errno in (errno.EEXIST, errno.ENOTEMPTY):
            raise HTTPException(409, "同名文件或文件夹已存在") from exc
        if exc.errno in (errno.ENOSPC, errno.EDQUOT):
            raise HTTPException(507, "磁盘空间不足") from exc
        if exc.errno == errno.ENAMETOOLONG:
            raise HTTPException(400, "名称或路径过长") from exc
        raise HTTPException(503, "无法访问存储卷") from exc


class Library:
    def __init__(self, root: Path, state: Path, check: Callable[[], None]):
        self.root, self.state, self.check = root, state, check
        self.state.mkdir(mode=0o700, parents=True, exist_ok=True)
        self._mutate = threading.Lock()
        self._tree_revision = 0
        self._scan_lock = threading.Lock()
        self._requested = threading.Event()
        self._stop = threading.Event()
        self._worker = None
        with self._db() as db:
            db.executescript(_SCHEMA)

    @contextmanager
    def _db(self):
        with _storage_errors():
            db = sqlite3.connect(self.state / "library.sqlite3", timeout=15)
            db.row_factory = sqlite3.Row
            try:
                with db:
                    yield db
            finally:
                db.close()

    @contextmanager
    def _volume(self):
        with _storage_errors():
            self.check()
            root = os.open(self.root, DIR_FLAGS)
            try:
                # A detach between the marker check and open must never cause
                # writes into the empty mount point on the system disk.
                self.check()
                if not os.path.samestat(os.fstat(root), self.root.stat()):
                    raise HTTPException(503, "存储卷已变更")
                yield root
            finally:
                os.close(root)

    @staticmethod
    def _open(root, row) -> BinaryIO:
        if row["kind"] == "folder":
            raise HTTPException(404, "请选择文件")
        with directory(root, row["parent"]) as fd:
            regular_file(fd, row["name"], int(row["inode"]))
            raw = os.open(row["name"], os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK, dir_fd=fd)
            file = os.fdopen(raw, "rb")
            info = os.fstat(raw)
            if (not stat.S_ISREG(info.st_mode) or str(info.st_ino) != row["inode"]
                    or info.st_dev != os.fstat(root).st_dev or info.st_size != row["size"]
                    or info.st_mtime_ns != row["mtime"]):
                file.close()
                raise HTTPException(409, "文件已更改，请重新扫描")
            return file

    def open_file(self, item_id: str) -> tuple[BinaryIO, dict]:
        with self._volume() as root, self._db() as db:
            row = _get(db, item_id)
            return self._open(root, row), _item(row)

    def resolve(self, item_id: str) -> tuple[Path, dict]:
        file, item = self.open_file(item_id)
        file.close()
        return self.root / item["path"], item

    def start(self):
        if self._worker and self._worker.is_alive():
            return
        self._stop.clear()
        self._requested.set()
        self._worker = threading.Thread(target=self._run, name="library-scan", daemon=True)
        self._worker.start()

    def stop(self):
        self._stop.set()
        self._requested.set()
        if self._worker:
            self._worker.join(timeout=10)

    def request_scan(self):
        self._requested.set()

    def _run(self):
        while not self._stop.is_set():
            self._requested.wait(SCAN_INTERVAL)
            if self._stop.is_set():
                break
            self._requested.clear()
            try:
                self.scan()
            except HTTPException as exc:
                log.warning("Scan incomplete: %s", exc.detail)
            except Exception:
                log.exception("Scan failed")

    @staticmethod
    def _inventory(batch, parent, device, stack):
        records = []
        for entry in batch:
            if entry.name.startswith("."):
                continue
            try:
                validate_name(entry.name)
                info = entry.stat(follow_symlinks=False)
            except (FileNotFoundError, HTTPException):
                continue
            if (info.st_dev != device or getattr(info, "st_flags", 0) & stat.UF_HIDDEN
                    or not (stat.S_ISREG(info.st_mode) or stat.S_ISDIR(info.st_mode))):
                continue
            path = os.path.join(parent, entry.name)
            if stat.S_ISDIR(info.st_mode):
                stack.append(path)
            records.append(_record(path, info))
        return records

    def scan(self):
        """Publish inventory in batches, then enrich new or changed media."""
        with self._scan_lock, self._volume() as root, self._db() as db:
            with self._mutate:
                self._recover(db, root)
                revision = self._tree_revision
                db.execute("CREATE TEMP TABLE unseen(path TEXT PRIMARY KEY,id TEXT) WITHOUT ROWID")
                db.execute("INSERT INTO unseen SELECT path,id FROM items WHERE trash IS NULL")
                db.commit()
            device = os.fstat(root).st_dev
            stack = [""]
            while stack and not self._stop.is_set():
                parent = stack.pop()
                try:
                    with directory(root, parent) as fd, os.scandir(fd) as entries:
                        while not self._stop.is_set():
                            # Cover stat through commit, but release between
                            # batches so moves can proceed during a big scan.
                            with self._mutate, directory(root, parent) as current:
                                if not os.path.samestat(os.fstat(current), os.fstat(fd)):
                                    break
                                batch = list(islice(entries, 256))
                                if not batch:
                                    break
                                records = self._inventory(batch, parent, device, stack)
                                db.executemany(_INDEX, records)
                                db.executemany("DELETE FROM unseen WHERE path=?", ((r[1],) for r in records))
                                db.commit()
                except (FileNotFoundError, NotADirectoryError):
                    continue
            if self._stop.is_set():
                return
            with self._mutate:
                self.check()
                # A subtree may have moved away and back while its parent was
                # being listed. Defer stale-row cleanup until a stable pass.
                if revision == self._tree_revision:
                    db.execute("""DELETE FROM items WHERE trash IS NULL
                                  AND (path,id) IN (SELECT path,id FROM unseen)""")
                    db.commit()
                else:
                    self.request_scan()
            cursor = ""
            while not self._stop.is_set() and not self._requested.is_set():
                rows = db.execute("""SELECT * FROM items WHERE probed=0 AND trash IS NULL
                                     AND id>? ORDER BY id LIMIT 32""", (cursor,)).fetchall()
                if not rows:
                    break
                self._enrich(db, root, rows)
                cursor = rows[-1]["id"]

    def _enrich(self, db, root, rows):
        # Probe without any writer lock. Apply only to the exact file versions
        # observed and commit once per batch, never once per scanned photo.
        updates = []
        for row in rows:
            if self._stop.is_set() or (self._requested.is_set() and self._worker is threading.current_thread()):
                break
            try:
                with _storage_errors():
                    file = self._open(root, row)
            except HTTPException as exc:
                if exc.status_code == 503:
                    raise
                continue
            with file:
                try:
                    meta = media.probe(self.root / row["path"], row["kind"], file=file)
                except Exception:
                    log.warning("No metadata available for %s", row["id"], exc_info=True)
                    meta = {}
            updates.append((meta.get("taken"), meta.get("width"), meta.get("height"), meta.get("duration"),
                            row["id"], row["mtime"], row["size"], row["kind"]))
        db.executemany("""UPDATE items SET taken=coalesce(?,taken),width=?,height=?,duration=?,probed=1
                          WHERE id=? AND mtime=? AND size=? AND kind=?""", updates)
        db.commit()

    def listing(self, view, folder, q, sort, offset, limit):
        conditions = ["trash=id" if view == "trash" else "trash IS NULL"]
        values = []
        if view in ("media", "album"):
            conditions.append("kind IN ('photo','video')")
            if view == "album":
                conditions.append("parent=?")
                values.append(validate_folder(folder))
        elif view in ("photo", "video"):
            conditions.append("kind=?")
            values.append(view)
        elif view == "favorite":
            conditions.append("favorite=1")
        elif view == "folders":
            conditions.extend(["kind='folder'", "parent=?"])
            values.append(validate_folder(folder))
        elif view == "files":
            validate_folder(folder)
            if not q:
                conditions.append("parent=?")
                values.append(folder)
            elif folder:
                conditions.append("instr(path,?)=1")
                values.append(folder + "/")
        if q:
            conditions.append("instr(casefold(name),?)>0")
            values.append(q.casefold())
        where = " AND ".join(conditions)
        order = {"newest": "taken DESC,id DESC", "oldest": "taken ASC,id ASC",
                 "name": "name COLLATE NOCASE,id", "size": "size DESC,id"}[sort]
        if view == "files":
            order = "(kind='folder') DESC," + order
        with self._db() as db:
            db.create_function("casefold", 1, str.casefold, deterministic=True)
            db.execute("BEGIN")
            total = db.execute(f"SELECT count(*) FROM items WHERE {where}", values).fetchone()[0]
            source = "items INDEXED BY timeline" if view == "media" and sort in ("newest", "oldest") else "items"
            rows = db.execute(f"SELECT * FROM {source} WHERE {where} ORDER BY {order} LIMIT ? OFFSET ?",
                              [*values, limit, offset])
            return {"items": [_item(row) for row in rows], "total": total}

    def albums(self, offset, limit, q=""):
        where = "trash IS NULL AND kind IN ('photo','video') AND parent<>''"
        source = f"items INDEXED BY albums WHERE {where}"
        values = []
        if q:
            source += " AND instr(casefold(parent),?)>0"
            values.append(q.casefold())
        with self._db() as db:
            db.create_function("casefold", 1, str.casefold, deterministic=True)
            db.execute("BEGIN")
            total = db.execute(f"SELECT count(DISTINCT parent) FROM {source}", values).fetchone()[0]
            groups = db.execute(f"""SELECT parent,count(*),max(taken) FROM {source}
                                   GROUP BY parent ORDER BY max(taken) DESC,parent LIMIT ? OFFSET ?""",
                                [*values, limit, offset])
            result = []
            for path, count, taken in groups:
                # The album index orders 'photo' before 'video' within each folder.
                cover = db.execute(f"""SELECT * FROM items WHERE {where} AND parent=?
                                      ORDER BY kind,taken DESC,id DESC LIMIT 1""", (path,)).fetchone()
                result.append(dict(path=path, count=count, cover=_item(cover), taken=taken))
            return {"items": result, "total": total}

    def stats(self):
        with self._volume() as root, self._db() as db:
            space = os.fstatvfs(root)
            counts = dict(db.execute("SELECT kind,count(*) FROM items WHERE trash IS NULL GROUP BY kind"))
            return dict(total=space.f_blocks * space.f_frsize, free=space.f_bavail * space.f_frsize,
                        photos=counts.get("photo", 0), videos=counts.get("video", 0),
                        files=counts.get("file", 0),
                        scanning=self._scan_lock.locked() or self._requested.is_set())

    @contextmanager
    def _write(self):
        with self._mutate, self._volume() as root, self._db() as db:
            self._recover(db, root)
            yield db, root

    def mkdir(self, folder, name):
        path = os.path.join(validate_folder(folder), validate_name(name))
        with self._write() as (db, root), directory(root, folder) as fd:
            os.mkdir(name, dir_fd=fd)
            info = os.stat(name, dir_fd=fd, follow_symlinks=False)
            db.execute(_INDEX, _record(path, info))
            return _item(db.execute("SELECT * FROM items WHERE path=? AND trash IS NULL", (path,)).fetchone())

    def favorite(self, item_id, value):
        with self._db() as db:
            db.execute("UPDATE items SET favorite=? WHERE id=? AND trash IS NULL", (value, item_id))
            return _item(_get(db, item_id))

    def relocate(self, item_id, action, name=None):
        with self._write() as (db, root):
            row = _get(db, item_id, trashed=action == "restore")
            src, dst = row["path"], row["path"]
            if action == "trash":
                dst = os.path.join(TRASH, row["id"])
            elif action == "restore":
                src = os.path.join(TRASH, row["id"])
                # Parents may themselves have been moved to the bin since.
                self._ensure_parents(db, root, row["parent"])
            elif action == "move":
                target = validate_folder(name)
                if row["kind"] == "folder":
                    raise HTTPException(400, "请只选择文件")
                if row["parent"] == target:
                    return _item(row)
                if target:
                    folder = db.execute("SELECT inode FROM items WHERE path=? AND kind='folder' AND trash IS NULL",
                                        (target,)).fetchone()
                    with directory(root, target) as fd:
                        if not folder or folder["inode"] != str(os.fstat(fd).st_ino):
                            raise HTTPException(409, "目标文件夹已变更，请重新选择")
                dst = os.path.join(target, row["name"])
            elif action == "rename":
                dst = os.path.join(row["parent"], validate_name(name))
                if src == dst:
                    return _item(row)
            self._move(db, root, row, action, src, dst)
            return _item(_get(db, item_id, trashed=action == "trash"))

    def _ensure_parents(self, db, root, folder):
        parent = ""
        for part in folder.split("/") if folder else ():
            parent = os.path.join(parent, part)
            with directory(root, parent, create=True) as fd:
                db.execute(_INDEX, _record(parent, os.fstat(fd)))

    def _move(self, db, root, row, action, src, dst):
        folder, name = os.path.split(dst)
        stem, ext = os.path.splitext(name)
        with (directory(root, os.path.dirname(src)) as source,
              directory(root, folder, create=action == "trash") as target):
            src_name = os.path.basename(src)
            info = os.stat(src_name, dir_fd=source, follow_symlinks=False)
            folder_source = action != "upload" and row["kind"] == "folder"
            expected_type = stat.S_ISDIR if folder_source else stat.S_ISREG
            if (not expected_type(info.st_mode) or info.st_dev != os.fstat(root).st_dev
                    or str(info.st_ino) != row["inode"]
                    or (not folder_source and info.st_size != row["size"])
                    or (not folder_source and action != "upload" and info.st_mtime_ns != row["mtime"])):
                raise HTTPException(409, "项目已变更，请重新扫描")
            for count in range(10000):
                if count:
                    suffix = f" ({count}){ext}"
                    room = 255 - len(suffix.encode())
                    short = stem.encode()[:max(0, room)].decode(errors="ignore")
                    name = validate_name(short + suffix)
                    dst = os.path.join(folder, name)
                try:
                    os.stat(name, dir_fd=target, follow_symlinks=False)
                except FileNotFoundError:
                    pass
                else:
                    if action in ("upload", "restore", "move"):
                        continue
                    raise HTTPException(409, "同名项目已存在")
                # SQLite and the external disk cannot share a transaction.
                # Commit intent first so an interruption immediately after the
                # atomic rename can be replayed, especially for hidden trash.
                db.execute("INSERT INTO moves VALUES (?,?,?,?,?)",
                           (row["id"], action, src, dst, row["inode"]))
                db.commit()
                try:
                    move(source, src_name, target, name)
                except OSError as exc:
                    if exc.errno != errno.EEXIST:
                        raise
                    db.execute("DELETE FROM moves WHERE id=?", (row["id"],))
                    db.commit()
                    if action in ("upload", "restore", "move"):
                        continue
                    raise
                self._recover(db, root)
                return
            raise HTTPException(409, "同名项目过多，请换一个名称")

    def _recover(self, db, root):
        for job in db.execute("SELECT * FROM moves").fetchall():
            folder, name = os.path.split(job["dst"])
            try:
                with directory(root, folder) as fd:
                    info = os.stat(name, dir_fd=fd, follow_symlinks=False)
            except FileNotFoundError:
                info = None
            if info and str(info.st_ino) == job["inode"] and not stat.S_ISLNK(info.st_mode):
                self._apply_move(db, job, info)
                if job["action"] != "upload":
                    self._tree_revision += 1
            db.execute("DELETE FROM moves WHERE id=?", (job["id"],))
            db.commit()

    @staticmethod
    def _apply_move(db, job, info):
        item_id, action, src, dst = job["id"], job["action"], job["src"], job["dst"]
        # In SQLite's default binary collation, '/' immediately precedes '0'.
        # This indexed range matches a whole subtree, including literal % or _.
        subtree = "trash IS NULL AND (path=:p OR (path>=:p||'/' AND path<:p||'0'))"
        if action == "trash":
            db.execute("UPDATE items SET trash=:id WHERE " + subtree, {"p": src, "id": item_id})
            return
        # Exclusive rename succeeded, so any *live* index entry previously
        # occupying the destination was stale.
        db.execute("DELETE FROM items WHERE " + subtree, {"p": dst})
        if action == "upload":
            db.execute(_INDEX, _record(dst, info, item_id))
            db.execute("UPDATE uploads SET completed_mtime=? WHERE id=?", (info.st_mtime_ns, item_id))
            return
        row = _get(db, item_id, trashed=action == "restore")
        folder, name = os.path.split(dst)
        where = "trash=:id" if action == "restore" else subtree
        db.execute("""UPDATE items SET trash=NULL,
                       path=:dst||substr(path,:start),
                       parent=CASE WHEN id=:id THEN :folder ELSE :dst||substr(parent,:start) END,
                       name=CASE WHEN id=:id THEN :name ELSE name END
                       WHERE """ + where,
                   dict(p=row["path"], id=item_id, dst=dst, start=len(row["path"]) + 1,
                        name=name, folder=folder))
        db.execute(_INDEX, _record(dst, info, item_id))

    @staticmethod
    def _upload(db, upload_id):
        row = db.execute("SELECT * FROM uploads WHERE id=?", (upload_id,)).fetchone()
        if not row:
            raise HTTPException(404, "找不到上传任务")
        return row

    def _completed(self, db, root, row):
        item = db.execute("""SELECT * FROM items WHERE id=? AND trash IS NULL
                             AND inode=? AND size=? AND mtime=? AND parent=?""",
                          (row["id"], row["inode"], row["size"], row["completed_mtime"], row["folder"])).fetchone()
        if item:
            # A Finder edit or removal may not yet be reflected in the index.
            # Never acknowledge a full upload based only on a stale receipt.
            try:
                self._open(root, item).close()
            except (FileNotFoundError, HTTPException):
                return None
        return item

    @staticmethod
    @contextmanager
    def _partial(root, row, *, reading=False):
        with directory(root, STAGING) as fd:
            regular_file(fd, row["id"], int(row["inode"]))
            flags = os.O_RDONLY if reading else os.O_WRONLY | os.O_APPEND
            raw = os.open(row["id"], flags | os.O_NOFOLLOW | os.O_NONBLOCK,
                          dir_fd=fd)
            with os.fdopen(raw, "rb" if reading else "ab") as file:
                info = os.fstat(raw)
                if (str(info.st_ino) != row["inode"] or info.st_nlink != 1
                        or info.st_dev != os.fstat(root).st_dev or not stat.S_ISREG(info.st_mode)):
                    raise HTTPException(409, "临时文件异常")
                yield file, info.st_size

    def begin_upload(self, data):
        validate_folder(data.folder)
        validate_name(data.name)
        with self._write() as (db, root), directory(root, data.folder):
            existing = db.execute("SELECT * FROM uploads WHERE client_key=?", (data.key,)).fetchone()
            if existing:
                if any(existing[k] != getattr(data, k) for k in ("folder", "name", "size", "modified")):
                    raise HTTPException(409, "续传信息与原任务不符")
                if existing["completed_mtime"] is None:
                    try:
                        with self._partial(root, existing) as (_, offset):
                            return {"id": existing["id"], "offset": offset}
                    except FileNotFoundError:
                        pass
                elif self._completed(db, root, existing):
                    return {"id": existing["id"], "offset": data.size}
                db.execute("DELETE FROM uploads WHERE id=?", (existing["id"],))
            space = os.fstatvfs(root)
            if data.size > space.f_bavail * space.f_frsize:
                raise HTTPException(507, "磁盘空间不足")
            upload_id = uuid.uuid4().hex
            with directory(root, STAGING, create=True) as fd:
                raw = os.open(upload_id, os.O_CREAT | os.O_EXCL | os.O_WRONLY, 0o600, dir_fd=fd)
                with os.fdopen(raw, "wb"):
                    inode = str(os.fstat(raw).st_ino)
                db.execute("INSERT INTO uploads VALUES (?,?,?,?,?,?,?,NULL)",
                           (upload_id, data.key, data.folder, data.name, data.size, data.modified, inode))
            return {"id": upload_id, "offset": 0}

    def resume_digests(self, upload_id, start, end):
        """Read at most 64 MiB in 4 MiB blocks without taking the writer lock."""
        if end <= start or end - start > 64 * 1024 * 1024:
            raise HTTPException(400, "校验区间无效")

        def digests(file):
            hashes = []
            file.seek(start)
            while file.tell() < end:
                count = min(4 * 1024 * 1024, end - file.tell())
                part = file.read(count)
                if len(part) != count:
                    raise HTTPException(409, "上传进度已变化")
                hashes.append(hashlib.sha256(part).hexdigest())
            return hashes

        with self._volume() as root, self._db() as db:
            row = self._upload(db, upload_id)
            if row["completed_mtime"] is None:
                with self._partial(root, row, reading=True) as (file, _):
                    return digests(file)
            item = self._completed(db, root, row)
            if not item:
                raise HTTPException(409, "原文件已变化")
            with self._open(root, item) as file:
                return digests(file)

    def append(self, upload_id, offset, chunk):
        with self._write() as (db, root):
            row = self._upload(db, upload_id)
            if row["completed_mtime"] is not None:
                raise HTTPException(409, "上传已完成")
            with self._partial(root, row) as (file, current):
                if offset != current:
                    raise HTTPException(409, "续传位置已变化，请重新获取")
                if current + len(chunk) > row["size"]:
                    raise HTTPException(413, "分块超过声明大小")
                file.write(chunk)
                file.flush()
                os.fsync(file.fileno())
                return {"offset": current + len(chunk)}

    def finish_upload(self, upload_id):
        with self._write() as (db, root):
            row = self._upload(db, upload_id)
            if row["completed_mtime"] is not None:
                completed = self._completed(db, root, row)
                if completed:
                    return _item(completed)
                raise HTTPException(409, "已上传文件发生变化")
            with self._partial(root, row) as (file, offset):
                if offset != row["size"]:
                    raise HTTPException(409, "文件尚未上传完成")
                os.utime(file.fileno(), (row["modified"], row["modified"]))
                os.fsync(file.fileno())
            self._move(db, root, row, "upload", os.path.join(STAGING, row["id"]),
                       os.path.join(row["folder"], row["name"]))
            item = _get(db, upload_id)
        if not item["probed"]:
            with self._volume() as root, self._db() as db:
                self._enrich(db, root, [item])
                item = _get(db, upload_id)
        return _item(item)

    def cancel_upload(self, upload_id):
        with self._write() as (db, root):
            row = self._upload(db, upload_id)
            if row["completed_mtime"] is None:
                try:
                    with directory(root, STAGING) as fd:
                        regular_file(fd, row["id"], int(row["inode"]))
                        os.unlink(row["id"], dir_fd=fd)
                except FileNotFoundError:
                    pass
                db.execute("DELETE FROM uploads WHERE id=?", (upload_id,))
            return {"ok": True}


class FolderRequest(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    folder: str = Field(default="", max_length=4096)
    name: str = Field(min_length=1, max_length=255)


class UploadRequest(FolderRequest):
    size: int = Field(ge=0, le=2**63 - 1)
    modified: float = Field(ge=-9223372036, le=9223372036)
    key: str = Field(pattern=r"^[ -~]{1,128}$")


class ItemChange(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    folder: str | None = Field(default=None, max_length=4096)
    favorite: bool | None = None
    name: str | None = Field(default=None, min_length=1, max_length=255)


router = APIRouter(prefix="/api")


@router.get("/items")
def items(request: Request,
          view: Literal["media", "album", "photo", "video", "favorite", "files", "folders", "trash"] = "media",
          folder: str = Query("", max_length=4096), q: str = Query("", max_length=255),
          sort: Literal["newest", "oldest", "name", "size"] = "newest",
          offset: int = Query(0, ge=0, le=2**63 - 1), limit: int = Query(80, ge=1, le=500)):
    return request.app.state.library.listing(view, folder, q, sort, offset, limit)


@router.get("/albums")
def albums(request: Request, offset: int = Query(0, ge=0, le=2**63 - 1),
           limit: int = Query(80, ge=1, le=500), q: str = Query("", max_length=255)):
    return request.app.state.library.albums(offset, limit, q)


@router.get("/stats")
def stats(request: Request):
    return request.app.state.library.stats()


@router.post("/scan")
def scan(request: Request):
    request.app.state.library.request_scan()
    return {"scanning": True}


@router.post("/folders")
def mkdir(request: Request, data: FolderRequest):
    return request.app.state.library.mkdir(data.folder, data.name)


@router.patch("/items/{id}")
def update(request: Request, id: str, data: ItemChange):
    if sum(field is not None for field in (data.favorite, data.name, data.folder)) != 1:
        raise HTTPException(400, "每次仅支持更改名称、文件夹或收藏状态中的一项")
    if data.folder is not None:
        return request.app.state.library.relocate(id, "move", data.folder)
    if data.name is not None:
        return request.app.state.library.relocate(id, "rename", data.name)
    return request.app.state.library.favorite(id, data.favorite)


@router.delete("/items/{id}")
def trash(request: Request, id: str):
    return request.app.state.library.relocate(id, "trash")


@router.post("/items/{id}/restore")
def restore(request: Request, id: str):
    return request.app.state.library.relocate(id, "restore")


@router.post("/uploads")
def begin(request: Request, data: UploadRequest):
    return request.app.state.library.begin_upload(data)


@router.get("/uploads/{id}/digests")
def digests(request: Request, id: str, start: int = Query(ge=0, le=2**63-1),
            end: int = Query(gt=0, le=2**63-1)):
    return request.app.state.library.resume_digests(id, start, end)


@router.put("/uploads/{id}")
async def append(request: Request, id: str, offset: int = Query(ge=0, le=2**63 - 1)):
    if request.headers.get("content-type", "").split(";")[0].strip().lower() != "application/octet-stream":
        raise HTTPException(415, "分块格式应为 application/octet-stream")
    chunk = bytearray()
    async for part in request.stream():
        if len(chunk) + len(part) > MAX_CHUNK:
            raise HTTPException(413, "每个分块不能超过 8 MiB")
        chunk.extend(part)
    return await run_in_threadpool(request.app.state.library.append, id, offset, chunk)


@router.post("/uploads/{id}/finish")
def finish(request: Request, id: str):
    return request.app.state.library.finish_upload(id)


@router.delete("/uploads/{id}")
def cancel(request: Request, id: str):
    return request.app.state.library.cancel_upload(id)
