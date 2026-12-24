#!/usr/bin/env bash
set -euo pipefail

BASE="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
if [ -f "$BASE/scripts/env.sh" ]; then
  # shellcheck disable=SC1091
  source "$BASE/scripts/env.sh"
fi

PIDS=()
cleanup() {
  echo ""
  echo "Shutting down WebNCM dev services..."
  for pid in "${PIDS[@]:-}"; do
    if [ -n "$pid" ] && kill -0 "$pid" 2>/dev/null; then
      kill "$pid" 2>/dev/null || true
    fi
  done
  wait 2>/dev/null || true
}
trap cleanup INT TERM EXIT

PY_BIN="$BASE/services/furigana-api/.venv/bin/python"
if [ ! -x "$PY_BIN" ]; then
  echo "Error: $PY_BIN not found. Run ./scripts/setup.sh first." >&2
  exit 1
fi

echo "Starting furigana-api on http://127.0.0.1:4322 ..."
(cd "$BASE/services/furigana-api" && WEBNCM_DATA_DIR="$BASE/data" exec "$PY_BIN" app.py) &
PIDS+=($!)

echo "Starting gateway on http://127.0.0.1:4321 ..."
(cd "$BASE/services/gateway" && WEBNCM_DATA_DIR="$BASE/data" exec node index.mjs) &
PIDS+=($!)

echo "Starting frontend Vite HMR server on http://127.0.0.1:5173 ..."
(cd "$BASE/frontend" && exec npm run dev) &
PIDS+=($!)

echo "WebNCM Dev ready: http://127.0.0.1:5173 (press Ctrl+C to stop)"
wait
