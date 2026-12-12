# 진짜 저장소(에뮬레이터)로 칠판 → 폰 따라가기 확인

화면 시험(`tests/*-ui`)은 가짜 저장소라 실시간 듣기(`watchClassDoc`)를 쓰지 않고 몇 초마다 확인한다.
그래서 '폰이 새로고침해야 넘어감' 같은 실시간 연결 문제는 이 도구로만 보인다 (2026-12-12).

1. `npm i firebase-tools firebase@9.22.2` (예: `/tmp/emu`), 아무 폴더에 `firebase.json`(auth 9099, firestore 8080, 규칙 = 이 저장소 `firestore.rules`)
2. `firebase emulators:start --project demo-x --only firestore,auth`, 저장소 뿌리에서 `npx http-server -p 8000 -c-1`
3. `NODE_PATH=<playwright 있는 곳> node tools/live-firestore/follow.cjs`
   - `N=22` 넘길 장 수, `WAIT=23000` 장마다 기다리는 시간
   - `BREAK=1` 폰의 실시간 연결을 소리 없이 끊음 → 20초 안에 따라가야 함
   - `BUFFER=1` 실시간 연결 응답을 모았다 넘기는 망 흉내
   - 맨 위 `FB` 경로 = 설치한 firebase 의 compat 파일 폴더
교사는 에뮬레이터 구글 로그인(가짜 토큰)으로 수업을 만들고 🎬 발표 보기에서 ▶ 를 누른다.
