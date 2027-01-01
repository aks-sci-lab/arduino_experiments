# 작업 안내 (모든 AI 대화가 먼저 읽는 파일)

**센서 기반 실험실** — 중·고등학교 과학 수업용 웹 실험실(학생 폰·노트북·태블릿 브라우저, 교사 전자칠판·4K 프로젝터).
사용자(교사)는 코딩 초보다. **사용자에게 쓰는 글은 쉬운 한국어로만**, 용어는 풀어 쓴다. 코드·파일 이름만 그대로.

- 사이트 https://aks-sci-lab.web.app (Firebase Hosting `aks-sci-lab`), Firebase 프로젝트 `web-experiment-f9b24`
- 저장소 `aks-sci-lab/sensor-lab`(예전 이름 `arduino_experiments`, 자동으로 넘겨 줌)

## 꼭 지킬 것

1. **머지 = 배포.** `main` 에 머지되면 사이트·Firestore 규칙이 자동 게시된다. 사용자가 그 PR 을 "머지해" 라고 하기 전에는 머지하지 않는다.
2. `main` 에 직접 커밋하지 않는다. PC 에서 `firebase deploy` 하지 않는다.
3. 비밀값(`key.txt`, 서비스 계정 JSON, API 키)은 커밋하지 않는다. 학생 이름은 저장해도 된다(2026-12-09 사용자 결정) — 그 수업 주인 교사만 읽게 규칙으로 막는다. 학번·성별은 받지 않는다.
4. 한 대화는 한 저장소만 다룬다(`teacher-desk`·`figure-maker` 는 다른 저장소). 모든 세션은 통합 관리 세션의 하위 세션이다(태그·세션 표는 `docs/MANAGEMENT.md`).
5. 사용자에게 정할 것을 물을 때는 고를 수 있는 목록으로(1~4개, 추천은 맨 앞). **하위 세션은 사용자에게 직접 묻지 않고** 통합 관리 세션에 '정할 것과 후보(추천)'를 넘긴다. 사용자와 바로 이야기하는 프로젝트 스레드는 그 스레드에서 고르기 카드로 한 번만 묻는다. 사용자가 의견을 내면 바로 따르지 말고 **장단점과 다른 방법을 먼저 따져 본 뒤** 답한다(2026-12-11 사용자).
6. 여러 세션이 함께 고치는 파일(`AGENTS.md`·`js/class-cloud.js`·`js/lab-store.js`·`js/class-share.js`·`firestore.rules`·`firestore.indexes.json`)은 바꾸기 전에 통합 관리 세션에 알린다.

## 작업 순서

1. 최신 `main` 에서 새 브랜치. 실험 여러 개를 고칠 때는 **실험마다 PR 을 따로** 만들어 차례로 머지한다.
2. 만들기 — 아래 '코드 규칙'과 점검표(스킬 `new-experiment-page`).
3. 시험 — 아래 명령 모두. 규칙을 바꿨으면 에뮬레이터 시험도.
4. PR — 설명에 원래 요구사항·바꾼 내용·실행한 시험·확인 못 한 것. 규칙을 바꿨으면 제목에 "(규칙 바뀜)", 선생님이 콘솔에서 할 일은 맨 위에. 머지하지 않고 통합 관리 세션에 번호를 알린다.
5. 확인(통합 관리 세션, 스킬 `pr-verify`) — PR 설명을 믿지 않고 최신 `main` 과 합쳐 직접. 새 수업·크게 고친 수업은 머지를 묻기 전에 **가상 수업**(`docs/virtual-class/README.md`) — 대본(스크립트)과 실제 화면 조작을 **둘 다** 한다(2026-12-11 사용자).
6. 승인·머지·배포 확인(스킬 `merge-deploy-check`).
7. 기록 — 큰 작업을 마치면 **`docs/history/` 에 파일 하나**(`날짜-짧은-이름.md`, 쓰는 법은 `docs/history/README.md`. `docs/HISTORY.md`·AGENTS.md 에는 적지 않는다). 새 파일이 생기면 위 '파일 목록' 한 줄 + `docs/STRUCTURE.md` 의 그 줄. 왜 이렇게 했는지 궁금하면 `docs/HISTORY.md`(2026-12-10 까지)와 `docs/history/` 를 찾아본다. **이 파일은 짧게 둔다**(200줄·30KB 안, `tests/history-files.test.cjs` 가 검사) — 오래된 브랜치에 `main` 을 합치다 이 파일이 겹치면 `main` 것을 그대로 받고 자기 줄(파일 목록 한 줄)만 더한다.

