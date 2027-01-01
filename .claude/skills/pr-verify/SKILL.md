---
name: pr-verify
description: 하위 세션이 올린 PR 을 머지 전에 통합 관리 세션이 직접 확인하는 방법. PR 설명을 믿지 않고 최신 main 과 합친 상태로 전체 시험, Firestore 규칙 에뮬레이터 시험, 보안 점검(남의 자료 읽기·요금 새는 길·비밀값·받은 글 실행), 노트북·폰·태블릿 화면 확인까지. "PR 확인해", "검증해", "머지해도 돼?" 전에 쓴다.
---

# PR 검증

`AGENTS.md` '작업 순서' 5번(확인)의 실제 순서다. 결과는 사용자에게 **한국어로**, 머지 여부는 **선택 목록으로** 묻는다.

## 1. 가져오기 (작업 폴더를 따로)

```bash
R=$(gh api repos/aks-sci-lab/arduino_experiments/pulls/<번호> -q '.head.ref+" "+.head.sha'); B=${R% *}
git fetch -q origin main $B
git merge-base --is-ancestor origin/main origin/$B && echo "main 포함"   # 아니면 아래처럼 합쳐서 시험
rm -rf ../wt-pr && git worktree add -q ../wt-pr origin/$B
git diff --stat origin/main...origin/$B | tail -30
```

- main 을 포함하지 않으면 작업 폴더에서 `git merge --no-edit origin/main` 해 본다. 진행 기록은 `docs/history/` 에 PR 마다 파일 하나라 보통 겹치지 않는다. 2026-12-10 전에 갈라진 PR 이 `docs/HISTORY.md` 맨 아래에 한 줄을 더해 충돌하면 그 줄을 `docs/history/날짜-짧은-이름.md` 로 옮긴다(`docs/history/README.md`). 다른 파일 충돌은 PR 세션에 돌려보낸다.
- 끝나면 `git worktree remove --force ../wt-pr; git worktree prune`.

## 2. 시험

먼저 PR 화면의 **PR 자동 시험** 표시를 본다(GitHub 이 PR 을 그때의 `main` 과 합쳐 계산·화면·카메라 화면·규칙 시험을 모두 돌린 결과, `.github/workflows/pr-tests.yml`). ✖ 면 머지를 묻지 않고 PR 세션에 돌려보낸다. 시험이 돈 뒤 `main` 이 바뀌었거나 직접 확인할 때는 아래처럼 돌린다.

```bash
cd ../wt-pr && node tools/run-tests.cjs all 2>&1 | grep -E "^(✖|△|==)|^시험 파일|^모두 통과|실패한"
python3 -I -m unittest discover -s tests -p 'test_*.py' 2>&1 | grep -E "^Ran|^OK|FAILED"
```

- 전체가 15분쯤 걸리므로 백그라운드로 돌리거나 묶음을 나눠 돌린다(`calc` 20초, `ui`, `heavy`).
- 카메라를 쓰는 화면 시험(`heavy`: 심박수·얼굴 심박·자유낙하 촬영 등 19개)은 시간에 민감해 도구가 하나씩 줄 세워 돌린다. 그래도 실패하면 진짜 문제로 보고, 다시 돌려 넘기지 않는다.
- **규칙(`firestore.rules`)이 바뀌었으면 에뮬레이터로** — PR 자동 시험은 늘 돌리지만, PC 의 전체 시험에서는 `FIRESTORE_EMULATOR_HOST` 가 없어 건너뛴다(△):

```bash
E=<scratchpad>/emu; mkdir -p $E && cd $E && [ -f package.json ] || npm init -y >/dev/null
npm i --silent @firebase/rules-unit-testing@3 firebase@10 firebase-tools@13.29.1   # 한 번만 (자바는 이미 있음)
cd <작업 폴더> && NODE_PATH=$E/node_modules $E/node_modules/.bin/firebase emulators:exec --only firestore --project demo-x \
  "NODE_PATH=$E/node_modules node --test tests/firestore-rules*.test.cjs tests/report-ai-rules.test.cjs"
```

  - `NODE_PATH` 를 바꾼 채 **전체** 시험을 돌리면 Playwright 를 못 찾아 화면 시험이 건너뛰어진다 — 규칙 시험 파일만 이렇게 돌린다.
  - 의심 가는 길은 직접 작은 시험(`tests/zz-probe.test.cjs`, 끝나면 지움)으로 확인: `RUT.initializeTestEnvironment` → `withSecurityRulesDisabled` 로 문서 넣기 → `authenticatedContext('stranger', { firebase: { sign_in_provider: 'anonymous' } })` 로 읽기·목록이 거절되는지.

## 3. 보안 점검 (꼭)

