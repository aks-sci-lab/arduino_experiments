# 센서 기반 실험실 × 웹앱제작기 통합 설계서 (리빌딩 연동판)

> **확정된 6대 원칙 (2026-12-16 ~ 17)**
> 1. **기존 `webapp-ide`는 건드리지 않고 그대로 유지** — 필요한 핵심 기능과 AI 연결 방식만 순수 JS로 `sensor-lab`에 차용
> 2. **현재 진행 중인 `sensor-lab` 리빌딩과 한 몸으로 합침** — 리빌딩의 **"새 실험 틀"** 자체를 블록 조립형으로 설계해 두 번 일하지 않음
> 3. **공유 범위**: 지금은 필요한 선생님들에게만 공유
> 4. **메인 제작**: 공식 메인 실험 제작·배포는 **주인(선생님)만** 담당 (`aks-sci-lab.web.app`)
> 5. **커스텀 제작·저장**: 초대된 교사가 블록을 넣고 빼고 AI로 마감한 결과는 **각자 PC(브라우저 저장 공간/파일)**에 저장
> 6. **업데이트 병합**: 메인 실험에 업데이트가 생기면 **각 교사의 AI가 바뀐 블록만 골라 3방향 병합**

---

## 1. 현재 `sensor-lab` 리빌딩과 어떻게 맞물리나요?

`sensor-lab`은 2026-12-10부터 리빌딩을 진행 중이며, 2026-12-15에 **"편집 기능은 일단 놔두고 리빌딩 먼저"** 원칙이 정해져 있습니다(`docs/history/2026-12-16-store-characterization.md`).

| 리빌딩 단계 | 상태 | 이번 통합 설계와의 연결 |
|---|---|---|
| **0단계** (시험 도구 · 화면 계약 · 충돌 줄이기) | 완료 | 새 블록 실험도 화면 계약 7가지(`docs/ui-rules.md`)와 `tools/run-tests.cjs`를 그대로 따름 |
| **1단계** (공통 부품 `LabKit` · `LabChart`) | 완료 | 팝업·알림(`js/kit/popup.js`) · 끌어 놓기(`js/kit/drag.js`) · 회차 목록(`js/kit/runs.js`) · 그래프(`js/lab-chart.js`)를 **블록의 기본 부품으로 그대로 사용** |
| **2단계 ①** (실험 등록 `EXPS` 한 곳으로) | 완료 | `js/class-cloud.js` `EXPS`에 커스텀 실험 연결 한 줄만 추가 |
| **2단계 ②** (`js/lab-store.js` 나누기) | PR #306 완료 대기 | 저장소 나누기가 마무리된 바탕 위에서 블록·수업 연결 확장 |
| **새 실험 틀 만들기 & 기존 실험 옮기기** | 예정 | **바로 이 "새 실험 틀"을 처음부터 '메뉴·블록 조립형'으로 설계!** 기존 실험을 새 틀로 옮기는 작업이 곧바로 '커스텀·AI 병합 가능한 공식 블록 실험'이 됨 |

### 리빌딩 규칙과 충돌하지 않는 이유 3가지
1. **공통 부품 통일**: 팝업·알림·끌어 놓기·회차 목록은 이미 완성된 **`LabKit`(`docs/kit.md`)**을 그대로 씁니다. (`LabKit.popup`은 노트북·전자칠판에서는 화면 가운데, 폰·태블릿에서는 아래 시트로 자동 전환됩니다.)
2. **Firestore 규칙 한도 보호**: `firestore.rules`는 갈래가 너무 많아지면 컴파일 한도 오류가 납니다(`docs/HISTORY.md` 2026-12-12). 커스텀 실험을 **각자 PC에 저장**하기로 했기 때문에 Firestore 규칙을 거의 늘리지 않아도 됩니다.
3. **빌드 도구 없음 유지**: `webapp-ide`에서 가져오는 기능은 모두 순수 브라우저 JS로 옮겨, `sensor-lab`의 "빌드 도구 없음" 원칙을 그대로 지킵니다.

