"""Read-only discovery and test dispatcher for the existing monorepo (Python 3.10+)."""
import argparse
import json
import os
from pathlib import Path
import shlex
import subprocess
import sys
import tempfile

ROOT = Path(__file__).resolve().parents[1]
REGISTRY = Path(__file__).with_name("projects.json")
SKIP = {".git", "node_modules", "__pycache__", ".venv", ".venv-test", "dist", "build", ".pytest_cache"}
MEDIA = {".png", ".jpg", ".jpeg", ".webp", ".gif", ".svg", ".avif", ".mp3", ".wav", ".ogg", ".m4a", ".mp4", ".webm", ".glb", ".gltf", ".woff", ".woff2"}

def emit(value):
    print(json.dumps(value, ensure_ascii=False, indent=2))

def registry():
    return json.loads(REGISTRY.read_text(encoding="utf-8"))

def walk_files(base, exclude=()):
    for folder, dirs, files in os.walk(base, followlinks=False):
        dirs[:] = sorted(d for d in dirs if d not in SKIP and d not in exclude and not d.startswith(".")
                         and not (Path(folder) / d).is_symlink())
        for name in sorted(files):
            path = Path(folder) / name
            if not path.is_symlink() and not name.startswith("."):
                yield path

def inspect_project(name, project, limit):
    base = ROOT / name
    if not base.is_dir():
        raise ValueError(f"项目未检出: {name}")
    sample = []
    count = 0
    for path in walk_files(base, {"assets", "data", "voice", "audio", "art", "fonts", "vendor"}):
        if path.suffix.lower() in MEDIA:
            continue
        count += 1
        if len(sample) < limit:
            sample.append(str(path.relative_to(ROOT)))
    return {"project": name, **project, "entry_present": (base / project["entry"]).is_file(),
            "key_files_present": {p: (base / p).exists() for p in project["key_files"]},
            "source_sample": sample, "source_file_count": count, "truncated": count > len(sample)}

def assets(name, kind, limit):
    base = ROOT / name
    if not base.is_dir():
        raise ValueError(f"项目未检出: {name}")
    groups = {"image": {".png", ".jpg", ".jpeg", ".webp", ".gif", ".svg", ".avif"},
              "audio": {".mp3", ".wav", ".ogg", ".m4a"}, "video": {".mp4", ".webm"},
              "model": {".glb", ".gltf"}, "font": {".woff", ".woff2"}}
    items, count = [], 0
    permitted = MEDIA if kind == "all" else groups[kind]
    for path in walk_files(base):
        suffix = path.suffix.lower()
        if suffix not in permitted:
            continue
        count += 1
        if len(items) < limit:
            items.append({"path": str(path.relative_to(ROOT)), "bytes": path.stat().st_size,
                          "type": next(k for k, v in groups.items() if suffix in v)})
    return {"project": name, "total": count, "truncated": count > len(items), "items": items}

def run_suite(project, suite, command, verbose):
    print(f"== {project}/{suite}: {shlex.join(command)}", flush=True)
    with tempfile.TemporaryFile() as log:
        try:
            result = subprocess.run(command, cwd=ROOT / project,
                                    stdout=None if verbose else log,
                                    stderr=None if verbose else subprocess.STDOUT,
                                    check=False)
        except OSError as e:
            print(f"ERROR: {e}", file=sys.stderr)
            return 1
        if not verbose:
            log.seek(0, os.SEEK_END)
            size = log.tell()
            # Save context budget while retaining the final failure/summary output.
            tail_bytes = 24000 if result.returncode else 2500
            log.seek(max(0, size - tail_bytes))
            if size > tail_bytes:
                print(f"… output truncated ({size} bytes); rerun with --verbose for full output")
            print(log.read().decode("utf-8", errors="replace").rstrip())
        print(f"{'PASS' if result.returncode == 0 else 'FAIL'} {project}/{suite} (exit {result.returncode})")
        return result.returncode or 0

def changed():
    result = subprocess.run(["git", "status", "--porcelain=v1", "-z", "--untracked-files=all"],
                            cwd=ROOT, capture_output=True, check=True)
    chunks = result.stdout.decode("utf-8", errors="surrogateescape").split("\0")
    known, rows, i = registry(), [], 0
    while i < len(chunks) and chunks[i]:
        item = chunks[i]
        status, path = item[:2], item[3:]
        record = {"status": status, "path": path}
        i += 1
        if "R" in status or "C" in status:
            record["from"] = chunks[i]
            i += 1
        record["project"] = path.split("/", 1)[0] if path.split("/", 1)[0] in known else "shared"
        rows.append(record)
    impacted = {r["project"] for r in rows}
    impacted.update(r["from"].split("/", 1)[0] if r["from"].split("/", 1)[0] in known else "shared"
                    for r in rows if "from" in r)
    return {"count": len(rows), "projects": sorted(impacted), "files": rows[:100],
            "truncated": len(rows) > 100}

def positive(value):
    n = int(value)
    if not 1 <= n <= 1000:
        raise argparse.ArgumentTypeError("limit must be in 1..1000")
    return n

def main(argv=None):
    projects = registry()
    parser = argparse.ArgumentParser(description=__doc__)
    sub = parser.add_subparsers(dest="command", required=True)
    sub.add_parser("list")
    sub.add_parser("changed")
    for cmd in ("inspect", "assets"):
        p = sub.add_parser(cmd)
        p.add_argument("project", choices=projects)
        p.add_argument("--limit", type=positive, default=30)
        if cmd == "assets":
            p.add_argument("--type", choices=("all", "image", "audio", "video", "model", "font"), default="all")
    test = sub.add_parser("test")
    test.add_argument("project", choices=projects)
    mode = test.add_mutually_exclusive_group()
    mode.add_argument("--suite", action="append", help="可以重复指定多个测试")
    mode.add_argument("--full", action="store_true")
    test.add_argument("--verbose", action="store_true")
    test.add_argument("--list", action="store_true", dest="list_suites")
    a = parser.parse_args(argv)
    if a.command == "list":
        emit([{"project": k, "name": v["name"], "suggested_model": v["model"],
               "available": (ROOT / k).is_dir(), "suites": list(v["suites"])} for k, v in projects.items()])
    elif a.command == "inspect":
        emit(inspect_project(a.project, projects[a.project], a.limit))
    elif a.command == "assets":
        emit(assets(a.project, a.type, a.limit))
    elif a.command == "changed":
        emit(changed())
    else:
        project = projects[a.project]
        if a.list_suites:
            emit({"project": a.project, "suites": project["suites"], "quick": project["quick"], "full": project["full"], "notes": project["notes"]})
            return 0
        names = a.suite or project["full" if a.full else "quick"]
        unknown = set(names) - set(project["suites"])
        if unknown:
            parser.error(f"unknown suite(s): {', '.join(sorted(unknown))}; use --list")
        if not names:
            print("未登记自动测试。需要按项目说明进行手动验收。", file=sys.stderr)
            return 2
        if not (ROOT / a.project).is_dir():
            parser.error(f"project not checked out: {a.project}")
        print(project["notes"])
        failures = [name for name in names if run_suite(a.project, name, project["suites"][name], a.verbose)]
        print(f"合计 {len(names)} 项测试命令；失败 {len(failures)}" + (f": {', '.join(failures)}" if failures else ""))
        return int(bool(failures))
    return 0

if __name__ == "__main__":
    try:
        sys.exit(main())
    except (ValueError, OSError, subprocess.CalledProcessError) as e:
        print(f"ERROR: {e}", file=sys.stderr)
        sys.exit(1)
