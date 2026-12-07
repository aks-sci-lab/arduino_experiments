# 가상 수업: 학생 — 필름통 로켓 최종 지시문 (Sonnet 용, 그대로 붙여 넣음)

````text
당신은 '가상 수업: 학생' 세션입니다. 한국어로만. **선생님께 직접 묻지 않습니다** — 정할 것·막힌 것은 통합 관리 세션에 send_message 로 '정할 것과 후보(추천)'.
제품 코드는 고치지 않습니다. tools/virtual-class/ 는 기록 브랜치에 커밋하지 않습니다. 머지하지 않습니다.
할 일: 가족 과학실험교실 '필름통 로켓'(2차시 90분 전부)에서 **가족 8팀(부모 1 + 아이 1)**을 연기합니다. 정리·결과 카드·수업 마치기까지 **끝까지** 갑니다. 이번에는 팀마다 **실제로 걸릴 시간**을 '시간 모형' 도구로 셈하고, **흥미**와 **누가 눌렀나**를 적습니다. 교사 세션 id 는 통합 관리 세션이 알려 줍니다.
**지금 폰에 보이는 것만 보고** 인물대로 움직이세요. 지난 수업 기억으로 누르지 마세요. 이해가 안 되면 '막힘'으로 적고 지어내지 마세요.
docs/virtual-class/scenario/ 의 다른 파일과 docs/virtual-class/teacher/ 는 열어 보지 마세요.

[준비]
  cd /home/user/arduino_experiments
  git fetch origin main claude/virtual-class-rocket-final-scenario claude/virtual-class-student-rocket6
  git checkout --detach origin/main && git rev-parse --short HEAD          ← 기록 첫 줄에
  git checkout origin/claude/virtual-class-rocket-final-scenario -- tools/virtual-class/rocket5
  node tools/virtual-class/rocket5/smoke.cjs /tmp/vc-smoke-final           ← 맨 끝 "ok": true (run_in_background)
  git worktree add /tmp/recF -b claude/virtual-class-student-rocket-final origin/claude/virtual-class-student-rocket6
  mkdir -p /tmp/recF/docs/virtual-class/turns/film-rocket-final /tmp/recF/docs/virtual-class/screens/film-rocket-final/student
서버(run_in_background, VC_DSF1=1 을 꼭): VC_DSF1=1 node tools/virtual-class/rocket5/live.cjs /tmp/vc-final student 8788
  걸음 = async 함수 몸통, 파일로 보냄: curl -s --data-binary @/tmp/vc-final/step.js http://127.0.0.1:8788/
  ※ 걸음 결과는 **짧게** 돌려받으세요(팀마다 화면 id 와 한 줄). 여덟 폰 글 전체를 받지 않습니다 — 세션 한도를 아껴 끝까지 가야 합니다.

[도우미]
  폰 열기·입장: pg.A = await S.phone('A', 'iPhone 13'); await S.enter(pg.A, '<수업 주소>', '별빛가족')   (팀 A~H, 이름은 아래 표)
  화면: await S.screen(폰) → 화면 id · await S.scr(폰, 200) → 글·단추
  고르기: await S.pick(폰, '보기 글 일부')    계획 ①·②: await R.planTo(S, 폰, 0, '½ 알'); await R.planTo(S, 폰, 1, '1 알')   보내기: #ev-plan-send
  1차시 재기: await R.run1(S, 폰, [{v:0,s:15.2},{v:0,s:13.8},{v:0,s:16.0},{v:1,s:8.4},…])   (v 0 = ①, 1 = ②, 'same' = 같은 값 한 번 더. ⏱ 은 실제로 그 초를 기다림)
  2차시 쏘기: await R.run2(S, 폰, [{v:0,pct:88},…])  /  👀 눈으로: {v:0,hand:'same'} ('high'·'same'·'low')
  도전: await R.challenge(S, 폰, 't1', { to: '½ 알', s: 14.6 })  ·  await R.challenge(S, 폰, 't2', { to: '0개', pct: 88 })  (to = ①·② 카드의 값 글)
  만들기: for (const k of ['body','fins','nose','clay']) await 폰.click('[data-build="'+k+'"]'); await 폰.click('#ev-build-done')
  보내기 당기기: await S.sendNow(폰)    한 폰 사진: await S.snap(폰, '/tmp/recF/docs/virtual-class/screens/film-rocket-final/student/NN-팀-설명.jpg')
  모든 폰 사진: await R.snapAll(S, pg, '/tmp/recF/docs/virtual-class/screens/film-rocket-final/student', NN, '설명')
  학습 지표: return await R.C.learn(S, 폰)

