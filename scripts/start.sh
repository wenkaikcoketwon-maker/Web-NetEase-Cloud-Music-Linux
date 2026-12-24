#!/usr/bin/env bash
set -euo pipefail
BASE="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
source "$BASE/scripts/env.sh"

RUN_DIR="$BASE/data/run"
mkdir -p "$RUN_DIR"

if [ -f "$RUN_DIR/furigana.pid" ] && kill -0 "$(cat "$RUN_DIR/furigana.pid")" 2>/dev/null; then
  echo "furigana-api already running (PID $(cat "$RUN_DIR/furigana.pid"))"
else
  nohup "$BASE/services/furigana-api/.venv/bin/python" "$BASE/services/furigana-api/app.py" \
    > "$RUN_DIR/furigana.log" 2>&1 &
  echo $! > "$RUN_DIR/furigana.pid"
  echo "Started furigana-api (PID $!)"
fi

if [ -f "$RUN_DIR/gateway.pid" ] && kill -0 "$(cat "$RUN_DIR/gateway.pid")" 2>/dev/null; then
  echo "gateway already running (PID $(cat "$RUN_DIR/gateway.pid"))"
else
  nohup node "$BASE/services/gateway/index.mjs" > "$RUN_DIR/gateway.log" 2>&1 &
  echo $! > "$RUN_DIR/gateway.pid"
  echo "Started gateway (PID $!)"
fi

echo "WebNCM URL: http://127.0.0.1:4321"