---

## 2. 전체 구조 한눈에 보기

```mermaid
flowchart TB
    subgraph Main["실험 사이트 본체 (aks-sci-lab.web.app, 순수 HTML/CSS/JS)"]
        Shell["리빌딩 '새 실험 틀'\n(메뉴·블록 조립 엔진 + LabKit + LabChart)"]
        Official["주인이 만든 공식 실험들\n+ 버전 목록 (manifest.json)"]
        MakerPage["실험 제작 · 커스텀 화면\n(projects/lab-maker.html)\n블록 넣고 빼기 · AI 자유 마감 · AI 3방향 병합"]
        AIHub["공통 AI 연결 입구 (ReportAI 확장)\n① 내 컴퓨터 구독 AI (AI 연결 다리 재사용)\n② API 키 (Gemini·Claude·GPT)\n③ 로컬 AI · ④ QR 설정 옮기기"]
        ClassUI["기존 수업 운영\nclass-teacher · 발표 보기 · 보고서 AI · 채점 · AI 디펜스"]
    end

    subgraph Local["각 교사 PC / 브라우저 저장 공간"]
        PCStore["IndexedDB + 파일 백업(.json)\n- 내 커스텀 블록·자유 칸 코드\n- 원본 기준 판(baseVersion · base/)\n- 변경 메모(decisions) · 스냅샷"]
        Bridge["💻 AI 연결 프로그램 (선택)\nWebappIDE-ai-connect.exe 그대로 재사용\n127.0.0.1:47815"]
    end

    subgraph Student["학생 실행 화면"]
        RunOfficial["공식 실험 실행\n(aks-sci-lab.web.app)"]
        RunCustom["커스텀 실험 실행\n(각 교사 무료 https 주소\n또는 가벼운 패치)"]
    end

    Official --> Shell
    MakerPage <--> PCStore
    MakerPage --> AIHub
    ClassUI --> AIHub
    AIHub <--> Bridge
    MakerPage -- "주인: 공식 파일 내보내기\n교사: 무료 https 주소 배포" --> RunCustom
    RunOfficial <--> ClassUI
    RunCustom <--> ClassUI
```

---

## 3. `webapp-ide`에서 차용해 오는 핵심 5가지

`webapp-ide` 저장소는 수정하지 않고, 검증된 설계와 핵심 로직만 순수 JS로 `sensor-lab`에 가져옵니다.

| 차용할 영역 | 참고하는 `webapp-ide` 파일 | `sensor-lab`에서의 쓰임새 |
|---|---|---|
| **① AI 연결 4종 (구독 CLI 포함)** | `lib/bridge-client.js`, `public/bridge-link-ui.js`, `public/ai-transfer.js` | **`WebappIDE-ai-connect.exe` 수정 없이 재사용** (`validPairOrigin`이 이미 모든 `https://` 주소 허용). API 키 · 구독 AI(Claude/ChatGPT/Gemini) · 로컬 LLM · QR 설정 옮기기를 **제작·병합뿐 아니라 보고서 AI·채점·AI 디펜스·편집 채팅에서도 공용** |
| **② 블록 조립 + AI 자유 마감 하네스** | `public/skeleton.js`, `lib/validate.js`, `lib/security.js` | 메뉴마다 검증 블록과 AI 자유 칸 조립 → 문법·보안·`docs/GLOSSARY.md` 교과서 용어·`app.classLab` 규약 5중 자동 검사 → 틀리면 AI가 최대 3번 자동 수정 |
| **③ 각자 PC 저장 · 스냅샷 · 백업** | `web/engine/idb.js`, `lib/backup.js`, `lib/snapshots.js` | 교사 브라우저(IndexedDB)에 커스텀 실험·원본 기준 판·되돌리기 지점 저장 + `.json` 파일 백업 |
| **④ 휴대폰 센서 4종 + 분석 계산** | `public/modules/camera-pulse.js`, `phone-motion.js`, `mic-sound.js`, `light-meter.js`, `lab-graph.js` | 실험실 블록 서랍에 휴대폰 센서 블록(자동 폰→노트북 QR 연동)과 추세선·튀는 값·유효숫자 계산 보강 |
| **⑤ 1클릭 https 배포** | `lib/share.js` 방식 | 초대된 교사가 커스텀한 실험을 자기 무료 주소(GitHub Pages / Netlify)에 올려 블루투스·카메라·센서가 막힘없이 돌게 함 |

