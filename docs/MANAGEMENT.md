# 통합 관리 현황

> ⚠ **아래 세션 · 브랜치 · PR 표는 2026-11-20 까지의 기록**이다. 지금 상태는 GitHub 의 PR 목록과 `docs/history/` 를 본다. 태그 뜻과 관리 방법만 지금도 쓴다.

이 문서는 **통합 관리 세션**(Claude Code 대화 "통합 관리 세션", 2026-11-03 지정)이 관리한다.
모든 세션(대화)과 GitHub 의 브랜치·PR 을 한곳에서 보고, 어느 쪽에도 짝이 없는 일을 놓치지 않기 위한 표다.

- **A. 세션 목록**: 지금 있는 대화와 각 대화가 맡은 일
- **B. 세션 없이 GitHub 에만 있는 것**: 맡은 대화가 없거나 끝난(보관된) 브랜치·PR
- **C. 정리해도 되는 브랜치**: 내용이 이미 `main` 에 다 들어간 브랜치

기준 시점: 2026-11-03. 열린 PR 5개(#33·#42·#49·#50·#51)는 사용자 지시("모든 PR 진행해")로 통합 관리 세션이 한 PR 에 모아 충돌을 풀고 머지했다.
머지·삭제는 사용자 승인 후에만 한다. 2026-11-11 부터 Claude Code 로만 작업한다. Claude Code 대화는 자기 브랜치 외에는 push·삭제 권한이 없으므로, 브랜치 삭제는 사용자가 GitHub 웹에서 한다 (`AGENTS.md` 역할 분담).

---

## 지금 현황 (2026-11-20 저녁 기준, 가장 먼저 볼 곳)

아래 A~C 는 11-14 까지의 기록이다. 그 뒤 바뀐 것은 이 칸에 모은다.

### 진행 중인 세션

| 세션 | 맡은 일 | 상태 |
|---|---|---|
| 탐구 유형 나누기 → **진행 방법 두 가지** | 선생님 결정(11-20): 보고서 실험 전부를 '7단계(보고서 순서)'와 '가설연역 6단계(문제 인식·가설 설정·탐구 설계·탐구 수행·자료 해석·결론 도출)' 두 방법으로. 선생님이 수업 만들 때 고름. 메인 목록은 지금 묶음 + 교과 배지. 첫 PR = 공통 틀 + 메인 화면 | 설계안(`docs/inquiry-types-design.md`) 고쳐 쓰고 PR 1 준비 |
| **가상 수업: 교사** (session_013iu8SQm7mPtDQdiz7jVZSH) | 선생님 지시(11-20): 사람 교사처럼 수업을 처음부터 끝까지 진행해 보고 개선점 보고. 체험교실·보고서 실험 전부, 앞으로 만드는 모든 수업. 기록 `docs/virtual-class/teacher/`, 제품 코드는 안 고침 | 11-20 시작, 필름통 로켓부터 |
| **가상 수업: 학생** (session_013iu8SNfUNmR5cbD2J1TrDF) | 사람 학생·가족처럼 폰·태블릿·노트북으로 수업에 참여해 보고 개선점 보고. 교사 세션의 수업 시나리오를 따름. 기록 `docs/virtual-class/student/` | 11-20 시작 |
| Firebase 전환: 수업 연결·조 공유 | 선생님 지시(11-20) "교사가 만든 큐알이나 사이트로 접속하지 않은 경우에는 조별 활동 필요없음" → 수업 없이 연 화면에서 조 공유 숨기기(폰 → 노트북 보내기는 남김) | 11-20 맡김 |
| 시판 블루투스 센서 해석 도구 | 버니어 Go Direct 연결(공개 방식·사용 조건 확인 먼저), **연결 10초 뒤 끊김 고치기**(선생님 실측), 아이폰 Bluefy 앱 안내, 페이지 떠날 때 블루투스 연결 끊기 | 브랜치 `claude/vernier-godirect`, 선생님 "진행" (11-20) |

### 끝난 세션 (실제 기기 확인만 남음)

| 세션 | 머지된 것 | 선생님이 확인할 것 |
|---|---|---|
| 발포비타민 필름통 로켓 | #127 행사 웹앱·팀 입장, #128 오류 안내, #129 교사 진행 화면·단계 열기, #134 수업 목록·QR·수업 마치기·메인 교사 탭, #135 🎬 발표 보기, (#130 메인 역할별 → #133) | 실제 폰 녹화·행사장 와이파이, 프로젝터 전체 화면·리모컨, 교실 뒤에서 QR 찍기 |
| Firebase 전환 | #121 전환, #131 Apps Script 정리·플랑크 선생님 화면 (→ #133) | 실제 플랑크 수업 결과 화면 |
| 보드 펌웨어 한 번에 올리기 | #132 (→ #133) | 실제 Pico 2 W 로 USB 올리기 (#132 설명 맨 위 순서) |
| 보고서 AI 피드백 | #122 (→ #124) | 실제 API 키·학교 망 |
| 퀀텀닷·데이터 가공·심박수·얼굴 심박·실험별 세션 | 11-16~11-18 머지 | 각 `AGENTS.md` 진행 기록의 '확인 필요' |

### 2026-11-20 머지 기록 (모두 배포 성공)

#127 필름통 로켓(규칙) → #128 → #129 교사 화면·단계 열기(규칙) → #133 (= #130 + #131 + #132 합침) → #134 수업 목록·QR(규칙) → #135 발표 보기. #82('내 서버 만들기')는 쓰지 않아 닫음.

### 콘솔에서 한 일 (11-20)

- 구글 로그인 오류(`client secret is invalid`): 구글 클라우드의 웹 클라이언트 보안 비밀번호를 새로 만들어 Firebase Authentication → Google 에 넣음. 같은 클라이언트를 Supabase 프로젝트도 쓰므로 그쪽에도 같은 비밀번호가 필요.
- 익명 로그인이 꺼져 학생 입장이 막혔던 것: 다시 켬('자동 정리'는 한 달 넘는 수업이면 끄기 권장).

### 지워도 되는 브랜치 (내용이 모두 main 에 있음 — 사용자가 GitHub → Branches 🗑)

11-14 뒤로 머지된 것: `claude/accel-class-share`, `claude/apps-script-self-update`, `claude/ble-explorer`, `claude/class-connect`, `claude/class-list`, `claude/class-share`, `claude/class-share-fixes`, `claude/class-share-phone`, `claude/class-stage`, `claude/custom-lab-class-share`, `claude/data-lab`, `claude/dev-data-collect`, `claude/em-induction-class-share`, `claude/env-class-share`, `claude/face-hr-devcollect`, `claude/film-rocket`, `claude/film-rocket-errmsg`, `claude/firestore-class-share`, `claude/heart-rate`, `claude/heart-rate-breath`, `claude/heart-rate-dim`, `claude/heart-rate-full`, `claude/heart-rate-phone`, `claude/home-roles`, `claude/ideal-gas-class-share`, `claude/malus-class-share`, `claude/malus-phone`, `claude/nano-class-share`, `claude/pendulum-measure`, `claude/pendulum-report`, `claude/pendulum-teacher-login`, `claude/phone-accel-freefall-phone`, `claude/pico-usb-flash`, `claude/planck-apps-script`, `claude/planck-ble-iv-sensor`, `claude/planck-cloud-share`, `claude/present-mode`, `claude/quantum-dot-lab`, `claude/remove-apps-script`, `claude/report-ai-feedback`, `claude/server-v9-heartrate`, `claude/teacher-server-maker`, `claude/ui-foundation`, `claude/ui-scroll-tabs`, `claude/update-error-detail` (+ 아래 C 의 예전 목록).

확인 뒤 지울 후보 (main 보다 커밋 1~2개 앞서 보이지만 내용은 다른 PR 로 들어갔거나 쓰지 않음): `claude/malus-device-split`·`claude/pendulum-device-split`·`claude/phone-laptop-split-accel-ff`(#118 로 합쳐 머지), `claude/stoic-archimedes-48nbsd`(#54 로 옮김), `claude/page-qr-button`(#63 과 겹쳐 안 씀), `claude/face-hr-lab`, `handoff/figure-maker-new-repo`, `claude/lesson-answers`(예전 ② 위에 쌓았던 것, `claude/lesson-answers-2` 로 다시 올림). 안티그래비티 브랜치(머지 끝남, 2026-11-27 확인): `feat/vernier-temp-lab`(#193)·`fix/vernier-ble-no-name-filter`(#194)·`feat/ble-multi-uuid-auto`(#196).

남기는 것: `main`, `dev-data`(개발 데이터), `claude/quirky-heisenberg-fdz1qp`(통합 관리 세션), `claude/vernier-godirect`(진행 중).

저장소 Settings → General → "Automatically delete head branches" 를 켜면 앞으로는 머지 때 저절로 지워진다.

---

## A. 세션 목록 (통합 관리 세션의 하위 세션)

2026-11-04 사용자 지정으로 모든 세션을 **통합 관리 세션의 하위 세션**으로 분류했다.
세션의 "부모 세션"은 처음 만들 때 정해져 나중에 바꿀 수 없으므로, **태그**로 분류한다.

| 태그 | 뜻 |
|---|---|
| `통합관리` | 모든 하위 세션 공통 (목록에서 이 태그로 모아 보기) |
| `통합관리:본부` | 통합 관리 세션 (이 대화) |
| `통합관리:실험실` | 센서 기반 실험실(`sensor-lab`) 세션 |
| `통합관리:펌웨어` | 실험실 세션 중 센서 보드 펌웨어를 맡은 세션 (`통합관리:실험실` 과 함께 붙임) |
| `통합관리:교육과정` | 교육과정 관리 개발(별개 프로젝트) 세션 |
| `통합관리:그림도구` | 문항 그림 도구(`figure-maker`) 세션 |
| `통합관리:업무데스크` | 교사 업무 데스크(`teacher-desk`) 세션 |
| `통합관리:기타` | 위 저장소에 속하지 않는 세션 |

새 세션을 만들면 이 표의 태그를 붙이고 아래 목록에 한 줄 넣는다.

```
통합 관리 세션 (본부)
├─ 실험실 (sensor-lab)            ← 통합 관리 세션이 직접 관리
│   └─ 펌웨어 개발: 공용 센서 펌웨어   ← 통합 관리 세션이 만든 하위 세션
├─ 그림도구 (figure-maker)        ← 목록만 (그 저장소의 개발 세션이 작업)
├─ 업무데스크 (teacher-desk)      ← 목록만 (총괄 세션이 요청 배분·조율)
│   └─ 총괄: 업무 데스크
│       └─ 기능별 개발 세션들 · 머지 전용 세션
├─ 교육과정 (교육과정 관리 개발)   ← 목록만 (그 프로젝트의 개발 세션이 조율)
└─ 기타
```

### A-1. 실험실 (`통합관리:실험실`)

**2026-11-14 다시 만든 실험별 하위 세션** (다른 계정의 세션 나누기를 이 계정에서 똑같이, 사용자 지시). 각 세션은 자기 파일만 고치고, 사용자가 그 대화에서 일을 시킬 때만 작업한다(진자만 바로 시작). PR·머지 소식은 통합 관리 세션에 보낸다.

| 세션 | 담당 파일 | 상태 |
|---|---|---|
| 플랑크 상수 (LED) | `projects/planck-led.html`, `js/planck-*.js` | 대기 (PR #61 머지됨, 실물 INA219/INA226 확인 남음) |
| 말루스 법칙 | `projects/malus-law.html`, `js/malus-*.js` | 대기 |
| 이상기체 상태 방정식 | `projects/ideal-gas.html`, `js/ideal-gas*.js` | 대기 |
| 전자기 유도 | `projects/em-induction.html`, `firmware/em-induction/` | 대기 (코일 전압 이름·보정 결정 남음) |
| 환경·조도·자외선·VOC | `projects/environment-lab.html` 등, `js/sensor-lab.js` 등 | 대기 |
| 가속도·자유낙하·스마트폰 가속도 | `projects/accelerometer-lab.html`, `free-fall.html`, `phone-accelerometer.html` | 대기 |
| 걷기·뛰기 판정 | `walk-run-detector/` | 대기 |
| 선생님이 만든 실험 | `projects/custom-lab.html`, `js/custom-lab*.js` | 대기 (Firestore 규칙 게시 확인 남음) |
| UI 통일성 및 최적화 | `css/lab-base.css`, `js/lab-ui.js`, 화면 배치 | 대기 (#62 머지됨) |
| 스마트폰 진자 | `projects/pendulum-*.html`, `js/pendulum-*.js`, `apps-script/Code.gs` 등 (`docs/pendulum-spec.md`) | 1~3단계 머지(#67·#68·#70), **선생님별 시트(구글 로그인) PR 작업** |
| 센서 보드 펌웨어 | `firmware/pico2w-environment/` | 기존 "펌웨어 개발: 공용 센서 펌웨어" 세션을 그대로 씀 |
| 아두이노 Nano | `firmware/nano33-ble-sense-rev2/`, `projects/arduino-nano-lab.html` | 기존 Nano 세션을 그대로 씀 |


| 세션 | 상태 | 연결된 GitHub | 남은 일 |
|---|---|---|---|
| 통합 관리 세션 (이 대화, `통합관리:본부`) | 진행 중 | `claude/quirky-heisenberg-fdz1qp` (PR #56 머지·배포 2026-11-10) | 이 문서 관리 |
| 무결성 검증 | 끝남 | PR #51 머지 (2026-11-03) | 없음 |
| 말루스의 법칙 실험 설계 | 끝남 | PR #33 머지 (2026-11-03) | 수업에서 탭 화면 확인 |
| 전자기 유도 센서 측정 웹앱 | 끝남 | PR #54 머지·배포 (2026-11-03, 통합 관리 세션이 최신 main 으로 옮김) | 실제 ADS1115 센서 시험, '코일 전압'이 단자 전압인 점을 화면에 어떻게 보일지 (이름 바꾸기 / 코일 저항 보정 / 그대로) |
| 스마트폰 가속도 센서 웹앱 | 끝남 | PR #42 머지 (2026-11-03) | 없음 (세션에 남은 질문은 모두 처리됨) |
| 이상기체 상태방정식 검증 실험 | 끝남 | PR #46 머지·배포 완료 | 실제 장비 측정 |
| LED 플랑크 상수 측정 웹앱 | 끝남 | PR #37~#45 머지·배포 완료 | 초록 LED 재측정 |
| 코드 최적화 및 무결성 검증 | 끝남 | — | 없음 |
| 펌웨어 개발: 공용 센서 펌웨어 (`통합관리:펌웨어`, 2026-11-10 만듦) | PR 올림 (2026-11-10, 사용자가 그 대화에서 직접 승인. 앞으로 통합 관리 세션이 전하는 작업은 PR 생성까지 알아서 진행) | PR #57 머지·배포 (2026-11-10, 사용자 승인으로 통합 관리 세션이 머지) | Pico 환경 센서 하나로 진행, 초기 설정 최소화(사용자 결정). 맡긴 일: ① 안정성 고치기 ② 보드 번호를 선생님 화면(`projects/board-setup.html`)에서 블루투스로 정하기(BOOTSEL 단추를 누른 동안만)·연결 시 LED ③ 설치 파일 하나로 묶기(확인 못 하면 계획만). PR 이 오면 통합 관리 세션이 메인 페이지 링크·진행 기록 추가. 그 뒤 후보: 여러 기능 동시 측정, 전자기 유도 합치기 |
| 아두이노 Nano 33 BLE Sense Rev2 페이지·펌웨어 (2026-11-13, 통합 관리 세션이 만듦) | 끝남 | PR #59 머지·배포 (2026-11-13, 사이트에 페이지 올라간 것 2026-11-14 확인) | 결정 변경(사용자 2026-11-13): 11-10 의 "아두이노용은 만들지 않음"을 바꿔 Rev2 전용 페이지(`projects/arduino-nano-lab.html`)·펌웨어(`firmware/nano33-ble-sense-rev2/`)를 추가, Pico 는 그대로. 남은 일: 실제 보드 업로드·연결 확인(±16 g, 100 Hz, 아두이노 IDE 컴파일) |
| 문서 정리 (2026-11-14, 이 PC 에서 시작한 Claude Code 대화) | PR 올림 | 브랜치 `claude/docs-status-nano-merged` | PR #59 머지 반영, 결정 목록 정리. 남은 일: 사용자 머지 결정 |
| UI 통일성 (2026-11-14, 이 PC 에서 시작한 Claude Code 대화) | PR 올림 | 브랜치 `claude/ui-foundation` | 1단계: 공통 CSS(`css/lab-base.css`)·크게 보기(Alt+B)·색 대비·가속도계 휴대폰 화면. 2단계: 조도·자외선을 환경 페이지로 합침. 3단계: 말루스·전자기 유도·자유낙하 7단계. 4단계: 만든 실험의 화면 방식 선택. 5단계: 센서 페이지 한 화면 배치. 남은 일: 사용자 PR·머지 결정, 플랑크·이상기체를 공통 7단계 부품으로 옮기기(PR #61 머지 뒤) (`AGENTS.md` UI 규칙) |
| 스마트폰 진자 (2026-11-14, 통합 관리 세션이 다시 만듦) | 선생님별 시트 PR 올림 (브랜치 `claude/pendulum-teacher-login`, 규칙 배포 필요) · 2·3단계 PR #68 머지 | PR #67·#68 머지·배포, 기본 시트 주소 PR #70 | 1단계: 측정 앱. 2·3단계: 노트북 분석 화면(조 코드 QR → 폰에서 보내기 → 표 자동 추가, T²–L 로 g), Apps Script(`apps-script/Code.gs`). 선생님별 시트: 설정 화면 구글 로그인 → Firestore `pendulumTeachers` → 우리 반 링크 `?s=`. 남은 일: 사용자 머지 결정, **Firestore 규칙 게시**, 템플릿 시트 만들기(선택), 실제 폰 확인, 4단계 보고서·AI |
| 머지 전용: 실험실 PR #49 | 보관됨 | PR #49 머지 (2026-11-03) | 없음 |
| 깃허브 작업 가져오기 | 보관됨 | — | 없음 |

### A-2. 그림도구 (`통합관리:그림도구`, 목록만)

| 세션 | 상태 | 남은 일 |
|---|---|---|
| 개발: 문항 그림 도구 (figure-maker) | 사용자 답 대기 | 2단계 시작 여부 (`aks-sci-lab/figure-maker` 저장소에서) |
| 머지 전용: 문항 그림 도구 (figure-maker) | 끝남 | 없음 |

### A-3. 업무데스크 (`통합관리:업무데스크`, 목록만)

업무 데스크는 별개 프로젝트라 작업 배분은 **총괄 세션**이 한다. 통합 관리 세션은 상태만 본다.

| 세션 | 상태 (2026-11-04) |
|---|---|
| 총괄: 업무 데스크 (요청 배분·조율) | 검토 대기 |
| └ 머지 전용: teacher-desk | 진행 중 (#74 배포 성공 0.5.68, #75 확인 중) |
| └ UI·사용성 | 끝남 (PR #76 0.5.70 준비, #75 다음 머지 권장) |
| └ 텔레그램 | 끝남 (PR #75 0.5.69, 머지 세션에 넘김) |
| └ AI | 사용자 답 대기 ("다시 시도" 대상 확인) |
| └ 브라우저 확장·외부 연동 / 출결·증 발급 / 수신함·수집 / 일정·시간표·주간 계획 | 검토 대기 |
| └ 앱 기반·설정·배포·품질 (머지 전용 세션 아래) | 끝남 (PR #66 머지) |
| └ 주간 업무 계획 설계 검토 | 보관됨 |

### A-4. 교육과정 (`통합관리:교육과정`, 목록만)

2026-11-06 에 시작된 별개 프로젝트. "교육과정 관리 개발" 세션이 아래 담당 세션들을 조율한다 (2026-11-10 기준 12개: 편제표 1단계, 수강신청 2단계, 확인서 3단계, 집계·개설 4단계, 시수 통계 5단계, 분반 편성 6단계, 분반 사례 조사, 웹 수강신청·서버, 저장·백업·배포, 전과정 자동 테스트, 자동 테스트 수정).

### A-5. 기타 (`통합관리:기타`)

| 세션 | 상태 |
|---|---|
| 손글씨 OCR 채점 기능 | 끝남 (조사 답변) |
| 서술형 평가 자동 채점 통합 (PC 연결 세션) | 보관됨 |

예전 목록에 있던 "서술형 평가 자동 채점 통합"(클라우드)·"표 내용 작성" 세션은 2026-11-04 세션 목록에 더 이상 나오지 않는다 (삭제된 것으로 보임).

---

## B. 세션 없이 GitHub 에만 있는 것

맡은 대화가 보관(archive)되었거나 처음부터 대화 밖(Copilot·GitHub 웹)에서 만들어진 것.

| 브랜치 / PR | main 보다 앞섬 | 내용 | 비고 |
|---|---|---|---|
| `handoff/figure-maker-new-repo` | 1 | 그림 도구를 새 저장소로 옮길 때 쓴 넘김용 브랜치 | 그림 도구가 새 저장소로 옮겨졌고 PR #50 도 머지되어 삭제 후보 (C 참고) |

PR #49·#54 는 2026-11-03 머지되었다.

---

## C. 정리해도 되는 브랜치 (내용이 모두 main 에 있음)

머지가 끝나 지워도 되는 브랜치 9개 (사용자 승인 2026-11-03·11-10, **사용자가 GitHub 웹에서 삭제** — 확인할 것은 이슈 #55). 2026-11-14 확인: 아직 GitHub 에 모두 남아 있음.

- `claude/gifted-keller-w81hco` (PR #51), `claude/jolly-brown-sggwyd` (PR #49), `claude/figure-maker-move` (PR #50), `ccr-d5d43435-sy4j52` (PR #42), `claude/malus-inquiry-tabs` (PR #33), `claude/firmware-stability-board-number` (PR #57), `claude/stoic-archimedes-48nbsd` (PR #54 로 옮겨 머지), `handoff/figure-maker-new-repo` (figure-maker 저장소에 같은 파일이 있는지 확인 후)
- 2026-11-14 추가 (사용자 "모든 작업 니가 진행해"): `claude/nano33-ble-sense-lab` (PR #59), `claude/docs-status-nano-merged` (PR #60), `claude/site-qr` (PR #63), `claude/handover-2026-11-14` (PR #64), `claude/ui-foundation` (PR #62), `claude/planck-ble-iv-sensor` (PR #61, 통합 관리 세션 PR 로 합쳐 머지), `claude/page-qr-button` (PR 없음, 이미 배포된 #63 `qr.html` 과 기능이 겹치고 #62 와 충돌해 쓰지 않기로 함)
- 통합 PR 의 브랜치 `claude/quirky-heisenberg-fdz1qp` 는 통합 관리 세션이 계속 쓰므로 남긴다.

지난 정리:


- 2026-11-03 정리 완료: 내용이 모두 main 에 있던 브랜치 9개를 사용자 승인으로 삭제 (이슈 #52, GitHub Copilot 수행, 통합 관리 세션에서 확인).
  `aks-sci-lab-restore-live-sensor-work`, `ccr-ac50da94-kx64gv`, `claude/keen-mccarthy-i86emx`, `claude/lucid-pasteur-bjiyj4`, `claude/modest-shannon-47w7u0`, `claude/malus-view-stability`, `lany0665-hash-motion-analysis`, `lany0665-hash-weather-stargazing-feature`, `lany0665-hash-web-page-optimization`
- 필요하면 GitHub 브랜치 화면의 "Restore" 로 되살릴 수 있다.

---

## 결정이 필요한 것 (사용자)

2026-11-14 정리 (PR #56·#57·#59·#60·#61·#62·#63·#64 는 모두 머지·배포됨. #61 은 #62 와 `AGENTS.md` 충돌을 풀어 통합 관리 세션 PR 로 머지):

1. **Firestore 규칙 배포** (PR #56 의 `customExperiments` — 배포 전에는 "새 실험 만들기" 저장이 안 됨, `docs/DEPLOY.md`)
2. Pico 센서 보드에 새 펌웨어 파일 올리기 (PR #57 — 올려야 보드 번호·LED 가 동작), 실제 보드에서 확인
3. 플랑크 블루투스 전류·전압 센서(INA219/INA226) 실물 확인 (PR #61 — 보드에 새 펌웨어, 회로: 가변저항 → 330 Ω → VIN+ → VIN− → LED → −)
3. Nano 33 BLE Sense Rev2 보드에 펌웨어 올리고 확인 (PR #59 — 아두이노 IDE 컴파일, 시리얼 모니터 `+/-16 g VERIFIED`, 100 Hz 끊김, `firmware/nano33-ble-sense-rev2/README.md`)
4. 브랜치 삭제: 위 C 의 브랜치들 (이슈 #55), `claude/nano33-ble-sense-lab` 은 지워도 되는지 승인. Settings → General 의 "Automatically delete head branches" 켜기 권장
5. GitHub 저장소 이름을 `sensor-lab` 으로 바꾸기 (저장소 설정은 사람만 바꿀 수 있음, `docs/HISTORY.md` 의 예전 안내 "저장소 이름 바꾸기" 참고)

## 관리 방법

- 새 대화를 만들거나 대화가 끝나면 A 표를 고친다.
- PR 이 머지되면 해당 브랜치를 C 로 옮긴다.
- 대화 없이 남은 브랜치가 생기면 B 에 적는다.