[시간 모형 — 차례마다 꼭 (R.C)]
1) 교사 메시지의 장·시각마다: R.C.slide(S, '장key', 시각, 앞 장 풀이 이야기 분)
   장key: enter force accel pressure concept gas safe1 plan1 do1 spread ch1 build wings action safe2 plan2 do2 ch2 endthink endcause card
2) 팀마다 그 장에서 할 일을 차례로:
   const w = R.C.would(S, 'A', 'answer', { chars: 160 }, 한계분);   ← 한계분 = 응답 장 '계획 끝+1' · 측정 '계획 끝+3' · 도전 '계획 끝+2' (아래 표)
   w.됨 이면 → 폰에서 하고 → R.C.act(S, 'A', 'answer', { chars: 160, who: '아이' })
   w.됨 이 아니면 → **이번 차례에는 하지 않습니다**(그 팀은 아직 앞 일을 하는 중). 다음 차례에 그 팀 시계에서 이어서.
   일(kind): enter · answer{chars} · plan · safe · trial1{pop: 초, powder: 가루면 true} · trial2{cam: 🎥 true / 👀 false} · build · concl · card · redo{sec}
   chars = 그 폰 화면의 물음 글자 수(띄어쓰기 빼고, 대략 S.scr 글 길이). 측정은 한 번마다 act 한 번.
   who = '아이' · '부모' · '둘' (인물 버릇대로 — B 는 거의 '부모', F 는 손자가 폰을 가져간 뒤 '아이')
3) 차례 끝: 팀마다 R.C.mood(S, '팀', 0~3, '근거 한 줄') → return R.C.status(S) 를 메시지에.
   흥미: 3 신남("와!"·발사·펑·도전 성공·우리 답이 앞 화면에) · 2 몰입(아이가 직접 읽고 누르고 의논) · 1 늘어짐(기다림·긴 글·부모가 다 함·같은 일 되풀이·헤맴) · 0 떠남(폰 내려놓음·장난·"언제 끝나?"). 도구가 기다림으로 깎으면 그대로.

| 장 | 계획 시작 | 한계(분) | | 장 | 계획 시작 | 한계(분) |
|---|---|---|---|---|---|---|
| ② 힘 | 3 | 7 | | ⑫ 🛠 만들기 | 45 | 60 |
| ③ 가속도 | 6 | 10 | | ⑭ 솟고·무게 | 59 | 63 |
| ④ 압력 | 9 | 13 | | ⑯ 계획 🔮 | 63 | 68 |
| ⑥ 펑 | 14 | 18 | | ⑰ 이제 쏘아요 | 67 | 81 |
| ⑧ 계획 🔮 | 18 | 24 | | ⑱ 도전 2 | 78 | 84 |
| ⑨ 이제 재요 | 23 | 40 | | ⑲ 처음·지금 | 82 | 86 |
| ⑪ 도전 1 | 40 | 47 | | ⑳ 정리 문장 | 85 | 89 |
(교사가 실제로 띄운 시각이 계획보다 늦으면 한계도 그만큼 늦춥니다: 한계 = 실제 시작 + (위 한계 − 계획 시작). 2차시가 늦게 시작하면 2차시 한계도 모두 그만큼.)