- **남의 자료**: 학생(익명)이 다른 수업·다른 조·다른 선생님 자료를 get·list 할 수 있나. 짧은 코드(수업 코드 `반-4자리` ≈ 99만 개, 조 코드)는 스크립트로 훑을 수 있다 — 짧은 코드로 긴 공간 id 를 알려 주는 문서는 **기간 제한을 규칙에서**(클라이언트 검사만으로는 안 됨, 예: `labClassCodes` 의 `joinUntil`).
- **요금 새는 길**: 선생님 키·서버 비용을 쓰는 기능(보고서 AI 등)은 한도를 무엇으로 세는지. 학생이 바꿀 수 있는 값(조 코드·uid)으로만 세면 우회된다 — 수업의 실제 조 목록 확인·수업 전체 상한·기기별 상한.
- **비밀값**: `git diff origin/main...HEAD | grep -nE "sk-|AIza|BEGIN PRIVATE|key.txt"`. `AIzaSyCYVme6…` 는 원래 공개인 Firebase 웹 설정값(기존 `js/phone-accel-cloud.js` 와 같으면 괜찮음). API 키·서비스 계정은 절대 커밋·Firestore 에 넣지 않는다.
- **받은 글 실행**: 다른 기기에서 온 값을 `innerHTML` 로 넣는 곳이 `esc()`·숫자 변환(`cleanSample` 같은 정리)을 거치는지.
- **개인정보**: 학번·성별을 받지 않는지, 학생 이름을 저장하면 그 수업 주인 교사만 읽는지(규칙 시험으로), `firestore.rules` 안 선생님 이메일을 PR 설명·글에 옮기지 않는지.

## 4. 화면 (노트북·폰·태블릿)

- 작업 폴더에서 `python3 -m http.server <포트>` 를 띄우고 Playwright 로 연다. 외부 CDN(Chart.js·QR)은 막히거나 느릴 수 있으니 라우트로 막고(`r.abort()`) 페이지가 오류 없이 뜨는지 본다. 필요하면 npm 으로 받은 파일로 대신 채운다.
- 기기: 노트북 `{ viewport: { width: 1280, height: 900 } }`, 폰 `devices['iPhone 13']`, 태블릿 `devices['Galaxy Tab S4']`, 또는 주소 `?device=`.
- 볼 것: 노트북에 측정 단추가 없는지·QR 카드, 폰에 측정 단추, 태블릿 둘 다, `document.documentElement.scrollWidth > innerWidth`(가로 스크롤), `pageerror` 없음. 7단계 실험은 1단계로 열고 5단계를 눌러도 QR 이 나오는지.
- 사용자에게 보여 줄 캡처는 `SendUserFile` 로(폰 하나·노트북 하나면 충분).
- **화면 맞춤**(2026-12-23 사용자 '여전히 안맞아' — 점검이 '모두 일치'라고 했는데 사용자가 본 화면은 달랐음): 수업 화면을 따라오게 하는 코드(`js/class-share.js`·`js/class-teacher.js`·실험 페이지의 `onLesson`)나 수업 자료(`js/lesson-content/`)를 고친 PR 은 최신 `main` 과 합친 폴더에서 `node tools/lesson-match.cjs` 를 돌린다(설명 장이 있는 실험을 모두 끝까지 넘기며 전자칠판·옆 학생 화면·학생 노트북·폰에 **눈에 보이는 것**을 견줌, 10분쯤. 사진은 `--shots <폴더>`). '새로 걸린 장'이 나오면 PR 세션에 돌려보내고, '이제 안 걸리는 장'이 나오면 `--write` 로 고친 기록(`tests/lesson-match.known.json`)을 같은 PR 에 넣게 한다. **여러 PR 을 함께 머지할 때는 합친 폴더에서 한 번 더** — 따로는 모두 통과해도 합치면 어긋난다(2026-12-23 PR 335·337: 한쪽은 옆 학생 화면에 본문이 보이기를 기다리고 다른 쪽은 그 화면을 비움). 사용자에게 '일치'라고 알릴 때는 이 도구의 숫자(실험 수·걸음 수·기록에 남은 걸림 수)를 적고, 단계 이름만 견준 결과를 '일치'라고 쓰지 않는다(`docs/ui-rules.md` '화면 맞춤').
- **새 수업(실험 페이지·수업에 쓰는 화면)을 만들거나 크게 고친 PR** 은 머지를 묻기 전에 '가상 수업: 교사'·'가상 수업: 학생' 세션에 그 브랜치로 가상 수업을 맡기고(세션 번호 `docs/MANAGEMENT.md`, 규칙 `AGENTS.md` '가상 수업'), 돌아온 '상' 항목은 같은 PR 로 돌려보낸다.

## 5. 결과 정리

- 고칠 것이 있으면 **PR 세션에 send_message** 로: 문제(재현 방법·확인한 결과), 고칠 것 번호 목록, 추가할 시험. 같은 PR 에 push 해 달라고.
- 문제가 없으면 사용자에게: 확인한 것(숫자로), 확인 못 한 것(실제 기기·실제 키 등), 머지하면 바로 바뀌는 점·선생님이 먼저 할 일(예: 콘솔 설정) → 선택 목록으로 머지 여쭙기. 머지는 `merge-deploy-check` 스킬.
