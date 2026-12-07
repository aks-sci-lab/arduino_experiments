#!/bin/bash
# MCP 가상 학생 — 서버 켜기: 교사·가짜 저장소·팀 폰(harness) + 팀마다 Playwright MCP 서버
#   bash tools/virtual-class/mcp/start.sh <작업 폴더> [팀 글자들, 기본 AB]
# 필요한 것: Node 20+, playwright(+ Chromium), 작업 폴더에 @playwright/mcp (없으면 받음)
set -e
HERE=$(cd "$(dirname "$0")" && pwd); WORK=$(mkdir -p "${1:-vc-mcp}" && cd "${1:-vc-mcp}" && pwd); TEAMS=${2:-AB}
MCPV=${MCP_VERSION:-0.0.86}
[ -f "$WORK/mcp/node_modules/@playwright/mcp/cli.js" ] || (mkdir -p "$WORK/mcp" && cd "$WORK/mcp" && npm init -y >/dev/null && npm i "@playwright/mcp@$MCPV" >/dev/null)
nohup node "$HERE/harness.cjs" "$WORK" "$TEAMS" > "$WORK/harness.log" 2>&1 &
until grep -q '^ready' "$WORK/harness.log" 2>/dev/null; do sleep 1; grep -q 'Error' "$WORK/harness.log" && { cat "$WORK/harness.log"; exit 1; }; done
i=0; for k in $(echo "$TEAMS" | grep -o .); do
  mkdir -p "$WORK/out-$k"
  echo "{\"mcpServers\":{\"phone\":{\"type\":\"http\",\"url\":\"http://127.0.0.1:$((8931+i))/mcp\"}}}" > "$WORK/mcp-$k.json"
  nohup node "$WORK/mcp/node_modules/@playwright/mcp/cli.js" --cdp-endpoint "http://127.0.0.1:$((9301+i))" --port $((8931+i)) --host 127.0.0.1 --output-dir "$WORK/out-$k" > "$WORK/mcp-$k.log" 2>&1 &
  i=$((i+1)); done
sleep 3; cat "$WORK/harness.log"
