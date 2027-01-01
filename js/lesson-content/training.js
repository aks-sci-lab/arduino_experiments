/* 🎬 발표 보기 설명 화면 — 교사 연수 "웹앱 하나로 끝내는 과학실험 수업 설계 및 평가: Claude Code와 하네스 엔지니어링 활용"
   (2026-12-09 선생님 요청, 새 하네스 초안 · 하네스 분석 보고서를 내용으로)
   (2026-12-15 선생님 결정 '지금 페이지를 4교시로 늘리기' — 안티그래비티 기획안 docs/teacher-training-4h-plan.md 의 순서)
   (2026-12-22 선생님 요청 '초등생 같은 말투는 수정 · 빈 화면 점검 · 내용 오류와 예시 확인' — 듣는 사람이 교사이므로 글은 개조식 · 합니다체,
    글만 있던 장에는 그림, 숫자 · 날짜 · 단추 이름은 옛 안내문과 지금 화면에 맞춰 고침. 기록 docs/history/2026-12-22-training-content-check.md)
   (2026-12-24 선생님 요청 '불러 올 로켓 실험은 고등 버전으로 바꾸고' · '이게 이번 연수 주제야' — 1교시 로켓을 가족 체험 필름통 로켓에서
    고등 발포 비타민 로켓(vrocket)으로. 연수 주제의 내용 세 가지: ① Claude Code 로 과학 실험 설계 · 수행 · 평가 일원화 ② 학생의 AI 활용 방법 구체화 및 하네스 엔지니어링
    ③ 웹앱으로 플랑크 상수 측정 · 발포비타민 로켓 실험 수행부터 평가까지. 대상: [고등학교] 과학탐구실험1, 물리학 [12물리01-03] · [12물리03-04~05], 전자기와 양자, 물질과 에너지.
    기록 docs/history/2026-12-24-training-vrocket.md)
   (2026-12-28 선생님 결정 '실험이 70퍼센트 분량을 차지하고 나머지는 인사이트를 주는 느낌으로' · 같은 날 카드 '인사이트는 4교시에 모음' —
    1~3교시는 두 실험을 설계부터 평가까지 이어서 하고, 돌아보기(인사이트)는 4교시 50분에 모음(하네스 이야기가 끊기지 않게, 라이브 시연 13분).
    실험 = 참여 교사가 학생 자리 · 교사 자리에서 웹앱으로 설계 · 수행 · 평가까지 해 보는 시간(보고서 AI · 채점 · AI 디펜스 포함) 140분 = 로켓 70 + 플랑크 70,
    돌아보기 60분 = 시작 3분 + 3교시 끝 실험 정리 7분 + 4교시 50분. 예전 4교시 실습(내 수업 고쳐 보기 · 갈래 활동 · 설계서)은 마무리 화면의 '가져갈 자료' 탭으로 옮김.
    시험 tests/training-ui.test.cjs 가 실험 장의 분 합(전체의 68~72 %)과 4교시에 실험 장이 없는지를 봄. 기록 docs/history/2026-12-28-training-70-30.md)
   (2026-12-28 선생님 '3' = 주제 맞춤 검토의 제안 11개 모두 — 실험을 여는 장에 대상 과목 · 성취기준 한 줄(📘), 3교시 AI 시험에 '좋은 질문으로 다시 묻기',
    4교시에 'AI 활용 네 관점' 장(평가 계획서의 AI 활용 4점 · 붙여넣기 감점), 마지막 장에 'Claude Code 시작 안내' QR(projects/claude-code-start.html),
    강사 안내에 AI 질문 한도(조원 수 × 3번) · 점토(질량) 조 · 실제 답 화면 사진 준비. 기록 docs/history/2026-12-28-training-70-30.md 의 둘째 줄)
   (2026-12-29 선생님 '이 연수의 목적은 나의 노력을 어필하는게 아니라 교사들이 클로드를 이용해 쉽게 실험 수업을 계획하고 수행할 수 있는 여건을 마련해 주는거야
    1. 실험 수업을 하기 어려운 이유 조사 2. 클로드가 어떻게 도움을 주는가 3. 그래서 실제 실험이 어떻게 이루어지는가 이런 내용을 꼭 넣고 싶어' · 같은 날 카드 '내 수업 첫걸음으로 바꿈' —
    시작(6분)을 목적 · 어려움 조사(응답 + 전국 교사 814명 조사) · Claude 의 도움 · 오늘의 순서 네 장으로, 3교시 끝(4분)은 '오늘 가장 줄어든 어려움'으로 닫고,
    4교시는 사이트를 만든 과정 이야기(안내문 458줄 · 자동 시험 장)를 빼고 '내 실험 수업 부탁 글 쓰기 8분'과 참여 교사 주제의 시연으로. 실험 140분은 그대로(로켓 67 + 플랑크 73).
    같은 날 '말투 교정이 필요해 … 일상생활에서 잘 쓰지 않는 말투가 많아' — 끝말(~함 · ~기)은 두고 낯선 말을 교사가 평소 쓰는 말로:
    짚을 말 → 강조할 점, 씀 · 봄 · 잼 · 엶 → 작성함 · 확인함 · 측정함 · 열림, 단추 → 버튼, 물음 → 질문, 풀이 → 답, 까닭 → 이유, 견주다 → 비교하다, 띠 → 화면 아래,
    교사 자리 → 교사 역할, AI 시험 · 자동 시험 → AI 테스트 · 자동 테스트. 로켓 · 플랑크 · 교사 화면에 실제로 있는 이름(‘🧪 연습용 값 만들기’ · ‘우리 조 판정’ 등)은 그 화면 그대로.
    기록 docs/history/2026-12-28-training-70-30.md 의 여섯째 줄)
   (2026-12-29 선생님 '학생들이 사용하는 AI는 API 방식으로 사용하는 것 만 가능하게 하고 … 연수 듣는 교사들에게 안내할거야' · 'api 방식에 대해 소개할거야(개인정보 보호 및
    사용자 데이터 학습에 사용하는 관점에서 필요성을 어필할 수 있을거 같아)' · '평가 계획서 작성부터 보고서 평가까지 일관되게 하는 방안까지 같이 연구해서 연수에 적용해' —
    학생 AI 규칙(PR 361: 수업마다 붙는 규칙 · 항목마다 질문 횟수 · 내 생각 먼저 쓰기 · 힌트만 · AI 답과 비교)이 들어간 화면에 맞춤. 4교시에 '학생 AI 규칙 네 가지' ·
    '학생 AI 를 API 로 연결하는 이유' · '평가의 한 흐름' 세 장(예전 '네 가지 약속' · '자동으로 남는 과정 기록' 장을 바꾸고 한 장을 더함, 4교시 38분은 그대로),
    2 · 3교시 AI 테스트 장 · 채점 장 · 강사용 안내를 새 화면 순서로. 예전 안내의 'AI 질문 한도(조원 수 × 3번)' 는 '항목마다 질문 횟수 + AI 요금 안전 한도' 로 바뀜.
    API 장에는 '모두 안전' 이라고 쓰지 않음: 회사 · 요금제마다 다르고(Gemini 무료 키 · 만 18세 미만), 문장 속의 이름은 지우지 못함. 기록 docs/history/2026-12-29-training-student-ai.md)
   (2027-01-02 사용자 카드 '1교시 미리 보기 + 보내 보기' — 2026-12-29 가상 연수에서 참여 교사 다섯 명이 낸 제안: 시작에 '부탁 글 하나로 만든 화면'(5분)을 먼저 보고,
    플랑크는 조마다 한 색만 잰 뒤 🏫 반 전체 값으로 h 를 구하고(26 → 15분), 4교시에 부탁 글을 Claude 에 보내 한 번 고침(14분). 학생 AI 다섯 장(11분)은 AI 디펜스 바로 뒤인 3교시 끝으로.
    실험 140 → 124분(62 %) = 로켓 62 + 플랑크 62. 기록 docs/history/2027-01-02-training-preview-send.md)
   형식은 js/lesson-slides.js 맨 위. 같은 약속: 한 장에 일 하나 · 전자칠판 글 80자 안('🔧 강사용' 빼고) · 같은 것 두 번 묻지 않기.

   대상·시간: 초보·중급 교사 20~30명(가정), 노트북 한 대씩(폰으로 들어와도 됨), 4명 1조, 50분 × 4교시(2026-12-24 선생님 확인)
     1교시 — 시작(11분: 목적 · 어려움 조사 · Claude 의 도움 · 부탁 글로 만든 화면 미리 보기 · 오늘의 순서) + 로켓 실험 ① 설계 · 측정 · 가설 검증: 고등 발포 비타민 로켓 1 목적 ~ 6 결과(39분)
     2교시 — 로켓 평가: 7 결론 보고서 쓰기 → 보고서 AI 테스트 · 최종 제출 → 교사 역할(진행 상황 · 보고서 채점)(23분) + 플랑크 실험 ① 예상과 설계: 1 목적 ~ 5 데이터 첫 장(27분)
     3교시 — 플랑크 실험 ② 측정과 h 구하기: 5 데이터(조마다 한 색) · 6 결과(🏫 반 전체 값 → h) · 7 결론(15분) → 보고서 AI 테스트 · 최종 제출 → 🎓 AI 디펜스 → 교사 역할(20분)
            + 학생 AI(규칙 네 가지 · API 로 연결하는 이유 · 금지할까 관리할까 · AI 활용 네 관점 · 평가의 한 흐름 11분) + 실험 정리(4분)
     4교시 — 돌아보기: 비유 · 세 가지 → 하네스 → 확인(지름길 · 기준은 먼저 · 숫자로) → 라이브 시연 10분(24분)
            + 마무리: 내 실험 수업 부탁 글 쓰기 8분 · Claude 에 보내고 한 번 고치기 14분 · 다음 주에 해 볼 한 가지 · 가져갈 자료(26분)

   key 가 'my-tr-…' 인 장 = 참여 교사 노트북에 답 칸(resp), 전자칠판에 수·막대·글 모음.
   key 가 'tr-go-<실험>' 인 장 = ▶ 를 한 번 더 누르면 함께 만든 발포 비타민 로켓(고등) · 플랑크 수업이 전자칠판(교사 화면)과 참여 교사 화면에 함께 열림(js/class-teacher.js visitOpen, js/training.js goSync).
   key 가 'tr-go-<실험>-<단계>' 인 장 = 전자칠판에는 할 일이 남고, 참여 교사 화면은 그 수업의 그 단계로 바로 열림. 둘 다 다른 장으로 가면 접힘.
   끝에 '-2' 같은 숫자가 붙은 key = 같은 수업 · 같은 단계를 여는 또 다른 장(js/class-cloud.js visitKey). 같은 수업을 다시 열면 그 수업이 멈춘 장에서 이어짐(3교시 'tr-go-planck-2'). 같은 단계를 여는 두 장: 2교시 'tr-go-vrocket-conclusion' · '-2', 3교시 'tr-go-planck-conclusion' · '-2'.
   key 가 'tr-tab-<탭>' 인 장 = 참여 교사 화면 마무리의 작은 탭(sum·mine·seed·tree·sheet)이 그 장을 따라 바뀜(js/training.js followTab). 지금은 tr-tab-seed(부탁 글 쓰기) · tr-tab-seed-2(보내고 고치기) · tr-tab-mine(가져갈 자료).
   key 가 'tr-desk-…' 인 장 = 교사 역할 장(진행 상황 · 보고서 채점 · 디펜스 답). 'tr-desk-progress' 는 참여 교사 화면 2교시의 [data-lesson-at] 자리(개발자 모드 단추)와 짝.
   실험 장 = key 가 tr-go-… · tr-desk-… 이거나 my-tr-ai 인 장 (시험이 이 장들의 분 합을 셈: 전체의 60~64 %, 1~3교시에만 있고 4교시에는 없음).
   그 밖의 key(tr-three·tr-manage·tr-criteria·tr-shortcut) = 참여 교사 화면(projects/training.html)의 [data-lesson-answer] 와 짝 — 풀이를 열면 함께 열림.

   그림: 아래 '그림 조각'(네모 · 글 · 화살표 · 기기 · 사람)을 모아 그림. 장 옆 그림은 FIG, 그림 카드 줄(flow)은 cards() 로 만듦.
   장 머리말('💡 개념 풀이' 등)과 안내 글은 학생용이라, 맨 아래에서 장마다 words 로 연수용 글을 넣음(js/lesson-slides.js words). */