## 시험

```
node tools/run-tests.cjs all          # 계산 → 화면 → 카메라 화면(하나씩) → 규칙. 하나만: calc | ui | heavy | rules, 고친 것만: --only 'lesson|present'
python3 -I -m unittest discover -s tests -p 'test_*.py'
# 규칙 시험은 에뮬레이터 안에서만 돈다(밖에서는 건너뜀 △): firebase emulators:exec --only firestore "node tools/run-tests.cjs rules --strict"
```
- **PR 자동 시험**: PR 을 올리거나 고치면 GitHub 이 위 시험을 모두 `--strict`(건너뛴 시험도 실패)로 돌려 PR 에 '시험 통과' 표시를 붙인다(`.github/workflows/pr-tests.yml`). 빨간 표시면 머지를 묻지 않고 먼저 고친다. 시험을 끄거나 건너뛰게 바꿔서 통과시키지 않는다.
- 화면 시험은 가짜 저장소 `tests/fake-lab-store.cjs`, 기기는 Playwright `devices['iPhone 13']`·`['Galaxy Tab S4']` 또는 주소 `?device=`. 화면 크기를 바꾼 뒤 잴 때는 `tests/ui-settle.cjs` 의 `resize`(바꾸자마자 재면 가끔 실패).
- 시험은 저장소 파일을 바꾸지 않는다(화면 사진은 `…_SHOTS` 환경 변수를 줄 때만 저장).
- **화면 계약**: `node tools/screen-contract.cjs` 가 보고서 실험을 단계·기기 네 종류로 열어 잰다(화면 사진 묶음은 `--shots <폴더>`). 보고서 실험 화면을 고쳤으면 돌려 보고, 지금 값 기록은 `docs/screen-contract.md`(`--write`). 공통 파일을 고쳐 '화면은 그대로여야' 할 때는 고치기 전 · 후에 `--shots <폴더> --more` 로 찍어 `--compare <앞> <뒤>` 로 견준다(다른 사진 0장).
- **화면 맞춤**: `node tools/lesson-match.cjs` 가 설명 장이 있는 실험을 모두 끝까지 넘기며 전자칠판 · 옆 학생 화면 · 학생 노트북 · 폰에 **눈에 보이는 것**이 맞는지 잰다(약속은 `docs/ui-rules.md` '화면 맞춤'). 수업 화면을 따라오게 하는 코드(`js/class-share.js`·`js/class-teacher.js`·`onLesson`)나 수업 자료를 고쳤으면 돌린다. 지금 걸리는 장 기록은 `tests/lesson-match.known.json`(고쳐서 안 걸리면 `--write`) — 기록에 없는 걸림이면 PR 자동 시험이 실패. '일치'라고 알릴 때는 이 도구의 숫자로(단계 이름만 견준 것을 '일치'라고 쓰지 않음).
- **화면 채움**: `node tools/screen-fill.cjs <실험>` 이 설명 장을 전자칠판(⇔ 나란히 · 1920×1080)에 풀이 앞 · 뒤로 그려 **설명 칸의 몇 % 에 정보가 놓였는지** 잰다(약속 70 % · 재는 법은 `docs/ui-rules.md` '화면 채움'). 설명 장에 `grow` 를 적으면 넘치지 않는 데까지 글 · 그림이 커진다. 설명 장을 새로 쓰거나 고쳤으면 돌리고, 숫자를 알릴 때는 무엇을 쟀고 무엇을 안 쟀는지(옆 학생 화면 · 단추 줄 · ⬜ 설명만) 함께 적는다.

## 코드 규칙

