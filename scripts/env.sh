#!/usr/bin/env bash
# 统一加载用户态 Node (fnm) 与 uv 环境
export PATH="$HOME/.local/share/fnm:$HOME/.local/bin:$PATH"
if command -v fnm >/dev/null 2>&1; then
  eval "$(fnm env --shell bash)"
fi
