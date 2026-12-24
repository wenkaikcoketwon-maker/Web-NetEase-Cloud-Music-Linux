#!/usr/bin/env bash
set -euo pipefail
BASE="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
source "$BASE/scripts/env.sh"

NODE_BIN="$(readlink -f "$(command -v node)")"
PY_BIN="$BASE/services/furigana-api/.venv/bin/python"
SYSTEMD_DIR="$HOME/.config/systemd/user"
mkdir -p "$SYSTEMD_DIR"

cat > "$SYSTEMD_DIR/webncm-furigana.service" <<EOF
[Unit]
Description=WebNCM Japanese Furigana API (fugashi + SQLite cache)
After=network.target

[Service]
Type=simple
WorkingDirectory=$BASE/services/furigana-api
Environment=FURIGANA_HOST=127.0.0.1
Environment=FURIGANA_PORT=4322
Environment=WEBNCM_DATA_DIR=$BASE/data
ExecStart="$PY_BIN" "$BASE/services/furigana-api/app.py"
Restart=on-failure
RestartSec=3

[Install]
WantedBy=default.target
EOF

cat > "$SYSTEMD_DIR/webncm-gateway.service" <<EOF
[Unit]
Description=WebNCM Unified Gateway (NCM API + Plugins + Frontend)
After=network.target webncm-furigana.service
Wants=webncm-furigana.service

[Service]
Type=simple
WorkingDirectory=$BASE/services/gateway
Environment=GATEWAY_HOST=127.0.0.1
Environment=GATEWAY_PORT=4321
Environment=NCM_API_HOST=127.0.0.1
Environment=NCM_API_PORT=30488
Environment=FURIGANA_URL=http://127.0.0.1:4322
ExecStart="$NODE_BIN" "$BASE/services/gateway/index.mjs"
Restart=on-failure
RestartSec=3

[Install]
WantedBy=default.target
EOF

systemctl --user daemon-reload
systemctl --user enable --now webncm-furigana.service webncm-gateway.service
systemctl --user --no-pager status webncm-furigana.service webncm-gateway.service
