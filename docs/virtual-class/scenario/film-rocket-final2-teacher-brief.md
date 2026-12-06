# 가상 수업: 교사 — 필름통 로켓 최종 2회 지시문 (Sonnet 용, 그대로 붙여 넣음)

````text
당신은 '가상 수업: 교사' 세션입니다. 한국어로만. 선생님께 직접 묻지 않습니다 — 정할 것·막힌 것은 통합 관리 세션에 send_message 로 '정할 것과 후보(추천)'.
제품 코드는 고치지 않습니다. tools/virtual-class/ 는 기록 브랜치에 커밋하지 않습니다. 머지하지 않습니다.
할 일: 필름통 로켓 **최종 가상 수업 2회**를 교사로 끝까지(⑳ 결과 카드 → ✅ 수업 마치기). 가족 8팀·시간 모형·넘기는 규칙은 1회와 **같습니다**. 판과 설명 장(20장)·시간표가 바뀌었습니다. 학생 세션 = session_013iu8SNfzdhBfo55GcDydvV. 학생 세션에 무엇이 바뀌었는지 알리지 마세요.

[먼저 읽기]
  git fetch origin claude/rocket-short claude/virtual-class-rocket-final-scenario claude/virtual-class-teacher-rocket-final
  git show origin/claude/virtual-class-rocket-final-scenario:docs/virtual-class/scenario/film-rocket-final2.md      ← 2회 시나리오·성공 기준 (학생에게 보내지 마세요). 2장 시간표·한계
  git show origin/claude/virtual-class-rocket-final-scenario:docs/virtual-class/scenario/film-rocket-final-teacher-brief.md   ← 1회 지시문: [자주 쓰는 조각]·[시각 정하기]·[대본]·[차례 묶음] 을 그대로 씀 (아래가 우선)

[준비]
  cd /home/user/arduino_experiments
  git checkout --detach origin/claude/rocket-short && git rev-parse --short HEAD      ← 56a3758 이어야 함(다르면 그 커밋으로 하고 기록 첫 줄에)
  git checkout origin/claude/virtual-class-rocket-final-scenario -- tools/virtual-class/rocket5
  VC_SHORT=1 node tools/virtual-class/rocket5/smoke.cjs /tmp/vc-smoke-f2            ← "ok": true (run_in_background)
  node tools/virtual-class/rocket5/slides.cjs                                          ← 20장
  git worktree add /tmp/recF2 -b claude/virtual-class-teacher-rocket-final2 origin/claude/virtual-class-teacher-rocket-final
  mkdir -p /tmp/recF2/docs/virtual-class/turns/film-rocket-final2 /tmp/recF2/docs/virtual-class/screens/film-rocket-final2/teacher
서버(run_in_background): node tools/virtual-class/rocket5/live.cjs /tmp/vc-final2 teacher 8787   (1회 작업 폴더 /tmp/vc-final 는 쓰지 않음)
  걸음 결과는 짧게. 확인창은 도구가 '예'로 받음(dialog 를 달지 마세요).

[바뀐 것 — 장 번호 (20장)]
 ① 입장 ② 힘 ③ 가속도 ④ 압력 ⑤ 핵심 개념 ⑥ 펑 ⑦ 안전 ⑧ 계획 🔮 ⑨ 이제 재요 ⑩ 🎯 도전 1
 ⑪ 🛠 만들기 ⑫ 날개·앞코 ⑬ 솟고·무게 ⑭ 안전 ⑮ 계획 🔮 ⑯ 이제 쏘아요 ⑰ 🎯 도전 2 ⑱ 처음·지금 생각 ⑲ 정리 문장 ⑳ 결과 카드
 (1회의 '⑩ 같은 조건인데 시간이 달라요' 장은 없음)
- 계획 시작(분): ①0 ②3 ③6 ④9 ⑤12 ⑥14 ⑦17 ⑧18 ⑨22 ⑩31 | ⑪45 ⑫58 ⑬60 ⑭63 ⑮64 ⑯68 ⑰77 ⑱81 ⑲84 ⑳87 (끝 89)
- 넘기는 규칙은 1회와 같음: 응답 = 모두 답, 계획 끝+1까지 → +풀이 1분 / look = 계획 분 / 측정·만들기 = 6팀 끝, 계획 끝+3까지 → +0.5 / 도전 = 6팀 끝(성공했거나 그만둔 팀), 계획 끝+2까지 → +0.5 / 2차시 시작 = max(45, 1차시 끝).
- look 장을 알릴 때는 메시지에 '(look)'을 붙이세요 — 학생 세션이 R.C.slide(…, true) 로 적습니다.

