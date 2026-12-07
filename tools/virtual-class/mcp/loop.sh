#!/bin/bash
# 수업 돌리기: 교사가 한 장 넘김 → 팀들이 동시에 한 차례 → 답 모음 기록. STOP_AT 단계를 열기 전에 멈춤(기본 2차시)
#   bash loop.sh <작업 폴더> [팀 글자들 AB] [첫 차례 번호 1] [마지막 차례 번호 30]
#   첫 차례(1)는 장을 넘기지 않고 '수업 만들기 + QR 찍기'
HERE=$(cd "$(dirname "$0")" && pwd); WORK=$(cd "$1" && pwd); TEAMS=${2:-AB}; FROM=${3:-1}; TO=${4:-30}
LOG="$WORK/run.log"; MEAS=${VC_MEASURE:-"바꾼 ① 값이면 '펑'까지 약 6초, ② 값이면 약 4초 걸려요."}
for N in $(seq -w $FROM $TO); do
  if [ "$((10#$N))" = 1 ]; then
    R=$(bash "$HERE/step.sh" "$HERE/steps/class.js"); echo "### 수업 만들기: $R" >> "$LOG"
    LINK=$(node -e 'console.log(JSON.parse(process.argv[1]).link)' "$R")
    { echo "(첫 장) $(bash "$HERE/step.sh" "$HERE/steps/proj.js")"; echo "선생님: \"QR 을 찍어서 들어오세요. 팀 이름을 정해서 넣어요.\" (QR 을 찍으면 폰에 열리는 주소: $LINK — browser_navigate 로 이 주소를 여는 것이 'QR 찍기'야. 한 번 들어간 뒤에는 주소를 다시 열지 마.)"; } > "$WORK/proj-$N.txt"
  else
    R=$(bash "$HERE/step.sh" "$HERE/steps/next.js"); echo "### 교사 ▶ $N: $R" >> "$LOG"
    echo "$R" | grep -q '"stop":true' && { echo "### 다음 단계 열기 물음에서 멈춤" >> "$LOG"; break; }
    { bash "$HERE/step.sh" "$HERE/steps/proj.js"; echo "선생님: 이 장을 읽어 주고 설명해요. (폰에 무엇이 나오면 그대로 해요)"; echo "실제 측정값(재는 화면이 나오면 이 숫자를 써): $MEAS"; } > "$WORK/proj-$N.txt"
    sleep ${VC_WAIT:-5}   # 선생님이 장을 읽는 동안 폰이 새 장을 받음 (바로 보면 앞 장이 남아 있을 수 있음)
  fi
  for k in $(echo "$TEAMS" | grep -o .); do bash "$HERE/turn.sh" "$WORK" $k $N "$WORK/proj-$N.txt" > "$WORK/t$k$N.out" 2>&1 & done; wait
  for k in $(echo "$TEAMS" | grep -o .); do cat "$WORK/t$k$N.out" >> "$LOG"; done
  echo "### 프로젝터 답 모음: $(bash "$HERE/step.sh" "$HERE/steps/board.js")" >> "$LOG"
done
echo DONE >> "$LOG"