- 빌드 도구 없음: 순수 HTML/CSS/JS. 외부 라이브러리는 CDN(jsdelivr, gstatic)만. Firebase 설정값은 기존 파일(`js/phone-accel-cloud.js` 등) 것을 그대로.
- 모든 페이지는 `<meta name="viewport">` 바로 다음에 `css/lab-base.css`·`js/lab-ui.js`(defer 없이). 색·글꼴·간격은 그 변수만(`--c-primary` 등).
- **실험 그래프는 공통 그래프 `js/lab-chart.js`(`LabChart.draw`)로** (2026-12-11 사용자 '그래프 기능을 따로 구현해 두고 필요할 때 호출해 쓰는 방식', '실험 저장소에는 공통 파일 사용을 허용'): `lab-ui.js` 바로 다음 줄에서 불러옴. 페이지마다 그리기 함수·Chart.js 를 새로 만들지 않음. 쓰는 법은 파일 맨 위 설명.
- 375px 에서 가로 스크롤 없음, 단추 44px 이상(행사형 56px). 길게 스크롤하지 말고 작은 탭(`.subtabs`·`data-subtab`). **학생 폰 화면은 스크롤을 줄인다**: 지금 할 일 · 답 칸은 첫 화면 안, 전체 1.5화면 안(2026-12-22 사용자, `docs/ui-rules.md`).
- 조 공유·저장은 `ClassShare.init` 만 쓴다(저장소를 직접 부르지 않음). 새 실험 이름은 `js/class-cloud.js` `EXPS` 한 곳에 한 줄만(저장소 · 예시 수업 · 편집 채팅이 거기서 읽음, `tests/exp-registry.test.cjs`).
- 새 Firestore 칸: `expireAt`(+183일), 규칙, `firestore.indexes.json`(무료 요금제라 `ttl: false`), `tools/firestore-cleanup.cjs` 목록.
- 새 화면·새 코드는 브라우저 기본 알림 창(`alert`·`confirm`·`prompt`) 대신 공통 부품의 팝업 · 알림(`LabKit`, `docs/kit.md`)을 쓴다.
- **편집 화면은 로그인한 선생님의 노트북 · 24인치 모니터에서만**(폰 아님, 2026-12-11 · 12-15 사용자).
- 화면 문구·주석은 한국어. **화면 말투는 개조식으로 전부**(2026-12-25 사용자): 할 일 '~기', 설명 '~함·~음', 물음 '~일까?'. '~해요·~합니다·~하세요' 금지(`docs/ui-rules.md` 말투, `tests/plain-style.test.cjs` 가 검사).
- **용어는 `docs/GLOSSARY.md` 에 정의된 말만** (2026-12-09 사용자 '사용하는 용어 정의를 먼저 정리하고 정의된 용어만 사용하도록', '필요하면 추가해'): 새 말이 필요하면 사전에 먼저 한 줄 더하고 쓴다. '쓰지 않는 말' 표는 `tests/glossary.test.cjs` 가 검사.
- **과학 용어는 교과서 용어로** (2026-12-09 사용자 결정 '고등학교든 어디든 흔들림 대신 오차라고 표현해', '용어는 정확한 용어를 사용'): 같은 조건 반복값이 퍼진 정도는 '흔들림'이 아니라 **오차**(숫자를 말할 때는 '오차 범위', 표준편차면 '표준편차'), 변인은 **조작 변인·종속 변인·통제 변인**(쉬운 말 '바꿀 것·재는 것·같게 둘 것' 뒤에 괄호로, '독립 변인 = 바꾸는 것'으로 쓰지 않음 — 교과서에서 독립 변인은 조작+통제), 변인은 무게가 아니라 **질량**(가족 체험 로켓도 '몸체 질량', 사용자 '질량으로 해'), 가설은 **지지·기각**. 힘 · 압력을 미는 주어로 쓰지 않고(무엇이 미는지 씀), **재기 전에 결과의 방향을 사실처럼 말하지 않는다**. 신호의 잡음·변동은 '변동(잡음)', 몸·기기가 실제로 흔들리는 것만 '흔들리다'.

## 화면 방식 (자세한 것은 `docs/ui-rules.md`)