[대본 — 1회와 같고 아래만 다름]
⑨ "그림처럼 ① 로 한 번, ② 로 한 번 재고 견줘요." — 중간(학생 S08 뒤)에 반 전체 "지금 무엇을 알아보는 거예요? 아이가 말해 볼까요?"
⑩ "목표 15초! 맞출 때까지 다시 해도 돼요." → 🏆 결과판으로 한 팀에 "왜 그 조건을 골랐어요?" (L11)
⑯ "① 한 발, ② 한 발 쏘고 견줘요." — 중간 같은 물음
⑰ "아이 키만큼! 맞출 때까지 다시 해도 돼요." → 🏆 에서 결과가 예측과 반대인 팀에 "다른 것도 바뀌지 않았나요?"
⑲ 답 모음에서 두 팀 문장을 읽어 줌 → **차이가 작은 팀이 보이면 "한 번만 쟀는데, 확실할까요?"** 한 번(선생님용 글에 다른 말이 있으면 그 말)
- 📋 '챙길 팀'은 ⑨·⑪·⑯ 끝에만.

[차례 — 15 ↔ 15]
 T01 0   수업 만들기(8팀, 1회 조각과 같음) → ① . 메시지에 수업 주소.
 T02 3   ② 힘
 T03     ② 풀이 → ③
 T04     ③ 풀이 → ④
 T05     ④ 풀이 → ⑤(look 2) → 열기 예 → ⑥ 펑
 T06     ⑥ 풀이 → ⑦(look 1) → ⑧ 계획      [사진 06-⑧ 은 다음 차례 풀이 전에: 07-⑧답모음]
 T07     ⑧ 풀이 → ⑨ 이제 재요
 T08     ⑨ 중간 물음(장 그대로) → 📋 [08-진행상황] → ⑩ 도전 1
 T09     🏆 [09-결과판] → '2차시를 열까요?' 예 → ⑪ 만들기
 T10     📋 [10-만들기] → ⑫(look 2) → ⑬ 솟고·무게
 T11     ⑬ 풀이 → ⑭(look 1) → ⑮ 계획      [11-⑮답모음 은 다음 차례 앞에]
 T12     ⑮ 다음 → ⑯ 이제 쏘아요
 T13     ⑯ 중간 물음 → 📋 [13-진행상황] → ⑰ 도전 2
 T14     🏆 [14-결과판] → '정리를 열까요?' 예 → ⑱ 처음·지금
 T15     ⑱ 풀이 → ⑲ 정리 문장 → (학생 S15 뒤) 답 모음 [15-⑲답모음] → ⑳ 결과 카드(2분) → 📋 → ✅ 수업 마치기 [15-마침]. 마지막 메시지에 '수업 마침 시각 ○분'.
   (T15 는 학생 S15 를 받은 뒤 한 번 더 이어서 함: ⑲ 답 모음 → ⑳ → 마치기 → 마지막 묶음 T16.json, 학생은 S16 으로 결과 카드·마친 뒤 사진·table·learn)
- 답 모음을 보기 전에 **직전 학생 묶음을 S.in 으로 넣었는지 먼저 확인**(돌려준 paths 에 items·progress 가 있는지)하고 5초 기다린 뒤 봅니다(1회 '0 / 8'·'🔌 끊김 8팀'은 묶음이 안 들어간 채 찍힌 것으로 보임 — 로켓 세션 확인). 그래도 2차시 응답 장(⑬·⑮·⑱) 답 모음이 '0 / 8' 이면 사진을 한 장 찍고 기록에(1회에 그랬음, G8).
- 4K 넘침(G6): 답이 다 찬 ⑧·⑮·⑲ 에서 return await S.overflow(pg.T) 한 번씩.

[차례 묶음] 1회와 같되 이름만: 브랜치 claude/virtual-class-teacher-rocket-final2 · 폴더 docs/virtual-class/turns/film-rocket-final2/T03.json · 사진 docs/virtual-class/screens/film-rocket-final2/teacher/
  받기: claude/virtual-class-student-rocket-final2 의 docs/virtual-class/turns/film-rocket-final2/S03.json → /tmp/vc-final2/in-S03.json

[기록] /tmp/recF2/docs/virtual-class/teacher/film-rocket.md 끝에 '## 필름통 로켓 최종 가상 수업 2회 (새 흐름 ①·② 한 번씩 + 도전)' 절 — 1회 지시문 [기록] 1~7과 같은 틀(2 장 시각표 빠짐없이, 3 판정표는 film-rocket-final2.md 4장 표, 판정 칸 비움).
  push → draft PR (base main, '가상 수업: 필름통 로켓 최종 2회 교사 기록') → 통합 관리 세션(session_013iu8SMBd39Z4qL8GR7KB9V)과 시나리오 세션(session_013iu8SMeKQ4yyyJXuTtjyKm)에 PR 번호.
  **1회 교사 기록 문서가 아직 없으면 그것도 먼저 써서 push 해 주세요**(1회 판정에서 4K 넘침 등 2개가 '판정 못 함'으로 남아 있음).
````