---

## 4. 리빌딩 '새 실험 틀' = 메뉴 · 블록 조립 구조

기존 실험을 리빌딩할 때 만들 **새 실험 틀** 자체를 아래 3층 구조로 만듭니다.

### 1층: 수업 틀과 메뉴(단계 탭)
- **7단계 보고서형** (가설연역 6단계 자동 전환 `flows: true`) · **한 화면 측정형** · **행사형(가족 체험)**
- 모든 메뉴는 **켜고 끄기 · 이름 바꾸기 · 순서 바꾸기 · 기기 지정**(폰 측정 / 태블릿·노트북 분석 / 전자칠판 발표) 가능

### 2층: 검증된 실험실 블록 서랍 (고정 부품)
- **도입 · 설계**: 현상 그림 + 우리 생각, 이론 접기, 준비물, 안전 체크, 변인 카드(`js/report-ai.js` `vars`)
- **외부 센서**: Pico 2 W(`js/custom-lab-sensor.js`) · 버니어 Go Direct(`js/vernier-godirect.js`) · 사이언스큐브(`js/sciencecube.js`) · 블루투스 해석 센서 · 범용 UART/USB
- **휴대폰 · 수동 측정**: 카메라 맥박 · 움직임(진자·낙하·기울기) · 마이크 소리 · 빛 세기 · 다단 초시계 · 직접 표 입력
- **데이터 · 분석**: 회차 목록·CSV(`LabKit.runs`) · 공통 그래프(`LabChart` + 추세선·R²·오차 막대) · 같은 조건 반복 오차 판정 · 내 예상 ↔ 결과 비교
- **정리 · 수업 연동**: 보고서 AI · 평가 기준표(`js/assess-plan.js`) · AI 디펜스 · 프로젝터 설명 장 · 응답 퀴즈 · 교사 모아 보기

### 3층: 자유 칸 (AI 코드 마감) + 고정 연결선 (`app.classLab`)
- 블록에 없는 특수 화면·시뮬레이션·고유 계산은 **"✨ AI 자유 칸"**을 끼우고 교사 AI로 마감합니다.
- 모든 측정 블록과 자유 칸은 **표준 회차 모양(`runs`)**을 쓰고, 수업 연결은 고정 부품 **`app.classLab`**의 6개 명령만 부릅니다:
  - `saveRun(run)` · `getRuns()` · `onRunsChange(fn)` · `getStage()` · `setSummary(obj)` · `setReportContext(fn)`
- 미리보기는 안전한 격리 창(`sandbox`) + 가짜 수업 모드로 돌고, 학생이 커스텀 실험을 실제 열 때는 **교사 본인 무료 https 주소**에서 최상위 화면으로 열어 **보안(교사 로그인·AI 키 분리)과 센서 작동(블루투스·카메라)**을 둘 다 지킵니다.

---

## 5. 원본 업데이트 시: 블록 단위 AI 3방향 병합

교사 PC 저장 공간(IndexedDB)에는 커스텀 실험마다 **원본 기준 판 정보(`upstream.json` + `base/` 스냅샷)**와 **커스텀 의도 메모(`decisions`)**를 함께 보관합니다.

