"""Run from the tynas directory with python -m server."""
import argparse
import fcntl
import getpass
import os
from pathlib import Path

from .config import DEFAULT_STATE, Config


def password():
    first = getpass.getpass("家庭密码（至少 12 个字符）: ")
    if first != getpass.getpass("确认密码: "):
        raise ValueError("两次密码不一致")
    return first


def main():
    os.umask(0o077)
    parser = argparse.ArgumentParser(description="TyNAS 家庭存储")
    parser.add_argument("--state", type=Path, default=DEFAULT_STATE, help="内置 SSD 上的独立配置目录")
    sub = parser.add_subparsers(dest="command", required=True)
    init = sub.add_parser("init")
    init.add_argument("root", type=Path, help="已挂载硬盘内的资料目录")
    sub.add_parser("passwd")
    serve = sub.add_parser("serve")
    serve.add_argument("--host", default="127.0.0.1")
    serve.add_argument("--port", type=int, default=8787)
    serve.add_argument("--cert", type=Path)
    serve.add_argument("--key", type=Path)
    args = parser.parse_args()
    if args.command == "init":
        cfg = Config.initialize(args.state, args.root, password())
        print(f"已绑定 {cfg.root}。运行 python -m server serve 启动。")
        return
    cfg = Config.load(args.state)
    with (cfg.state / "server.lock").open("a") as lock:
        try:
            fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except BlockingIOError:
            raise ValueError("请先停止正在运行的 TyNAS 服务") from None
        if args.command == "passwd":
            cfg.set_password(password())
            print("密码已更新，请重新启动服务")
            return
        if bool(args.cert) != bool(args.key):
            raise ValueError("请同时提供 --cert 和 --key")
        if args.host not in ("127.0.0.1", "::1", "localhost") and not args.cert:
            raise ValueError("非回环地址需要 HTTPS。请提供 --cert 和 --key 或使用 Tailscale Serve。")
        import uvicorn
        from .app import create_app
        uvicorn.run(create_app(cfg), host=args.host, port=args.port, access_log=False,
                    ssl_certfile=args.cert, ssl_keyfile=args.key, forwarded_allow_ips="127.0.0.1,::1")


if __name__ == "__main__":
    try:
        main()
    except (ValueError, OSError) as exc:
        raise SystemExit(f"TyNAS: {exc}") from None