- **단계형**: 보고서 실험은 7단계 탭(`.steps` + `LabUI.initSteps`), 가설연역 6단계도 함께(`flows: true`), 7. 결론에 `ReportAI.init`.
- **한 화면형**: 센서 값만 보는 페이지(`main.dash`).
- **행사형**: 가족 체험(필름통 로켓 기준) — 한 화면에 한 가지 일 + 큰 '다음'.
- **폰 측정 · 노트북 분석**: 폰 센서·카메라 실험은 노트북에서 측정하지 않고 QR(`share.phoneCard`), 태블릿은 둘 다(`LabUI.device()`).
- **넓은 가로 화면**: 두 칸 `.lab-split` > `.lab-main` + `.lab-side`, 폭은 `var(--w-step)`. 탭으로 나누는 것은 공간이 부족할 때만 — 짧은 이웃 단계는 한 화면에(단계 합치기, 틀 페이지 `data-join`).
- **수업 내용은 프로젝터, 학생 폰은 응답만**: 설명은 `js/lesson-content/<exp>.js` 설명 장. 한 장에 일 하나·글 80자 안·같은 것을 두 번 묻지 않기.
- **분량**: 1차시 45분. 가족 체험 2차시, 보고서 실험은 실험 3차시 + 보고서 1차시.
- **수업 없이 연 화면**(`?c=` 없음)에는 조별 활동을 보이지 않는다.

## 파일 목록 (자세한 설명은 `docs/STRUCTURE.md`)