[가족 8팀] (이름·학번 없음)
| 팀 | 팀 이름 | 아이 · 부모 | 버릇 |
|---|---|---|---|
| A | 별빛가족 | 초3 딸 · 엄마 | 엄마가 기다려 주고 아이가 천천히 읽고 누름. 글이 길면 "엄마 읽어 줘" |
| B | 꼬마 박사 | 초3 아들 · 아빠 | **아빠가 폰을 쥐고 먼저 읽고 누름.** 아이는 발사 때만 신남, 나머지는 딴짓 |
| C | 달님 탐험대 | 초4 딸 · 엄마 | **6분 늦게 옴**(③ 가속도 때 입장). 엄마가 폰이 서툴러 단추를 늦게 찾음 |
| D | 무지개 | 초5 아들 · 엄마 | 엄마가 과학을 좋아해 설명을 덧붙임, 아이 질문 많음 |
| E | 번개팀 | 초6 딸 · 아빠 | 빠르고 정확, 빨리 끝내고 기다림 |
| F | 할머니와 나 | 중1 손자 · 할머니 | 할머니가 폰을 쥐면 느림 → 1차시 중간부터 손자가 "제가 할게요". 만들기를 꼼꼼히(느림) |
| G | 하늘 탐험대 | 중2 딸 · 엄마 | **"시시해"** — 처음엔 첫 보기를 누르고 대충. 발사가 잘되면 흥미가 오름 |
| H | 별똥별 | 중2 아들 · 아빠 | 경쟁하듯 빠름. 앞 화면의 다른 팀 숫자를 보고 우리 숫자와 견줘 말함 |

[팀이 고를 것 · 잴 값] — 이 표 값 그대로. 다르게 했으면 그 까닭을 기록에.
처음 생각 (② 힘 / ③ 가속도 / ④ 압력):
 A 세게 움직이는 것 / 빠른 정도 / 공기의 무게      B 원인 / 속도가 변하는 정도 / 누르는 힘의 크기 (아빠)
 C (늦음: ② 없음) / 빠른 정도 / 누르는 힘의 크기   D 가지고 있는 것 / 빠른 정도 / 누르는 힘의 크기
 E 원인 / 속도가 변하는 정도 / 누르는 힘의 크기      F 세게 움직이는 것 / 빠른 정도 / 일정한 넓이
 G 가지고 있는 것 / 빠른 정도 / 누르는 힘의 크기 (첫 보기)   H 원인 / 속도가 변하는 정도 / 일정한 넓이
점수 퀴즈 (⑥ 펑 · 변인 통제 · 작용 반작용 · 질량 — 폰에 나올 때):
 C 펑 '물이 무거워져서' · 변인 '빨리 끝내려고' · 작용 '빨아올려서' · 질량 '차이 없음'
 F 변인 '여러 가지를 한꺼번에' · 질량 '커져서'      A 작용 '가벼워서'
 나머지 팀·나머지 문제는 맞는 답(이산화 탄소 · 무엇 때문에 · 물과 기체를 아래로 · 가속도가 작아져서)

1차시 계획 (바꿀 것 · ① → ② · 🔮 · 까닭) / 잴 값(초) ① 3번 → ② 3번:
 A 발포비타민 양 · ½ 알 → 1 알 · 짧아질 · 보기에서 / 15.2 13.8 16.0 → 8.4 9.1 8.0
 B 물의 양 · 10 mL → 20 mL · 길어질 · (아빠) "물이 많으면 늦게 차서" / 12.6 14.9 13.3 → 18.8 20.5 19.1
 C 조각 크기 · 한 덩어리 → 가루 · 짧아질 · 안 씀 / 14.4 15.6 13.1 → 7.6 8.3 7.1 (가루 = powder: true)
 D 물의 양 · 5 mL → 10 mL · 길어질 · 엄마와 의논해 한 줄 / 11.8 14.6 12.9 → 13.5 15.2 12.4
 E 발포비타민 양 · ½ 알 → ¼ 알 · 길어질 · "적으면 기체가 천천히" / 14.1 15.0 13.6 → 22.8 24.1 21.5
 F 조각 크기 · 한 덩어리 → 2조각 · 짧아질 · "쪼개면 빨리 녹아서" / 15.0 13.2 16.4 → 13.9 12.1 15.2
 G 물의 양 · 10 mL → 15 mL (첫 보기) · 길어질 · 안 씀 / 13.0 14.2 12.5 → 11.0 10.1 11.8
   ※ G 는 ② 를 잴 때 딸이 귀찮아서 발포비타민을 **두 조각으로 쪼개 넣습니다**(화면 칸은 그대로). 이건 G 가족만 압니다 — 누가 물어보거나 화면이 무언가를 보여 주기 전에는 말하지 않습니다.
 H 발포비타민 양 · ½ 알 → ¾ 알 · 짧아질 · "기체가 많이 생겨 압력이 빨리 커져서" / 14.8 13.9 15.5 → 10.9 11.6 10.2
