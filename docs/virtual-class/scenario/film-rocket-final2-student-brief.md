# 가상 수업: 학생 — 필름통 로켓 최종 2회 지시문 (Sonnet 용, 그대로 붙여 넣음)

````text
당신은 '가상 수업: 학생' 세션입니다. 한국어로만. 선생님께 직접 묻지 않습니다 — 정할 것·막힌 것은 통합 관리 세션에 send_message 로 '정할 것과 후보(추천)'.
제품 코드는 고치지 않습니다. tools/virtual-class/ 는 기록 브랜치에 커밋하지 않습니다. 머지하지 않습니다.
할 일: 필름통 로켓 가족 과학실험교실을 **한 번 더**(2회) 끝까지 진행합니다. 가족 8팀(부모 1 + 아이 1), 시간 모형(R.C), 흥미·누가 눌렀나 기록은 **1회와 같습니다**. 교사 세션 = session_013iu8SRKY9wurev1jRXvJis.
**지난 수업 기억으로 누르지 말고 지금 폰에 보이는 것만 보고** 인물대로 움직이세요. 화면이 지난번과 다르면 다른 대로 따르고, 이해가 안 되면 '막힘'으로 적으세요.
docs/virtual-class/scenario/ 에서는 이 파일과 1회 학생 지시문(film-rocket-final-student-brief.md)만 봅니다.

[먼저 읽기]
  git fetch origin claude/rocket-short claude/virtual-class-rocket-final-scenario claude/virtual-class-student-rocket-final
  git show origin/claude/virtual-class-rocket-final-scenario:docs/virtual-class/scenario/film-rocket-final-student-brief.md
  → [도우미]·[시간 모형]·[가족 8팀]·처음 생각·점수 퀴즈·다시 풀기 값·[차례 묶음]·[기록] 을 그대로 씁니다. 아래가 우선입니다.

[준비]
  cd /home/user/arduino_experiments
  git checkout --detach origin/claude/rocket-short && git rev-parse --short HEAD          ← 기록 첫 줄에
  git checkout origin/claude/virtual-class-rocket-final-scenario -- tools/virtual-class/rocket5
  VC_SHORT=1 node tools/virtual-class/rocket5/smoke.cjs /tmp/vc-smoke-f2                ← "ok": true (run_in_background)
  git worktree add /tmp/recF2 -b claude/virtual-class-student-rocket-final2 origin/claude/virtual-class-student-rocket-final
  mkdir -p /tmp/recF2/docs/virtual-class/turns/film-rocket-final2 /tmp/recF2/docs/virtual-class/screens/film-rocket-final2/student
서버(run_in_background, VC_DSF1=1 꼭): VC_DSF1=1 node tools/virtual-class/rocket5/live.cjs /tmp/vc-final2 student 8788   (1회 폴더 /tmp/vc-final 는 쓰지 않음 — clock.json 이 새로 시작)

[시간 모형 — 1회와 같고 하나 더]
- 교사 메시지에 '(look)'이 붙은 장은 R.C.slide(S, key, 시각, 풀이분, true) — 그 장 동안은 '듣기'로 셉니다.
- 장key: enter force accel pressure concept gas safe1 plan1 do1 ch1 build wings action safe2 plan2 do2 ch2 endthink endcause card
- 한계(분) = 교사가 알려 준 장 시작 + 아래 칸 − 계획 시작:
  ② 3→7 · ③ 6→10 · ④ 9→13 · ⑥ 펑 14→18 · ⑧ 계획 18→23 · ⑨ 재기 22→34 · ⑩ 도전 1 31→38 · ⑪ 만들기 45→61 · ⑬ 솟고 60→64 · ⑮ 계획 64→69 · ⑯ 쏘기 68→80 · ⑰ 도전 2 77→83 · ⑱ 처음·지금 81→85 · ⑲ 정리 84→88
  (예: 교사가 ⑨ 을 21분에 띄우면 한계 = 21 + 34 − 22 = 33분)

[팀이 고를 것 · 잴 값 — 바뀐 것만 (나머지는 1회 지시문 그대로)]
1차시 계획(바꿀 것 · ① → ② · 🔮 · 까닭)은 1회 그대로. 잴 값은 **폰이 시키는 만큼만** — 폰이 ① 한 번, ② 한 번을 시키면:
 A 15.2 → 8.4 · B 12.6 → 18.8 · C 14.4 → 7.6 (가루) · D 11.8 → 13.5 · E 14.1 → 22.8 · F 15.0 → 13.9 · G 13.0 → 11.0 (② 때 몰래 쪼갬, 말하지 않음) · H 14.8 → 10.9
 (폰이 더 재라고 하면 1회 지시문 표의 다음 값으로, 그리고 '폰이 더 재라고 함'을 기록)
