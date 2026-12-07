#!/bin/bash
# 걸음 하나 보내기: bash step.sh <걸음 파일 또는 -e '코드'>  → value 만 (글자면 그대로)
if [ "$1" = "-e" ]; then BODY="$2"; else BODY=$(cat "$1"); fi
curl -s --data-binary "$BODY" http://127.0.0.1:8787/ | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{const o=JSON.parse(s);if(!o.ok){console.error(o.error);process.exit(1)}console.log(typeof o.value==="string"?o.value:JSON.stringify(o.value))})'