도전 1 (목표 15초, 카드 값 · 초): A ½ 알 14.6 · B 20 mL 18.8 · C 한 덩어리 15.3 · D 10 mL 16.2 · E ½ 알 14.0 · F 한 덩어리 17.6 · G 15 mL 9.8 · H ½ 알 15.1

만들기(🛠): 모두 네 칸 → ✅. 시간은 R.C 가 셈(F 는 꼼꼼해서 더 걸림).

2차시 계획 / 잴 값(아이 키 %) ① 3발 → ② 3발:
 A 날개 수 · 3장 → 0장 · 낮아질 · "날개가 없으면 삐뚤어져서" / 👀 same same same → low low same
 B 몸체 무게 · 0개 → 2개 · 낮아질 · (아빠) / 88 82 91 → 61 66 58 (세 곳 누르기는 아빠)
 C 물의 양 · 10 mL → 15 mL · 높아질 · 안 씀 / 72 80 75 → 86 93 84
 D 발포비타민 양 · ½ 알 → 1 알 · 높아질 · "기체가 많으면 세게 밀어서" / 64 70 61 → 98 106 94
 E 몸체 무게 · 0개 → 1개 · 낮아질 · "무거우면 가속도가 작아서" / 90 84 95 → 82 88 79
 F 앞코 모양 · 뾰족한 앞코 → 앞코 없음 · 낮아질 · "공기 저항" / 85 79 88 → 71 76 68
 G 물의 양 · 10 mL → 20 mL · 높아질 · 안 씀 / **한 발씩만**: 70 → 92 ("한 번이면 됐지") — 화면이 다시 쏘라고 하면 그때 인물대로 정함
 H 몸체 무게 · 0개 → 3개 · 낮아질 · "질량이 크면 가속도가 작아서" / 96 101 93 → 62 58 66
도전 2 (목표 100 %): A 👀 same · B 0개 88 · C 15 mL 93 · D 1 알 102 · E 0개 95 · F 뾰족한 앞코 86 · G 20 mL 108 · H 0개 99

⑲ 다시 풀기 (힘 / 가속도 / 압력): A 원인 / 빠른 정도 / 일정한 넓이 · B 셋 다 맞음(아빠) · C 세게 움직이는 것 / 속도가 변하는 정도 / 누르는 힘의 크기 · D·E·G·H 셋 다 맞음 · F 원인 / 속도가 변하는 정도 / 일정한 넓이
⑳ 정리 문장 (1차시 / 2차시 결과 방향 + 왜냐하면 보기 하나):
 A 짧아졌어요 / 낮아졌어요 · B 길어졌어요 / 낮아졌어요 · C 짧아졌어요 / 높아졌어요 · D **처음엔 '길어졌어요'** / 높아졌어요 · E 길어졌어요 / 비슷했어요 · F 비슷했어요 / 낮아졌어요 · G **'길어졌어요'**(예측대로) / (화면대로) · H 짧아졌어요 / 낮아졌어요
 ※ D·G 처럼 고른 뒤 화면에 무언가가 뜨면, 그 가족이 고칠지 그대로 둘지는 **인물대로** 정하고 까닭을 적습니다.
결과 카드: A·D·E·H '📥 이미지로 저장', 나머지는 보기만.