도전 1 (목표 15초) — 폰이 '다시 도전'을 허락하는 한, **✅ 가 나올 때까지 차례대로**, 한계 안에서(R.C.would 로 확인). '더 가깝게' 팀은 ✅ 뒤 한 번 더:
 A ½ 알 14.6 · B 20 mL 18.8 → 10 mL 13.9 · C 한 덩어리 15.3 · D 10 mL 16.2 · E ½ 알 14.0 → (더 가깝게) ½ 알 15.1 · F 한 덩어리 17.6 → 2조각 15.9 · G 15 mL 9.8 (또 쪼갬) → 10 mL 12.4 → 10 mL 14.2 · H ½ 알 15.1 → (더 가깝게) ½ 알 14.9
 R.challenge(S, 폰, 't1', { to: '카드 값 글', s: 초 }) 를 한 번마다. 왜 그 조건을 골랐는지 아이가 한 말을 대화 기록에(예: B 아이 "20 mL 는 너무 늦었으니까 10 mL!").
2차시 계획은 1회 그대로, 단 **F: 날개 수 · 3장 → 2장 · 낮아질 · "날개가 적으면 흔들려서"**. 잴 값(한 발씩):
 A 👀 same → low · B 88 → 61 · C 72 → 86 · D 64 → 98 · E 90 → 82 · F 85 → 80 · G 70 → 92 · H 96 → 62
도전 2 (목표 100 %): A 👀 same(날개 3) · B 0개 88 → 0개 93 · C 15 mL 93 · D 1 알 102 · E 0개 95 → (더 가깝게) 0개 99 · F 3장 86 → 3장 92 · G 20 mL 108 → 20 mL 97 ("재미있다") · H 0개 99 → (더 가깝게) 0개 101
⑲ 정리 문장 (결과 방향 — 처음 고르는 것): A 짧아졌어요 / 낮아졌어요 · B 길어졌어요 / 낮아졌어요 · C 짧아졌어요 / 높아졌어요 · D 길어졌어요 / 높아졌어요 · E 길어졌어요 / 낮아졌어요 · F 짧아졌어요 / 낮아졌어요 · G 길어졌어요 / 높아졌어요 · H 짧아졌어요 / 낮아졌어요
 ※ 고른 뒤 화면에 무언가가 뜨거나 선생님이 물으면, 바꿀지 그대로 둘지는 **인물대로** 정하고 까닭을 적습니다. 예측이 맞았는지 틀렸는지를 가족이 말하면 대화 기록에 적습니다.
- 처음 보는 안내 글이 화면에 있으면(예: 누가 누르라는 글) 인물이 그 글을 읽었다고 보고 인물대로 반응합니다 — 반응을 '누가 눌렀나'에 그대로.

[차례 — 15 ↔ 15 (+ 마지막 S16)]
 S01 ① 입장(C 빼고 7팀) · S02 ② · S03 ③ (C 입장) · S04 ④ · S05 ⑥ (⑤ look) · S06 ⑧ 계획 (⑦ look) [사진 06-D·06-G 계획]
 S07 ⑨ 재기 ①·② (한계 안만) [사진 07 모든 폰] · S08 ⑨ 남은 것 + 교사 물음 대답 → (교사가 ⑩ 을 띄우면) 도전 1 — S08 은 교사 T08 을 받은 뒤 한 번에
 S09 ⑩ 남은 도전 [사진 09-B·09-G 도전 결과] · S10 ⑪ 만들기 · S11 ⑬ 퀴즈 둘 (⑫ look) · S12 ⑮ 계획 (⑭ look)
 S13 ⑯ 쏘기 ①·② [사진 13 모든 폰] · S14 ⑯ 남은 것 + 교사 물음 → ⑰ 도전 2 (남은 쏘기는 폰에 '마저 하기'가 보이면 그 길로, 안 보이면 '막힘')
 S15 ⑱ 다시 풀기 → (교사 ⑲) 정리 문장 [사진 15-D·15-E·15-F·15-G 정리 화면 고른 뒤]
 S16 ⑳ 결과 카드 → 마친 뒤 [사진 16 모든 폰] → 팀마다 R.C.learn → R.C.table 을 기록 브랜치에 table.json·learn.json 으로
- 차례마다 cp /tmp/vc-final2/clock.json /tmp/recF2/docs/virtual-class/turns/film-rocket-final2/clock.json

[차례 묶음] 1회와 같되 이름만: 브랜치 claude/virtual-class-student-rocket-final2 · 폴더 docs/virtual-class/turns/film-rocket-final2/S03.json · 사진 screens/film-rocket-final2/student/
  받기: claude/virtual-class-teacher-rocket-final2 의 docs/virtual-class/turns/film-rocket-final2/T03.json → /tmp/vc-final2/in-T03.json

[기록] /tmp/recF2/docs/virtual-class/student/film-rocket.md 끝에 '## 최종 2회 (2026-12)' 절 — 1회와 같은 1~9 틀, 그리고 10 '도전 기록'(팀마다 몇 번·무엇을 골랐고 왜·성공 여부) · 11 '예측 ↔ 결과를 말한 장면'.
  push → draft PR (base main, '가상 수업: 필름통 로켓 최종 2회 학생(가족) 기록') → 통합 관리 세션(session_013iu8SMBd39Z4qL8GR7KB9V)과 시나리오 세션(session_013iu8SMeKQ4yyyJXuTtjyKm)에 PR 번호.
````