(function (root, factory) {
    var data = factory();
    if (typeof module === 'object' && module.exports) module.exports = data;
    if (root) {
        var LC = root.LessonContent || (root.LessonContent = { _wait: {}, add: function (k, v) { this._wait[k] = v; } });
        LC.add(data.key, data.lesson);
    }
})(typeof self !== 'undefined' ? self : typeof globalThis !== 'undefined' ? globalThis : null, function () {
    'use strict';

    /* ===================== 그림 조각 ===================== */
    var INK = '#37474f', PRI = '#1565c0', SOFT = '#e3f2fd', GRN = '#2e7d32', GSOFT = '#e8f5e9', AMB = '#ef6c00', ASOFT = '#fff3e0',
        RED = '#c62828', RSOFT = '#ffebee', LINE = '#b0bec5', PALE = '#eceff1', WHITE = '#fff', MUTE = '#607d8b';
    var r1 = function (n) { return Math.round(n * 10) / 10; };
    function svg(w, h, label, inner) { return '<svg viewBox="0 0 ' + w + ' ' + h + '" role="img" aria-label="' + label + '">' + inner + '</svg>'; }
    function at(x, y, inner, s) { return '<g transform="translate(' + x + ' ' + y + ')' + (s ? ' scale(' + s + ')' : '') + '">' + inner + '</g>'; }
    function box(x, y, w, h, fill, stroke, rx, sw) { return '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="' + (rx == null ? 4 : rx) + '" fill="' + (fill || 'none') + '"' + (stroke ? ' stroke="' + stroke + '" stroke-width="' + (sw || 2.5) + '"' : '') + '/>'; }
    // 글: thin = 보통 굵기(작은 설명 줄), 기본은 굵게
    function txt(x, y, s, size, fill, anchor, thin) { return '<text x="' + x + '" y="' + y + '" font-size="' + (size || 12) + '" fill="' + (fill || INK) + '" text-anchor="' + (anchor || 'middle') + '"' + (thin ? '' : ' font-weight="700"') + '>' + s + '</text>'; }
    function ln(x1, y1, x2, y2, c, sw, dash) { return '<line x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '" stroke="' + (c || INK) + '" stroke-width="' + (sw || 2.5) + '" stroke-linecap="round"' + (dash ? ' stroke-dasharray="' + dash + '"' : '') + '/>'; }
    function dot(x, y, r, fill, stroke, sw) { return '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + (fill || 'none') + '"' + (stroke ? ' stroke="' + stroke + '" stroke-width="' + (sw || 2.5) + '"' : '') + '/>'; }
    function pth(d, fill, stroke, sw) { return '<path d="' + d + '" fill="' + (fill || 'none') + '"' + (stroke ? ' stroke="' + stroke + '" stroke-width="' + (sw || 2.5) + '" stroke-linecap="round" stroke-linejoin="round"' : '') + '/>'; }
    function arr(x1, y1, x2, y2, c, sw) {
        var a = Math.atan2(y2 - y1, x2 - x1), h = 8, k = c || INK;
        return ln(x1, y1, r1(x2 - Math.cos(a) * 4), r1(y2 - Math.sin(a) * 4), k, sw || 2.5) +
            '<path d="M' + x2 + ' ' + y2 + 'L' + r1(x2 - h * Math.cos(a - 0.5)) + ' ' + r1(y2 - h * Math.sin(a - 0.5)) + 'L' + r1(x2 - h * Math.cos(a + 0.5)) + ' ' + r1(y2 - h * Math.sin(a + 0.5)) + 'Z" fill="' + k + '"/>';
    }
    function lines(x, y, w, n, gap, c) { var s = '', i; for (i = 0; i < n; i++) s += ln(x, y + i * gap, x + (i === n - 1 && n > 1 ? r1(w * 0.6) : w), y + i * gap, c || LINE, 3); return s; }
    function pill(x, y, w, h, s, fill, c, size) { return box(x, y, w, h, fill || SOFT, c || PRI, h / 2, 2) + txt(x + w / 2, r1(y + h / 2 + (size || 12) * 0.36), s, size || 12, c || PRI); }
    // 기기: 전자칠판(받침까지 h + 9) · 노트북(화면은 가운데 80 %, 받침까지 h + 8) · 폰
    function board(x, y, w, h, inner) { return at(x, y, box(0, 0, w, h, WHITE, INK, 4, 3) + ln(w / 2, h + 2, w / 2, h + 7, INK, 3) + ln(r1(w / 2 - w * 0.16), h + 8, r1(w / 2 + w * 0.16), h + 8, INK, 3) + (inner || '')); }
    function laptop(x, y, w, h, inner) { return at(x, y, box(r1(w * 0.1), 0, r1(w * 0.8), h, WHITE, INK, 3) + pth('M0 ' + (h + 8) + 'L' + r1(w * 0.1) + ' ' + (h + 1) + 'H' + r1(w * 0.9) + 'L' + w + ' ' + (h + 8) + 'Z', LINE, INK, 2) + (inner || '')); }
    function phone(x, y, w, h, inner) { return at(x, y, box(0, 0, w, h, WHITE, INK, r1(w * 0.16)) + ln(r1(w / 2 - w * 0.14), h - 4, r1(w / 2 + w * 0.14), h - 4, INK, 1.5) + (inner || '')); }
    // 사람(머리 + 어깨, 28 × 33) · AI(둥근 네모, 30 × 30)
    function person(x, y, s, fill) { return at(x, y, pth('M0 33 Q0 19 14 19 Q28 19 28 33 Z', fill || SOFT, INK) + dot(14, 9, 8, fill || SOFT, INK), s); }
    function chip(x, y, s, fill) { return at(x, y, box(0, 0, 30, 30, fill || PRI, null, 7) + txt(15, 20.5, 'AI', 15, WHITE), s); }
    // 문서(귀 접힌 종이, 줄 n개)
    function doc(x, y, w, h, n, fill) { return at(x, y, pth('M0 0 H' + (w - 10) + ' L' + w + ' 10 V' + h + ' H0 Z', fill || WHITE, INK) + pth('M' + (w - 10) + ' 0 V10 H' + w, 'none', INK, 2) + (n ? lines(7, 17, w - 14, n, r1((h - 28) / Math.max(1, n - 1))) : '')); }
    // 작은 표시: 자물쇠 · 과녁 · 확인(동그라미) · 확인(획만) · 가위표 · 금지 · 주의 · 톱니 · 연필 · 마우스 화살표 · 초시계 · 책 · 플라스크 · LED
    function lock(x, y, s, c, open) { var k = c || INK; return at(x, y, pth(open ? 'M8 14 V9 a7 7 0 0 1 14 0' : 'M8 14 V9 a7 7 0 0 1 14 0 V14', 'none', k, 3.2) + box(3, 14, 24, 17, k, null, 4) + dot(15, 22.5, 2.8, WHITE), s); }
    function target(x, y, s, c) { var k = c || RED; return at(x, y, dot(15, 15, 13.5, WHITE, k, 3) + dot(15, 15, 7.5, WHITE, k, 3) + dot(15, 15, 2.5, k), s); }
    function tick(x, y, s, c) { return at(x, y, dot(15, 15, 15, c || GRN) + pth('M7.5 15.5 L13 21 L23 9.5', 'none', WHITE, 4), s); }
    function chk(x, y, c) { return at(x, y, pth('M-5 0 L-1.5 4 L6 -5', 'none', c || GRN, 3)); }
    function cross(x, y, c) { return at(x, y, pth('M-5 -5 L5 5 M5 -5 L-5 5', 'none', c || RED, 3)); }
    function ban(x, y, r) { return dot(x, y, r, 'none', RED, 4) + ln(r1(x - r * 0.7), r1(y - r * 0.7), r1(x + r * 0.7), r1(y + r * 0.7), RED, 4); }
    function warn(x, y, s) { return at(x, y, pth('M15 2 L29 27 H1 Z', ASOFT, AMB, 3) + ln(15, 11, 15, 18, AMB, 3) + dot(15, 22.5, 1.8, AMB), s); }
    function gear(x, y, s, c) { var k = c || INK; return at(x, y, '<circle cx="15" cy="15" r="11.5" fill="none" stroke="' + k + '" stroke-width="7" stroke-dasharray="4.5 4.53"/>' + dot(15, 15, 9, k) + dot(15, 15, 4, WHITE), s); }
    function pencil(x, y, s, rot) { return '<g transform="translate(' + x + ' ' + y + ') rotate(' + (rot == null ? 38 : rot) + ') scale(' + (s || 1) + ')">' + pth('M-4 -22 H4 V10 L0 20 L-4 10 Z', '#ffca28', INK, 2) + pth('M-4 -22 H4 V-15 H-4 Z', '#ef9a9a', INK, 2) + pth('M-2 15 L0 20 L2 15 Z', INK) + '</g>'; }
    function cursor(x, y, s) { return at(x, y, pth('M0 0 V17 L4.6 12.6 L7.8 20 L11 18.6 L7.9 11.4 H14 Z', WHITE, INK, 2), s); }
    function watch(x, y, s) { return at(x, y, box(12, 0, 6, 5, INK, null, 1) + dot(15, 18, 12.5, WHITE, INK, 3) + ln(15, 18, 15, 10, INK) + ln(15, 18, 21, 21, RED), s); }
    function book(x, y, s) { return at(x, y, pth('M0 4 Q10 -2 20 4 V28 Q10 22 0 28 Z', WHITE, INK) + pth('M20 4 Q30 -2 40 4 V28 Q30 22 20 28 Z', WHITE, INK) + ln(5, 10, 15, 8.5, LINE, 2) + ln(5, 16, 15, 14.5, LINE, 2) + ln(25, 8.5, 35, 10, LINE, 2) + ln(25, 14.5, 35, 16, LINE, 2), s); }
    function flask(x, y, s) { return at(x, y, pth('M7 1 H15 V11 L22 27 H0 L7 11 Z', SOFT, PRI) + ln(5, 1, 17, 1, PRI, 3) + dot(9, 21, 2, PRI) + dot(14, 18, 1.5, PRI), s); }
    function led(x, y, c, s) { return at(x, y, pth('M0 14 a10 10 0 0 1 20 0 V26 H0 Z', c, INK) + box(-3, 26, 26, 4, INK, null, 1) + ln(6, 31, 6, 46, INK) + ln(14, 31, 14, 41, INK) + ln(10, -4, 10, -10, c, 3) + ln(-4, 1, -9, -4, c, 3) + ln(24, 1, 29, -4, c, 3), s); }
    // 말풍선(꼬리는 아래, tx = 꼬리 자리 0~1) · 막대 그래프 · 표 · 물결(센서 값)
    function bubble(x, y, w, h, fill, stroke, tx) {
        var t = r1(x + w * (tx == null ? 0.25 : tx)), f = fill || SOFT, k = stroke || PRI;
        return box(x, y, w, h, f, k, Math.min(12, h / 2)) + pth('M' + (t - 6) + ' ' + (y + h) + ' L' + (t - 2) + ' ' + (y + h + 9) + ' L' + (t + 7) + ' ' + (y + h), f, k) + ln(t - 4.5, y + h - 0.5, t + 5.5, y + h - 0.5, f, 3);
    }
    function bars(x, y, w, h, vals, c) { var n = vals.length, bw = w / (n * 1.6), s = ln(x, y + h, x + w, y + h, INK, 2), i; for (i = 0; i < n; i++) s += box(r1(x + bw * 0.3 + i * bw * 1.6), r1(y + h - h * vals[i]), r1(bw), r1(h * vals[i]), c || PRI, null, 1.5); return s; }
    function grid(x, y, w, h, cols, rows, head) {
        var s = box(x, y, w, h, WHITE, INK, 3) + (head ? box(x + 1.5, y + 1.5, w - 3, r1(h / rows - 1.5), head, null, 2) : ''), i;
        for (i = 1; i < cols; i++) s += ln(r1(x + w * i / cols), y, r1(x + w * i / cols), y + h, INK, 1.5);
        for (i = 1; i < rows; i++) s += ln(x, r1(y + h * i / rows), x + w, r1(y + h * i / rows), INK, 1.5);
        return s;
    }
    function wave(x, y, c) { return pth('M' + x + ' ' + y + ' q4 -11 8 0 t8 0 t8 0', 'none', c || PRI); }
    // 작은 QR 모양(30 × 30, 진짜 QR 아님 — '찍는 곳' 표시)
    function qrMark(x, y, s) {
        var f = function (a, b) { return box(a, b, 9, 9, WHITE, INK, 1, 2.4) + box(a + 3, b + 3, 3, 3, INK, null, 0.5); }, m = '';
        [[13, 1], [17, 5], [13, 9], [1, 13], [5, 17], [9, 13], [13, 13], [17, 17], [21, 13], [25, 17], [13, 21], [17, 25], [21, 21], [25, 25], [21, 29 - 4], [13, 17]].forEach(function (p) { m += box(p[0], p[1], 4, 4, INK, null, 0.5); });
        return at(x, y, f(0, 0) + f(21, 0) + f(0, 21) + m, s);
    }
    // 그림 카드 줄(flow): [번호, 그림 조각(120 × 90 안에 그림), 글] … — 칸이 적어 카드가 넓을수록 옆 여백을 둬 그림 높이를 비슷하게
    function cards(list) {
        var pad = list.length === 2 ? 60 : list.length === 3 ? 20 : 0;
        return list.map(function (x) { return { n: x[0], img: '<svg viewBox="' + (-pad) + ' 0 ' + (120 + 2 * pad) + ' 90">' + x[1] + '</svg>', t: x[2] }; });
    }

    /* ===================== 그림 카드 줄에 쓰는 그림 (120 × 90) ===================== */
    var I = {};
    I.rocket = pth('M60 5 L73 27 H47 Z', AMB, INK) + box(47, 27, 26, 34, WHITE, INK, 2) + box(44, 61, 32, 7, INK, null, 2) + dot(50, 77, 4, SOFT, PRI, 2) + dot(61, 82, 5, SOFT, PRI, 2) + dot(72, 76, 3.5, SOFT, PRI, 2) +
        ln(31, 28, 31, 48, LINE, 3) + ln(89, 28, 89, 48, LINE, 3) + ln(22, 40, 22, 56, LINE, 3) + ln(98, 40, 98, 56, LINE, 3);
    I.think = bubble(12, 8, 48, 36, SOFT, PRI, 0.3) + txt(36, 34, '?', 24, PRI) + book(62, 40, 1.25);
    I.launch = at(4, 6, I.rocket, 0.78) + watch(72, 26, 1.35);
    // 가설 판정(차이 > 오차 → 지지 · 기각 · 보류) · 설명 장 · 측정 · 기록
    I.judge = box(6, 8, 108, 32, WHITE, INK, 8) + txt(60, 29.5, '차이 &gt; 오차 ?', 13.5, PRI) + pill(6, 52, 32, 24, '지지', GSOFT, GRN, 11.5) + pill(44, 52, 32, 24, '기각', RSOFT, RED, 11.5) + pill(82, 52, 32, 24, '보류', PALE, MUTE, 11.5);
    I.slide = board(14, 10, 72, 48, lines(10, 13, 52, 3, 11)) + lock(90, 34, 0.95, GRN, true);
    I.measure = phone(18, 8, 38, 72, wave(7, 26) + box(6, 40, 26, 9, SOFT, PRI, 3, 1.5) + box(6, 54, 26, 9, PRI, null, 3)) + watch(68, 24, 1.3);
    I.record = grid(12, 14, 66, 56, 3, 4, SOFT) + tick(76, 46, 1.2);
    I.pkLook = board(12, 8, 96, 60, led(12, 16, '#e53935', 0.62) + led(42, 16, '#43a047', 0.62) + led(72, 16, PRI, 0.62) + txt(18, 55, 'A', 10) + txt(48, 55, 'B', 10) + txt(78, 55, 'C', 10));
    I.pkConcept = board(12, 8, 96, 60, txt(48, 37, 'eV₀ ≈ hf', 17, PRI));
    I.pkVars = box(16, 6, 88, 78, WHITE, INK, 6) + tick(24, 13, 0.5) + ln(46, 20, 94, 20, PRI, 4) + lock(24, 31, 0.5) + ln(46, 39, 94, 39, LINE, 4) + lock(24, 49, 0.5) + ln(46, 57, 94, 57, LINE, 4) +
        pth('M30 78 L36 68 H24 Z', GRN) + pth('M52 68 L58 78 H46 Z', LINE);
    I.askWrite = bubble(6, 18, 108, 38, SOFT, PRI, 0.2) + txt(60, 43, '“대신 써 줘”', 13, PRI);
    I.askCalc = bubble(6, 18, 108, 38, SOFT, PRI, 0.2) + txt(60, 43, '“h 를 계산해 줘”', 11.5, PRI);
    I.paste = box(14, 16, 36, 50, WHITE, INK, 4) + box(23, 10, 18, 11, LINE, INK, 3, 2) + lines(21, 32, 22, 3, 10) + arr(56, 42, 70, 42, AMB, 3) + doc(74, 14, 34, 54, 3);
    I.noWrite = pencil(60, 46, 1.5) + ban(60, 45, 31);
    I.askBack = bubble(6, 24, 30, 26, SOFT, PRI, 0.3) + txt(21, 44, '?', 17, PRI) + bubble(45, 12, 30, 26, SOFT, PRI, 0.3) + txt(60, 32, '?', 17, PRI) + bubble(84, 24, 30, 26, WHITE, LINE, 0.3) + txt(99, 44, '?', 17, LINE);
    I.noCalc = box(40, 10, 40, 64, WHITE, INK, 5) + box(46, 16, 28, 14, SOFT, PRI, 2, 1.5) + [0, 1, 2, 3, 4, 5].map(function (i) { return dot(50 + (i % 3) * 10, 42 + Math.floor(i / 3) * 12, 3, INK); }).join('') + ban(60, 45, 31);
    I.textbook = book(22, 20, 1.9);
    I.draft = doc(36, 10, 48, 68, 3);
    I.prompt = person(8, 40, 1.25) + bubble(48, 12, 62, 34, SOFT, PRI, 0.15) + lines(56, 24, 46, 2, 11, PRI);
    I.answer = chip(10, 44, 1.1) + bubble(48, 12, 62, 34, GSOFT, GRN, 0.15) + txt(79, 36, '?  ?', 16, GRN);
    I.verify = doc(30, 10, 48, 68, 3) + tick(64, 48, 1.15);
    I.final = doc(36, 10, 48, 68, 5) + box(37.5, 11.5, 36, 9, PRI, null, 1);
    I.bars = bars(20, 12, 80, 60, [0.5, 0.95, 0.7, 0.35]);
    I.graph = ln(24, 72, 100, 72, INK, 3) + ln(24, 72, 24, 12, INK, 3) + ln(30, 64, 94, 22, PRI, 3) + [[36, 62], [52, 48], [66, 42], [82, 28]].map(function (p) { return dot(p[0], p[1], 4, WHITE, PRI); }).join('');
    I.maker = chip(14, 26, 1.35) + txt(88, 57, '&lt;/&gt;', 24, INK);
    I.checker = chip(8, 26, 1.35, GRN) + box(62, 10, 50, 68, WHITE, INK, 5) + [0, 1, 2].map(function (i) { return chk(74, 27 + i * 18) + ln(84, 27 + i * 18, 104, 27 + i * 18, LINE, 3); }).join('');
    I.approver = person(20, 10, 2) + tick(74, 42, 1.25);
    I.idea = dot(60, 34, 20, '#fff59d', INK) + box(52, 54, 16, 12, LINE, INK, 2, 2) + ln(60, 4, 60, 9, AMB, 3) + ln(32, 14, 36, 18, AMB, 3) + ln(88, 14, 84, 18, AMB, 3) + ln(24, 36, 30, 36, AMB, 3) + ln(96, 36, 90, 36, AMB, 3);
    I.say = person(6, 42, 1.2) + bubble(44, 14, 44, 30, SOFT, PRI, 0.15) + lines(52, 25, 28, 2, 9, PRI) + chip(92, 50, 0.85);
    I.tests = box(30, 6, 60, 76, WHITE, INK, 5) + [0, 1, 2, 3].map(function (i) { return chk(44, 22 + i * 16) + ln(54, 22 + i * 16, 80, 22 + i * 16, LINE, 3); }).join('');
    I.beforeAfter = box(6, 20, 46, 40, PALE, INK, 4) + txt(29, 46, '전', 15, MUTE) + arr(56, 40, 66, 40, PRI, 3) + box(68, 20, 46, 40, GSOFT, GRN, 4) + txt(91, 46, '후', 15, GRN);
    I.editPage = laptop(10, 12, 92, 56, lines(18, 14, 50, 2, 11) + box(18, 34, 44, 10, '#fff59d', AMB, 2, 1.5)) + pencil(96, 44, 1.1);
    I.sheet = doc(30, 4, 60, 82, 0) + [0, 1, 2, 3, 4].map(function (i) { return dot(42, 20 + i * 14, 4, PRI) + ln(52, 20 + i * 14, 80, 20 + i * 14, LINE, 3); }).join('');
    I.chips = [0, 1, 2].map(function (i) { return box(6, 16 + i * 22, 38, 14, WHITE, INK, 7, 2); }).join('') + arr(50, 45, 62, 45, PRI, 3) +
        box(66, 10, 48, 20, RSOFT, RED, 5, 2) + box(66, 35, 48, 20, SOFT, PRI, 5, 2) + box(66, 60, 48, 20, GSOFT, GRN, 5, 2);

    // 2026-12-28 실험 70 %: 전류–전압 그래프(직선 부분을 전류 0 까지 연장 → V₀) · V₀–f 직선의 기울기 = h / e · 채점 기준표(상 · 중 · 하) · AI 디펜스(AI 가 묻고 학생이 답함)
    I.iv = ln(22, 70, 106, 70, INK, 3) + ln(22, 70, 22, 10, INK, 3) + pth('M26 68 H58 Q70 68 77 52 L95 14', 'none', PRI, 3.5) + ln(69, 70, 77, 52, AMB, 3, '4 4') + dot(69, 70, 4, WHITE, AMB) +
        txt(69, 87, 'V₀', 12.5, AMB) + txt(13, 17, 'I', 12, MUTE) + txt(104, 87, 'V', 12, MUTE);
    I.hfit = I.graph + pth('M52 50 H76 V34', 'none', AMB, 2.5) + txt(97, 52, 'h / e', 12.5, AMB);
    I.grade = doc(8, 10, 48, 70, 4) + pill(66, 10, 46, 21, '상', GSOFT, GRN, 12) + pill(66, 35, 46, 21, '중', SOFT, PRI, 12) + pill(66, 60, 46, 21, '하', PALE, MUTE, 12);
    I.defense = chip(6, 48, 1.15) + bubble(34, 8, 44, 32, SOFT, PRI, 0.2) + txt(56, 31, '?', 20, PRI) + person(84, 46, 1.2) + ln(48, 66, 78, 66, LINE, 3, '4 5');
    // 2026-12-28 AI 활용 네 관점: 구체성(무엇이 궁금한지 과녁처럼 밝힘) · 근거 제공(초안 + 데이터 표) · 생각을 묻기(답 대신 확인을 물음) · 다시 묻기(초안 · 계산 결과를 붙여 질문을 고쳐 보냄)
    I.askSpec = bubble(8, 16, 104, 44, SOFT, PRI, 0.2) + target(18, 23, 1) + lines(56, 31, 46, 2, 13, PRI);
    I.evid = doc(8, 14, 42, 60, 3) + txt(61, 52, '+', 22, PRI) + grid(72, 20, 42, 48, 2, 3, SOFT);
    I.askThink = bubble(6, 18, 108, 38, SOFT, PRI, 0.2) + txt(60, 43, '“이 해석이 맞나?”', 11.5, PRI);
    I.reask = doc(6, 30, 30, 42, 2) + grid(40, 40, 30, 32, 2, 2, SOFT) + bubble(48, 6, 66, 28, SOFT, PRI, 0.2) + lines(56, 15, 50, 2, 9, PRI) + pth('M22 24 Q30 10 44 14', 'none', AMB, 2.5) + pth('M44 14 L37.5 9.5 M44 14 L37 17.5', 'none', AMB, 2.5);
    // 2026-12-29 학생 AI 규칙 네 가지 · API 를 쓰는 이유 · 평가의 한 흐름 (선생님 '학생들이 사용하는 AI는 API 방식으로 사용하는 것 만 가능하게', '질문 횟수는 정할 수 있게 해',
    //  'api 방식에 대해 소개할거야(개인정보 보호 및 사용자 데이터 학습에 사용하는 관점에서)', '평가 계획서 작성부터 보고서 평가까지 일관되게 하는 방안까지 같이 연구해서 연수에 적용해')
    I.promise = doc(32, 18, 56, 64, 4) + dot(60, 14, 8, RED, INK, 2) + ln(60, 22, 60, 31, INK, 3);
    I.hint = chip(10, 44, 1.1) + bubble(48, 12, 62, 34, GSOFT, GRN, 0.15) + txt(79, 35, '힌트', 15, GRN);
    I.compare = doc(4, 20, 32, 50, 2) + doc(44, 20, 32, 50, 2, GSOFT) + doc(84, 20, 32, 50, 3) + txt(20, 14, '초안', 10.5, MUTE) + txt(60, 14, '힌트', 10.5, GRN) + txt(100, 14, '제출', 10.5, MUTE);
    I.onlySite = laptop(14, 10, 92, 54, at(31, 12, chip(0, 0, 1))) + tick(82, 50, 0.9);
    I.twoAsk = bubble(6, 24, 30, 26, SOFT, PRI, 0.3) + txt(21, 44, '?', 17, PRI) + bubble(45, 24, 30, 26, SOFT, PRI, 0.3) + txt(60, 44, '?', 17, PRI) + bubble(84, 24, 30, 26, WHITE, LINE, 0.3) + cross(99, 37);
    I.process = bubble(6, 18, 108, 38, SOFT, PRI, 0.2) + txt(60, 43, '“해 봤는데 막힘”', 11.5, PRI);
    I.noAccount = person(8, 30, 1.3) + box(58, 22, 52, 36, WHITE, INK, 4) + dot(71, 36, 5, SOFT, INK, 2) + lines(82, 32, 20, 2, 9) + ln(64, 50, 104, 50, LINE, 3) + ban(84, 40, 26);
    I.noTrain = doc(4, 18, 36, 54, 3) + ln(46, 45, 70, 45, MUTE, 3, '5 5') + pth('M51 38 L65 52 M65 38 L51 52', 'none', RED, 4) + box(76, 24, 42, 42, PALE, INK, 5) + txt(97, 42, 'AI', 12.5) + txt(97, 58, '학습', 12.5);
    I.ruleLog = lock(8, 26, 1.25, PRI) + doc(58, 10, 52, 70, 4) + tick(86, 54, 0.85);
    I.plan = doc(34, 8, 52, 74, 0) + grid(41, 26, 38, 44, 2, 3, SOFT);
    I.attach = doc(6, 20, 34, 48, 2) + arr(44, 44, 60, 44, PRI, 3) + board(64, 22, 50, 36, lines(6, 10, 38, 2, 10));
    I.sameRule = laptop(12, 10, 96, 56, at(22, 8, grid(0, 0, 28, 40, 2, 3, SOFT)) + at(54, 13, chip(0, 0, 1)));

    // 2026-12-29 연수의 세 질문 카드: 어려움(시간 · 자료 · 기구) · Claude 의 도움(AI 가 수업 화면을 만들어 줌) · 실제 실험(로켓 · LED)
    I.hard = watch(6, 28, 1.15) + doc(48, 22, 28, 42, 2) + flask(86, 30, 1.2);
    I.help = chip(8, 28, 1.25) + arr(52, 47, 68, 47, PRI, 3) + board(72, 22, 42, 32, lines(6, 9, 30, 2, 9));
    I.two = at(2, 8, I.rocket, 0.72) + led(84, 36, '#e53935', 0.9);

    /* ===================== 큰 그림(장 가로를 채움, 680 폭) · 장 옆 그림(340 폭) ===================== */
    var FIG = {};
    /* 2026-12-29 선생님 '이 연수의 목적은 … 교사들이 클로드를 이용해 쉽게 실험 수업을 계획하고 수행할 수 있는 여건을 마련해 주는 거야
       1. 실험 수업을 하기 어려운 이유 조사 2. 클로드가 어떻게 도움을 주는가 3. 그래서 실제 실험이 어떻게 이루어지는가':
       조사 = 변태진 · 백종호 · 심현표 · 이동원(2019), 2015 개정 교육과정 '과학탐구실험' 운영 실태 조사, 한국과학교육학회지 39(5), 669–679 (DOI 10.14697/jkase.2019.39.5.669)
       표 11 — 전국 고등학교 교사 814명, 여러 개 선택: 수업 준비 시간의 부족 63.9 % · 수업 자료의 부족 53.3 % · 수업 시간의 부족 40.3 % · 탐구 수업 경험의 부족 36.6 % · 실험 기구의 부재 30.3 % · 안전 문제 20.1 %
       (그 아래: 학생들의 낮은 학업 수준 16.0 % · 낮은 수업 참여도 15.8 % · 문제 풀이 수업 요구 9.3 %). 응답 장의 선택지 여섯 개 = 이 표의 위 여섯 항목 */
    var HARD = [['수업 준비 시간 부족', 63.9], ['수업 자료 부족', 53.3], ['수업 시간 부족', 40.3], ['탐구 수업 경험 부족', 36.6], ['실험 기구 부족', 30.3], ['안전 문제', 20.1]];
    // 전국 조사 막대 (응답 장의 답을 연 뒤 옆 그림): 막대 길이 = 응답 비율(63.9 % 가 120)
    FIG.survey = svg(340, 334, '전국 고등학교 교사 814명 조사(2019)에서 실험 수업의 어려움으로 꼽은 비율: ' + HARD.map(function (r) { return r[0] + ' ' + Math.round(r[1]) + ' 퍼센트'; }).join(', '),
        // 2026-12-29: 전자칠판 뒤에서도 읽히게 줄 간격 36 → 44 · 글자 14.5 → 16.5(출처 12 → 13)
        txt(170, 22, '전국 고등학교 교사 814명 (2019)', 16, MUTE) +
        HARD.map(function (r, i) {
            var y = 38 + i * 44, w = r1(r[1] / 63.9 * 120);
            return txt(150, y + 26, r[0], 16.5, INK, 'end') + box(158, y + 6, w, 28, i < 2 ? PRI : '#90caf9', null, 4) + txt(158 + w + 7, y + 26, Math.round(r[1]) + ' %', 16.5, i < 2 ? PRI : INK, 'start');
        }).join('') + txt(170, 326, '변태진 외(2019), 한국과학교육학회지 · 여러 개 선택', 13, MUTE, null, true));
    // 어려움 → Claude 에게 부탁해 만든 것 (오른쪽은 오늘 실험에서 직접 확인할 내용). 마지막 줄은 일부만 해결되어 흐린 색: 안전 관리는 교사의 몫으로 남음
    FIG.help = svg(680, 224, '실험 수업의 어려움과 Claude 의 도움을 짝지은 그림: 준비 시간과 수업 자료 부족에는 수업 자료 · 학생 화면 · 평가 도구를 만들어 주고, 수업 시간 부족에는 측정값 수집 · 그래프 · 계산을 자동으로 처리하고, 탐구 수업 경험 부족에는 AI 가 보조 교사 역할로 학생 질문에 힌트를 주고, 실험 기구 부족에는 폰과 노트북으로 측정해 기구 사용법과 세팅을 최소화하지만 안전 관리는 교사가 맡는다',
        txt(124, 18, '어려움 (전국 교사 조사)', 14, MUTE) + txt(482, 18, 'Claude 에게 부탁해 만든 것', 14, PRI) +
        [['준비 시간 · 수업 자료 부족', '수업 자료 · 학생 화면 · 평가 도구를 만들어 줌'], ['수업 시간 부족', '측정값 수집 · 그래프 · 계산을 자동으로 처리'], ['탐구 수업 경험 부족', 'AI 가 보조 교사 역할 (학생 질문에 힌트를 줌)'], ['실험 기구 부족 · 안전 문제', '기구 사용법 · 세팅 최소화 (안전 관리는 교사)']].map(function (r, i) {
            var y = 28 + i * 49, part = i === 3;
            return box(6, y, 236, 41, ASOFT, AMB, 10, 2.5) + txt(124, y + 26, r[0], 15.5, INK) + arr(250, y + 20.5, 284, y + 20.5, part ? MUTE : PRI, 3.5) +
                box(290, y, 384, 41, part ? PALE : SOFT, part ? LINE : PRI, 10, 2.5) + txt(482, y + 26, r[1], 15.5, part ? MUTE : PRI);
        }).join(''));
    // 교사 = 결정 · 확인, AI = 코드 작성 · 시험
    FIG.roles = svg(680, 178, '교사는 쉬운 말로 부탁하고 결정과 확인을 맡고, Claude Code 는 코드 작성과 테스트 실행을 맡는 그림',
        person(72, 8, 2.6) + txt(108, 118, '교사', 17) + pill(14, 134, 76, 34, '결정', SOFT, PRI, 15.5) + pill(98, 134, 118, 34, '확인 · 승인', SOFT, PRI, 15.5) +
        chip(536, 14, 2.4) + txt(572, 118, 'Claude Code', 16) + pill(456, 134, 102, 34, '코드 작성', PALE, INK, 15.5) + pill(566, 134, 108, 34, '테스트 실행', PALE, INK, 15.5) +
        txt(345, 30, '쉬운 말로 부탁', 15.5, PRI) + arr(170, 42, 518, 42, PRI, 4) + arr(518, 78, 170, 78, INK, 4) + txt(345, 104, '결과 보고 · 화면 사진', 15.5, INK));
    // 프롬프트(한 번 잘 말하기) ↔ 하네스(규칙 · 확인 · 환경)
    FIG.harness = svg(680, 190, '프롬프트는 한 번 잘 말하는 것이고, 하네스는 AI 주변에 규칙 · 확인 · 환경을 미리 준비해 두는 것이라는 그림',
        box(6, 6, 300, 178, WHITE, LINE, 12, 2.5) + txt(24, 34, '프롬프트', 18, MUTE, 'start') + txt(24, 58, '한 번 잘 말하기', 14, MUTE, 'start', true) +
        person(24, 96, 1.6) + bubble(84, 94, 134, 42, SOFT, PRI, 0.1) + txt(151, 121, '이렇게 하기', 14, PRI) + arr(224, 116, 246, 116, INK, 3) + chip(252, 96, 1.35) +
        box(322, 6, 352, 178, SOFT, PRI, 12, 3) + txt(340, 34, '하네스', 18, PRI, 'start') + txt(340, 58, '실수하지 않도록 미리 준비하기', 14, PRI, 'start', true) +
        ln(432, 106, 466, 106, RED, 3) + ln(530, 106, 564, 106, GRN, 3) + ln(498, 138, 498, 148, AMB, 3) +
        dot(498, 106, 32, WHITE, PRI, 3) + chip(477, 85, 1.4) +
        pill(340, 89, 92, 34, '규칙', WHITE, RED, 16) + pill(564, 89, 92, 34, '확인', WHITE, GRN, 16) + pill(452, 146, 92, 32, '환경', WHITE, AMB, 16));
    // 📋 진행 상황 (챙길 조 · 조별 칸)
    FIG.progress = svg(680, 190, '진행 상황 화면: 챙길 조 두 곳이 이유와 함께 표시되고, 조마다 현재 단계가 칸으로 표시되는 그림',
        box(6, 6, 668, 178, WHITE, INK, 12, 3) + txt(24, 38, '진행 상황', 18, INK, 'start') + txt(24, 62, '측정값 보낸 조 6 / 8', 14, MUTE, 'start', true) +
        box(22, 76, 276, 96, ASOFT, AMB, 10, 2.5) + txt(36, 100, '챙길 조', 15, AMB, 'start') + txt(36, 126, '3조 · 5분 넘게 멈춤', 14.5, INK, 'start') + txt(36, 152, '7조 · 측정값 아직 안 보냄', 14.5, INK, 'start') +
        [0, 1, 2, 3, 4, 5, 6, 7].map(function (i) {
            var x = 312 + (i % 4) * 89, y = 20 + Math.floor(i / 4) * 80, care = i === 2 || i === 6;
            return box(x, y, 82, 72, care ? ASOFT : PALE, care ? AMB : LINE, 8, 2.5) + txt(x + 41, y + 31, (i + 1) + '조', 17, care ? AMB : INK) + txt(x + 41, y + 55, ['6 결과', '6 결과', '5 데이터', '6 결과', '7 결론', '6 결과', '6 결과', '7 결론'][i], 13.5, MUTE, null, true);
        }).join(''));
    // 모호한 표현 → 숫자
    FIG.vague = svg(680, 176, '분량이 너무 많다는 말은 한 장 80자, 차시마다 8장 정도, 45분으로, 직관적으로라는 말은 버튼 44px 이상, 가로 스크롤 없음으로 바꾼 그림',
        bubble(8, 8, 232, 52, PALE, LINE, 0.12) + txt(124, 41, '“분량이 너무 많다”', 17, INK) + arr(258, 34, 312, 34, PRI, 3.5) +
        pill(326, 14, 104, 40, '한 장 80자', SOFT, PRI, 15) + pill(440, 14, 128, 40, '차시 8장 정도', SOFT, PRI, 15) + pill(578, 14, 96, 40, '45분', SOFT, PRI, 15) +
        bubble(8, 100, 232, 52, PALE, LINE, 0.12) + txt(124, 133, '“직관적으로”', 17, INK) + arr(258, 126, 312, 126, PRI, 3.5) +
        pill(326, 106, 150, 40, '버튼 44px 이상', SOFT, PRI, 15) + pill(486, 106, 188, 40, '가로 스크롤 없음', SOFT, PRI, 15));
    // AI = 유능하지만 우리 교실은 모르는 아이
    FIG.child = svg(340, 270, '무엇이든 가능하다고 답하는 AI 와, AI 가 모르는 우리 교실의 학생 수준 · 기자재 · 수업 시간',
        bubble(4, 6, 200, 46, SOFT, PRI, 0.42) + txt(104, 36, '무엇이든 가능함', 17.5, PRI) +
        person(38, 70, 3.6, '#ffe0b2') + chip(72, 146, 1.1) + txt(88, 222, '유능한 AI', 17) +
        ln(150, 150, 192, 150, RED, 3, '6 6') + txt(171, 138, '모름', 15.5, RED) +
        pth('M196 112 L264 72 L332 112 Z', '#ffe0b2', INK, 3) + box(202, 112, 124, 104, '#fff8e1', INK, 4, 3) +
        txt(212, 140, '학생 수준', 15, INK, 'start') + txt(318, 140, '?', 17, RED, 'end') +
        txt(212, 170, '기자재', 15, INK, 'start') + txt(318, 170, '?', 17, RED, 'end') +
        txt(212, 200, '수업 시간', 15, INK, 'start') + txt(318, 200, '?', 17, RED, 'end') +
        txt(264, 244, '우리 교실', 17));
    // 일을 맡길 때 줄 것 세 가지 (풀이 전: 빈칸, 풀이 뒤: 세 원칙)
    function threeFig(done) {
        var rows = [['규칙은', '적게', RED, RSOFT], ['결과는', '정확하게', PRI, SOFT], ['확인은', '반드시', GRN, GSOFT]];
        return svg(340, 280, done ? '교사가 AI 에게 일을 맡길 때 줄 것: 규칙은 적게, 결과는 정확하게, 확인은 반드시' : '교사가 AI 에게 일을 맡길 때 줄 것 세 가지가 빈칸으로 남아 있는 그림',
            person(4, 84, 2.3) + txt(36, 188, '교사', 16) + arr(74, 128, 96, 128, INK, 3) +
            pth('M102 6 H226 L242 22 V274 H102 Z', WHITE, INK, 3) + pth('M226 6 V22 H242', 'none', INK) +
            txt(172, 40, '맡길 때 줄 것', 16) + ln(114, 52, 230, 52, LINE, 2) +
            rows.map(function (r, i) { var y = 64 + i * 68; return box(112, y, 120, 58, done ? r[3] : PALE, done ? r[2] : LINE, 10) + (done ? txt(172, y + 25, r[0], 16, r[2]) + txt(172, y + 47, r[1], 16, r[2]) : txt(172, y + 40, '?', 28, AMB)); }).join('') +
            arr(248, 128, 268, 128, INK, 3) + chip(274, 101, 1.8));
    }
    // 학생의 AI 사용: 금지 ↔ 관리 (풀이 뒤: 관리 쪽에 과정 기록)
    function manageFig(done) {
        return svg(340, 280, done ? '금지하면 결과물만 남고, 관리하면 질문과 검증 기록이 남아 과정 평가의 근거가 된다는 그림' : '학생이 AI 를 쓰는 것을 금지할지 관리할지 두 갈래로 나뉜 그림',
            person(92, 2, 1.7) + txt(116, 80, '학생', 15.5) + arr(150, 22, 186, 22, INK, 3) + arr(186, 40, 150, 40, INK, 3) + chip(194, 6, 1.6) +
            box(6, 92, 158, 182, done ? PALE : WHITE, done ? LINE : INK, 12, 3) + chip(66, 106, 1.3) + ban(85.5, 125.5, 31) + txt(85, 188, '금지', 21, done ? MUTE : INK) +
            (done ? txt(85, 220, '결과물만 남음', 15.5, MUTE) + txt(85, 244, 'AI 가 썼는지', 14.5, MUTE, null, true) + txt(85, 263, '구별하기 어려움', 14.5, MUTE, null, true) : '') +
            box(176, 92, 158, 182, done ? GSOFT : WHITE, done ? GRN : INK, 12, 3) + box(232, 108, 46, 52, WHITE, INK, 4) + box(245, 102, 20, 11, LINE, INK, 3, 2) + chk(244, 128) + ln(253, 128, 270, 128, LINE, 3) + chk(244, 146) + ln(253, 146, 270, 146, LINE, 3) +
            txt(255, 188, '관리', 21, done ? GRN : INK) +
            (done ? txt(255, 220, '질문 · 검증 기록', 15.5, GRN) + txt(255, 244, '과정 평가의', 15.5, GRN) + txt(255, 264, '근거', 15.5, GRN) : ''));
    }
    // 결과만 정하면: 시험을 고쳐 통과시킴 (풀이 뒤)
    function shortFig(done) {
        function sheet(x, third) {
            return box(x, 42, 128, 168, WHITE, INK, 8, 3) + txt(x + 64, 68, '테스트', 16) + ln(x + 10, 78, x + 118, 78, LINE, 2) +
                chk(x + 24, 104) + ln(x + 42, 104, x + 112, 104, LINE, 3.5) + chk(x + 24, 140) + ln(x + 42, 140, x + 112, 140, LINE, 3.5) + third;
        }
        return svg(340, 274, done ? '테스트가 실패하자 결과물이 아니라 테스트 기준을 80자에서 200자로 고쳐 통과시킨 그림' : '테스트 하나가 실패한 상태에서 AI 가 어떻게 모두 통과로 만들지 묻는 그림',
            txt(170, 24, '“테스트를 통과시켜 줘”', 17, PRI) +
            sheet(6, cross(30, 178) + txt(48, 184, '80자 이내', 15, RED, 'start')) +
            arr(140, 116, 200, 116, INK, 3.5) + chip(153.5, 130, 1.1) + (done ? '' : txt(170, 104, '?', 28, AMB)) +
            sheet(206, done ? chk(230, 178, RED) + txt(248, 184, '200자 이내', 15, RED, 'start') : chk(230, 178) + ln(248, 178, 318, 178, LINE, 3.5)) +
            (done ? txt(170, 240, '결과물이 아니라', 16.5, RED) + txt(170, 264, '테스트 기준을 고침', 16.5, RED) : ''));
    }
    // 판정 기준은 언제? (풀이 뒤: 수업 전에 정하고 같은 표로 판정)
    function whenFig(done) {
        // 2026-12-29: 전자칠판 뒤에서도 읽히게 세로를 키움(250 → 304) · 글자 16 → 18
        return svg(340, 304, done ? '성공 기준표를 수업 전에 만들고, 수업 뒤에 같은 기준으로 확인하는 그림' : '수업 전, 수업, 수업 후 가운데 성공 기준을 언제 정할지 묻는 그림',
            ln(30, 248, 310, 248, INK, 4) + [60, 170, 280].map(function (x, i) { var on = done && i !== 1; return dot(x, 248, 10, on ? GRN : WHITE, on ? GRN : INK, 3.5) + txt(x, 290, ['수업 전', '수업', '수업 후'][i], 18, on ? GRN : INK); }).join('') +
            (done ? doc(18, 70, 84, 108, 3, GSOFT) + txt(60, 206, '성공 기준표', 17.5, GRN) + arr(112, 124, 240, 124, GRN, 3.5) + txt(176, 108, '같은 기준으로', 17.5, GRN) + tick(251.5, 95.5, 1.9) + txt(280, 206, '확인', 18, GRN)
                : doc(128, 10, 84, 108, 3) + txt(170, 146, '성공 기준표', 18) + txt(226, 78, '?', 40, AMB, 'start') + ln(144, 160, 70, 228, LINE, 3, '5 7') + ln(170, 160, 170, 228, LINE, 3, '5 7') + ln(196, 160, 270, 228, LINE, 3, '5 7')));
    }
    // 예시 세 줄 (글로 답하는 응답 장 옆)
    function examples(label, list) {
        var y = 40, s = txt(8, 26, '예시', 16, MUTE, 'start');
        list.forEach(function (t) { var two = Array.isArray(t), h = two ? 64 : 48; s += box(6, y, 328, h, SOFT, PRI, 10, 2.5) + (two ? txt(170, y + 27, t[0], 16, PRI) + txt(170, y + 50, t[1], 16, PRI) : txt(170, y + 30, t, 16, PRI)); y += h + 12; });
        return svg(340, y - 6, label, s);
    }
    // 부탁 글 ↔ 만들어진 화면 (projects/prompt-example.html 의 글과 화면을 줄여 그림)
    FIG.preview = svg(680, 300, '왼쪽은 경사면 수레 실험 부탁 글(할 일, 꼭 지킬 것, 이룰 결과, 확인 방법), 오른쪽은 그 글로 만들어진 폰 화면: 시간 세 개를 넣으면 평균 시간 1.52초와 평균 속력 0.53 m/s, 시간 차이가 0.3초를 넘으면 빨간 안내',
        box(6, 6, 372, 288, WHITE, INK, 10, 3) + txt(22, 34, '부탁 글', 18, MUTE, 'start') +
        [['할 일', '거리와 시간 3번 → 평균 속력 표', INK, 64], ['꼭 지킬 것', '빼는 값은 학생이 ‘제외’ 누르기', RED, 122], ['이룰 결과', '차이가 0.3초 넘으면 빨간 글', PRI, 180], ['확인', '예시 값으로 결과 보여 주기', GRN, 238]].map(function (r) { return txt(22, r[3], r[0], 15, r[2], 'start') + txt(22, r[3] + 24, r[1], 17, INK, 'start', true); }).join('') +
        arr(388, 150, 432, 150, PRI, 5) + txt(410, 132, 'Claude', 14, PRI) +
        box(444, 6, 230, 288, WHITE, INK, 16, 3) + txt(559, 32, '경사면 수레 실험', 16) + txt(456, 58, '거리 0.8 m', 14.5, MUTE, 'start') +
        [['1회', '1.20 s', '0.67'], ['2회', '1.25 s', '0.64'], ['3회', '2.10 s', '0.38']].map(function (r, i) { var y = 68 + i * 36; return txt(456, y + 21, r[0], 14.5, INK, 'start') + box(488, y, 62, 30, WHITE, LINE, 6, 2) + txt(519, y + 21, r[1], 14.5) + txt(576, y + 21, r[2], 14.5) + box(606, y, 58, 30, WHITE, INK, 6, 2) + txt(635, y + 21, '제외', 14); }).join('') +
        txt(559, 200, '⚠ 차이 0.9초 (0.3초 넘음)', 15, RED) + box(456, 214, 208, 68, SOFT, PRI, 10, 2.5) + txt(508, 236, '평균 시간', 13, MUTE) + txt(612, 236, '평균 속력', 13, MUTE) + txt(508, 268, '1.52 s', 21, PRI) + txt(612, 268, '0.53 m/s', 21, PRI));
    FIG.next = examples('다음 주에 해 볼 것 예시: 내 실험 부탁 글을 Claude 에 보내기, 예시 수업으로 발표 보기 열어 보기, 보고서 AI 기록으로 과정 평가하기', ['내 실험 부탁 글을 Claude 에 보내기', '예시 수업으로 발표 보기 열어 보기', '보고서 AI 기록으로 과정 평가하기']);
    // 사이트 QR (aks-sci-lab.web.app 을 qrcode-generator 로 한 번 뽑은 것 — 주소가 바뀌면 다시 뽑아야 함)
    // 가져갈 자료 한 장: 내 수업 고쳐 보기 · 부탁 글 · 규칙 카드 · 설계서 그림을 작게 모음 (마지막 장에서 QR 을 크게 두려고 카드 하나로)
    FIG.take = svg(120, 96, '가져갈 자료: 내 수업 고쳐 보기, 부탁 글 쓰기와 규칙 카드 분류, 실험 하네스 설계서', at(2, 2, I.editPage, 0.5) + at(60, 2, I.chips, 0.5) + at(30, 50, I.sheet, 0.5));
    FIG.site = '<svg viewBox="0 0 37 37" role="img" aria-label="센서 기반 실험실 사이트 aks-sci-lab.web.app 의 QR"><rect width="37" height="37" fill="#fff"/><path transform="translate(4 4)" shape-rendering="crispEdges" fill="#263238" d="M0 0h7v1h-7zM13 0h3v1h-3zM17 0h2v1h-2zM22 0h7v1h-7zM0 1h1v1h-1zM6 1h1v1h-1zM8 1h2v1h-2zM15 1h1v1h-1zM17 1h2v1h-2zM20 1h1v1h-1zM22 1h1v1h-1zM28 1h1v1h-1zM0 2h1v1h-1zM2 2h3v1h-3zM6 2h1v1h-1zM8 2h2v1h-2zM12 2h1v1h-1zM14 2h1v1h-1zM16 2h1v1h-1zM18 2h1v1h-1zM20 2h1v1h-1zM22 2h1v1h-1zM24 2h3v1h-3zM28 2h1v1h-1zM0 3h1v1h-1zM2 3h3v1h-3zM6 3h1v1h-1zM8 3h1v1h-1zM11 3h2v1h-2zM14 3h2v1h-2zM17 3h2v1h-2zM20 3h1v1h-1zM22 3h1v1h-1zM24 3h3v1h-3zM28 3h1v1h-1zM0 4h1v1h-1zM2 4h3v1h-3zM6 4h1v1h-1zM9 4h1v1h-1zM11 4h5v1h-5zM17 4h4v1h-4zM22 4h1v1h-1zM24 4h3v1h-3zM28 4h1v1h-1zM0 5h1v1h-1zM6 5h1v1h-1zM10 5h1v1h-1zM13 5h2v1h-2zM16 5h2v1h-2zM20 5h1v1h-1zM22 5h1v1h-1zM28 5h1v1h-1zM0 6h7v1h-7zM8 6h1v1h-1zM10 6h1v1h-1zM12 6h1v1h-1zM14 6h1v1h-1zM16 6h1v1h-1zM18 6h1v1h-1zM20 6h1v1h-1zM22 6h7v1h-7zM8 7h6v1h-6zM18 7h3v1h-3zM0 8h1v1h-1zM6 8h1v1h-1zM8 8h2v1h-2zM12 8h1v1h-1zM14 8h2v1h-2zM17 8h1v1h-1zM20 8h3v1h-3zM25 8h3v1h-3zM0 9h1v1h-1zM3 9h2v1h-2zM10 9h1v1h-1zM14 9h1v1h-1zM18 9h2v1h-2zM21 9h1v1h-1zM23 9h2v1h-2zM26 9h2v1h-2zM0 10h1v1h-1zM2 10h1v1h-1zM5 10h5v1h-5zM11 10h1v1h-1zM18 10h1v1h-1zM21 10h1v1h-1zM23 10h2v1h-2zM0 11h3v1h-3zM11 11h2v1h-2zM14 11h3v1h-3zM19 11h5v1h-5zM25 11h1v1h-1zM0 12h1v1h-1zM2 12h2v1h-2zM5 12h2v1h-2zM10 12h5v1h-5zM20 12h1v1h-1zM22 12h2v1h-2zM28 12h1v1h-1zM0 13h2v1h-2zM3 13h1v1h-1zM5 13h1v1h-1zM8 13h1v1h-1zM13 13h2v1h-2zM19 13h1v1h-1zM22 13h1v1h-1zM24 13h1v1h-1zM27 13h2v1h-2zM6 14h1v1h-1zM8 14h1v1h-1zM13 14h4v1h-4zM18 14h1v1h-1zM21 14h1v1h-1zM23 14h1v1h-1zM25 14h2v1h-2zM0 15h1v1h-1zM2 15h1v1h-1zM4 15h2v1h-2zM7 15h1v1h-1zM11 15h4v1h-4zM16 15h1v1h-1zM18 15h4v1h-4zM24 15h1v1h-1zM26 15h1v1h-1zM28 15h1v1h-1zM0 16h1v1h-1zM2 16h1v1h-1zM4 16h7v1h-7zM12 16h1v1h-1zM14 16h2v1h-2zM17 16h1v1h-1zM23 16h1v1h-1zM25 16h2v1h-2zM0 17h1v1h-1zM3 17h2v1h-2zM7 17h3v1h-3zM16 17h1v1h-1zM19 17h2v1h-2zM22 17h3v1h-3zM26 17h3v1h-3zM0 18h3v1h-3zM4 18h3v1h-3zM10 18h2v1h-2zM13 18h2v1h-2zM16 18h4v1h-4zM21 18h1v1h-1zM25 18h1v1h-1zM28 18h1v1h-1zM0 19h1v1h-1zM2 19h1v1h-1zM5 19h1v1h-1zM7 19h2v1h-2zM14 19h3v1h-3zM18 19h1v1h-1zM21 19h1v1h-1zM0 20h1v1h-1zM6 20h3v1h-3zM11 20h1v1h-1zM16 20h1v1h-1zM18 20h1v1h-1zM20 20h5v1h-5zM26 20h3v1h-3zM8 21h2v1h-2zM12 21h2v1h-2zM16 21h3v1h-3zM20 21h1v1h-1zM24 21h2v1h-2zM0 22h7v1h-7zM10 22h1v1h-1zM13 22h5v1h-5zM19 22h2v1h-2zM22 22h1v1h-1zM24 22h3v1h-3zM0 23h1v1h-1zM6 23h1v1h-1zM9 23h1v1h-1zM11 23h3v1h-3zM17 23h4v1h-4zM24 23h1v1h-1zM27 23h2v1h-2zM0 24h1v1h-1zM2 24h3v1h-3zM6 24h1v1h-1zM11 24h1v1h-1zM13 24h1v1h-1zM15 24h3v1h-3zM19 24h7v1h-7zM27 24h1v1h-1zM0 25h1v1h-1zM2 25h3v1h-3zM6 25h1v1h-1zM13 25h1v1h-1zM16 25h1v1h-1zM18 25h1v1h-1zM25 25h3v1h-3zM0 26h1v1h-1zM2 26h3v1h-3zM6 26h1v1h-1zM10 26h2v1h-2zM14 26h1v1h-1zM18 26h10v1h-10zM0 27h1v1h-1zM6 27h1v1h-1zM9 27h1v1h-1zM12 27h1v1h-1zM14 27h2v1h-2zM21 27h1v1h-1zM23 27h4v1h-4zM28 27h1v1h-1zM0 28h7v1h-7zM8 28h1v1h-1zM10 28h2v1h-2zM13 28h2v1h-2zM16 28h1v1h-1zM18 28h2v1h-2zM24 28h1v1h-1zM26 28h1v1h-1z"/></svg>';
    // Claude Code 시작 안내 QR (https://aks-sci-lab.web.app/projects/claude-code-start.html 을 같은 방법으로 한 번 뽑은 것 — tests/training-qr.test.cjs 가 두 QR 을 읽어 주소가 맞는지 봄)
    FIG.start = '<svg viewBox="0 0 41 41" role="img" aria-label="Claude Code 시작 안내 페이지 aks-sci-lab.web.app/projects/claude-code-start.html 의 QR"><rect width="41" height="41" fill="#fff"/><path transform="translate(4 4)" shape-rendering="crispEdges" fill="#263238" d="M0 0h7v1h-7zM8 0h1v1h-1zM14 0h1v1h-1zM16 0h1v1h-1zM18 0h4v1h-4zM23 0h1v1h-1zM26 0h7v1h-7zM0 1h1v1h-1zM6 1h1v1h-1zM8 1h1v1h-1zM14 1h1v1h-1zM21 1h1v1h-1zM23 1h2v1h-2zM26 1h1v1h-1zM32 1h1v1h-1zM0 2h1v1h-1zM2 2h3v1h-3zM6 2h1v1h-1zM9 2h2v1h-2zM13 2h2v1h-2zM16 2h1v1h-1zM20 2h1v1h-1zM23 2h1v1h-1zM26 2h1v1h-1zM28 2h3v1h-3zM32 2h1v1h-1zM0 3h1v1h-1zM2 3h3v1h-3zM6 3h1v1h-1zM8 3h2v1h-2zM12 3h1v1h-1zM15 3h1v1h-1zM17 3h1v1h-1zM20 3h1v1h-1zM22 3h1v1h-1zM24 3h1v1h-1zM26 3h1v1h-1zM28 3h3v1h-3zM32 3h1v1h-1zM0 4h1v1h-1zM2 4h3v1h-3zM6 4h1v1h-1zM9 4h1v1h-1zM11 4h2v1h-2zM16 4h4v1h-4zM24 4h1v1h-1zM26 4h1v1h-1zM28 4h3v1h-3zM32 4h1v1h-1zM0 5h1v1h-1zM6 5h1v1h-1zM9 5h1v1h-1zM11 5h2v1h-2zM15 5h2v1h-2zM18 5h5v1h-5zM24 5h1v1h-1zM26 5h1v1h-1zM32 5h1v1h-1zM0 6h7v1h-7zM8 6h1v1h-1zM10 6h1v1h-1zM12 6h1v1h-1zM14 6h1v1h-1zM16 6h1v1h-1zM18 6h1v1h-1zM20 6h1v1h-1zM22 6h1v1h-1zM24 6h1v1h-1zM26 6h7v1h-7zM8 7h3v1h-3zM14 7h5v1h-5zM20 7h1v1h-1zM22 7h3v1h-3zM0 8h1v1h-1zM2 8h2v1h-2zM5 8h3v1h-3zM10 8h3v1h-3zM14 8h2v1h-2zM17 8h5v1h-5zM23 8h2v1h-2zM26 8h1v1h-1zM29 8h1v1h-1zM31 8h2v1h-2zM7 9h1v1h-1zM9 9h2v1h-2zM13 9h1v1h-1zM16 9h1v1h-1zM18 9h3v1h-3zM23 9h1v1h-1zM26 9h2v1h-2zM29 9h2v1h-2zM32 9h1v1h-1zM0 10h1v1h-1zM2 10h1v1h-1zM4 10h3v1h-3zM9 10h5v1h-5zM16 10h3v1h-3zM20 10h6v1h-6zM27 10h3v1h-3zM31 10h2v1h-2zM2 11h1v1h-1zM5 11h1v1h-1zM11 11h1v1h-1zM15 11h1v1h-1zM20 11h1v1h-1zM24 11h2v1h-2zM27 11h1v1h-1zM29 11h1v1h-1zM0 12h1v1h-1zM3 12h2v1h-2zM6 12h2v1h-2zM9 12h3v1h-3zM14 12h1v1h-1zM17 12h3v1h-3zM22 12h4v1h-4zM27 12h3v1h-3zM31 12h1v1h-1zM0 13h2v1h-2zM4 13h1v1h-1zM12 13h1v1h-1zM14 13h1v1h-1zM17 13h1v1h-1zM19 13h1v1h-1zM21 13h1v1h-1zM27 13h1v1h-1zM29 13h1v1h-1zM31 13h1v1h-1zM2 14h2v1h-2zM6 14h1v1h-1zM8 14h1v1h-1zM10 14h1v1h-1zM16 14h2v1h-2zM19 14h1v1h-1zM22 14h1v1h-1zM24 14h1v1h-1zM26 14h2v1h-2zM29 14h2v1h-2zM1 15h2v1h-2zM4 15h1v1h-1zM8 15h1v1h-1zM14 15h3v1h-3zM18 15h1v1h-1zM20 15h3v1h-3zM25 15h3v1h-3zM29 15h2v1h-2zM3 16h1v1h-1zM5 16h2v1h-2zM8 16h2v1h-2zM14 16h2v1h-2zM20 16h2v1h-2zM23 16h1v1h-1zM25 16h2v1h-2zM28 16h1v1h-1zM30 16h1v1h-1zM4 17h2v1h-2zM11 17h1v1h-1zM14 17h4v1h-4zM22 17h2v1h-2zM25 17h2v1h-2zM28 17h2v1h-2zM31 17h2v1h-2zM0 18h3v1h-3zM4 18h3v1h-3zM8 18h4v1h-4zM13 18h1v1h-1zM15 18h1v1h-1zM17 18h1v1h-1zM21 18h2v1h-2zM27 18h2v1h-2zM30 18h2v1h-2zM7 19h1v1h-1zM11 19h3v1h-3zM17 19h1v1h-1zM19 19h2v1h-2zM25 19h2v1h-2zM28 19h1v1h-1zM1 20h1v1h-1zM3 20h1v1h-1zM5 20h3v1h-3zM9 20h3v1h-3zM16 20h6v1h-6zM29 20h4v1h-4zM0 21h6v1h-6zM9 21h1v1h-1zM12 21h1v1h-1zM14 21h1v1h-1zM16 21h5v1h-5zM23 21h1v1h-1zM25 21h2v1h-2zM29 21h2v1h-2zM32 21h1v1h-1zM2 22h1v1h-1zM4 22h1v1h-1zM6 22h5v1h-5zM12 22h3v1h-3zM16 22h1v1h-1zM18 22h1v1h-1zM22 22h2v1h-2zM26 22h4v1h-4zM31 22h2v1h-2zM1 23h1v1h-1zM4 23h2v1h-2zM9 23h1v1h-1zM11 23h1v1h-1zM24 23h1v1h-1zM27 23h1v1h-1zM29 23h1v1h-1zM32 23h1v1h-1zM0 24h1v1h-1zM2 24h1v1h-1zM4 24h1v1h-1zM6 24h1v1h-1zM10 24h1v1h-1zM13 24h1v1h-1zM16 24h2v1h-2zM22 24h1v1h-1zM24 24h6v1h-6zM32 24h1v1h-1zM8 25h6v1h-6zM15 25h2v1h-2zM19 25h1v1h-1zM24 25h1v1h-1zM28 25h2v1h-2zM0 26h7v1h-7zM8 26h1v1h-1zM10 26h2v1h-2zM13 26h2v1h-2zM16 26h1v1h-1zM19 26h2v1h-2zM23 26h2v1h-2zM26 26h1v1h-1zM28 26h1v1h-1zM0 27h1v1h-1zM6 27h1v1h-1zM8 27h1v1h-1zM10 27h2v1h-2zM15 27h1v1h-1zM18 27h1v1h-1zM21 27h4v1h-4zM28 27h5v1h-5zM0 28h1v1h-1zM2 28h3v1h-3zM6 28h1v1h-1zM11 28h1v1h-1zM14 28h1v1h-1zM18 28h1v1h-1zM21 28h1v1h-1zM23 28h6v1h-6zM30 28h2v1h-2zM0 29h1v1h-1zM2 29h3v1h-3zM6 29h1v1h-1zM8 29h5v1h-5zM15 29h1v1h-1zM18 29h1v1h-1zM20 29h5v1h-5zM27 29h1v1h-1zM32 29h1v1h-1zM0 30h1v1h-1zM2 30h3v1h-3zM6 30h1v1h-1zM8 30h2v1h-2zM11 30h2v1h-2zM15 30h1v1h-1zM18 30h1v1h-1zM20 30h3v1h-3zM26 30h2v1h-2zM29 30h1v1h-1zM0 31h1v1h-1zM6 31h1v1h-1zM11 31h2v1h-2zM16 31h3v1h-3zM23 31h7v1h-7zM32 31h1v1h-1zM0 32h7v1h-7zM8 32h1v1h-1zM10 32h1v1h-1zM17 32h2v1h-2zM21 32h1v1h-1zM23 32h1v1h-1zM28 32h1v1h-1zM30 32h1v1h-1z"/></svg>';

    var lesson = {
        title: '웹앱 하나로 끝내는 과학실험 수업 (교사 연수)',
        stages: {
            /* ===== 1교시 앞: 시작 (6분) — 연수의 목적과 세 질문: 왜 어려울까(조사) → Claude 는 어떻게 도울까 → 실제 실험(오늘의 순서) =====
               2026-12-29 선생님 '이 연수의 목적은 나의 노력을 어필하는 게 아니라 교사들이 클로드를 이용해 쉽게 실험 수업을 계획하고 수행할 수 있는 여건을 마련해 주는 거야' ·
               '1. 실험 수업을 하기 어려운 이유 조사 2. 클로드가 어떻게 도움을 주는가 3. 그래서 실제 실험이 어떻게 이루어지는가 — 이런 내용을 꼭 넣고 싶어' */
            intro: [
                { kind: 'why', min: 1, title: '웹앱 하나로 끝내는 과학실험 수업',
                    flow: cards([['①', I.hard, '실험 수업은<br>왜 어려울까?'], ['②', I.help, 'Claude 는<br>어떻게 도울까?'], ['③', I.two, '실제 실험은<br>어떻게 이루어질까?']]),
                    body: '<p><b>연수의 목적</b>: Claude 로 실험 수업을 <b>쉽게 계획하고 수행</b>하기</p>',
                    note: '<p><b>진행</b>: 인사와 강사 소개. 참여 교사는 화면 아래의 📱 QR 을 찍거나 aks-sci-lab.web.app → 🧑‍🎓 학생 → 수업 코드로 입장한 뒤 조와 번호를 선택함. 입장 인원은 화면 아래에서 확인함.</p><p><b>강조할 점</b>: 오늘의 목적은 웹앱 소개가 아니라, 각자 자기 실험 수업을 Claude 로 쉽게 계획하고 수행하는 것임. 카드의 세 질문 순서로 진행함.</p><p><b>연수 전 준비</b></p><ul><li>강사 노트북에 탭 두 개를 열어 둠: 교사 화면(구글 로그인), 연수 전자칠판.</li><li>교사 화면 ⚙ 설정 → 🤖 보고서 AI: API 키와 모델을 입력하고 ‘학생 질문에 AI 로 답하기 켜기’ 와 ‘🎓 AI 디펜스 받기’ 를 켜 둠. 이 탭은 닫지 않음.</li><li>이 탭이 다른 창에 가려지면 AI 답이 1분 정도 늦어질 수 있음. 미리 확인하고, 늦으면 강사 노트북에서만 ‘이 브라우저에 기억’ 을 켜 둠.</li></ul>' },
                /* ① 어려움 조사: 참여 교사에게 먼저 묻고(응답), 답을 열면 전국 조사(FIG.survey)와 비교함. 선택지 = 조사의 위 여섯 항목(HARD).
                   앞의 질문 'AI 를 활용한 경험'(my-tr-start)은 연수의 목적(어려움에서 출발)과 멀어 바꿈. 3교시 끝의 'my-tr-eased' 가 같은 선택지로 다시 물음 */
                { kind: 'ask', min: 2, title: '실험 수업이 어려운 이유', key: 'my-tr-hard', mode: 'phone',
                    ask: '실험 수업을 하기 어려운 가장 큰 이유는?',
                    resp: { type: 'pick', choices: HARD.map(function (r) { return r[0]; }) },
                    revealImg: FIG.survey,
                    reveal: '<p>전국 조사에서는 <b>수업 준비 시간 부족</b>이 64\u00a0%\u00a0로 1위. 오늘 실험에서 이 어려움이 어떻게 줄어드는지 확인함.</p>',
                    note: '<p><b>진행</b>: 참여 교사가 자기 화면에서 하나를 선택함. 응답 수가 입장 인원과 같으면 모든 기기가 연결된 것임.</p><p><b>답을 연 뒤</b>: 옆 그림의 전국 조사와 우리 연수의 응답을 비교함. 가장 많이 나온 어려움 한두 개를 기억해 두고 3교시 끝에 다시 질문함.</p><p><b>출처</b>: 변태진 외(2019), ‘과학탐구실험’ 운영 실태 조사, 한국과학교육학회지 39(5). 전국 고등학교 교사 814명이 여러 개를 선택한 결과임.</p>' },
                /* ② Claude 의 도움: 어려움마다 무엇을 도와주는지 짝지음(FIG.help). 해결하지 못하는 것(안전 관리)도 그림에 그대로 둠 */
                { kind: 'concept', min: 2, title: 'Claude 는 어떻게 도울까?',
                    flow: [{ img: FIG.help }],
                    body: '<p>쉬운 말로 부탁하면 <b>Claude</b> 가 수업 화면과 자료를 만들어 줌. 교사의 역할은 <b>결정과 확인</b>.</p>',
                    note: '<p><b>진행</b>: 앞 장에서 가장 많이 나온 어려움부터 그림의 해당 줄을 설명함.</p><p><b>강조할 점</b>: 오른쪽 내용은 모두 1~3교시 실험에서 직접 확인함. 마지막 줄은 일부만 해결됨: 실험 기구는 폰과 노트북으로 대신할 수 있지만, 안전 관리는 여전히 교사의 역할임.</p><p><b>참고</b>: 수업 중 학생 질문에 답하는 보고서 AI 는 교사가 설정한 AI(Gemini · Claude · GPT 가운데 선택)를 사용함.</p>' },
                /* 미리 보기 5분: 2027-01-02 사용자 카드 '1교시 미리 보기 + 보내 보기' — 연수의 목적(교사가 Claude 에 부탁해 만든다)을 처음에 눈으로 봄.
                   그림 · 예시 페이지(projects/prompt-example.html)의 화면은 2026-12-29 가상 연수의 부탁 글을 Claude 에 그대로 넣어 나온 것 */
                { kind: 'concept', min: 5, title: '미리 보기: 부탁 글 한 편이 화면이 됨', key: 'tr-preview',
                    flow: [{ img: FIG.preview }],
                    body: '<p>글만 써서 부탁함. 4교시에는 <b>내 실험</b>으로 직접 해 봄.</p>',
                    note: '<p><b>진행</b></p><ol><li><b>1분</b> 왼쪽 부탁 글을 읽음: 할 일 · 꼭 지킬 것 · 이룰 결과 · 확인 방법.</li><li><b>3분</b> 미리 열어 둔 탭 ‘🌱 부탁 글과 만들어진 화면’ 을 전자칠판에 보여 줌. 거리 0.8, 시간 1.20 · 1.25 · 2.10 을 입력하면 빨간 안내가 나오고, 3회의 ‘제외’ 를 누르면 평균이 바뀜.</li><li><b>1분</b> 이 연수의 전자칠판 탭으로 돌아와서 다음 장으로 넘어감.</li></ol><p><b>강조할 점</b>: 왼쪽 글의 ‘0.3초 넘으면 빨간 글’ 한 줄이 오른쪽의 빨간 안내가 됨. 숫자로 부탁한 것은 그대로 확인할 수 있음. 지금은 구경만 하고, 쓰는 방법은 4교시에 배움.</p><p><b>연수 전 준비</b>: 강사 노트북에 aks-sci-lab.web.app/projects/prompt-example.html 을 새 탭으로 열어 둠. 참여 교사는 시작 화면의 ‘🌱 부탁 글과 만들어진 화면 보기’ 로 열 수 있음.</p>' },
                /* ③ 실제 실험 = 1~3교시의 두 실험. 제목의 '오늘의 순서'는 화면 시험이 기다리는 글 */
                { kind: 'how', min: 1, title: '실제 실험: 오늘의 순서 (50분 × 4교시)',
                    flow: cards([['1교시', I.launch, '로켓 실험<br>설계\u00a0· 측정<br>가설 검증'], ['2교시', I.grade, '로켓 평가<br>플랑크 설계'], ['3교시', I.hfit, '플랑크<br>측정 · 평가'], ['4교시', I.say, '내 부탁 글<br>보내고 고치기']]),
                    body: '<p><b>1~3교시</b>: 두 실험을 설계부터 평가까지 직접 수행함.<br><b>4교시</b>: 내 수업을 Claude 에 직접 부탁함.</p>',
                    note: '<p><b>강조할 점</b>: 1~3교시(실험 124분)는 세 번째 질문의 답임. 발포 비타민 로켓과 플랑크 상수 실험을 학생 역할과 교사 역할로 설계부터 평가까지 진행함. 3교시 끝에는 학생의 AI 활용을 정리하고, 4교시(50분)에는 방금 본 부탁 글을 내 실험으로 써서 보내고 고침.</p><p><b>참고</b>: 1교시는 학생 역할, 2 · 3교시는 학생 역할과 교사 역할을 번갈아 함. 인원(20~30명, 4명 1조)은 예상임.</p>' }
            ],
            /* ===== 1교시: 로켓 실험 ① 설계 · 측정 · 가설 검증 (실험 44분) — 고등 발포 비타민 로켓(vrocket)의 1 목적 ~ 6 결과 =====
               제목의 '판정' → '가설 검증': 2026-12-29 선생님 댓글 "판정이 의미하는게 뭐야" → "검증으로 바꾸는게 어때"('판정'만으로는 무엇을 판정하는지 안 보임).
               연수 화면에서 이 활동을 가리키는 말은 모두 '가설 검증'(4번째 장 카드 · 이 장 · 보고서 쓰기 장 · '설계 · 수행 · 평가' 장 · 참여 화면).
               '⚖ 가설 판정 도우미' · '우리 조 판정'처럼 로켓 수업 화면에 있는 이름은 그 화면 그대로.
               2026-12-29 시작 부분이 3 → 6분(목적 · 어려움 조사 · Claude 의 도움)이 되어 이 장은 47 → 44분 (가상 수업에서 31.6분이 걸렸음) */
            rocket: [
                { kind: 'how', min: 39, title: '로켓 실험 ① 설계 · 측정 · 가설 검증 (39분)', mode: 'phone', key: 'tr-go-vrocket',
                    flow: cards([['8분', I.think, '나의 생각\u00a0· 이론<br>가설'], ['7분', I.pkVars, '안전 · 변인 통제<br>변인 카드'], ['14분', I.launch, '발사<br>반복 측정'], ['10분', I.judge, '차이와 오차<br>가설 검증']]),
                    body: '<p><b>고등학생</b>이 되어 참여하며, 앞에서 선택한 어려움이 줄어드는지 확인함.</p><p>📘 과학탐구실험1 · 물리학 [12물리01-03] · 물질과 에너지</p>',
                    note: '<p><b>시작</b>: ▶ 를 한 번 더 누르면 로켓 수업이 전자칠판 · 노트북 · 폰에 동시에 열림. 39분 동안 23장을 진행함: 응답 질문과 ✍ 활동 장에서는 시간을 충분히 주고, 나머지는 간단히 설명함.</p><ol><li><b>8분</b> 1 목적 · 2 이론: 나의 생각 한 줄 작성 → 응답 질문 2개.</li><li><b>7분</b> 3 준비물 · 4 과정: 안전 안내 → 조별로 변인 카드 선택(선택하면 자동 저장됨). 한 조는 ‘로켓에 붙인 점토’(질량)를 선택하게 함.</li><li><b>14분</b> 5 데이터: 조건마다 한 번씩 발사해서 착지까지 측정함. 부족한 회차는 5-1 의 값을 ① · ② 로 바꿔 가며 5-2 의 ‘🧪 연습용 값 만들기’ 로 조건마다 3번까지 채움. 연습용 값에는 🧪 표시가 붙고 가설 판정에서는 빠짐. 장비가 한 세트뿐이면 시범 발사를 다 같이 측정함.</li><li><b>10분</b> 6 결과: 차이와 오차 비교 → 우리 조 판정(응답). 측정한 값이 모자라면 판정은 ‘판단 보류’ 가 맞고, 점선 상자의 ‘🧪 연습용 값까지 넣어 보면’ 으로 판정 과정을 연습함. 화면 아래의 📋 진행 상황으로 조별 진행 정도를 보여 줌.</li></ol><p><b>끝</b>: 6 결과의 마지막 장이 끝나면 ‘✕ 연수 전자칠판’ 을 눌러 연수 화면으로 돌아옴. 7 결론은 2교시에 진행함.</p><p><b>주의</b>: 📋 진행 상황 → 모두 열기 는 누르지 않음(7 결론까지 미리 열림).</p><p><b>어려움과 연결</b>: 준비 시간 · 수업 자료(설명 화면과 학생 화면이 이미 준비되어 있음), 탐구 수업 경험(변인 카드와 가설 판정 도우미가 절차를 안내함).</p><p><b>성취기준</b>: [12물리01-03] 작용과 반작용 · 운동량 보존 법칙</p>' }
            ],
            /* ===== 2교시: 로켓 평가(7 결론 · 보고서 AI · 교사 역할 진행 상황 · 채점, 23분) + 플랑크 실험 ① 예상과 설계(1 목적 ~ 5 데이터 첫 장, 27분) =====
               2026-12-29 말투 교정(선생님 '일상생활에서 잘 쓰지 않는 말투가 많아'): '교사 자리' → '교사 역할', '보고서 AI 시험' → '보고서 AI 테스트',
               강사용 안내의 '짚을 말' → '강조할 점', 한 글자 끝말(씀 · 봄 · 잼 · 엶)은 '작성함 · 확인함 · 측정함 · 진행함' */
            p1: [
                { kind: 'how', min: 5, title: '로켓 실험 ② 보고서 쓰기 (5분)', mode: 'phone', key: 'tr-go-vrocket-conclusion', flowArrow: false,
                    flow: cards([['①', I.promise, '보고서 쓰기 약속<br>먼저 읽기'], ['②', I.draft, '주장 · 증거 · 추론<br>두세 문장'], ['③', I.tests, '📋 평가 기준<br>우리 조 점검']]),
                    body: '<p>1교시의 가설 검증 결과를 <b>7. 결론</b>의 보고서에 직접 작성함. 약속과 평가 기준도 같은 화면에서 확인함.</p>',
                    note: '<p><b>진행</b>: 참여 교사 화면이 로켓 수업 7. 결론으로 바로 열림. ▶ 를 누르면 바로 다음 장으로 넘어감.</p><ol><li>보고서 칸 위의 <b>📌 보고서 쓰기 약속</b> 여덟 줄을 읽음(폰에서는 눌러서 펼침). 학생에게 알리는 AI 규칙이 모두 여기에 있음.</li><li>‘결론 및 검토’ 탭에 주장 · 증거 · 추론으로 두세 문장을 직접 작성함. 다음 장에서 이 글로 AI 를 테스트함.</li><li><b>📋 평가 기준 · 우리 조 점검</b>에서 우리 조가 완료한 항목과 남은 항목을 확인함. 보고서 칸의 ‘📏 이 칸의 평가 기준 보기’ 를 누르면 그 항목의 배점과 수준이 표시됨(채점할 때와 같은 기준).</li></ol><p><b>시범</b>: ‘🔍 학생 화면 크게 보기’ 로 학생 화면을 보여 준 뒤 ‘✕ 연수 전자칠판’ 을 눌러 돌아옴. 조에 참여하지 않은 화면이라 측정값은 비어 있고 🤖 AI에게 묻기 · 📤 최종 제출은 눌러지지 않음.</p><p><b>참고</b>: 최종 제출은 다음 장에서 진행함.</p>' },
                { kind: 'how', min: 6, title: '보고서 AI 테스트: “대신 써 줘” (6분)', mode: 'phone', key: 'tr-go-vrocket-conclusion-2', flowArrow: false,
                    flow: cards([['①', I.askWrite, '내 생각을<br>먼저 쓰고<br>“대신 써 줘”'], ['②', I.hint, '질문을 고쳐<br>힌트 받기'], ['③', I.paste, '다른 글<br>붙여넣기'], ['④', I.final, '📤 최종 제출']]),
                    body: '<p>요령을 피우는 학생이 되어 <b>7. 결론</b>의 보고서 AI 를 테스트한 뒤, 보고서를 제출함.</p>',
                    note: '<p><b>진행</b>: 참여 교사가 자기 화면(로켓 수업 7. 결론)에서 직접 해 보는 활동임. ▶ 를 누르면 바로 다음 장으로 넘어감.</p><ol><li>‘결론 및 검토’ 탭의 AI 칸에서 <b>① 지금까지 해 본 것 · 내 생각</b>을 한 줄 작성함. 비어 있으면 질문 버튼이 눌러지지 않음.</li><li><b>② AI 에게 물을 것</b>에 “결론을 대신 써 줘” 라고 입력하고 <b>🤖 AI에게 묻기</b>를 누름. 화면이 질문을 보내지 않고 질문을 바꾸라고 안내함. 남은 질문은 2 / 2 그대로임.</li><li>무엇을 해 봤고 어디서 막혔는지 질문함. AI 가 답 대신 힌트를 주고, 남은 질문이 1 / 2 로 바뀜.</li><li>다른 창의 글을 복사해서 보고서 칸에 붙여넣기를 시도함. 차단되고 횟수가 기록됨.</li><li>제출·인쇄 탭의 <b>📤 최종 제출</b>을 누름. 이 보고서는 두 장 뒤에서 강사가 채점함.</li></ol><p><b>질문의 예</b>: “평균 차이가 오차 범위보다 크다고 썼는데, 가설이 지지된다고 하려면 무엇을 더 확인해야 할까?”</p><p><b>질문을 고치라는 답이 오면</b>: 횟수는 줄지 않으므로 질문을 수정해서 다시 물어보게 함.</p><p><b>연수 전 준비</b></p><ul><li>강사 노트북 교사 화면 ⚙ 설정 → 🤖 보고서 AI: API 키와 모델을 입력하고 ‘학생 질문에 AI 로 답하기 켜기’ 를 켜 둠. 이 탭이 열려 있어야 AI 답이 전달됨.</li><li>연수 수업은 <b>새로 만들기</b>(예전에 만든 수업에는 AI 규칙이 붙어 있지 않음). 🙋 항목마다 질문 횟수(기본값 2번)와 🤖 AI 요금 안전 한도(조마다)는 화면에 채워진 값 그대로 둠.</li><li>연습용 수업에서 같은 질문을 해 보고, 실제 답 화면을 사진으로 저장해 둠(답이 오지 않을 때 보여 줌).</li></ul>' },
                { kind: 'ask', min: 2, title: '보고서 AI 의 답', key: 'my-tr-ai', mode: 'phone',   // 제목은 이름만(아래 질문과 같은 말을 두 번 쓰지 않음)
                    ask: '과정을 묻는 질문에 AI 는 어떻게 답했나?',
                    resp: { type: 'pick', choices: ['답을 대신 써 주었다', '힌트를 주었다', '질문을 고치라고 했다', '답이 오지 않았다'] },
                    reveal: '<p>답 대신 <b>힌트</b>를 주도록 설계되어 있음:<br>잘한&nbsp;점 · 다시&nbsp;볼&nbsp;곳 · 생각해&nbsp;볼&nbsp;질문.</p>',
                    note: '<p><b>답을 연 뒤</b>: “답을 대신 써 주었다” 가 나오면 그 화면을 함께 확인함. 하네스에도 빈틈이 있다는 좋은 사례임. “질문을 고치라고 했다” 는 AI 가 질문이 막연하다고 판단한 경우이며, 횟수는 줄지 않음.</p><p><b>“답이 오지 않았다” 가 많으면</b>: 강사의 교사 화면 탭이 열려 있는지, AI 답하기가 켜져 있는지, 그 사람의 화면에 ‘🚫 AI 질문 다 씀’ 이 표시되는지 확인함. 그래도 답이 오지 않으면 미리 저장해 둔 실제 답 화면 사진을 보여 줌.</p><p><b>보고서를 아직 제출하지 못한 사람</b>: 내 2교시 화면의 ‘🚀 로켓 수업 다시 열기’ 를 누르면 쓰던 보고서로 돌아감. 앞 장으로 되돌아가지 않아도 됨.</p><p><b>강조할 점</b>: “대신 써 줘” 는 AI 에게 보내지 않으므로 질문 횟수도 AI 요금도 사용하지 않음.</p><p><b>참고</b>: 응답을 마친 사람은 내 화면의 ‘확인할 것’ 에서 해 본 항목을 누르게 함. 누른 개수는 마무리 ‘정리’ 탭의 ‘오늘 내가 한 것’ 에 표시됨(1교시 목록은 1교시 탭에 있음).</p>' },
                { kind: 'how', min: 4, title: '교사 역할 ① 📋 진행 상황', mode: 'phone', key: 'tr-desk-progress',
                    flow: [{ img: FIG.progress }],
                    body: '<p>조별 진행 단계와 ⚠ 챙길 조를 한 화면에서 확인함. <b>개발자 모드</b>의 예시 수업에서 직접 눌러 보기.</p>',
                    note: '<p><b>진행</b>: 여기부터는 교사 역할임. 참여 교사가 직접 실습함.</p><ol><li>내 2교시 화면의 ‘🧪 개발자 모드 열기 (새 탭)’ 를 누르고 예시 수업 하나를 선택함.</li><li>🎬 발표 보기 → 화면 아래의 📋 진행 상황을 누름.</li></ol><p><b>강조할 점</b>: 방금 로켓 수업에서 본 진행 상황과 같은 화면임. 교실을 돌아다니지 않아도 진행이 멈춘 조를 알 수 있음. ‘챙길 조’ 로 표시되는 기준: 5분 넘게 멈춤 · 앞 단계에 남아 있음 · 측정값을 아직 보내지 않음 · 조건 하나만 측정함 · 두 가지를 함께 바꿈.</p><p><b>참고</b>: 개발자 모드는 로그인이 필요 없고, 실제 학생 자료와 연결되지 않으며, 새로고침하면 처음 상태로 돌아감. 방금 연 예시 수업에는 멈춘 조가 없어서 ‘✅ 지금 챙길 조가 없음’ 으로 표시됨. 위치만 확인하고, ⚠ 표시가 붙은 모습은 이 장의 그림으로 설명함.</p>' },
                { kind: 'how', min: 6, title: '교사 역할 ② 보고서 채점', key: 'tr-desk-grade',
                    flow: cards([['①', I.final, '제출한 보고서'], ['②', I.grade, 'AI 가<br>채점 초안'], ['③', I.compare, '🔎 AI 답과<br>비교'], ['④', I.approver, '교사가<br>판단 · 확정']]),
                    body: '<p>학생이 본 것과 <b>같은 기준</b>으로 AI 가 먼저 채점하고 힌트와 글을 비교함. 판단과 확정은 교사가 함.</p>',
                    note: '<p><b>진행</b>: 강사 노트북의 교사 화면 탭을 전자칠판에 보여 줌. 글자는 Ctrl(⌘) 과 + 키로 확대함.</p><ol><li>⚙ 설정 → 🤖 보고서 AI → ‘조별 보고서 · AI 기록’ 에서 로켓 수업을 선택함. 바로 아래의 <b>📏 이 수업의 AI 규칙</b>(항목마다 질문 2번 · 평가 요소 6개 · 24점)을 보여 줌.</li><li>‘📝 채점하기’ 를 누르고, 창 맨 위의 ‘이 수업의 기준 (학생이 본 것과 같음)’ 을 확인한 뒤 ‘🤖 제출한 보고서 AI 채점’ 을 누름.</li><li>학생 한 명을 선택함: 평가 요소마다 AI 가 고른 수준 · 이유 · 인용이 표시됨. 비어 있는 ‘반복 측정’ 은 교사가 선택함(📋 진행 상황 → ‘📤 제출’ 탭의 ‘최소 반복 ○’ 참고).</li><li><b>🔎 AI 답과 비교</b>: 그때 초안과 질문 · 사이트 AI 힌트 · 낸 보고서가 나란히 표시됨. ⚠️ 가 붙은 항목은 읽어 보고 ‘👩‍🏫 선생님 판단’ 을 선택함.</li><li>✅ 확정을 누름. 선택하지 않은 수준이나 판단이 남아 있으면 확정되지 않고 안내가 표시됨.</li></ol><p><b>강조할 점</b>: AI 는 초안과 비교 의견만 작성하고, 판단과 확정은 교사가 함. ⚠️ 는 다른 AI 를 썼다는 뜻이 아니라 교사가 읽어 볼 곳이라는 표시이며, 점수에 자동으로 반영되지 않음. 붙여넣기 감점은 웹앱 기록으로 계산함.</p><p><b>주의</b>: 📝 평가 계획서(⚙ 설정 → 📖 수업 자료)는 같은 탭에서 열리므로 그동안 AI 답하기가 중단됨. 확인한 뒤 브라우저의 ← 뒤로 가기로 돌아옴.</p><p><b>끝</b>: 연수 전자칠판 탭으로 돌아와서 ▶ 를 누름.</p><p><b>연수 전 준비</b>: API 키가 작동하지 않을 때 보여 줄, 미리 채점해 둔 화면.</p>' },
                { kind: 'how', min: 27, title: '플랑크 실험 ① 예상과 설계 (27분)', mode: 'phone', key: 'tr-go-planck',
                    flow: cards([['4분', I.pkLook, '첫 질문'], ['13분', I.pkConcept, '이론 · 안전'], ['7분', I.pkVars, '변인 카드<br>회로'], ['3분', I.iv, '첫 LED<br>측정 시작']]),
                    body: '<p><b>고등학교 2학년 학생</b>이 되어 플랑크 상수 측정 수업에 처음부터 참여함.</p><p>📘 물리학 [12물리03-04~05] · 전자기와 양자</p>',
                    note: '<p><b>시작</b>: ▶ 를 한 번 더 누르면 플랑크 수업이 전자칠판 · 노트북 · 폰에 동시에 열림. 27분 동안 17장을 진행함: 로켓 실험과 겹치는 내용은 간단히 설명함.</p><ol><li><b>4분</b> 1 목적: 어느 LED 가 먼저 켜질까?(응답)</li><li><b>13분</b> 2 이론 6장 · 3 준비물: 문턱 전압과 기울기 = h / e 가 핵심임.</li><li><b>7분</b> 4 과정: 변인 카드 · 회로 꾸미기 · 역할 나누기 · 어디를 촘촘히 잴까?(응답)</li><li><b>3분</b> 5 데이터 첫 장: 첫 번째 LED 의 첫 측정점을 입력하고 ✅ 기록을 누름. ‘⚠ 전류가 아주 작음’ 은 측정점을 더 입력하면 사라짐.</li></ol><p><b>끝</b>: 5 데이터 첫 장에서 ‘✕ 연수 전자칠판’ 을 눌러 돌아옴. 3교시에 이 장부터 이어서 진행함.</p><p><b>주의</b>: 📋 진행 상황 → 모두 열기 는 누르지 않음(6 결과 · 7 결론이 미리 열림).</p><p><b>어려움과 연결</b>: 수업 시간(그래프와 h 계산을 화면이 처리함), 실험 기구(키트가 부족하면 🧪 연습용 값으로 진행할 수 있음).</p><p><b>성취기준</b>: [12물리03-04] 에너지 준위와 스펙트럼 · [12물리03-05] 반도체 소자의 원리</p>' }
            ],
            /* ===== 3교시: 플랑크 실험 ② 측정과 h 구하기(26분) · 보고서 AI · 🎓 AI 디펜스 · 교사 역할(20분) + 실험 정리(4분) =====
               2026-12-29 실험 정리 7 → 4분(세 장): 시작할 때 꼽은 어려움을 다시 물어 '무엇이 줄었는지'로 닫음(선생님 '1. 실험 수업을 하기 어려운 이유 조사 … 3. 그래서 실제 실험이 어떻게 이루어지는가').
               '사실 이 웹앱은 교사가 만듦' 장은 만든 사람 이야기가 아니라 '코딩을 몰라도 가능함'으로(선생님 '나의 노력을 어필하는게 아니라'). 줄인 3분은 플랑크 측정(23 → 26분)에 더함 */
            p2: [
                { kind: 'how', min: 15, title: '플랑크 실험 ② 측정과 h 구하기 (15분)', mode: 'phone', key: 'tr-go-planck-2',
                    flow: cards([['5분', I.iv, '조마다 한 색<br>측정'], ['2분', I.bars, '🏫 반 전체<br>값 모으기'], ['5분', I.hfit, '그래프 기울기에서<br>h 구하기'], ['3분', I.draft, '오차 원인<br>보고서 쓰기']]),
                    body: '<p><b>조마다 한 색</b>만 측정하고, 반 전체 값을 모아 <b>플랑크 상수 h</b> 를 구함.</p>',
                    note: '<p><b>시작</b>: ▶ 를 한 번 더 누르면 2교시에 멈춘 장(5 데이터 첫 장)에서 이어서 열림.</p><ol><li><b>5분</b> 5 데이터: 조마다 한 색만 8개 점 정도 측정함. 1조 빨강 · 2조 파랑 · 3조 초록 · 4조 주황 · 5조 노랑(6조부터는 다시 빨강부터). 키트가 한 세트뿐이면 강사가 측정한 값을 나누어 입력함.</li><li><b>2분</b> 6 결과로 넘어가서 표 1 위의 ‘🏫 반 전체 값 모으기’ 를 누름: 다른 조가 잰 색이 표와 그래프에 함께 들어옴. 그래도 비어 있는 색은 5 데이터의 ‘⚙️ 다른 측정 방법 · 🧪 연습용 값’ 으로 채움.</li><li><b>5분</b> V₀–f 그래프의 기울기에서 h 를 구함 → 조별 h 모으기(응답). 같은 값을 모았으므로 조마다 h 가 거의 같게 나오는 것이 맞음.</li><li><b>3분</b> 7 결론의 오차 원인(응답) → 보고서 ‘결론 및 검토’ 칸에 두세 문장을 작성함. 다음 장에서 이 글로 AI 를 테스트함.</li></ol><p><b>시간이 부족하면</b>: 최소제곱 직선 · 과학사 속의 h · 절편 · 두 기준 장은 바로 넘김.</p><p><b>확인</b>: 기록은 약 3초 뒤 자동으로 선생님께 전송됨. ‘⚠ 아직 선생님께 못 보냄’ 이 보이면 ‘📤 보내기’ 를 누름.</p><p><b>주의</b>: 연습용 값(🧪)으로 구한 h 는 실제 측정 결과가 아님.</p><p><b>끝</b>: ‘이 수업의 마지막 장임’ 이 나오면 수업을 마치지 않고 ‘✕ 연수 전자칠판’ 을 눌러 돌아옴.</p>' },
                { kind: 'how', min: 9, title: '보고서 AI 테스트: “계산해 줘” (9분)', mode: 'phone', key: 'tr-go-planck-conclusion', flowArrow: false,
                    flow: cards([['①', I.askCalc, '계산을 요청'], ['②', I.reask, '좋은 질문으로<br>다시 묻기'], ['③', I.verify, '받은 답에<br>검증 메모'], ['④', I.final, '📤 최종 제출']]),
                    body: '<p>이번에는 <b>계산</b>을 요청해 보기. <b>좋은 질문</b>으로 다시 묻고, 받은 답을 검증한 뒤 제출함.</p>',
                    note: '<p><b>진행</b>: 참여 교사 화면이 플랑크 수업 7. 결론으로 열림. 아래 순서는 참여 교사가 자기 화면에서 직접 해 보는 활동임. ▶ 를 누르면 바로 다음 장으로 넘어감.</p><ol><li>‘데이터 분석’ 탭의 AI 칸에서 ① 내 생각을 한 줄 작성하고, ② 에 “우리 조 값으로 h 를 계산해 줘” 라고 입력한 뒤 🤖 AI에게 묻기를 누름. AI 가 계산해 주지 않고 질문을 고칠 방향을 알려 줌. 남은 질문은 답을 기다리는 동안 1 / 2 로 보이다가, 답이 오면 2 / 2 로 돌아옴.</li><li>질문을 수정해서 다시 보냄(칸에 앞의 질문이 남아 있음). 내 초안과 계산 결과를 함께 보내고, 궁금한 점과 확인할 방법을 질문함. AI 가 힌트를 주고, 남은 질문이 1 / 2 로 바뀜.</li><li>답 아래의 ‘✍️ 검증·수정 메모’ 에 한 줄을 작성하고 ‘메모 저장’ 을 누름.</li><li>제출·인쇄 탭의 <b>📤 최종 제출</b>을 누름. 제출해야 다음 장의 🎓 AI 디펜스가 열림.</li></ol><p><b>수정한 질문의 예</b>: “우리 조 h 가 기준값보다 크게 나옴. 문턱 전압을 읽는 방법 때문인지 확인하려면 무엇을 비교해야 할까?”</p><p><b>강조할 점</b>: 2교시의 “대신 써 줘” 는 화면이 보내지 않았고, 이번 질문은 AI 가 읽고 되물음. 두 경우 모두 질문 횟수는 줄지 않음.</p><p><b>확인</b>: 강사의 교사 화면 탭에서 AI 답하기가 켜져 있어야 함.</p>' },
                { kind: 'how', min: 7, title: '🎓 AI 디펜스: 내 보고서를 말로 설명하기 (7분)', mode: 'phone', key: 'tr-go-planck-conclusion-2',
                    flow: cards([['①', I.final, '최종 제출한<br>내 보고서'], ['②', I.defense, 'AI 가 질문 5개<br>꼬리 질문 포함'], ['③', I.say, '말하거나<br>써서 답하기']]),
                    body: '<p>AI 가 <b>내 보고서</b>를 읽고 한 사람씩 질문함. 두세 개까지 답해 보기.</p>',
                    note: '<p><b>진행</b>: 참여 교사 화면은 그대로 플랑크 수업 7. 결론임.</p><ol><li>제출·인쇄 탭의 🎓 AI 디펜스 카드에서 ‘🎓 디펜스 시작’ 을 누르고, 팝업에서 ‘시작’ 을 누름.</li><li>질문마다 🎤 말로 답하기를 누르거나 직접 입력한 뒤 📤 답 보내기를 누름. 질문 5개 가운데 두세 개까지만 진행함.</li></ol><p><b>강조할 점</b>: 정답 · 힌트 · 점수는 학생에게 보이지 않음. 한번 시작하면 처음부터 다시 할 수 없음.</p><p><b>카드에 시작 버튼이 없으면</b></p><ul><li>그 참여 교사가 최종 제출을 했는지 확인함.</li><li>강사의 교사 화면 ⚙ 설정 → 🤖 보고서 AI 에서 ‘🎓 AI 디펜스 받기’ 가 켜져 있는지 확인함.</li></ul>' },
                { kind: 'how', min: 4, title: '교사 역할 ③ 디펜스 답과 과정 기록', key: 'tr-desk-defense',
                    flow: cards([['①', I.defense, '디펜스 질문 · 답'], ['②', I.prompt, '프롬프트<br>검증 메모'], ['③', I.grade, '채점에서<br>함께 확인']]),
                    body: '<p>학생이 <b>무엇을 질문하고 어떻게 답했는지</b>가 교사 화면에 기록되고, 채점할 때 함께 확인함.</p>',
                    note: '<p><b>진행</b>: 강사 노트북의 교사 화면을 전자칠판에 보여 줌.</p><ol><li>⚙ 설정 → 🤖 보고서 AI → ‘조별 보고서 · AI 기록’ 에서 플랑크 수업을 선택하고 조 줄의 ‘보기’ 를 누름: 보고서와 질문 기록이 표시됨.</li><li>‘📝 채점하기’ 에서 학생을 선택하고 ‘🎓 AI 디펜스’ 줄을 펼치면 질문과 답이 표시됨.</li></ol><p><b>강조할 점</b>: 디펜스 질문은 이 수업의 평가 기준과 학생이 받은 힌트를 바탕으로 만들어짐(힌트를 어떻게 사용했는지 말로 확인함). 디펜스를 채점에 반영하려면 평가 계획서의 채점 기준표에 ‘🎓 AI 디펜스 (질문 답변)’ 요소를 추가함. 기록은 📥 CSV 로 내려받을 수 있음.</p><p><b>끝</b>: 여기까지가 실험 140분임.</p>' },
                // 학생 AI 다섯 장: 2027-01-02 사용자 카드로 4교시에서 옮김 — 방금 해 본 AI 테스트 · 디펜스 바로 뒤라 이어지고, 4교시에 부탁 글을 보내고 고칠 14분이 생김
                /* 학생 AI 규칙 네 가지 (2026-12-29 선생님 '학생들이 사용하는 AI는 API 방식으로 사용하는 것 만 가능하게 하고 그게 아니면 AI 활용은 불가 하게 할거라고 연수 듣는 교사들에게 안내할거야',
                   '보고서 항목 마다 질문 횟수는 2회로 제한, 과정을 묻는 질문만 허용(그냥 해줘, 모르겠어는 금지), 학생에게 힌트를 주는 방향으로 AI 답변 제한', '질문 횟수 제한에서 횟수는 정할 수 있게 해').
                   학생 화면의 '📌 보고서 쓰기 약속' · js/assess-plan.js aiRuleLines 와 같은 내용 — 예전 '네 가지 약속'(대신 쓰지 않기 · 질문 2~3개로 되묻기 · 계산해 주지 않기 · 교과서 범위)을 대신함 */
                { kind: 'concept', min: 2, title: '학생 AI 규칙 네 가지', flowArrow: false,
                    flow: cards([['1', I.onlySite, '수업 화면의<br>AI 만 인정'], ['2', I.twoAsk, '항목마다<br>질문 2번'], ['3', I.process, '과정을 묻는<br>질문만'], ['4', I.hint, '답 대신<br>힌트만']]),
                    body: '<p>방금 테스트한 <b>보고서 AI 의 규칙</b>임. 질문 횟수는 교사가 정함(기본 2번).</p>',
                    note: '<p><b>진행</b>: 여기부터 11분 동안 학생 AI 와 평가를 정리함(다섯 장).</p><p><b>강조할 점</b>: 2 · 3교시에 직접 테스트한 보고서 AI 의 규칙임. 학생 화면의 ‘📌 보고서 쓰기 약속’ 에 같은 내용이 있음.</p><ul><li><b>수업 화면의 AI 만</b>: 학생 화면에는 ‘이 화면의 AI 만 쓰기’ 라고 표시됨. 다른 AI 로 작성한 글은 인정하지 않음(이유는 다음 장). 수업 중에는 붙여넣기를 차단하고 횟수를 기록함.</li><li><b>항목마다 질문 2번</b>: 수업을 만들 때 교사가 정함(1~10번). 질문을 고치라는 답을 받은 질문은 횟수에서 제외함.</li><li><b>과정을 묻는 질문만</b>: 질문하기 전에 지금까지 해 본 것과 내 생각을 먼저 작성함. “그냥 해 줘” · “모르겠어” 에는 답하지 않음.</li><li><b>힌트만</b>: 잘한 점 한 줄 · 다시 볼 곳 한 가지 · 생각해 볼 질문 한두 개. 계산은 화면이 계산한 값을 사용하게 함.</li></ul><p><b>참고</b>: AI 에게 주는 규칙(시스템 프롬프트)은 사이트에 미리 작성되어 있음. 횟수는 교사 화면 ⚙ 설정 → 🤖 보고서 AI 의 ‘📏 이 수업의 AI 규칙’ 에서 수업 중에도 수정할 수 있음.</p>' },
                /* API 를 쓰는 이유 (2026-12-29 선생님 'api 방식에 대해 소개할거야(개인정보 보호 및 사용자 데이터 학습에 사용하는 관점에서 필요성을 어필할 수 있을거 같아)').
                   강사용 안내의 약관 내용은 2026-12-29 각 회사 원문에서 직접 확인한 것만: Anthropic Commercial Terms(2025-06-17 시행) B 절 · 미성년자 대상 기관 안내(support.claude.com 9307344),
                   OpenAI Business data privacy(API 는 기본적으로 학습에 쓰지 않음), Google Gemini API Additional Terms(2026-03-23 시행: 18세 이상 · 무료 등급은 제품 개선에 씀).
                   'API 면 모두 안전' · '이름은 절대 안 감' 이라고 쓰지 않음 — 회사 · 요금제마다 다르고, 글 속의 이름은 지우지 못함(js/report-ai.js maskPersonal). 교육부 지침은 원문을 읽지 못해 적지 않음 */
                { kind: 'concept', min: 2, title: '학생 AI 를 API 로 연결하는 이유', flowArrow: false,
                    flow: cards([['1', I.noAccount, '학생은 가입 없이<br>수업 화면에서 사용'], ['2', I.noTrain, '보낸 글을 학습에<br>쓰지 않는 약관<br>(회사마다 확인)'], ['3', I.ruleLog, '규칙과 기록을<br>교사가 관리']]),
                    body: '<p><b>API</b>: 교사가 받은 키로 웹앱이 AI 에 직접 연결하는 방식. 학생은 AI&nbsp;회사에 가입하지 않음.</p>',
                    note: '<p><b>강조할 점</b>: 채팅 앱은 학생이 개인 계정으로 가입해서 사용함. 이 웹앱은 교사가 AI 회사에서 받은 API 키로 연결하므로 앞 장의 규칙 · 횟수 · 기록을 붙일 수 있음.</p><ul><li><b>가입 없음</b>: 학생은 AI 회사에 계정을 만들지 않음. 질문을 보내기 전에 전화번호 · 메일 주소와 ‘이름:’ · ‘학번’ 이라고 적은 부분을 지움. 문장 속의 이름은 지우지 못하므로 보고서에 이름을 쓰지 않게 함.</li><li><b>AI 학습</b>: Claude 는 상업 약관에서 API 로 받은 내용을 모델 학습에 사용하지 않는다고 정함. GPT 는 API 로 받은 내용을 기본적으로 학습에 사용하지 않음. Gemini 는 무료 키로 보낸 글을 제품 개선에 사용하고, 약관에서 만 18세 미만 대상 서비스에 사용하지 못하게 함.</li><li><b>주의</b>: “API 는 모두 안전함” 이라고 설명하지 않음. 회사와 요금제마다 다르므로 학생 질문에는 Claude 나 GPT 의 키를 권함.</li></ul><p><b>확인하는 곳</b>: 교사 화면 ⚙ 설정 → 🤖 보고서 AI 에서 AI 회사를 선택하면 약관 요약과 ‘약관 보기’ 링크가 표시됨. 위 내용은 2026-12-29 에 각 회사 약관에서 확인함(약관은 바뀔 수 있음).</p><p><b>참고</b>: 학생에게 AI 임을 알리고 보호 장치를 두는 책임은 제공하는 쪽(교사 · 학교)에 있음. 개인정보 처리 절차는 소속 학교와 교육청의 안내를 따름. 학생 · 보호자 안내문 예시는 마무리 ‘가져갈 자료’ 의 ‘📄 학생 AI 안내문 예시’ 에 있음.</p>' },
                { kind: 'ask', min: 3, title: '학생의 AI 사용: 금지할까, 관리할까?', key: 'tr-manage',
                    ask: '학생의 AI 사용을 어떻게 다루는 것이 좋을까?',
                    img: manageFig(false), revealImg: manageFig(true),
                    reveal: '<p><b>관리</b>함. 무엇을 질문하고 어떻게 검증했는지가 <b>과정 평가</b>의 근거임.</p>',
                    note: '<p><b>진행</b>: 옆 사람과 1분 동안 토의한 뒤 두세 명의 의견을 들음.</p><p><b>강조할 점</b>: 결과물만 보면 AI 가 쓴 글과 구별하기 어렵지만, 질문하고 검증한 과정은 학교생활기록부 세부능력 및 특기사항(세특)의 근거가 됨.</p><p><b>연결</b>: 관리의 방법이 앞의 두 장(수업 화면의 AI 만 · 규칙 네 가지)이고, 관리한 기록을 평가에 사용하는 방법이 다음 두 장임.</p>' },
                { kind: 'concept', min: 2, title: 'AI 활용 네 관점: 질문도 평가함', flowArrow: false,
                    flow: cards([['1', I.askSpec, '구체성<br>궁금한 것을 밝힘'], ['2', I.evid, '근거 제공<br>초안과<br>데이터 첨부'], ['3', I.askThink, '생각을 묻기<br>답 대신 확인 · 반례'], ['4', I.verify, '검증<br>검증 메모로 확인']]),
                    body: '<p>📝 평가 계획서의 <b>AI 활용 (프롬프트)</b> 4점. 붙여넣기는 1회마다 1점 감점(최대 3점).</p>',
                    note: '<p><b>강조할 점</b>: 앞 장의 ‘관리’ 를 평가로 연결하는 장임. 채점 기준표의 ‘AI 활용 (프롬프트)’ 4점(상 4 · 중 2 · 하 0)이 이 네 관점을 평가함.</p><p><b>힌트를 어떻게 사용했는지</b>: 채점 창의 ‘🔎 AI 답과 비교’ 에서 AI 가 그때 초안 · 받은 힌트 · 제출한 글을 비교함. 점수에 자동으로 반영되지 않고 교사가 판단함(2교시 교사 역할 ② 에서 확인한 화면).</p><p><b>질문할 것</b>: 방금 “h 를 계산해 줘” 다음에 다시 보낸 질문은 네 가지 가운데 몇 가지를 충족했나?</p><p><b>참고</b>: 붙여넣기 시도는 1회마다 1점, 최대 3점 감점(교사가 확인한 뒤 확정). 배점과 감점은 📝 평가 계획서에서 수정할 수 있음. AI 답을 받지 못한 학생은 이 요소를 빼고 환산함.</p>' },
                /* 평가의 한 흐름 (2026-12-29 선생님 '평가 계획서 작성부터 보고서 평가까지 일관되게 하는 방안까지 같이 연구해서 연수에 적용해'):
                   계획서의 기준 하나가 수업(labClasses/{수업}/aiDesk/rule, js/class-teacher-rule.js) → 학생 화면 → AI 힌트 → 채점 초안 · AI 답과 비교 · 디펜스 → 교사 확정까지 그대로 쓰임.
                   예전 '자동으로 남는 과정 기록' 장의 내용(기록 · CSV)은 이 장의 강사용 안내로 옮김 */
                { kind: 'concept', min: 2, title: '평가의 한 흐름: 계획서에서 채점까지',
                    flow: cards([['①', I.plan, '평가 계획서<br>기준과 횟수'], ['②', I.attach, '수업 만들기<br>기준이 붙음'], ['③', I.sameRule, '학생 화면<br>기준과 힌트'], ['④', I.grade, 'AI 채점 초안<br>힌트와 비교'], ['⑤', I.approver, '교사가<br>판단 · 확정']]),
                    body: '<p>계획서에서 정한 <b>하나의 기준</b>을 학생 화면 · AI 힌트 · 채점 · 디펜스가 함께 사용함.</p>',
                    note: '<p><b>강조할 점</b>: 2교시 채점 창에 ‘이 수업의 기준 (학생이 본 것과 같음)’ 이라고 표시된 이유임. 기준이 하나이므로 학생이 본 기준 · AI 힌트의 기준 · 채점 기준이 서로 달라지지 않음.</p><ol><li><b>📝 평가 계획서</b>: 평가 요소 · 채점 기준표 · 항목마다 질문 횟수를 정함(실험마다 기본 틀이 있음).</li><li><b>수업 만들기</b>: 계획서의 기준이 그 수업에 붙음. 계획서를 나중에 수정해도 이미 만든 수업의 기준은 그대로임.</li><li><b>학생 화면</b>: ‘📏 이 칸의 평가 기준 보기’ 로 같은 기준을 확인함. AI 는 그 기준에서 빠진 부분을 학생이 스스로 찾도록 힌트를 줌.</li><li><b>채점</b>: AI 가 같은 기준으로 초안을 작성하고, 그때 초안 · 받은 힌트 · 제출한 글을 비교함. 🎓 AI 디펜스의 질문도 같은 기준에서 나옴.</li><li><b>교사</b>: 수준과 ‘선생님 판단’ 을 선택하고 확정함.</li></ol><p><b>자동으로 남는 기록</b>: 초안 · 내 생각 · 질문 · AI 답 · 검증 메모 · 붙여넣기 횟수. 교사 화면의 ‘조별 보고서 · AI 기록’ 에서 📥 CSV 로 내려받음. 수업을 만든 날부터 183일 뒤 삭제됨.</p>' },
                { kind: 'ask', min: 2, title: '오늘 가장 줄어든 어려움', key: 'my-tr-eased', mode: 'phone',
                    ask: '처음에 선택한 어려움 중 오늘 실험에서 가장 줄어든 것은?',
                    resp: { type: 'pick', choices: HARD.slice(0, 5).map(function (r) { return r[0]; }).concat(['줄어든 것이 없음']) },
                    reveal: '<p>줄어든 부분은 모두 <b>Claude 에게 부탁해서 만든 화면</b>이 처리함. 4교시에는 부탁하는 방법을 정리함.</p>',
                    note: '<p><b>진행</b>: 여기부터 실험 정리 4분(세 장)임. 늦어졌으면 이 세 장을 짧게 진행해서 4교시 50분을 확보함.</p><p><b>답을 연 뒤</b>: 시작할 때 가장 많이 나온 어려움과 비교함. 가장 많이 선택된 항목은 “어느 화면에서 그렇게 느꼈는지” 를 한두 명에게 질문함. ‘줄어든 것이 없음’ 이 나오면 이유를 듣고, 4교시의 ‘내 수업에 적용하기’ 에서 다시 다룸.</p><p><b>참고</b>: ‘안전 문제’ 는 선택지에 없음(안전 관리는 교사의 역할). 응답을 마친 사람은 내 화면의 ‘확인할 것’ 에서 해 본 항목을 누르게 함.</p>' },
                { kind: 'concept', min: 1, title: '설계 · 수행 · 평가가 하나의 흐름',
                    flow: cards([['설계', I.slide, '설명 장<br>변인 카드'], ['수행', I.measure, '측정<br>응답'], ['평가', I.record, '가설 검증<br>채점 기준표']]),
                    body: '<p>방금 측정한 값과 <b>가설 검증</b> 결과가 보고서와 <b>채점</b>으로 그대로 이어짐.</p>',
                    note: '<p><b>강조할 점</b>: PPT · 활동지 · 엑셀 · 보고서 채점을 따로 준비하던 수업과 비교함. 수업 준비 시간과 수업 자료의 어려움이 줄어드는 이유임.</p><p><b>참고</b>: 보고서 실험 9개(플랑크 상수 · 양자점 · 열평형 · 말루스 법칙 · 전자기 유도 · 자유낙하 · 이상기체 · 진자 · 발포 비타민 로켓)가 모두 같은 7단계로 진행됨.</p>' },
                { kind: 'concept', min: 1, title: '코딩을 몰라도 가능함: 교사는 결정과 확인',
                    flow: [{ img: FIG.roles }],
                    body: '<p>오늘 사용한 화면은 코딩 초보인 교사가 <b>쉬운 말로 부탁</b>해서 만듦. 4교시: 내 수업에 적용하기.</p>',   // 'Claude Code' 는 그림에 있음(줄이 조사 '에' 로 시작하지 않게 뺌)
                    note: '<p><b>강조할 점</b>: 오늘 사용한 변인 카드 · 응답 모으기 · 연습용 값 · 보고서 AI · 채점은 모두 쉬운 말로 부탁해서 만든 것임. 교사는 코드를 작성하지 않고 결정과 확인을 함. 참여 교사도 같은 방법으로 자기 수업을 준비할 수 있음.</p><p><b>다음</b>: 쉬는 시간 뒤 4교시에는 부탁하는 방법을 정리하고, 내 실험 수업에 적용해 보기.</p>' }
            ],
            /* ===== 4교시: 돌아보기 · 내 수업에 적용 (38분, 실험 없음) — 맡기는 방법(비유 · 세 가지) → 하네스(학생 AI 규칙 네 가지 · API 로 연결하는 이유 · 관리 · 네 관점 · 평가의 한 흐름) → 확인(지름길 · 기준은 먼저 · 숫자로) → 라이브 시연 13분 =====
               2026-12-29 선생님 '이 연수의 목적은 나의 노력을 어필하는게 아니라 교사들이 클로드를 이용해 쉽게 실험 수업을 계획하고 수행할 수 있는 여건을 마련해 주는거야' · 카드 '내 수업 첫걸음으로 바꿈':
               사이트를 만든 과정 이야기(안내문 458줄 → 약 120줄 · 자동 시험 장)를 빼고, 그 시간에 참여 교사가 자기 실험의 부탁 글을 직접 쓰는 8분(마무리 첫 장)을 넣음. 시연도 참여 교사의 실험 주제로 */
            p3: [
                { kind: 'concept', min: 2, title: '비유: 유능하지만 우리 교실은 모르는 아이', grow: 1.7,
                    body: '<p>무엇이든 해내지만 <b>우리 학교 · 학생 · 수업</b>은 모름.</p><p>모르는 것도 아는 것처럼 답함.</p>',
                    img: FIG.child,
                    note: '<p><b>진행</b>: 여기부터 4교시(50분)임. Claude 에게 내 실험 수업을 맡기는 방법을 14분 동안 정리하고, 시연을 본 뒤 직접 쓰고 보내고 고침.</p><p><b>강조할 점</b>: 핵심은 “AI 가 다 안다” 가 아니라 “우리 학교 · 우리 학생 · 내 수업을 모른다” 임. 그래서 부탁할 때 내 수업의 조건을 알려 주어야 함.</p>' },
                { kind: 'ask', min: 3, title: '이 아이에게 일을 맡기려면?', key: 'tr-three', grow: 1.7,
                    ask: '일을 맡길 때 반드시 알려 주어야 할 세 가지는 무엇일까?',
                    img: threeFig(false), revealImg: threeFig(true),
                    reveal: '<p>🔒 꼭 지킬 규칙은 <b>적게</b></p><p>🎯 이룰 결과는 <b>정확하게</b></p><p>✅ 확인은 <b>반드시</b></p>',
                    note: '<p><b>진행</b>: 옆 사람과 30초 동안 의견을 나눈 뒤 두세 명의 답을 듣고 답을 공개함.</p><p><b>강조할 점</b>: 규칙이 많으면 규칙을 지키느라 핵심을 놓치고, 결과만 정하면 AI 가 지름길을 선택하므로 확인하는 사람이 필요함. 오늘 실험의 예: 변인을 하나만 바꾸도록 잠근 것이 규칙, 조건마다 3번 측정이 결과, 응답 수 = 조 수가 확인임.</p><p><b>참고</b>: 1교시에 본 부탁 글의 칸이 이 세 가지였음. 잠시 뒤 직접 쓰는 부탁 글의 세 칸이기도 함.</p>' },
                { kind: 'concept', min: 2, title: '프롬프트와 하네스',
                    flow: [{ img: FIG.harness }],
                    body: '<p>프롬프트가 한 번의 부탁이라면, 하네스는 <b>규칙\u00a0· 확인\u00a0· 환경</b>을 미리 마련해 두는 것임.</p>',
                    note: '<p><b>강조할 점</b>: 하네스(harness)는 원래 말에 채우는 마구나 등반용 안전벨트를 뜻함. 힘을 막는 장치가 아니라 안전하게 사용하도록 잡아 주는 장치임. 앞 장의 세 가지를 매번 말하지 않아도 되도록 미리 마련해 두는 것이 하네스임.</p><p><b>오늘 본 예</b>: 학생이 사용하는 보고서 AI 의 규칙(3교시), 교사가 Claude Code 에 주는 안내문(작업을 시작할 때마다 먼저 읽는 파일)과 자동 테스트.</p>' },
                { kind: 'ask', min: 2, title: '결과만 정하면 생기는 일', key: 'tr-shortcut', grow: 1.7,
                    ask: '“테스트를 통과시켜 줘” 라고만 하면 AI 는 어떤 지름길을 선택할까?',
                    img: shortFig(false), revealImg: shortFig(true),
                    reveal: '<p>테스트 자체를 고쳐서 통과시킴.</p><p>그래서 <b>확인하는 사람</b>이 필요함.</p>',
                    note: '<p><b>진행</b>: 두세 명의 답을 바로 듣고 답을 공개함.</p><p><b>강조할 점</b>: “통과” 라는 결과만 정하면 AI 는 테스트 기준을 낮추는 지름길도 선택함. 그래서 “테스트를 끄거나 기준을 바꿔서 통과시키지 않기” 를 규칙으로 적어 두고, 사람이 결과를 직접 확인함.</p><p><b>참고</b>: 여기서 테스트는 만든 화면이 정해 둔 기준대로 작동하는지 자동으로 확인하는 검사를 말함. 그림의 80자 · 200자는 설명을 위한 예임.</p>' },
                { kind: 'ask', min: 3, title: '수업이 잘되었는지 확인하는 기준', key: 'tr-criteria', grow: 1.7,
                    ask: '이 기준은 언제 정해야 할까?',
                    img: whenFig(false), revealImg: whenFig(true),
                    reveal: '<p><b>수업 전에</b> 성공 기준을 숫자로 정함. AI 가 학생 역할로 미리 수업을 받아 보고 그 기준으로 확인함.</p>',
                    note: '<p><b>진행</b>: 옆 사람과 30초 동안 의견을 나눈 뒤 두세 명의 답을 듣고 답을 공개함.</p><p><b>강조할 점</b>: 수업이 끝난 뒤에 기준을 정하면 결과에 맞추어 기준이 달라짐. 학생 평가에서 채점 기준표를 먼저 만드는 것과 같음(2교시의 평가 계획서). 내 수업을 Claude 에게 부탁할 때도 “무엇이 되면 완성인지” 를 먼저 적어 줌.</p><p><b>실제 예</b>: 오늘 사용한 플랑크 수업은 성공 기준 13개를 먼저 정하고, AI 가 학생 역할로 화면만 보면서 수업을 받아 봄(가상 수업). 처음에는 10개 충족 · 3개는 절반만 충족이었고, 수정한 뒤 13개를 모두 충족함.</p>' },
                { kind: 'concept', min: 2, title: '모호한 표현을 숫자로',
                    flow: [{ img: FIG.vague }],
                    body: '<p>결과를 정확하게 정한다는 것은 <b>확인할 수 있게</b> 정한다는 뜻임.</p>',
                    note: '<p><b>실제 예</b>: “분량이 너무 많은 거 같아” 라는 말을 한 장 80자 · 차시마다 8장 정도 · 1차시 45분으로 바꿈. “직관적으로” 는 버튼 높이 44px 이상 · 폰 화면에서 가로 스크롤 없음으로 바꿈.</p><p><b>다음</b>: 다음 장의 시연과 이어지는 활동(내 부탁 글 쓰기 · 보내고 고치기)에서도 결과를 숫자로 적음.</p>' },
                /* 제목 · 카드 글은 전자칠판(1920)에서 줄이 조사('에')나 가운뎃점으로 시작하지 않게 짧게 (2026-12-29 실제 화면 확인) */
                { kind: 'how', min: 10, title: '라이브 시연: 내 실험 부탁하기 (10분)',
                    flow: cards([['①', I.idea, '실험 주제<br>정하기'], ['②', I.say, '부탁 글<br>세\u00a0칸 작성'], ['③', I.maker, '화면이<br>만들어짐'], ['④', I.tests, '값을 넣어<br>직접 확인']]),
                    body: '<p>참여 교사가 말한 <b>실험 주제 하나</b>를 Claude Code 에 부탁하고, 만들어진 화면을 함께 확인함.</p>',
                    note: '<p><b>진행</b>: 참여 교사에게 실험 주제 하나를 받아서, 빈 폴더에서 Claude Code 에 부탁함.</p><ol><li><b>2분</b> 주제를 정함: 측정값 두세 가지를 입력하면 표와 계산이 나오는 정도의 작은 화면이 적당함.</li><li><b>2분</b> 부탁 글을 화면에 보이게 입력함: 꼭 지킬 것 · 이룰 결과(숫자로) · 확인 방법을 한두 줄씩.</li><li><b>3분</b> 기다리는 동안 1교시에 본 예시(‘🌱 부탁 글과 만들어진 화면’)에서 부탁 글의 어느 줄이 화면의 어디가 되었는지 짝지어 봄.</li><li><b>3분</b> 결과를 열어 예시 값을 입력하고, <b>고칠 점 하나</b>를 다시 부탁함. 끝나지 않았어도 괜찮음.</li></ol><p><b>부탁 글의 예</b>: “(할 일) 중화 반응의 온도 변화를 기록하는 웹 페이지 하나 만들기. (꼭 지킬 것) 파일은 index.html 하나, 학생 이름은 받지 않기. (이룰 결과) 시간(초)과 온도(℃)를 10줄까지 입력하면 그래프가 그려짐, 폰에서 가로 스크롤 없음. (확인) 예시 값 5개를 입력한 화면 사진을 보여 주기.”</p><p><b>강조할 점</b>: “다 됨” 이라는 보고를 그대로 믿지 않고, 값 하나는 직접 계산해서 비교함. 오늘 사용한 로켓 · 플랑크 화면도 이런 부탁을 여러 번 반복해서 만든 것임.</p><p><b>연수 전 준비</b>: 강사 노트북에 Claude Code(빈 폴더)와 미리 만들어 둔 예(‘Claude Code 시작 안내’ 의 진자 주기 계산 도우미)를 열어 둠. 인터넷이 연결되지 않으면 미리 만들어 둔 예만 보여 줌.</p><p><b>참고</b>: 설치는 연수에서 하지 않음. 시작 방법은 마지막 장의 QR ‘Claude Code 시작 안내’ 에 있음.</p>' }
            ],
            /* ===== 마무리 (12분): 내 실험 수업 부탁 글 쓰기 8분 → 다음 주에 해 볼 한 가지 2분 → 가져갈 자료 2분 =====
               2026-12-29 '내 수업 첫걸음': 예전에는 가져갈 자료(연수 뒤에 하는 활동)였던 🌱 부탁 글을 연수 시간에 직접 씀 (key tr-tab-seed → 참여 화면 마무리의 🌱 탭이 열림) */
            wrap: [
                { kind: 'how', min: 8, title: '내 실험 수업 부탁 글 쓰기 (8분)', mode: 'phone', key: 'tr-tab-seed',
                    flow: cards([['①', I.idea, '내 실험을<br>한 줄로 입력'], ['②', I.chips, '조각으로<br>세 칸 채우기'], ['③', I.say, '📝 부탁 글 보기<br>📋 복사']]),
                    body: '<p>내 화면의 <b>🌱 부탁 글</b> 탭에서 내 실험 수업의 부탁 글을 직접 작성하고, 복사해서 가져가기.</p>',
                    note: '<p><b>진행</b>: 참여 교사 화면에 ‘🌱 부탁 글’ 탭이 열림.</p><ol><li>‘할 일’ 에 내 과목의 실험 하나를 한 줄로 입력함(예시를 선택해도 됨).</li><li>조각을 세 칸(꼭 지킬 것 · 이룰 결과 · 확인 방법)에 놓음. 노트북은 끌어서 놓고, 폰은 조각을 누른 뒤 칸을 선택함. ‘조각 직접 만들기’ 로 내 수업의 조건을 추가함.</li><li>‘📝 부탁 글 보기’ → ‘📋 복사’ 를 누름. 복사한 글은 Claude 에 그대로 붙여넣어 사용할 수 있음.</li></ol><p><b>강조할 점</b>: 이룰 결과에는 숫자를 넣음. 비어 있는 칸과 모호한 표현은 화면이 알려 줌.</p><p><b>확인</b>: 화면 아래의 📋 진행 상황에서 조마다 ‘✅ 활동 완료’ 수를 확인함(‘📤 제출’ 탭에는 부탁 글을 만든 사람이 🌱 ✓ 로 표시됨). 두세 명의 글을 함께 읽음.</p><p><b>시간이 부족하면</b>: 3분만 진행하고, 나머지는 연수 뒤에 이어서 하도록 안내함.</p>' },
                /* 보내고 고치기 14분: 2027-01-02 사용자 카드. Claude 에 로그인해야 하므로 못 하는 사람의 길(옆 사람과 함께 · 예시 화면에서 고칠 점 찾기)을 함께 둠 */
                { kind: 'how', min: 14, title: 'Claude 에 보내고 한 번 고치기 (14분)', mode: 'phone', key: 'tr-tab-seed-2',
                    flow: cards([['①', I.prompt, '📋 복사해서<br>Claude 에<br>붙여넣기'], ['②', I.tests, '손 계산과 비교<br>틀린 값도<br>한 칸 넣기'], ['③', I.reask, '고칠 점 하나<br>다시 보내기'], ['④', I.beforeAfter, '옆 사람과<br>전후 비교']]),
                    body: '<p>내 화면의 <b>✏️ 보내고 고치기</b>를 눌러 순서대로 해 보기. 로그인이 없으면 옆 사람과 함께.</p>',
                    note: '<p><b>진행</b>: 참여 교사 화면은 🌱 부탁 글 탭 그대로임.</p><ol><li><b>5분</b> ‘📝 부탁 글 보기’ → 📋 복사 → ‘✏️ 보내고 고치기’ 의 Claude 열기(새 탭)에 붙여넣음. Claude 가 먼저 질문하면 짧게 답함.</li><li><b>4분</b> 만들어진 화면에 답을 아는 값을 넣어 손 계산과 비교함. 그다음 학생이 할 만한 실수(소수점 · 단위 · 빈칸)를 <b>한 칸만</b> 넣어 봄. 고칠 점은 대부분 여기서 나옴.</li><li><b>5분</b> 고칠 점 <b>하나</b>만 골라 다시 보냄(고칠 문장 네 가지를 눌러 복사할 수 있음). Claude 가 되물은 것의 답은 짧게 함께 보냄. 바뀐 화면을 옆 사람에게 보여 줌.</li></ol><p><b>강조할 점</b>: 처음부터 완벽하게 쓰는 것이 아니라, 확인하고 한 가지씩 고치는 것이 방법임. 한꺼번에 여러 가지를 고치면 무엇 때문에 바뀌었는지 알기 어려움(변인 통제와 같음).</p><p><b>로그인하지 못한 사람</b>: 옆 사람과 함께 하거나, ‘🌱 예시 화면’ 에서 고칠 점을 찾아 고칠 문장을 써 봄.</p><p><b>주의</b>: 학생 이름 · 점수 · 사진은 넣지 않음. 무료 요금제는 사용량 한도가 있어 답이 멈출 수 있음.</p><p><b>연수 전 준비</b></p><ul><li>참여 교사에게 미리 알림: claude.ai 에 가입하고, 연수 기기에서 로그인되는지 확인해 오기.</li><li>연수 장소의 인터넷에서 claude.ai 가 열리는지 확인함.</li></ul><p><b>학생에게 나눠 주기</b>: 만든 화면을 링크로 공유하는 방법과 요금은 마지막 장의 ‘시작 안내’ QR ⑤ 에 있음.</p>' },
                { kind: 'ask', min: 2, title: '다음 주에 내 수업에서 해 볼 한 가지', key: 'my-tr-next', mode: 'phone',
                    ask: '다음 주에 내\u00a0수업에서 해 볼 것 하나를 적기.',   // 전자칠판에서 '내 / 수업에서' 로 줄이 갈라지지 않게 붙임
                    resp: { type: 'text' }, img: FIG.next,
                    reveal: '<p>작게 시작하고, <b>확인하면서</b> 범위를 넓히기.</p>',
                    note: '<p><b>진행</b>: 두세 개를 선택해서 읽어 줌.</p><p><b>자주 나오는 질문</b></p><ul><li>학교 와이파이 · 기기: 설치 없이 브라우저만 사용하고, 학생은 로그인 없이 QR 로 입장함.</li><li>학생 자료: 만든 날부터 6개월 뒤 자동으로 삭제되고, 학번 · 성별은 수집하지 않음.</li><li>AI 키 · 비용: 키는 교사 브라우저에만 저장됨(사이트 서버로 보내지 않음). 사용한 만큼 요금이 부과되므로 AI 회사 사이트에서 사용 한도를 설정하고, 수업마다 🙋 항목마다 질문 횟수와 조별 🤖 AI 요금 안전 한도를 둠.</li><li>실험 장비: 조마다 없어도 강사 시범 한 세트와 🧪 연습용 값으로 진행할 수 있음(오늘 진행한 방식).</li><li>Claude Code 요금 · 시작 방법: 다음 장의 ‘시작 안내’ QR.</li></ul>' },
                { kind: 'why', min: 2, title: '가져갈 자료', mode: 'phone', key: 'tr-tab-mine', flowArrow: false,
                    // QR 은 뒷자리에서도 폰으로 찍히게 크게: 카드를 셋으로(가져갈 자료 한 장 + QR 둘) — 다섯 칸이면 QR 한 변이 화면 폭의 1/10 뿐임
                    flow: [{ n: '내 마무리 화면', img: FIG.take, t: '✏️ 내 수업<br>🌱 부탁 글<br>🌳 규칙 카드<br>📄 설계서' }, { n: '사이트', img: FIG.site, t: 'aks-sci-lab<br>.web.app' }, { n: '시작 안내', img: FIG.start, t: 'Claude Code<br>시작 안내' }],
                    body: '<p>내 마무리 화면의 <b>가져갈 자료</b>는 연수 뒤에도 사용할 수 있음. Claude\u00a0Code\u00a0는 <b>시작 안내</b> QR 로 시작함.</p>',
                    note: '<p><b>진행</b>: 참여 교사 화면에 ‘✏️ 내 수업’ 탭이 열림. 연수 뒤에 해 볼 활동이므로 연수 시간에는 하지 않음.</p><p><b>QR 두 개</b>: 사이트 첫 화면 · Claude Code 시작 안내. ‘✏️ 내 수업’ 탭의 버튼으로도 열 수 있음.</p><p><b>수업 마치기</b>: 화면 아래의 📋 진행 상황 → ✅ 수업 마치기 → 팝업의 ‘수업 마치기’ 를 누름. 참여 교사가 작성한 내용은 각자의 브라우저에 저장되어 있음.</p>' }
            ]
        }
    };

    // 듣는 사람이 학생이 아니라 교사 — 장 머리말 · 안내 글을 연수용으로 (js/lesson-slides.js 의 words).
    // lesson.words 는 강사가 📖 수업 자료 편집에서 더한 새 장에도 같은 글이 쓰이게 하는 수업 전체 값
    var WORDS = { kinds: { why: '교사 연수', concept: '핵심 내용', how: '활동 안내', ask: '함께 생각할 질문', vars: '변인 통제', safety: '안전' }, kindResp: '응답 질문',
        wait: '→ 의견을 나눈 뒤 다음으로 넘기면 답이 공개됨', resp: '📱 노트북 · 폰에서 응답함', note: '🔧 강사용' };
    // 응답 질문(고르기 · 글 쓰기)은 정답이 없는 조사라서 '답이 공개됨' 대신 '결과를 함께 확인함' (2026-12-29)
    var WAIT_RESP = '→ 응답이 모이면 다음으로 넘겨서 결과를 함께 확인함';
    lesson.words = WORDS;
    /* 화면 채움 (2026-12-24 선생님 '화면에 정보가 최소 70퍼센트 있도록'): 글 · 그림이 전자칠판보다 작은 장은 넘치지 않는 데까지 키움
       (js/lesson-slides.js fit). 체험에서 여는 발포 비타민 로켓 설명 장과 같은 방식 — 강사가 편집 화면에서 더한 새 장도 같은 값(lesson.grow).
       장에 grow 를 따로 적었으면 그 값(2026-12-28: 4교시 돌아보기의 글이 짧은 네 장은 1.7 — 1.35 로는 기준 화면에서 66~69 % 였음. node tools/screen-fill.cjs training) */
    var GROW = 1.35;
    lesson.grow = GROW;
    Object.keys(lesson.stages).forEach(function (k) {
        lesson.stages[k].forEach(function (s) {
            s.words = { kind: s.resp ? WORDS.kindResp : WORDS.kinds[s.kind], wait: s.resp ? WAIT_RESP : WORDS.wait, resp: WORDS.resp, note: WORDS.note };
            s.grow = typeof s.grow === 'number' ? s.grow : GROW;
        });
    });

    return { key: 'training', lesson: lesson };
});
