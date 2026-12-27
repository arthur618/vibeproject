#!/bin/bash
# macOS ships Bash 3.2. Run as the same user who will own the LaunchAgent.
set -euo pipefail
umask 077
cd "$(dirname "$0")/.."

if [[ $# -gt 1 || ${1:-} == --help ]]; then
    echo '用法: ./scripts/setup.sh [已挂载卷内的资料目录]'
    exit 0
fi
if [[ $(uname -s) != Darwin || $EUID -eq 0 ]]; then
    echo '请在 macOS 上以普通用户执行。' >&2
    exit 1
fi
if ! command -v brew >/dev/null; then
    echo '请先安装 Homebrew，并按其提示配置终端 PATH。' >&2
    exit 1
fi
prefix=$(brew --prefix)
python=""
for candidate in "$prefix/opt/python@3.12/bin/python3.12" "$prefix/bin/python3" \
    "$prefix"/opt/python@3.*/bin/python3.[0-9][0-9]; do
    if [[ -x $candidate ]] && "$candidate" -c 'import sys; sys.exit(sys.version_info < (3,12))'; then
        python=$candidate
        break
    fi
done
if [[ -z $python || ! -x $prefix/bin/ffmpeg || ! -x $prefix/bin/ffprobe ]]; then
    echo '请先运行 brew install python@3.12 ffmpeg' >&2
    exit 1
fi
if [[ $# -eq 1 ]]; then
    # Check the mount before init can create a volume marker.
    "$python" scripts/service.py check-root "$1"
fi
if [[ ! -d .venv ]]; then
    "$python" -m venv .venv
fi
.venv/bin/python -c 'import sys; sys.exit(0 if sys.prefix != sys.base_prefix and sys.version_info >= (3,12) else "请检查 .venv，须使用 Python 3.12 或更新版本")'
.venv/bin/python -m pip install -r requirements.txt
.venv/bin/python -m pip check
if [[ $# -eq 1 ]]; then
    "$python" scripts/service.py check-root "$1"
    .venv/bin/python -m server init "$1"
fi
