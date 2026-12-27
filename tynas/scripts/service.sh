#!/bin/bash
set -euo pipefail
umask 077
cd "$(dirname "$0")/.."
# Keep diagnostics and uninstall available even if the virtualenv broke.
if [[ -x .venv/bin/python ]]; then
    exec .venv/bin/python scripts/service.py "$@"
fi
exec python3 scripts/service.py "$@"
