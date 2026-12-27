"""Keep secrets and cache on the SSD. Never recreate a missing volume on startup."""
import hashlib
import hmac
import json
import os
import secrets
import tempfile
from dataclasses import dataclass
from pathlib import Path

from fastapi import HTTPException

DEFAULT_STATE = Path.home() / "Library" / "Application Support" / "TyNAS"
MARKER = ".tynas-volume"


def derive(password: str, salt: str) -> str:
    return hashlib.scrypt(password.encode(), salt=bytes.fromhex(salt),
                          n=2**15, r=8, p=2, maxmem=64 << 20).hex()


@dataclass(frozen=True)
class Config:
    state: Path
    root: Path
    volume: str
    salt: str
    digest: str

    @classmethod
    def load(cls, state: Path):
        state = state.expanduser().resolve()
        data = json.loads((state / "config.json").read_text())
        return cls(state, Path(data.pop("root")), **data)

    @classmethod
    def initialize(cls, state: Path, root: Path, password: str):
        state = state.expanduser().resolve()
        root = root.expanduser().resolve(strict=True)
        if (not root.is_dir() or root in (Path("/"), Path.home(), Path("/Volumes"))
                or root == state or root in state.parents or state in root.parents
                or Path(__file__).is_relative_to(root)):
            raise ValueError("请指定已存在的独立资料目录，避免与程序、用户主目录或配置目录重叠")
        if (state / "config.json").exists():
            raise ValueError("已有配置，请使用 passwd 修改密码")
        state.mkdir(mode=0o700, parents=True, exist_ok=True)
        if state.stat().st_mode & 0o077:
            raise ValueError("配置目录应仅本人可访问，请设置为 700")
        marker = root / MARKER
        if marker.is_symlink():
            raise ValueError("卷标识不能是符号链接")
        if not marker.exists():
            with marker.open("x") as fh:
                fh.write(secrets.token_hex(32))
        volume = marker.read_text().strip()
        if len(volume) != 64 or not all(c in "0123456789abcdef" for c in volume):
            raise ValueError("卷标识格式错误")
        return cls(state, root, volume, "", "").set_password(password)

    def set_password(self, password: str):
        if not 12 <= len(password) <= 256:
            raise ValueError("密码长度须为 12 至 256 个字符")
        salt = secrets.token_hex(16)
        data = dict(root=str(self.root), volume=self.volume, salt=salt, digest=derive(password, salt))
        with tempfile.NamedTemporaryFile("w", dir=self.state, delete=False) as f:
            json.dump(data, f)
            f.flush()
            os.fsync(f.fileno())
        os.replace(f.name, self.state / "config.json")
        return Config.load(self.state)

    def verify(self, password: str) -> bool:
        return hmac.compare_digest(derive(password, self.salt), self.digest)

    def check(self):
        try:
            marker = self.root / MARKER
            if (self.root.resolve(strict=True) == self.root and not marker.is_symlink()
                    and marker.is_file() and marker.stat().st_size <= 66
                    and marker.read_bytes().strip() == self.volume.encode()):
                return
        except (OSError, RuntimeError):
            pass
        raise HTTPException(503, "存储卷离线或标识不符，请检查硬盘盒连接和挂载位置")
