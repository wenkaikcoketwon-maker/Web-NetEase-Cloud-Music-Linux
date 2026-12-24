#!/usr/bin/env bash
set -euo pipefail

BASE="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
WITH_SYSTEMD=0

for arg in "$@"; do
  case "$arg" in
    --systemd)
      WITH_SYSTEMD=1
      ;;
    -h|--help)
      echo "Usage: ./scripts/setup.sh [--systemd]"
      echo "  --systemd  Install and start user systemd services after setup."
      exit 0
      ;;
    *)
      echo "Unknown option: $arg" >&2
      exit 1
      ;;
  esac
done

if [ -f "$BASE/scripts/env.sh" ]; then
  # shellcheck disable=SC1091
  source "$BASE/scripts/env.sh"
fi

if ! command -v node >/dev/null 2>&1 || ! command -v npm >/dev/null 2>&1; then
  echo "Error: Node.js (>= 20) and npm are required." >&2
  exit 1
fi

NODE_MAJOR="$(node -p "process.versions.node.split('.')[0]")"
if [ "$NODE_MAJOR" -lt 20 ]; then
  echo "Error: Node.js >= 20 is required (found $(node -v))." >&2
  exit 1
fi

if ! command -v python3 >/dev/null 2>&1; then
  echo "Error: python3 (>= 3.10) is required." >&2
  exit 1
fi

PY_OK="$(python3 -c 'import sys; print(1 if sys.version_info >= (3, 10) else 0)')"
if [ "$PY_OK" != "1" ]; then
  echo "Error: Python >= 3.10 is required (found $(python3 --version))." >&2
  exit 1
fi

echo "==> [1/5] Installing frontend dependencies & building dist..."
cd "$BASE/frontend"
if [ -f package-lock.json ]; then
  npm ci
else
  npm install
fi
npm run build

echo "==> [2/5] Installing gateway runtime dependencies..."
cd "$BASE/services/gateway"
if [ -f package-lock.json ]; then
  npm ci --omit=dev
else
  npm install --omit=dev
fi

echo "==> [3/5] Setting up Japanese furigana Python environment..."
cd "$BASE/services/furigana-api"
if command -v uv >/dev/null 2>&1; then
  if [ ! -d .venv ]; then
    uv venv .venv
  fi
  uv pip install --python .venv/bin/python -r requirements.txt
else
  if [ ! -d .venv ]; then
    python3 -m venv .venv
  fi
  .venv/bin/python -m pip install --upgrade pip
  .venv/bin/pip install -r requirements.txt
fi

echo "==> [4/5] Initializing local data directory..."
mkdir -p "$BASE/data/backgrounds" "$BASE/data/plugin-configs"
if [ ! -f "$BASE/data/furigana-overrides.json" ] && [ -f "$BASE/data/furigana-overrides.example.json" ]; then
  cp "$BASE/data/furigana-overrides.example.json" "$BASE/data/furigana-overrides.json"
  echo "Created data/furigana-overrides.json from example."
fi

echo "==> [5/5] Setup complete!"
if [ "$WITH_SYSTEMD" -eq 1 ]; then
  bash "$BASE/scripts/install-systemd.sh"
else
  echo "Next steps:"
  echo "  Start services:  ./scripts/start.sh"
  echo "  Or via systemd:  ./scripts/install-systemd.sh"
  echo "  Dev mode (HMR):  ./scripts/dev.sh"
fi
