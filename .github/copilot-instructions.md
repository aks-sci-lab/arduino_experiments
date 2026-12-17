# GitHub Copilot 작업 지침 (센서 기반 실험실)

이 저장소의 최우선 규칙은 루트의 `AGENTS.md`에 있습니다. 작업 시작 전 반드시 `AGENTS.md`, `docs/lab-maker-design.md`, `docs/COPILOT-HANDOVER.md`를 먼저 읽으세요.

## 꼭 지킬 규칙
1. **쉬운 한국어 사용**: 사용자(교사)에게 쓰는 답변·화면 문구·주석은 쉬운 한국어로만 쓰고, 코딩 용어는 풀어 씁니다. 선택지를 물을 때는 1~4개 목록(추천 맨 앞)으로 제시합니다.
2. **머지 = 자동 배포**: `main`에 직접 커밋하거나 PC에서 `firebase deploy`를 실행하지 마세요. 항상 최신 `main`에서 새 브랜치를 만들어 PR을 올리고, 사용자가 명시적으로 승인하기 전에는 머지하지 마세요.
3. **순수 HTML/CSS/JS**: 빌드 도구(npm 번들러·React 등)를 도입하지 마세요. 외부 라이브러리는 CDN(jsdelivr·gstatic)만 씁니다.
4. **공통 부품·용어 준수**: 팝업·알림은 `LabKit`(`docs/kit.md`), 그래프는 `LabChart`(`js/lab-chart.js`), 과학·화면 용어는 `docs/GLOSSARY.md`(오차·질량·조작/종속/통제 변인·지지/기각)만 씁니다. 375px 폭에서 가로 스크롤 없음, 버튼 44px 이상(행사형 56px).
5. **다른 저장소 수정 금지**: `aks-sci-lab/webapp-ide`는 건드리지 않습니다.
6. **기록 파일 형식**: 큰 작업을 마치면 `docs/history/YYYY-MM-DD-짧은-이름.md`를 추가하고, 첫 줄은 반드시 `- YYYY-MM-DD: 한 일 …`로 시작합니다(`docs/HISTORY.md`에는 추가하지 않음).

## 필수 시험
PR을 올리기 전 아래 시험을 실행해 통과를 확인합니다:
- `node --check <수정한_js_파일들>`
- `node tools/run-tests.cjs calc`
- `node tools/run-tests.cjs ui --only '<관련_시험>'`
- `python3 -I -m unittest discover -s tests -p 'test_*.py'`
- 규칙(`firestore.rules`) 변경 시: `firebase emulators:exec --only firestore "node tools/run-tests.cjs rules --strict"`