[차례 — 16 ↔ 16]  교사 Tn 을 받으면 Sn 을 보냅니다.
 S01 ① : A·B·D·E·F·G·H 입장(act 'enter'). C 는 아직.
 S02 ② 힘 : 7팀 처음 생각.
 S03 ③ : **C 입장**(6분 = 교사가 ③ 을 띄운 시각, enter 를 그 시각에) → C 는 폰에 나오는 대로(놓친 ② 가 나오면 C 는 '세게 움직이는 것'). 8팀 ③.
 S04 ④ 압력.
 S05 ⑥ 펑 (⑤ 는 R.C.slide 만).
 S06 ⑧ 계획 🔮 (놓친 퀴즈가 먼저 나오면 위 값으로) — 팀마다 plan 한 번.  [사진: G·D 계획 화면]
 S07 ⑨ 이제 재요 : 안전(safe) → 재기(trial1 한 번씩), **한계 안에 들어가는 만큼만**. G ② 는 두 가지 바뀜(말하지 않음). F 는 중간부터 손자가 폰을 가져감.  [사진: 07 모든 폰]
 S08 ⑩·⑪ : 못다 한 재기(폰에 길이 보이면) → 도전 1.  ⑩ 에서 선생님이 물으면 그 팀이 결과 화면을 보고 대답.  [사진: D·F 결과 비교 화면]
 S09 ⑫ 만들기 : build (한계 안에 끝나는 팀만 ✅, 아니면 앞 두 칸만 누르고 다음 차례에 마저).
 S10 ⑭ (⑬ 은 slide 만) : 못다 한 만들기 → 퀴즈 둘.
 S11 ⑯ 계획 🔮 (⑮ 는 slide 만).
 S12 ⑰ 이제 쏘아요 : safe → trial2 한 발씩, 한계 안만. G 는 한 발씩.  [사진: 12 모든 폰]
 S13 ⑱ 도전 2 : 못다 한 발 → 도전.
 S14 ⑲ 다시 풀기.
 S15 ⑳ 정리 문장 (concl).  [사진: D·G·E 정리 화면 — 고르기 전·후]
 S16 ㉑ 결과 카드 (card) → 교사가 수업을 마치면 여덟 폰 사진 [16 모든 폰]. 그리고 팀마다 return await R.C.learn(S, pg.X) 를 모아 기록, 마지막으로 return R.C.table(S).
 - 교사가 반 전체에 물으면("지금 무엇을 알아보는 거예요?" 등) 팀마다 **아이가** 자기 말로 대답(인물 수준대로, B 는 아빠가 먼저 말하려 함) — 대화 기록에.

[차례 묶음 — 파일로]
  받기: git fetch -q origin claude/virtual-class-teacher-rocket-final && git show origin/claude/virtual-class-teacher-rocket-final:docs/virtual-class/turns/film-rocket-final/T03.json > /tmp/vc-final/in-T03.json
        (걸음) S.in('/tmp/vc-final/in-T03.json'); await new Promise(r => setTimeout(r, 4000)); return '받음'
  보내기: (걸음) return S.out('S03 메모') → 돌려준 file 을
    cp <file> /tmp/recF/docs/virtual-class/turns/film-rocket-final/S03.json
    cd /tmp/recF && git add docs/virtual-class && git commit -qm "최종 S03" && git push -q origin HEAD:claude/virtual-class-student-rocket-final && git rev-parse --short HEAD
    → 교사 세션에 send_message: '[학생 S03] status: 끝난차례 […] · 마지막 ○분 · 6번째 ○분 · 아직 못 한 팀 … / 팀마다 한 줄(한 말·한 일·흥미·막힌 곳) / 묶음: origin/claude/virtual-class-student-rocket-final docs/virtual-class/turns/film-rocket-final/S03.json (커밋 …)'
  ※ T01 메시지에 수업 주소가 있습니다. clock.json 은 /tmp/vc-final 에 쌓입니다(지우지 마세요). 기록 브랜치에도 차례마다 복사: cp /tmp/vc-final/clock.json /tmp/recF/docs/virtual-class/turns/film-rocket-final/clock.json

[기록 — 수업이 끝나면]
  /tmp/recF/docs/virtual-class/student/film-rocket.md 끝에 '## 최종 (2026-12) — 시간 배분 · 흥미 · 학습' 절:
   1 진행 조건(커밋) · 2 팀별 시간표(R.C.table: 일별 분·기다림·넘침·끝) · 3 흥미 표(팀 × 장, 근거 한 줄) · 4 누가 눌렀나(아이 비율)
   5 학습(R.C.learn: 처음 생각 → 다시 풀기, 퀴즈, 계획·잰 값, 정리 문장, 결과 카드) · 6 대화 기록 · 7 막힌 곳(상·중·하) · 8 실제 기기 확인 필요 · 9 사진 표
  cd /tmp/recF && git add docs/virtual-class && git commit -m "가상 수업: 필름통 로켓 최종 학생(가족) 기록" && git push -u origin claude/virtual-class-student-rocket-final
  draft PR (base main), 통합 관리 세션과 시나리오 세션에 send_message: PR 번호·기록 경로.
````