```mermaid
sequenceDiagram
    participant O as 메인 실험 사이트 (manifest.json)
    participant T as 교사 PC (lab-maker.html)
    participant AI as 교사 본인 AI (구독 CLI 또는 API 키)

    T->>O: 새 판 확인 (예: v1.0 → v1.1)
    O-->>T: 변경 요약 + 새 판 블록 꾸러미 내려받기
    T->>T: 1) 현재 커스텀 자동 스냅샷 백업 (1클릭 되돌리기용)
    T->>T: 2) 블록별 자동 분류 (코드로 먼저!)
    Note over T: • 원본만 바뀐 블록 → 자동 최신 반영\n• 나만 바뀐 블록 → 내 커스텀 유지\n• 둘 다 바뀐 블록 → 충돌 목록만 추출
    T->>AI: 3) 충돌 블록만 [원본 구버전 · 원본 신버전 · 내 커스텀 · 변경 메모] 전달
    AI-->>T: 4) 병합안 + 쉬운 한국어 변경 요약
    T->>T: 5) 문법 · 규약 · GLOSSARY 용어 · 보안 자동 검사
    T-->>T: 6) 비교 창 표시 → [✅ 적용] 또는 [↩ 되돌리기] → base 버전 갱신
```

- 통짜 HTML이 아니라 **블록(영역) 단위로 쪼개져 있어**, 실제로 겹친 1~2개 블록만 AI에게 넘기므로 정확도가 높고 비용도 매우 적습니다.

---

## 6. 리빌딩과 맞물린 단계별 실행 로드맵

| 순서 | 단계 이름 | 주요 작업 | 완료 확인 기준 |
|---|---|---|---|
| **Step 0** | **리빌딩 2단계 ② 마무리** | `js/lab-store.js` 정리 (PR #306 완료 대기) | 기존 실험·수업 동작 100% 그대로 유지 |
| **Step 1** | **공통 AI 연결 확장 (차용 ①)** | `js/report-ai.js` 공통 AI 입구에 `💻 내 컴퓨터 구독 AI`(`WebappIDE-ai-connect.exe` 짝 맺기) · 로컬 AI · QR 설정 옮기기 추가 | 실험 사이트에서 API 키 없이 구독 CLI로 보고서 AI·편집 채팅 작동 확인 |
| **Step 2** | **리빌딩 '새 실험 틀' = 블록 엔진 (차용 ②·④)** | 표준 회차(`runs`) · `app.classLab` · 검증 블록(센서·그래프·변인·보고서·`LabKit`)을 조립해 실행하는 **새 실험 틀** 제작 + 첫 시범 실험 1개 옮기기 + `manifest.json` 버전 표기 | 시범 실험 1개가 화면 계약 7가지 통과 + 가상 수업 시험 통과 |
| **Step 3** | **블록 제작 화면 + AI 마감 + 3방향 병합 (차용 ③·⑤)** | `projects/lab-maker.html` 추가: 메뉴·블록 끌어 놓기, 자유 칸 AI 마감 + 5중 자동 검사, 교사 PC(IndexedDB·파일) 저장, 무료 https 주소 배포, 원본 업데이트 시 **블록 단위 AI 3방향 병합** | 시범 실험 복제 → 블록 추가·AI 마감 → 배포·수업 → 메인 업데이트 → AI 병합까지 끝까지 완주 |

> **2026-12-18 — 뼈대는 실험 틀이 그림**: `LabShell.mount` 는 머리 · 단계 탭 · 단추 줄을 직접 만들지 않고, 설계도의 메뉴 → 단계, 블록 → 틀의 블록(`data-block` · `data-key`)으로 옮겨 적은 뒤 `LabKit.frame`(`js/kit/frame.js` · `js/kit/blocks.js`, 쓰는 법 `docs/kit.md`)에 넘긴다. 손으로 옮긴 보고서 실험과 블록 실험이 같은 뼈대를 쓴다(두 번 일하지 않음). 블록 안(초시계 · 표 입력 · 센서 · 판정)은 그대로 `js/lab-shell.js` 가 그린다. 기록 `docs/history/2026-12-18-block-lab-frame.md`.
