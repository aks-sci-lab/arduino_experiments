#!/bin/bash
# 학생 AI 한 차례: bash turn.sh <작업 폴더> <팀 글자> <차례 번호> <프로젝터 글 파일>
#   첫 차례는 인물(personas/<팀>.txt) + 규칙(rules.txt) 을 붙이고, 다음부터 같은 대화(--resume)에 [차례]만 보냄
#   학생은 그 팀 폰의 MCP 도구만 쓴다(코드 실행·파일 읽기·스크립트·콘솔 보기 막음)
HERE=$(cd "$(dirname "$0")" && pwd); WORK=$1; P=$2; N=$3; PROJ=$(cat "$4")
cd "$WORK"
MSG="[차례 $N]
[프로젝터] $PROJ"
RES=""
if [ -s sid-$P ]; then RES="--resume $(cat sid-$P)"; else MSG="$(cat "$HERE/personas/$P.txt")

$(cat "$HERE/rules.txt")

$MSG"; fi
timeout 900 claude -p "$MSG" $RES --model "${VC_MODEL:-sonnet}" --output-format json \
  --mcp-config mcp-$P.json --strict-mcp-config --allowedTools "mcp__phone" \
  --disallowedTools "mcp__phone__browser_evaluate mcp__phone__browser_run_code mcp__phone__browser_console_messages mcp__phone__browser_network_requests mcp__phone__browser_install Bash Read Write Edit Glob Grep WebFetch WebSearch Agent Task NotebookEdit" \
  < /dev/null > res-$P-$N.json 2> err-$P-$N.log
node -e 'const r=require(process.argv[1]); require("fs").writeFileSync(process.argv[2], r.session_id); console.log("=== '$P' 차례 '$N' (" + Math.round(r.duration_ms/1000) + "초, $" + (r.total_cost_usd||0).toFixed(2) + ")\n" + r.result)' "$WORK/res-$P-$N.json" "$WORK/sid-$P"
