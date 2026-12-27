"""Manage a single per-user macOS LaunchAgent without privileged commands."""

import argparse
import os
from pathlib import Path
import plistlib
import shutil
import ssl
import subprocess
import sys
import time

PROJECT = Path(__file__).resolve().parents[1]
PYTHON = PROJECT / ".venv/bin/python"  # Resolving this symlink would bypass the venv.
STATE = Path.home() / "Library/Application Support/TyNAS"
LOG = STATE / "server.log"
LABEL = "local.tynas.server"
PLIST = Path.home() / "Library/LaunchAgents" / (LABEL + ".plist")
DOMAIN = f"gui/{os.getuid()}"
TARGET = f"{DOMAIN}/{LABEL}"
BREW = shutil.which("brew")
PATH = ":".join(dict.fromkeys([
    *([str(Path(BREW).parent)] if BREW else []),
    "/opt/homebrew/bin", "/usr/local/bin", "/usr/bin", "/bin", "/usr/sbin", "/sbin",
]))


def check_root(path):
    supplied = Path(path).expanduser().absolute()
    root = supplied.resolve(strict=True)
    if not root.is_dir():
        raise ValueError("资料路径必须是已存在的目录")
    volumes = Path("/Volumes")
    if volumes in supplied.parents or volumes in root.parents or root == volumes:
        mount = Path(*root.parts[:3])
        if volumes not in mount.parents or not mount.is_mount():
            raise ValueError("外接卷未挂载，已停止。请在访达中确认实际挂载位置。")
    return root


def check_volume():
    sys.path.insert(0, str(PROJECT))
    from fastapi import HTTPException
    from server.config import Config

    cfg = Config.load(STATE)
    root = check_root(cfg.root)
    try:
        cfg.check()
    except HTTPException as error:
        raise ValueError(error.detail) from None
    print(f"已绑定 {root}，可用 {shutil.disk_usage(root).free / 2**30:.1f} GiB")


def definition(args):
    if not 1 <= args.port <= 65535:
        raise ValueError("端口应为 1 到 65535")
    if bool(args.cert) != bool(args.key):
        raise ValueError("请同时提供 --cert 和 --key")
    if args.host not in ("127.0.0.1", "::1", "localhost") and not args.cert:
        raise ValueError("非回环地址需要 HTTPS，请同时提供 --cert 和 --key")
    command = [str(PYTHON), "-m", "server", "serve", "--host", args.host, "--port", str(args.port)]
    if args.cert:
        cert = args.cert.expanduser().absolute()
        key = args.key.expanduser().absolute()

        def reject_password():
            raise ValueError("自动启动需要无需交互解锁的私钥")

        ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER).load_cert_chain(cert, key, password=reject_password)
        command.extend(["--cert", str(cert), "--key", str(key)])
    return {
        "Label": LABEL, "ProgramArguments": command, "WorkingDirectory": str(PROJECT),
        "EnvironmentVariables": {"PATH": PATH, "PYTHONUNBUFFERED": "1"},
        "RunAtLoad": True, "KeepAlive": {"SuccessfulExit": False}, "ThrottleInterval": 30,
        "StandardOutPath": str(LOG), "StandardErrorPath": str(LOG), "Umask": 0o077,
    }


def launchctl(*args, **options):
    return subprocess.run(["/bin/launchctl", *args], text=True, **options)


def status():
    result = launchctl("print", TARGET, capture_output=True)
    if result.returncode:
        print("服务未加载" if PLIST.exists() else "未安装登录启动项")
        return
    fields = ("state =", "pid =", "last exit code =")
    print("\n".join(line.strip() for line in result.stdout.splitlines() if line.strip().startswith(fields)))


def stop():
    if launchctl("print", TARGET, capture_output=True).returncode:
        return
    launchctl("bootout", TARGET, check=True)
    for _ in range(100):
        if launchctl("print", TARGET, capture_output=True).returncode:
            return
        time.sleep(0.1)
    raise ValueError("服务仍在停止，请稍后再试")


def start():
    if launchctl("print", TARGET, capture_output=True).returncode:
        launchctl("bootstrap", DOMAIN, str(PLIST), check=True)
    else:
        launchctl("kickstart", TARGET, check=True)


def doctor():
    print(f"应用目录 {PROJECT}\n配置目录 {STATE}\n日志 {LOG}")
    errors = []
    if not os.access(PYTHON, os.X_OK) or sys.version_info < (3, 12):
        errors.append("请先运行 ./scripts/setup.sh")
    print(f"Python {sys.version.split()[0]}  {sys.executable}")
    for name in ("ffmpeg", "ffprobe"):
        binary = shutil.which(name, path=PATH)
        if binary:
            print(name, binary)
        else:
            errors.append(f"未找到 {name}，请安装 Homebrew ffmpeg")
    try:
        check_volume()
    except (ImportError, OSError, ValueError, TypeError) as exc:
        errors.append(f"资料卷检查失败，{exc}")
    if sys.platform == "darwin":
        status()
    if errors:
        raise ValueError("\n".join(errors))


def main():
    parser = argparse.ArgumentParser(description="TyNAS 登录启动项管理")
    actions = parser.add_subparsers(dest="action", required=True)
    for name in ("install", "plist"):
        options = actions.add_parser(name)
        options.add_argument("--host", default="127.0.0.1")
        options.add_argument("--port", type=int, default=8787)
        options.add_argument("--cert", type=Path)
        options.add_argument("--key", type=Path)
    for name in ("start", "stop", "restart", "status", "logs", "doctor", "uninstall"):
        actions.add_parser(name)
    actions.add_parser("check-root").add_argument("path")
    args = parser.parse_args()
    action = args.action
    if action == "check-root":
        check_root(args.path)
        return
    if action == "plist":
        sys.stdout.buffer.write(plistlib.dumps(definition(args)))
        return
    if action == "doctor":
        return doctor()
    if action == "logs":
        subprocess.run(["/usr/bin/tail", "-n", "80", str(LOG)], check=True)
        return
    if sys.platform != "darwin" or os.geteuid() == 0:
        raise ValueError("请在 macOS 登录用户的终端执行，无需 sudo")
    if action == "status":
        return status()
    if action == "install":
        data = plistlib.dumps(definition(args))
        doctor()
        PLIST.parent.mkdir(parents=True, exist_ok=True)
        if PLIST.exists() or PLIST.is_symlink():
            raise ValueError("启动项已存在。请使用 restart，修改参数须先 uninstall。")
        with PLIST.open("xb") as output:
            output.write(data)
        start()
        return
    if PLIST.is_symlink() or not PLIST.is_file():
        raise ValueError("未找到 TyNAS 启动项，请先执行 install")
    with PLIST.open("rb") as source:
        installed = plistlib.load(source)
    if installed.get("Label") != LABEL or installed.get("ProgramArguments", [])[1:4] != ["-m", "server", "serve"]:
        raise ValueError("启动项内容与 TyNAS 不符，请人工检查")
    if action in ("stop", "restart", "uninstall"):
        stop()
    if action in ("start", "restart"):
        start()
    if action == "uninstall":
        PLIST.unlink()


if __name__ == "__main__":
    os.umask(0o077)
    try:
        main()
    except (OSError, ValueError, subprocess.CalledProcessError, plistlib.InvalidFileException) as error:
        raise SystemExit(f"TyNAS: {error}") from None
