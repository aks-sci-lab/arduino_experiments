# 깃허브 코파일럿(Claude API) 작업용 참고 · 인수인계 문서

- **대상 저장소**: `aks-sci-lab/arduino_experiments` (센서 기반 실험실, https://aks-sci-lab.web.app)
- **기준 시점**: 2026-12-17 (`main` 최신 커밋 `1d288b3`, PR #313 배포 완료 기준)
- **목적**: VS Code 또는 GitHub Copilot(Claude 모델 / Claude API)에서 이 저장소 작업을 이어받을 때, 지금까지의 설계 결정 · 코드 구조 · 시험 규칙 · 열린 PR 현황을 한 번에 파악하고 바로 작업할 수 있도록 정리한 문서입니다.

---

## 1. 꼭 지켜야 하는 핵심 원칙

1. **사용자(교사) 소통은 쉬운 한국어로만**: 코딩 용어는 풀어 쓰고, 파일명·코드 이름만 그대로 적습니다. 선택지를 물을 때는 1~4개 목록(추천 맨 앞)으로 제시합니다.
2. **머지 = 자동 실서비스 배포**: `main`에 직접 커밋 금지, 로컬 PC에서 `firebase deploy` 금지, 사용자가 명시적으로 *"PR #XXX 머지해"*라고 승인하기 전에는 머지하지 않습니다.
3. **순수 HTML / CSS / JS 유지 (빌드 도구 없음)**: npm 번들러(Vite·React·Webpack 등)를 넣지 않습니다. 외부 라이브러리는 CDN(jsdelivr·gstatic)만 사용합니다.
4. **다른 저장소 수정 금지**: `aks-sci-lab/webapp-ide`는 건드리지 않고 그대로 둡니다. 필요한 기능과 AI 연결 방식만 순수 JS로 `sensor-lab`에 차용합니다.
5. **화면·공통 부품 규칙 (`AGENTS.md`, `docs/ui-rules.md`)**:
   - 모든 페이지는 `<meta name="viewport">` 바로 다음에 `css/lab-base.css` · `js/lab-ui.js`(defer 없이), 그래프가 있으면 `js/lab-chart.js`(`LabChart.draw`)를 씁니다.
   - 브라우저 기본 창(`alert` · `confirm` · `prompt`) 대신 공통 부품 **`LabKit`**(`js/kit/`, `docs/kit.md`)을 씁니다.
   - **375px 폭에서 가로 스크롤 0px**, 모든 버튼 **44px 이상** (행사형 56px).
6. **교과서 용어 · 용어 사전 엄수 (`docs/GLOSSARY.md`)**:
   - 같은 조건 반복 측정값의 퍼짐은 **오차**(오차 범위·표준편차), 변인은 **조작 변인 · 종속 변인 · 통제 변인**, 무게 대신 **질량**, 가설은 **지지 · 기각**.
   - 금지 용어는 `tests/glossary.test.cjs`가 자동 검사합니다.
7. **공유 파일 충돌 주의**: 여러 PR이 겹치기 쉬운 `js/lab-store.js` · `firestore.rules` · `firestore.indexes.json` · `docs/STRUCTURE.md` · `AGENTS.md`는 꼭 필요할 때만 수정합니다.
8. **진행 기록 규칙 (`tests/history-files.test.cjs` 자동 검사)**:
   - 큰 작업을 마치면 `docs/history/YYYY-MM-DD-짧은-이름.md` 파일 하나를 추가합니다(`docs/HISTORY.md`에는 더 쓰지 않음).
   - **첫 줄은 반드시 `- YYYY-MM-DD: 한 일 …` 형식**으로 시작해야 계산 시험을 통과합니다.

---

## 2. 확정된 통합 설계 6대 원칙 (`docs/lab-maker-design.md`)

1. **기존 `webapp-ide`는 유지**, 핵심 기능·AI 연결 방식만 순수 JS로 차용.
2. **`sensor-lab` 리빌딩의 '새 실험 틀' 자체를 메뉴·블록 조립형으로 통합 설계** (두 번 일하지 않음).
3. **공유 범위**: 현재는 필요한 선생님들에게만 공유.
4. **메인 제작**: 공식 메인 실험 제작·배포는 주인(선생님)만 담당 (`aks-sci-lab.web.app`).
5. **커스텀 제작·저장**: 교사가 블록을 넣고 빼고 AI로 마감한 결과는 **각자 PC(브라우저 IndexedDB + `.json` 백업)**에 저장(Firestore 규칙 한도 보호).
6. **업데이트 병합**: 메인 공식 실험에 새 판이 나오면 **각 교사의 AI가 바뀐 블록만 골라 3방향 병합**.

---

## 3. 현재 PR 및 브랜치 현황 (2026-12-17 기준)

### A. 이미 `main`에 머지·배포 완료 (PR #307 ~ #313)
| PR | 내용 | 상태 |
|---|---|---|
| **#307** | 통합 설계서 `docs/lab-maker-design.md` | ✅ 배포됨 |
| **#308** | `💻 내 컴퓨터 구독 AI` 연결 (`WebappIDE-ai-connect.exe` 판 2 재사용, `js/report-ai.js` · `js/ai-bridge-ui.js`) | ✅ 배포됨 |
| **#309** | 메뉴·블록 조립 엔진(`LabShell`, `LabBlocksMath`, `projects/block-lab.html`) + 시범 실험(`vrocket-blocks.json`) | ✅ 배포됨 |
| **#310** | 블록 실험 제작기(`projects/lab-maker.html`, `LabMakerStore`, `LabMakerAI` 5중 검사 + AI 3방향 병합) | ✅ 배포됨 |
| **#311** | 메인·수업 연결에 제작기 입구 + `custom:blk_*` 수업 열기 · 커스텀 https URL QR 연결 | ✅ 배포됨 |
| **#312** | 공식 블록 설계도 2종 추가 (`pendulum-blocks.json`, `thermal-blocks.json`) | ✅ 배포됨 |
| **#313** | Pico 2 W BLE · 휴대폰 실제 센서 연결 + 공식 블록 설계도 3종 추가 (`malus`, `idealgas`, `freefall` — 총 6종) | ✅ 배포됨 (`1d288b3`) |

### B. 현재 열려 있는 PR (작업 시작 전 상태 확인 필수)
| PR | 브랜치 | 내용 | 시험/충돌 상태 | 권고 조치 |
|---|---|---|---|---|
| **#314** | `feat/openui-patch-and-sensors` | **OpenUI 패턴 AI 부분 수정(`applyPatchOps` · `blocksPromptGuide` · 변경 배지)** + **버니어 Go Direct · 사이언스큐브(SC) 무선 센서 연결** | 🟢 **9/9 통과 · 충돌 없음** | 승인 후 **최우선 머지** |
| **#306** | `claude/project-thread-2896wh` | 리빌딩 2단계 ②: `js/lab-store.js` 내부 18개 부분 분리 + 지킴이 시험 (`tests/store-parts.test.cjs`) | 🟢 **9/9 통과 · 충돌 없음** | 승인 후 **최우선 머지** |
| **#297** | `claude/project-thread-sgutll` | 교사 연수 페이지 50분 × 4교시 확장 | 🟢 **9/9 통과 · 충돌 없음** | 필요 시 머지 |
| **#303** | `claude/project-thread-051xeu` | 메인 `✏️ 화면 편집` 모드 + 카드 글 고치기 + 설명 장 AI 사진 붙여넣기 | 🟠 **충돌 있음** (`index.html`, `js/lesson-editor.js`) | 머지 전 `main` 반영·충돌 해결 필요 |
| **#315** | `feat/local-llm-provider` | `🏠 내 컴퓨터 로컬 AI` (Ollama · LM Studio) 연결 | ⏸ **초안(Draft) · 보류** | 사용자 요청 전까지 보류 유지 |

---

## 4. 블록 실험 · 제작기 핵심 파일 지도

| 파일 | 역할 |
|---|---|
| `docs/lab-maker-design.md` | 전체 통합 설계서 |
| `js/lab-blocks-math.js` | 블록 종류 정의(`BLOCK_KINDS`), 안전 수식 평가(`evalFormula`, `evalFormulas`), 반복 오차(`groupRepeatStats`), 3방향 블록 비교(`planThreeWayMerge`, `applyThreeWayMerge`). *(PR #314에서 `blocksPromptGuide`, `applyPatchOps` 추가)* |
| `js/lab-shell.js` · `css/lab-shell.css` | 블록 설계도(JSON) → 실제 실험 화면 조립 엔진 (`app.classLab`, `LabKit`, `LabChart`, `ReportAI`, Pico BLE · 휴대폰 센서 · 단일 HTML 내보내기). *(PR #314에서 버니어·사이언스큐브 드라이버 선택 추가)* |
| `js/kit/frame.js` · `js/kit/blocks.js` | **실험 틀 · 기본 블록** (2026-12-18 부터 블록 실험의 뼈대). 머리 한 줄 · 단계 탭 · 이전/다음 단추 줄 · 두 칸 배치는 여기서 그린다. `js/lab-shell.js` 에 뼈대를 다시 만들지 않는다 (쓰는 법 `docs/kit.md`) |
| `projects/block-lab.html` | 공식 블록 실험 실행기 (`?exp=<id>` 또는 PC 로컬 미리보기 `?local=<id>`) |
| `data/experiments-manifest.json` | 공식 블록 실험 목록 및 버전(`1.0.0` 등) — 업데이트 감지의 기준 |
| `data/experiments/*.json` | 공식 블록 실험 설계도 6종 (`vrocket`, `pendulum`, `thermal`, `malus`, `idealgas`, `freefall`) |
| `projects/lab-maker.html` · `css/lab-maker.css` · `js/lab-maker.js` | 교사용 블록 실험 제작기 화면 (공식 복제 · 메뉴/블록 편집 · AI 마감 · AI 3방향 병합 · 스냅샷 · `.json` 백업 · HTML 내보내기) |
| `js/lab-maker-store.js` | 브라우저 IndexedDB(폴백 `localStorage`) 저장소, 스냅샷, `.json` 백업/복원 |
| `js/lab-maker-ai.js` | AI 마감 + 5중 자동 검사(문법·보안·`GLOSSARY` 용어·`app.classLab` 규약·최대 3회 자동 재시도) + 블록 충돌 AI 3방향 병합 |
| `js/report-ai.js` · `js/ai-bridge-ui.js` | 공통 AI 호출기 (`gemini`, `claude`, `gpt`, `bridge` 구독 AI) 및 구독 AI 3단계 연결 UI (`class-teacher`, `lesson-editor`, `edit-chat`, `lab-maker` 공용) |
| `js/class-cloud.js` | 실험 등록표 `EXPS` + 블록 실험 수업 ID(`custom:blk_*`) · 커스텀 https URL 정리(`cleanCustomUrl`, `customStudentUrl`) |
| `tests/lab-blocks-math.test.cjs`, `tests/lab-maker-ai.test.cjs`, `tests/ai-bridge.test.cjs` | 계산·AI·프로토콜 단위 시험 |
| `tests/block-lab-ui.test.cjs`, `tests/lab-maker-ui.test.cjs`, `tests/lab-maker-entry-ui.test.cjs`, `tests/ai-bridge-ui.test.cjs` | Playwright 화면 시험 (375px 가로 스크롤·44px 버튼·실제 동작 포함) |

---

## 5. 시험 명령과 이미 해결한 함정 6가지

### 시험 명령 (PR 올리기 전 필수 실행)
```bash
node --check <수정한_js_파일들>
node tools/run-tests.cjs calc
node tools/run-tests.cjs ui --only 'block-lab|lab-maker|ai-bridge'
python3 -I -m unittest discover -s tests -p 'test_*.py'
# 규칙(firestore.rules) 변경 시:
firebase emulators:exec --only firestore "node tools/run-tests.cjs rules --strict"
```
> PR을 올리면 `.github/workflows/pr-tests.yml`이 **9개 작업**(계산 · 화면 3분할 · 카메라 화면 3분할 · 규칙 · 시험 통과)을 모두 `--strict`로 자동 실행합니다. 빨간 표시가 하나라도 있으면 머지하지 말고 먼저 고칩니다.

### 같은 실수를 막기 위한 함정 6가지
1. **헤드리스 Chromium의 `DeviceMotionEvent.requestPermission`**: 최신 Playwright Chromium에서는 이 함수가 정의돼 있고 기본값이 `'denied'`입니다. 폰 움직임 센서 화면 시험에서는 반드시 `ctx.addInitScript`로 `async () => 'granted'`를 주입하고 비동기 완료를 기다려야 합니다(`tests/block-lab-ui.test.cjs`, `tests/accelerometer-ui-helpers.cjs` 참고).
2. **블루투스 드라이버 UI 시험**: 헤드리스 Chromium에서 `navigator.bluetooth` 존재 여부가 환경마다 다르므로, `VernierSensor`·`ScienceCubeSensor` 화면 시험은 드라이버 전역 로드 확인 + `create` 모의 객체로 `onSample` 수신·연결 해제 흐름을 검증하는 방식이 안정적입니다(PR #314 반영).
3. **`tests/exp-registry.test.cjs` 보호**: `ClassCloud.EXPS` 구조를 함부로 바꾸면 기존 페이지 매핑 시험이 깨집니다. 블록 커스텀 실험은 `custom:blk_<id>` 접두사로 처리해 `EXPS`와 `firestore.rules`를 건드리지 않습니다.
4. **변인 카드 숨은 패널**: 7단계 실험의 변인 카드(`.rai-inline.rai-vc`)는 초기에는 4단계 패널 안에 숨어 있으므로 `waitForSelector(..., { state: 'attached' })`를 써야 합니다(`tests/vars-pick.cjs` 참고).
5. **`docs/history/` 파일 첫 줄 검사**: 파일명이 `2026-12-17-foo.md`이면 첫 줄이 반드시 `- 2026-12-17: `로 시작해야 `tests/history-files.test.cjs`를 통과합니다.
6. **디자인 개편은 아직 계획 단계**: 사용자 지시로 `css/lab-base.css`·`css/kit.css`의 시각 개편은 아직 시작하지 않았습니다. 나중에 착수할 때는 `aks-sci-lab/teacher-desk` PR #638의 **B안(`DESIGN.md` + 대비 4.5:1 지킴이 시험, 개편 P0)** 기준에 맞춰 진행합니다.

---

## 6. 이후 추천 작업 순서 (로드맵)

1. **1단계 — 바닥 정리**: 시험 9/9 통과한 **PR #314**(OpenUI 패치 · 버니어/SC 센서)와 클로드 **PR #306**(저장소 나누기)을 승인받아 머지. 필요 시 **PR #297**(4교시 연수) 머지 및 **PR #303**(메인 편집 모드) 충돌 해결.
2. **2단계 — 실전 품질 검증 (가상 수업 + 3방향 병합 왕복)**:
   - 새 블록 실험(열평형 · 진자 · 로켓)을 교사/학생 역할로 처음부터 끝까지 돌려 보는 가상 수업(`docs/virtual-class/README.md`) 점검.
   - `원본 복제 → 블록 수정·AI 마감 → 원본 v1.0→v1.1 업데이트 → AI 3방향 병합 → 무료 https 주소 배포 안내 → 커스텀 수업 QR` 전체 흐름 왕복 점검.
3. **3단계 — 남은 핵심 실험 블록화 (6종 → 9종+)**:
   - **플랑크 상수(LED) · 전자기 유도 · 탄소 양자점** 공식 블록 설계도 3종 추가.
   - **한 화면 측정형 · 행사형(가족 체험)** 블록 틀 옵션 보강.
4. **4단계 — 디자인 개편 P0 (사용자 승인 후 착수)**:
   - `teacher-desk` PR #638의 **B안 `DESIGN.md` + 대비 4.5:1 지킴이 시험** 구조를 `sensor-lab`에 맞춰 도입 (화면은 그대로 두고 기준 문서·시험부터 고정).

---

## 7. 코파일럿(Claude API)에서 바로 복사해 쓰는 시작 프롬프트

### 프롬프트 ① — 열린 PR 정리 & 다음 단계 착수용
> `AGENTS.md`, `docs/lab-maker-design.md`, `docs/COPILOT-HANDOVER.md`를 먼저 읽고 규칙을 지켜서 작업해 줘.  
> 현재 `main`은 PR #313까지 머지돼 있고, PR #314(OpenUI 패치·버니어/사이언스큐브 센서)와 PR #306(저장소 나누기)은 시험 9/9 통과 상태야. PR #315(로컬 AI)는 보류(Draft) 상태이니 건드리지 마.  
> 먼저 PR #314와 PR #306의 상태를 확인해 주고, 내가 승인하면 순서대로 머지한 뒤 다음 단계로 넘어가자.

### 프롬프트 ② — 가상 수업 & 3방향 병합 실전 검증용
> `AGENTS.md`, `docs/COPILOT-HANDOVER.md`, `docs/virtual-class/README.md`를 읽고 시작해 줘.  
> 블록형 실험(`projects/block-lab.html`)과 제작기(`projects/lab-maker.html`)에 대해 ① 공식 실험 복제 → 블록 수정·AI 마감 → 원본 v1.0→v1.1 업데이트 시 AI 3방향 병합 → 커스텀 수업 QR 연결까지 끝까지 왕복 점검하고, ② 발견된 불편함이나 버그가 있으면 새 브랜치에서 고치고 시험(`calc`, `ui`, `python`) 통과까지 확인해서 PR로 올려 줘.

### 프롬프트 ③ — 남은 핵심 실험 3종(플랑크·전자기 유도·양자점) 블록 설계도 추가용
> `AGENTS.md`, `docs/COPILOT-HANDOVER.md`, `data/experiments-manifest.json`, 기존 `data/experiments/*.json`을 참고해서, **플랑크 상수(LED) · 전자기 유도 · 탄소 양자점** 3종의 공식 블록 실험 설계도를 새 브랜치에 추가해 줘.  
> `docs/GLOSSARY.md` 교과서 용어와 375px 가로 스크롤 없음, 44px 이상 버튼 규칙을 지키고 `tests/block-lab-ui.test.cjs`와 `docs/history/YYYY-MM-DD-….md`까지 함께 추가한 뒤 시험을 돌려 PR을 올려 줘.

### 프롬프트 ④ — 디자인 개편 P0 착수용 (나중에 원할 때)
> `AGENTS.md`, `docs/COPILOT-HANDOVER.md`, `docs/ui-rules.md`를 읽고, `aks-sci-lab/teacher-desk` PR #638의 디자인 B안(`DESIGN.md` + 대비 4.5:1 지킴이 시험, 개편 P0) 방식을 참고해서 이 저장소에도 **화면 CSS는 바꾸지 않고** `DESIGN.md`와 자동 지킴이 시험만 먼저 추가하는 P0 PR을 새 브랜치로 만들어 줘.