- `index.html` — 메인 페이지
- `projects/*.html` — 실험 페이지
- `projects/custom-lab.html` — 선생님이 만든 실험 한 페이지로 세 가지 화면
- `projects/pendulum-report.html` — 스마트폰 진자 2·3단계
- `projects/lesson-editor.html` — 📖 수업 자료 편집
- `projects/lesson-flow.html`, `js/lesson-flow.js` — 🔍 수업 흐름 점검(편집 화면 팝업, 전자칠판 · 학생 화면 나란히 규칙 점검)
- `js/lesson-flow-notes.js`, `tools/flow-notes.cjs` — 💬 점검 화면 코멘트(자리를 눌러 달기)와 PC 의 Claude Code 연결(스킬 `fix-comments`)
- `js/report-ai.js`, `css/report-ai.css`, `js/class-teacher-ai.js` — 보고서 쓰기 · AI 피드백
- `js/assess-grade.js`, `js/class-teacher-grade.js` — 📝 보고서 채점(AI 초안 → 선생님 확정)
- `js/class-teacher-rule.js` — 📏 이 수업의 AI 규칙(평가 계획서의 기준을 수업에 붙임, 학생 화면 · 힌트 · 채점 · 디펜스가 같이 봄)
- `js/assess-defense.js`, `js/report-defense.js` — 🎓 AI 디펜스(학생 한 명씩 AI 가 질문, 교사 화면 ③ 이 질문 만듦)
- `projects/class-teacher.html` — 수업 연결
- `projects/assess.html`, `js/assess.js`, `js/assess-plan.js`, `css/assess.css` — 📝 평가 계획서 · 채점 기준표(교사)
- `js/class-board.js` — 📺 전자칠판 연결(로그인 없이 연결 번호 → 선생님 폰 승인)
- `js/page-edit.js`, `js/edit-chat.js`, `js/site-edit.js` — ✏️ 페이지 편집 · 💬 AI 채팅(세 범위) · 🌐 사이트 전체 낱말 덮어쓰기
- `js/lab-store.js` — 수업 연결·조 공유·폰→노트북 저장소
- `js/class-share.js` — 수업 참여 · 조 공유 공통 부품
- `js/lab-chart.js` — 공통 그래프(LabChart): 값 말풍선 · 범례 숨기기 · ⤢ 그래프 펼치기(그림·CSV 저장)
- `projects/pendulum-measure.html` — 스마트폰 진자 1단계
- `projects/heart-rate.html` — 스마트폰 카메라 심박수 한 화면 측정 페이지
- `projects/data-lab.html` — 데이터 가공 실험실
- `projects/face-hr-lab.html` — 🛠 얼굴 심박
- `projects/film-rocket.html` — 발포비타민 필름통 로켓
- `projects/quantum-dot.html` — 탄소 양자점 형광 실험
- `projects/lab-maker.html`, `projects/block-lab.html` — 🧩 블록 실험 제작기 · 블록 실험 실행(시범)
- `projects/environment-lab.html`, `projects/voc-lab.html`, `projects/accelerometer-lab.html`, `projects/phone-accelerometer.html` — 센서 값 보는 페이지(환경 · VOC 예전 자료 · 가속도계 보드 · 폰 가속도)
- `projects/figure-maker.html` — 문항 그림 도구 넘김 페이지만 남김
- `js/`, `css/` — 실험 페이지용 스크립트·스타일
- `projects/ble-explorer.html` — 시판 블루투스 센서 해석 도구
- `projects/thermal-equilibrium.html` — 열평형 실험
- `projects/vitamin-rocket.html` — 발포 비타민 로켓
- `projects/training.html`, `js/training.js`, `js/lesson-content/training.js` — 교사 연수(50분 × 4교시, 기획 `docs/teacher-training-4h-plan.md`)
- `projects/claude-code-start.html` — 🚀 Claude Code 시작 안내 한 장(연수 마지막 장의 QR · 가져갈 자료 탭에서 엶, 적은 사실은 공식 문서에서 확인한 날짜와 함께)
- `projects/ai-notice.html` — 📄 학생 AI 안내문 예시 한 장(교사가 고쳐 쓰는 글, 연수 · 수업 연결 화면에서 엶)
- `projects/vernier-temp-lab.html` — 🛠 버니어 Go Direct 무선 온도 센서 시험 페이지
- `js/ble-help.js`, `js/vernier-godirect.js`, `vendor/godirect/`, `js/sciencecube.js` — 블루투스 공통 도우미 · 버니어 · 사이언스큐브(SC) 센서
- `firmware/em-induction/` — 전자기 유도 실험용 아두이노 펌웨어
- `firmware/pico2w-environment/` — Pico 센서 보드용 MicroPython 펌웨어와 Thonny 설치 안
- `firmware/nano33-ble-sense-rev2/` — 아두이노 Nano 33 BLE Sense Rev2 펌웨어
- `tests/`, `tools/`, `vendor/sensirion/` — 센서 테스트, VOC 알고리즘 재빌드 도구, 제조사 원본·라이선스·Web
- `walk-run-detector/` — 걷기·뛰기 판정 머신러닝 수업 앱
- `pass/` — 예전 조퇴증·외출증 공유 링크를 새 주소
- `firestore.rules` — Firestore 보안 규칙
- `tools/run-tests.cjs`, `.github/workflows/pr-tests.yml` — 시험 돌리기 도구 · PR 자동 시험
- `tools/screen-contract.cjs`, `docs/screen-contract.md` — 화면 사진 · 화면 계약 도구와 지금 값 기록
- `tools/lesson-match.cjs`, `tests/lesson-match.known.json` — 화면 맞춤 점검 도구(전자칠판 · 옆 학생 화면 · 학생 화면에 보이는 것 견주기)와 지금 걸리는 장 기록
- `tools/screen-fill.cjs`, `tests/screen-fill-ui.test.cjs` — 화면 채움 재기 도구(전자칠판 설명 칸에 정보가 놓인 비율)와 그 시험
- `js/kit/`, `css/kit.css`, `docs/kit.md`, `projects/kit-demo.html` — 공통 부품(팝업 · 알림 · 끌어 놓기 · 회차 목록)과 쓰는 법 · 부품 모아 보기(손으로 써 보는 곳)
- `docs/history/` — 진행 기록, PR 마다 파일 하나
- `.claude/skills/` — Claude Code 대화가 이 저장소에서 쓰는 작업 방법

## 더 읽을 곳 (필요할 때만)

| 파일 | 내용 |
|---|---|
| `docs/STRUCTURE.md` | 페이지·파일별 설명(예전 '구조' 표) |
| `docs/ui-rules.md` | UI 규칙 전문과 사용자 결정 날짜 |
| `docs/virtual-class/README.md` | 가상 수업 방법·인물·모델 나누기 |
| `docs/MANAGEMENT.md` | 세션·브랜치·PR 관리, 태그 |
| `docs/DEPLOY.md` | 배포·규칙 게시·정리 작업 |
| `docs/history/` | 진행 기록 — PR 마다 파일 하나(2026-12-10 부터) |
| `docs/HISTORY.md` | 예전 진행 기록(2026-12-10 까지, 더 적지 않음) |
| `docs/GLOSSARY.md` | 용어 사전 — 과학 용어·화면 이름 정의, 쓰지 않는 말 |
| `.claude/skills/` | `new-experiment-page`·`pr-verify`·`merge-deploy-check`·`session-brief`·`phone-sensor-to-laptop`·`fix-comments` |
