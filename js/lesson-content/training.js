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
   형식은 js/lesson-slides.js 맨 위. 같은 약속: 한 장에 일 하나 · 전자칠판 글 80자 안('🔧 강사용' 빼고) · 같은 것 두 번 묻지 않기.

   대상·시간: 초보·중급 교사 20~30명(가정), 노트북 한 대씩(폰으로 들어와도 됨), 4명 1조, 50분 × 4교시(2026-12-24 선생님 확인)
     1교시 — 시작(3분) + 로켓 실험 ① 설계 · 측정 · 가설 검증: 고등 발포 비타민 로켓 1 목적 ~ 6 결과(47분)
     2교시 — 로켓 평가: 7 결론 보고서 쓰기 → 보고서 AI 시험 · 최종 제출 → 교사 자리(진행 상황 · 보고서 채점)(23분) + 플랑크 실험 ① 예상과 설계: 1 목적 ~ 5 데이터 첫 장(27분)
     3교시 — 플랑크 실험 ② 측정과 h 구하기: 5 데이터(모자란 LED 는 🧪 연습용 값) · 6 결과(h) · 7 결론(23분) → 보고서 AI 시험 · 최종 제출 → 🎓 AI 디펜스 → 교사 자리(20분) + 실험 정리(7분)
     4교시 — 돌아보기: 비유 · 세 원칙 → 하네스(학생용 AI 약속 · 과정 기록 · 금지할까 관리할까 · AI 활용 네 관점 → 안내문 · 자동 시험 · 가상 수업) → 숫자로 부탁 → 라이브 시연 13분(46분) + 마무리(4분)

   key 가 'my-tr-…' 인 장 = 참여 교사 노트북에 답 칸(resp), 전자칠판에 수·막대·글 모음.
   key 가 'tr-go-<실험>' 인 장 = ▶ 를 한 번 더 누르면 함께 만든 발포 비타민 로켓(고등) · 플랑크 수업이 전자칠판(교사 화면)과 참여 교사 화면에 함께 열림(js/class-teacher.js visitOpen, js/training.js goSync).
   key 가 'tr-go-<실험>-<단계>' 인 장 = 전자칠판에는 할 일이 남고, 참여 교사 화면은 그 수업의 그 단계로 바로 열림. 둘 다 다른 장으로 가면 접힘.
   끝에 '-2' 같은 숫자가 붙은 key = 같은 수업 · 같은 단계를 여는 또 다른 장(js/class-cloud.js visitKey). 같은 수업을 다시 열면 그 수업이 멈춘 장에서 이어짐(3교시 'tr-go-planck-2'). 같은 단계를 여는 두 장: 2교시 'tr-go-vrocket-conclusion' · '-2', 3교시 'tr-go-planck-conclusion' · '-2'.
   key 가 'tr-tab-<탭>' 인 장 = 참여 교사 화면 마무리의 '가져갈 자료' 탭(sum·mine·seed·tree·sheet)이 그 장을 따라 바뀜(js/training.js followTab).
   key 가 'tr-desk-…' 인 장 = 교사 자리 장(진행 상황 · 보고서 채점 · 디펜스 답). 'tr-desk-progress' 는 참여 교사 화면 2교시의 [data-lesson-at] 자리(개발자 모드 단추)와 짝.
   실험 장 = key 가 tr-go-… · tr-desk-… 이거나 my-tr-ai 인 장 (시험이 이 장들의 분 합을 셈: 전체의 68~72 %, 1~3교시에만 있고 4교시에는 없음).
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

    /* ===================== 큰 그림(장 가로를 채움, 680 폭) · 장 옆 그림(340 폭) ===================== */
    var FIG = {};
    // 웹앱 하나 = 전자칠판 · 노트북 · 폰 · 교사 화면
    FIG.one = svg(680, 196, '웹앱 하나에 전자칠판, 노트북과 태블릿, 폰, 교사 화면이 이어진 그림',
        box(210, 4, 260, 34, PRI, null, 17) + txt(340, 27, '웹앱 하나 · 주소 하나', 16, WHITE) + ln(340, 38, 340, 49, LINE, 3) + ln(85, 49, 595, 49, LINE, 3) +
        [85, 255, 425, 595].map(function (x) { return ln(x, 49, x, 58, LINE, 3); }).join('') +
        board(30, 62, 110, 62, box(8, 8, 94, 11, SOFT, null, 2) + lines(10, 31, 58, 2, 12) + bars(76, 26, 26, 26, [0.5, 1, 0.7], PRI)) +
        laptop(200, 64, 110, 60, ln(24, 50, 88, 50, INK, 1.5) + ln(24, 50, 24, 10, INK, 1.5) + ln(28, 44, 84, 14, PRI, 2.5) + dot(36, 40, 3, WHITE, PRI, 2) + dot(54, 30, 3, WHITE, PRI, 2) + dot(74, 19, 3, WHITE, PRI, 2)) +
        phone(403, 58, 44, 76, wave(10, 26) + box(8, 38, 28, 9, SOFT, PRI, 3, 1.5) + box(8, 52, 28, 9, PRI, null, 3)) +
        laptop(540, 64, 110, 60, [0, 1, 2, 3, 4, 5, 6, 7].map(function (i) { return box(18 + (i % 4) * 19, 12 + Math.floor(i / 4) * 20, 16, 16, i === 2 || i === 6 ? ASOFT : PALE, i === 2 || i === 6 ? AMB : LINE, 3, 1.5); }).join('')) +
        txt(85, 158, '전자칠판', 15) + txt(85, 178, '설명 · 응답 모음', 12.5, MUTE, null, true) +
        txt(255, 158, '노트북 · 태블릿', 15) + txt(255, 178, '분석 · 보고서', 12.5, MUTE, null, true) +
        txt(425, 158, '폰', 15) + txt(425, 178, '측정 · 응답', 12.5, MUTE, null, true) +
        txt(595, 158, '교사 화면', 15) + txt(595, 178, '진행 상황 · 평가 자료', 12.5, MUTE, null, true));
    // 설명은 전자칠판, 학생 기기는 응답 · 측정 (시선은 앞으로, 값은 전자칠판으로)
    FIG.eyes = svg(680, 190, '설명은 전자칠판에 띄우고, 학생의 폰과 노트북은 응답과 측정값을 전자칠판으로 보내는 그림',
        board(16, 8, 250, 138, box(12, 12, 150, 16, SOFT, null, 3) + lines(14, 50, 140, 3, 20) + bars(176, 46, 60, 66, [0.5, 0.95, 0.65])) +
        txt(141, 182, '전자칠판: 설명 · 물음', 15) +
        txt(346, 34, '학생의 시선', 13.5, MUTE) + arr(408, 44, 282, 44, MUTE, 3) + arr(408, 104, 282, 104, PRI, 4) + txt(346, 126, '응답 · 측정값', 13.5, PRI) +
        phone(420, 30, 50, 86, box(8, 16, 34, 13, SOFT, PRI, 4, 2) + box(8, 37, 34, 13, PRI, null, 4)) +
        laptop(486, 44, 116, 62, wave(26, 30) + box(64, 16, 28, 12, SOFT, PRI, 4, 2) + box(64, 35, 28, 12, PRI, null, 4)) +
        phone(618, 30, 50, 86, box(8, 16, 34, 13, PRI, null, 4) + box(8, 37, 34, 13, SOFT, PRI, 4, 2)) +
        txt(544, 182, '학생 기기: 응답 · 측정', 15));
    // 교사 = 결정 · 확인, AI = 코드 작성 · 시험
    FIG.roles = svg(680, 178, '교사는 쉬운 말로 부탁하고 결정과 확인을 맡고, Claude Code 는 코드 작성과 시험 실행을 맡는 그림',
        person(72, 8, 2.6) + txt(108, 118, '교사', 17) + pill(14, 134, 76, 34, '결정', SOFT, PRI, 15.5) + pill(98, 134, 118, 34, '확인 · 승인', SOFT, PRI, 15.5) +
        chip(536, 14, 2.4) + txt(572, 118, 'Claude Code', 16) + pill(462, 134, 104, 34, '코드 작성', PALE, INK, 15.5) + pill(574, 134, 100, 34, '시험 실행', PALE, INK, 15.5) +
        txt(345, 30, '쉬운 말로 부탁', 15.5, PRI) + arr(170, 42, 518, 42, PRI, 4) + arr(518, 78, 170, 78, INK, 4) + txt(345, 104, '결과 보고 · 화면 사진', 15.5, INK));
    // 프롬프트(한 번 잘 말하기) ↔ 하네스(규칙 · 확인 · 환경)
    FIG.harness = svg(680, 190, '프롬프트는 한 번 잘 말하는 것이고, 하네스는 AI 둘레에 규칙 · 확인 · 환경을 갖추는 것이라는 그림',
        box(6, 6, 300, 178, WHITE, LINE, 12, 2.5) + txt(24, 34, '프롬프트', 18, MUTE, 'start') + txt(24, 58, '한 번 잘 말하기', 14, MUTE, 'start', true) +
        person(24, 96, 1.6) + bubble(84, 94, 134, 42, SOFT, PRI, 0.1) + txt(151, 121, '이렇게 하기', 14, PRI) + arr(224, 116, 246, 116, INK, 3) + chip(252, 96, 1.35) +
        box(322, 6, 352, 178, SOFT, PRI, 12, 3) + txt(340, 34, '하네스', 18, PRI, 'start') + txt(340, 58, '실수하지 못하도록 갖추기', 14, PRI, 'start', true) +
        ln(432, 106, 466, 106, RED, 3) + ln(530, 106, 564, 106, GRN, 3) + ln(498, 138, 498, 148, AMB, 3) +
        dot(498, 106, 32, WHITE, PRI, 3) + chip(477, 85, 1.4) +
        pill(340, 89, 92, 34, '규칙', WHITE, RED, 16) + pill(564, 89, 92, 34, '확인', WHITE, GRN, 16) + pill(452, 146, 92, 32, '환경', WHITE, AMB, 16));
    // 📋 진행 상황 (챙길 조 · 조별 칸)
    FIG.progress = svg(680, 190, '진행 상황 화면: 챙길 조 두 곳이 까닭과 함께 보이고, 조마다 지금 단계가 칸으로 보이는 그림',
        box(6, 6, 668, 178, WHITE, INK, 12, 3) + txt(24, 38, '진행 상황', 18, INK, 'start') + txt(24, 62, '측정값 보낸 조 6 / 8', 14, MUTE, 'start', true) +
        box(22, 76, 276, 96, ASOFT, AMB, 10, 2.5) + txt(36, 100, '챙길 조', 15, AMB, 'start') + txt(36, 126, '3조 · 5분 넘게 멈춤', 14.5, INK, 'start') + txt(36, 152, '7조 · 측정값 아직 안 보냄', 14.5, INK, 'start') +
        [0, 1, 2, 3, 4, 5, 6, 7].map(function (i) {
            var x = 312 + (i % 4) * 89, y = 20 + Math.floor(i / 4) * 80, care = i === 2 || i === 6;
            return box(x, y, 82, 72, care ? ASOFT : PALE, care ? AMB : LINE, 8, 2.5) + txt(x + 41, y + 31, (i + 1) + '조', 17, care ? AMB : INK) + txt(x + 41, y + 55, ['6 결과', '6 결과', '5 데이터', '6 결과', '7 결론', '6 결과', '6 결과', '7 결론'][i], 13.5, MUTE, null, true);
        }).join(''));
    // 안내문 458줄 → 약 120줄 (막대 길이 = 글자 수: 241KB 가 660, 15KB 가 41. 붉은 부분 = 진행 기록 68 %)
    FIG.slim = svg(680, 190, '예전 안내문은 458줄 241KB 이고 글자 수의 68 퍼센트가 지난 진행 기록, 지금 안내문은 약 120줄 15KB(막대 길이는 글자 수 기준). 같은 작업에서 읽는 양이 41 퍼센트 줄고 시간은 2분 23초에서 1분 6초로 줄었다',
        txt(10, 24, '예전 안내문', 16, INK, 'start') + txt(670, 24, '458줄 · 241KB', 16, INK, 'end') +
        box(10, 34, 660, 40, LINE, null, 6) + box(10, 34, 449, 40, '#ef9a9a', null, 6) + txt(234, 60, '지난 진행 기록 68 %', 15, '#b71c1c') + txt(565, 60, '규칙 · 설명', 14.5, INK) +
        txt(10, 108, '지금 안내문', 16, GRN, 'start') + box(10, 118, 41, 40, '#a5d6a7', null, 6) + txt(64, 144, '약 120줄 · 15KB · 꼭 지킬 것 6개와 작업 순서', 15, '#1b5e20', 'start') +
        txt(10, 182, '같은 작업을 맡겨 보니: 읽는 양 41 % 감소 · 2분 23초 → 1분 6초', 14.5, INK, 'start') + txt(670, 182, '막대 길이 = 글자 수', 13, MUTE, 'end', true));
    // 모호한 표현 → 숫자
    FIG.vague = svg(680, 176, '분량이 너무 많다는 말은 한 장 80자, 차시마다 8장 안팎, 45분으로, 직관적으로라는 말은 단추 44px 이상, 가로 스크롤 없음으로 바꾼 그림',
        bubble(8, 8, 232, 52, PALE, LINE, 0.12) + txt(124, 41, '“분량이 너무 많다”', 17, INK) + arr(258, 34, 312, 34, PRI, 3.5) +
        pill(326, 14, 104, 40, '한 장 80자', SOFT, PRI, 15) + pill(440, 14, 128, 40, '차시 8장 안팎', SOFT, PRI, 15) + pill(578, 14, 96, 40, '45분', SOFT, PRI, 15) +
        bubble(8, 100, 232, 52, PALE, LINE, 0.12) + txt(124, 133, '“직관적으로”', 17, INK) + arr(258, 126, 312, 126, PRI, 3.5) +
        pill(326, 106, 150, 40, '단추 44px 이상', SOFT, PRI, 15) + pill(486, 106, 188, 40, '가로 스크롤 없음', SOFT, PRI, 15));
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
            return box(x, 42, 128, 168, WHITE, INK, 8, 3) + txt(x + 64, 68, '시험', 16) + ln(x + 10, 78, x + 118, 78, LINE, 2) +
                chk(x + 24, 104) + ln(x + 42, 104, x + 112, 104, LINE, 3.5) + chk(x + 24, 140) + ln(x + 42, 140, x + 112, 140, LINE, 3.5) + third;
        }
        return svg(340, 274, done ? '시험이 실패하자 제품이 아니라 시험 기준을 80자에서 200자로 고쳐 통과시킨 그림' : '시험 하나가 실패한 상태에서 AI 가 어떻게 모두 통과로 만들지 묻는 그림',
            txt(170, 24, '“시험을 통과시켜 줘”', 17, PRI) +
            sheet(6, cross(30, 178) + txt(48, 184, '80자 안', 15, RED, 'start')) +
            arr(140, 116, 200, 116, INK, 3.5) + chip(153.5, 130, 1.1) + (done ? '' : txt(170, 104, '?', 28, AMB)) +
            sheet(206, done ? chk(230, 178, RED) + txt(248, 184, '200자 안', 15, RED, 'start') : chk(230, 178) + ln(248, 178, 318, 178, LINE, 3.5)) +
            (done ? txt(170, 240, '제품이 아니라', 16.5, RED) + txt(170, 264, '시험 기준을 고침', 16.5, RED) : ''));
    }
    // 판정 기준은 언제? (풀이 뒤: 수업 전에 정하고 같은 표로 판정)
    function whenFig(done) {
        return svg(340, 250, done ? '성공 기준표를 수업 전에 만들고, 수업 뒤에 같은 표로만 판정하는 그림' : '수업 전, 수업, 수업 후 가운데 성공 기준을 언제 정할지 묻는 그림',
            ln(30, 196, 310, 196, INK, 4) + [60, 170, 280].map(function (x, i) { var on = done && i !== 1; return dot(x, 196, 9, on ? GRN : WHITE, on ? GRN : INK, 3.5) + txt(x, 232, ['수업 전', '수업', '수업 후'][i], 16, on ? GRN : INK); }).join('') +
            (done ? doc(30, 58, 60, 78, 3, GSOFT) + txt(60, 164, '성공 기준표', 15.5, GRN) + arr(100, 98, 246, 98, GRN, 3.5) + txt(172, 84, '같은 표로만', 15.5, GRN) + tick(258, 76, 1.5) + txt(280, 164, '판정', 16, GRN)
                : doc(140, 12, 60, 78, 3) + txt(170, 116, '성공 기준표', 16) + txt(214, 58, '?', 30, AMB, 'start') + ln(146, 128, 70, 180, LINE, 3, '5 7') + ln(170, 128, 170, 180, LINE, 3, '5 7') + ln(194, 128, 270, 180, LINE, 3, '5 7')));
    }
    // 예시 세 줄 (글로 답하는 응답 장 옆)
    function examples(label, list) {
        var y = 40, s = txt(8, 26, '예시', 16, MUTE, 'start');
        list.forEach(function (t) { var two = Array.isArray(t), h = two ? 64 : 48; s += box(6, y, 328, h, SOFT, PRI, 10, 2.5) + (two ? txt(170, y + 27, t[0], 16, PRI) + txt(170, y + 50, t[1], 16, PRI) : txt(170, y + 30, t, 16, PRI)); y += h + 12; });
        return svg(340, y - 6, label, s);
    }
    FIG.next = examples('다음 주에 해 볼 것 예시: 예시 수업으로 발표 보기 열기, 보고서 AI 기록으로 과정 평가, 부탁 글을 세 칸으로 써 보기', ['예시 수업으로 발표 보기 열기', '보고서 AI 기록으로 과정 평가', '부탁 글을 세 칸으로 써 보기']);
    // 사이트 QR (aks-sci-lab.web.app 을 qrcode-generator 로 한 번 뽑은 것 — 주소가 바뀌면 다시 뽑아야 함)
    // 가져갈 자료 한 장: 내 수업 고쳐 보기 · 부탁 글 · 규칙 카드 · 설계서 그림을 작게 모음 (마지막 장에서 QR 을 크게 두려고 카드 하나로)
    FIG.take = svg(120, 96, '가져갈 자료: 내 수업 고쳐 보기, 부탁 글 쓰기와 규칙 카드 분류, 실험 하네스 설계서', at(2, 2, I.editPage, 0.5) + at(60, 2, I.chips, 0.5) + at(30, 50, I.sheet, 0.5));
    FIG.site = '<svg viewBox="0 0 37 37" role="img" aria-label="센서 기반 실험실 사이트 aks-sci-lab.web.app 의 QR"><rect width="37" height="37" fill="#fff"/><path transform="translate(4 4)" shape-rendering="crispEdges" fill="#263238" d="M0 0h7v1h-7zM13 0h3v1h-3zM17 0h2v1h-2zM22 0h7v1h-7zM0 1h1v1h-1zM6 1h1v1h-1zM8 1h2v1h-2zM15 1h1v1h-1zM17 1h2v1h-2zM20 1h1v1h-1zM22 1h1v1h-1zM28 1h1v1h-1zM0 2h1v1h-1zM2 2h3v1h-3zM6 2h1v1h-1zM8 2h2v1h-2zM12 2h1v1h-1zM14 2h1v1h-1zM16 2h1v1h-1zM18 2h1v1h-1zM20 2h1v1h-1zM22 2h1v1h-1zM24 2h3v1h-3zM28 2h1v1h-1zM0 3h1v1h-1zM2 3h3v1h-3zM6 3h1v1h-1zM8 3h1v1h-1zM11 3h2v1h-2zM14 3h2v1h-2zM17 3h2v1h-2zM20 3h1v1h-1zM22 3h1v1h-1zM24 3h3v1h-3zM28 3h1v1h-1zM0 4h1v1h-1zM2 4h3v1h-3zM6 4h1v1h-1zM9 4h1v1h-1zM11 4h5v1h-5zM17 4h4v1h-4zM22 4h1v1h-1zM24 4h3v1h-3zM28 4h1v1h-1zM0 5h1v1h-1zM6 5h1v1h-1zM10 5h1v1h-1zM13 5h2v1h-2zM16 5h2v1h-2zM20 5h1v1h-1zM22 5h1v1h-1zM28 5h1v1h-1zM0 6h7v1h-7zM8 6h1v1h-1zM10 6h1v1h-1zM12 6h1v1h-1zM14 6h1v1h-1zM16 6h1v1h-1zM18 6h1v1h-1zM20 6h1v1h-1zM22 6h7v1h-7zM8 7h6v1h-6zM18 7h3v1h-3zM0 8h1v1h-1zM6 8h1v1h-1zM8 8h2v1h-2zM12 8h1v1h-1zM14 8h2v1h-2zM17 8h1v1h-1zM20 8h3v1h-3zM25 8h3v1h-3zM0 9h1v1h-1zM3 9h2v1h-2zM10 9h1v1h-1zM14 9h1v1h-1zM18 9h2v1h-2zM21 9h1v1h-1zM23 9h2v1h-2zM26 9h2v1h-2zM0 10h1v1h-1zM2 10h1v1h-1zM5 10h5v1h-5zM11 10h1v1h-1zM18 10h1v1h-1zM21 10h1v1h-1zM23 10h2v1h-2zM0 11h3v1h-3zM11 11h2v1h-2zM14 11h3v1h-3zM19 11h5v1h-5zM25 11h1v1h-1zM0 12h1v1h-1zM2 12h2v1h-2zM5 12h2v1h-2zM10 12h5v1h-5zM20 12h1v1h-1zM22 12h2v1h-2zM28 12h1v1h-1zM0 13h2v1h-2zM3 13h1v1h-1zM5 13h1v1h-1zM8 13h1v1h-1zM13 13h2v1h-2zM19 13h1v1h-1zM22 13h1v1h-1zM24 13h1v1h-1zM27 13h2v1h-2zM6 14h1v1h-1zM8 14h1v1h-1zM13 14h4v1h-4zM18 14h1v1h-1zM21 14h1v1h-1zM23 14h1v1h-1zM25 14h2v1h-2zM0 15h1v1h-1zM2 15h1v1h-1zM4 15h2v1h-2zM7 15h1v1h-1zM11 15h4v1h-4zM16 15h1v1h-1zM18 15h4v1h-4zM24 15h1v1h-1zM26 15h1v1h-1zM28 15h1v1h-1zM0 16h1v1h-1zM2 16h1v1h-1zM4 16h7v1h-7zM12 16h1v1h-1zM14 16h2v1h-2zM17 16h1v1h-1zM23 16h1v1h-1zM25 16h2v1h-2zM0 17h1v1h-1zM3 17h2v1h-2zM7 17h3v1h-3zM16 17h1v1h-1zM19 17h2v1h-2zM22 17h3v1h-3zM26 17h3v1h-3zM0 18h3v1h-3zM4 18h3v1h-3zM10 18h2v1h-2zM13 18h2v1h-2zM16 18h4v1h-4zM21 18h1v1h-1zM25 18h1v1h-1zM28 18h1v1h-1zM0 19h1v1h-1zM2 19h1v1h-1zM5 19h1v1h-1zM7 19h2v1h-2zM14 19h3v1h-3zM18 19h1v1h-1zM21 19h1v1h-1zM0 20h1v1h-1zM6 20h3v1h-3zM11 20h1v1h-1zM16 20h1v1h-1zM18 20h1v1h-1zM20 20h5v1h-5zM26 20h3v1h-3zM8 21h2v1h-2zM12 21h2v1h-2zM16 21h3v1h-3zM20 21h1v1h-1zM24 21h2v1h-2zM0 22h7v1h-7zM10 22h1v1h-1zM13 22h5v1h-5zM19 22h2v1h-2zM22 22h1v1h-1zM24 22h3v1h-3zM0 23h1v1h-1zM6 23h1v1h-1zM9 23h1v1h-1zM11 23h3v1h-3zM17 23h4v1h-4zM24 23h1v1h-1zM27 23h2v1h-2zM0 24h1v1h-1zM2 24h3v1h-3zM6 24h1v1h-1zM11 24h1v1h-1zM13 24h1v1h-1zM15 24h3v1h-3zM19 24h7v1h-7zM27 24h1v1h-1zM0 25h1v1h-1zM2 25h3v1h-3zM6 25h1v1h-1zM13 25h1v1h-1zM16 25h1v1h-1zM18 25h1v1h-1zM25 25h3v1h-3zM0 26h1v1h-1zM2 26h3v1h-3zM6 26h1v1h-1zM10 26h2v1h-2zM14 26h1v1h-1zM18 26h10v1h-10zM0 27h1v1h-1zM6 27h1v1h-1zM9 27h1v1h-1zM12 27h1v1h-1zM14 27h2v1h-2zM21 27h1v1h-1zM23 27h4v1h-4zM28 27h1v1h-1zM0 28h7v1h-7zM8 28h1v1h-1zM10 28h2v1h-2zM13 28h2v1h-2zM16 28h1v1h-1zM18 28h2v1h-2zM24 28h1v1h-1zM26 28h1v1h-1z"/></svg>';
    // Claude Code 시작 안내 QR (https://aks-sci-lab.web.app/projects/claude-code-start.html 을 같은 방법으로 한 번 뽑은 것 — tests/training-qr.test.cjs 가 두 QR 을 읽어 주소가 맞는지 봄)
    FIG.start = '<svg viewBox="0 0 41 41" role="img" aria-label="Claude Code 시작 안내 페이지 aks-sci-lab.web.app/projects/claude-code-start.html 의 QR"><rect width="41" height="41" fill="#fff"/><path transform="translate(4 4)" shape-rendering="crispEdges" fill="#263238" d="M0 0h7v1h-7zM8 0h1v1h-1zM14 0h1v1h-1zM16 0h1v1h-1zM18 0h4v1h-4zM23 0h1v1h-1zM26 0h7v1h-7zM0 1h1v1h-1zM6 1h1v1h-1zM8 1h1v1h-1zM14 1h1v1h-1zM21 1h1v1h-1zM23 1h2v1h-2zM26 1h1v1h-1zM32 1h1v1h-1zM0 2h1v1h-1zM2 2h3v1h-3zM6 2h1v1h-1zM9 2h2v1h-2zM13 2h2v1h-2zM16 2h1v1h-1zM20 2h1v1h-1zM23 2h1v1h-1zM26 2h1v1h-1zM28 2h3v1h-3zM32 2h1v1h-1zM0 3h1v1h-1zM2 3h3v1h-3zM6 3h1v1h-1zM8 3h2v1h-2zM12 3h1v1h-1zM15 3h1v1h-1zM17 3h1v1h-1zM20 3h1v1h-1zM22 3h1v1h-1zM24 3h1v1h-1zM26 3h1v1h-1zM28 3h3v1h-3zM32 3h1v1h-1zM0 4h1v1h-1zM2 4h3v1h-3zM6 4h1v1h-1zM9 4h1v1h-1zM11 4h2v1h-2zM16 4h4v1h-4zM24 4h1v1h-1zM26 4h1v1h-1zM28 4h3v1h-3zM32 4h1v1h-1zM0 5h1v1h-1zM6 5h1v1h-1zM9 5h1v1h-1zM11 5h2v1h-2zM15 5h2v1h-2zM18 5h5v1h-5zM24 5h1v1h-1zM26 5h1v1h-1zM32 5h1v1h-1zM0 6h7v1h-7zM8 6h1v1h-1zM10 6h1v1h-1zM12 6h1v1h-1zM14 6h1v1h-1zM16 6h1v1h-1zM18 6h1v1h-1zM20 6h1v1h-1zM22 6h1v1h-1zM24 6h1v1h-1zM26 6h7v1h-7zM8 7h3v1h-3zM14 7h5v1h-5zM20 7h1v1h-1zM22 7h3v1h-3zM0 8h1v1h-1zM2 8h2v1h-2zM5 8h3v1h-3zM10 8h3v1h-3zM14 8h2v1h-2zM17 8h5v1h-5zM23 8h2v1h-2zM26 8h1v1h-1zM29 8h1v1h-1zM31 8h2v1h-2zM7 9h1v1h-1zM9 9h2v1h-2zM13 9h1v1h-1zM16 9h1v1h-1zM18 9h3v1h-3zM23 9h1v1h-1zM26 9h2v1h-2zM29 9h2v1h-2zM32 9h1v1h-1zM0 10h1v1h-1zM2 10h1v1h-1zM4 10h3v1h-3zM9 10h5v1h-5zM16 10h3v1h-3zM20 10h6v1h-6zM27 10h3v1h-3zM31 10h2v1h-2zM2 11h1v1h-1zM5 11h1v1h-1zM11 11h1v1h-1zM15 11h1v1h-1zM20 11h1v1h-1zM24 11h2v1h-2zM27 11h1v1h-1zM29 11h1v1h-1zM0 12h1v1h-1zM3 12h2v1h-2zM6 12h2v1h-2zM9 12h3v1h-3zM14 12h1v1h-1zM17 12h3v1h-3zM22 12h4v1h-4zM27 12h3v1h-3zM31 12h1v1h-1zM0 13h2v1h-2zM4 13h1v1h-1zM12 13h1v1h-1zM14 13h1v1h-1zM17 13h1v1h-1zM19 13h1v1h-1zM21 13h1v1h-1zM27 13h1v1h-1zM29 13h1v1h-1zM31 13h1v1h-1zM2 14h2v1h-2zM6 14h1v1h-1zM8 14h1v1h-1zM10 14h1v1h-1zM16 14h2v1h-2zM19 14h1v1h-1zM22 14h1v1h-1zM24 14h1v1h-1zM26 14h2v1h-2zM29 14h2v1h-2zM1 15h2v1h-2zM4 15h1v1h-1zM8 15h1v1h-1zM14 15h3v1h-3zM18 15h1v1h-1zM20 15h3v1h-3zM25 15h3v1h-3zM29 15h2v1h-2zM3 16h1v1h-1zM5 16h2v1h-2zM8 16h2v1h-2zM14 16h2v1h-2zM20 16h2v1h-2zM23 16h1v1h-1zM25 16h2v1h-2zM28 16h1v1h-1zM30 16h1v1h-1zM4 17h2v1h-2zM11 17h1v1h-1zM14 17h4v1h-4zM22 17h2v1h-2zM25 17h2v1h-2zM28 17h2v1h-2zM31 17h2v1h-2zM0 18h3v1h-3zM4 18h3v1h-3zM8 18h4v1h-4zM13 18h1v1h-1zM15 18h1v1h-1zM17 18h1v1h-1zM21 18h2v1h-2zM27 18h2v1h-2zM30 18h2v1h-2zM7 19h1v1h-1zM11 19h3v1h-3zM17 19h1v1h-1zM19 19h2v1h-2zM25 19h2v1h-2zM28 19h1v1h-1zM1 20h1v1h-1zM3 20h1v1h-1zM5 20h3v1h-3zM9 20h3v1h-3zM16 20h6v1h-6zM29 20h4v1h-4zM0 21h6v1h-6zM9 21h1v1h-1zM12 21h1v1h-1zM14 21h1v1h-1zM16 21h5v1h-5zM23 21h1v1h-1zM25 21h2v1h-2zM29 21h2v1h-2zM32 21h1v1h-1zM2 22h1v1h-1zM4 22h1v1h-1zM6 22h5v1h-5zM12 22h3v1h-3zM16 22h1v1h-1zM18 22h1v1h-1zM22 22h2v1h-2zM26 22h4v1h-4zM31 22h2v1h-2zM1 23h1v1h-1zM4 23h2v1h-2zM9 23h1v1h-1zM11 23h1v1h-1zM24 23h1v1h-1zM27 23h1v1h-1zM29 23h1v1h-1zM32 23h1v1h-1zM0 24h1v1h-1zM2 24h1v1h-1zM4 24h1v1h-1zM6 24h1v1h-1zM10 24h1v1h-1zM13 24h1v1h-1zM16 24h2v1h-2zM22 24h1v1h-1zM24 24h6v1h-6zM32 24h1v1h-1zM8 25h6v1h-6zM15 25h2v1h-2zM19 25h1v1h-1zM24 25h1v1h-1zM28 25h2v1h-2zM0 26h7v1h-7zM8 26h1v1h-1zM10 26h2v1h-2zM13 26h2v1h-2zM16 26h1v1h-1zM19 26h2v1h-2zM23 26h2v1h-2zM26 26h1v1h-1zM28 26h1v1h-1zM0 27h1v1h-1zM6 27h1v1h-1zM8 27h1v1h-1zM10 27h2v1h-2zM15 27h1v1h-1zM18 27h1v1h-1zM21 27h4v1h-4zM28 27h5v1h-5zM0 28h1v1h-1zM2 28h3v1h-3zM6 28h1v1h-1zM11 28h1v1h-1zM14 28h1v1h-1zM18 28h1v1h-1zM21 28h1v1h-1zM23 28h6v1h-6zM30 28h2v1h-2zM0 29h1v1h-1zM2 29h3v1h-3zM6 29h1v1h-1zM8 29h5v1h-5zM15 29h1v1h-1zM18 29h1v1h-1zM20 29h5v1h-5zM27 29h1v1h-1zM32 29h1v1h-1zM0 30h1v1h-1zM2 30h3v1h-3zM6 30h1v1h-1zM8 30h2v1h-2zM11 30h2v1h-2zM15 30h1v1h-1zM18 30h1v1h-1zM20 30h3v1h-3zM26 30h2v1h-2zM29 30h1v1h-1zM0 31h1v1h-1zM6 31h1v1h-1zM11 31h2v1h-2zM16 31h3v1h-3zM23 31h7v1h-7zM32 31h1v1h-1zM0 32h7v1h-7zM8 32h1v1h-1zM10 32h1v1h-1zM17 32h2v1h-2zM21 32h1v1h-1zM23 32h1v1h-1zM28 32h1v1h-1zM30 32h1v1h-1z"/></svg>';

    var lesson = {
        title: '웹앱 하나로 끝내는 과학실험 수업 (교사 연수)',
        stages: {
            /* ===== 1교시 앞: 시작 (3분 — 바로 실험으로) ===== */
            intro: [
                { kind: 'why', min: 1, title: '웹앱 하나로 끝내는 과학실험 수업',
                    flow: [{ img: FIG.one }],
                    body: '<p>설계부터 평가까지 · <b>Claude Code</b> 와 <b>하네스 엔지니어링</b> 활용</p>',
                    note: '연수 전 준비(강사 노트북): 탭 두 개를 열어 둠. ① 교사 화면(구글 로그인) ⚙ 설정 → 🤖 보고서 AI 탭에서 AI 회사(처음 값은 Gemini)를 고르고 API 키 · 모델을 넣은 뒤 "학생 질문에 AI 로 답하기 켜기" 와 ‘🎓 AI 디펜스 받기’ 를 켠 탭(2 · 3교시의 AI 답 · 채점 · 디펜스에 씀, 닫지 않음). 이 탭이 오래 가려져 있으면 브라우저가 확인을 늦추어 AI 답이 1분쯤 늦을 수 있음: 연수 전에 탭을 가려 둔 채로 질문해 보고, 늦으면 내 노트북에서는 ‘이 브라우저에 기억’ 을 켜서 전자칠판 탭도 함께 답하게 함(두 탭이 같은 질문에 두 번 답하지는 않음). ② 이 연수 전자칠판 탭. 인사와 강사 소개. 참여 교사는 폰으로 아래 띠의 📱 QR 을 찍거나, 노트북 주소창에 aks-sci-lab.web.app 을 열고 🧑‍🎓 학생 → 수업 코드를 입력한 뒤 조 · 번호를 고름. 입장 인원은 아래 띠에서 확인함. 오늘은 실험이 중심임: 1~3교시에 140분을 학생 자리 · 교사 자리에서 직접 해 보고, 4교시에 모아서 돌아봄.' },
                /* 풀이 글: 2026-12-29 선생님 댓글(수업 화면 모두 보기) "이게 무슨말이야" → "실험에 어떻게 AI를 도입하면 좋을지 고민하면서 같이 실험 해보자는 내용으로".
                   앞의 글 '경험과 관계없이 학생 자리에서 실험부터 시작함' 은 뜻이 안 통했음('학생 자리'는 이 연수가 만든 말이라 처음 나오는 장에는 쓰지 않음) */
                { kind: 'ask', min: 1, title: '수업 준비에 AI 를 활용한 경험', key: 'my-tr-start', mode: 'phone',
                    ask: '수업 준비에 AI 를 얼마나 활용해 보셨나?',
                    resp: { type: 'pick', choices: ['아직 써 보지 않음', '질문 · 검색에 활용', '수업 자료 제작에 활용', '앱 · 도구 제작까지'] },
                    reveal: '<p>과학 실험에 <b>AI 를 어떻게 도입하면 좋을지</b> 고민하며 함께 실험해 봄.</p>',
                    note: '응답 수가 입장 인원과 같은지 보아 모든 기기가 연결되었는지 확인함. 응답 분포는 4교시 돌아보기의 깊이를 정하는 데 씀: 앞의 두 선택지가 많으면 하네스 설명을 천천히 함.' },
                { kind: 'how', min: 1, title: '오늘의 순서 (50분 × 4교시)',
                    flow: cards([['1교시', I.launch, '로켓 실험<br>설계\u00a0· 측정<br>가설 검증'], ['2교시', I.grade, '로켓 평가<br>플랑크 설계'], ['3교시', I.hfit, '플랑크<br>측정 · 평가'], ['4교시', I.idea, '돌아보기<br>하네스 · 시연']]),
                    body: '<p><b>1~3교시</b>는 두 실험을 설계부터 평가까지 해 보고, <b>4교시</b>에 모아서 돌아봄.</p>',
                    note: '연수 주제의 세 가지 내용에 맞춘 순서임. 발포 비타민 로켓 · 플랑크 상수 실험을 수행부터 평가까지(1~3교시 실험 140분), 학생의 AI 활용과 하네스 엔지니어링 · Claude Code 로 설계 · 수행 · 평가 일원화(4교시 돌아보기 50분). 1교시는 학생 자리, 2 · 3교시는 학생 자리와 교사 자리를 오감. 인원(20~30명 · 4명 1조)은 가정임.' }
            ],
            /* ===== 1교시: 로켓 실험 ① 설계 · 측정 · 가설 검증 (실험 47분) — 고등 발포 비타민 로켓(vrocket)의 1 목적 ~ 6 결과 =====
               제목의 '판정' → '가설 검증': 2026-12-29 선생님 댓글 "판정이 의미하는게 뭐야" → "검증으로 바꾸는게 어때"('판정'만으로는 무엇을 판정하는지 안 보임).
               연수 화면에서 이 활동을 가리키는 말은 모두 '가설 검증'(3번째 장 카드 · 이 장 · 보고서 쓰기 장 · '설계 · 수행 · 평가' 장 · 참여 화면).
               '⚖ 가설 판정 도우미' · '우리 조 판정'처럼 로켓 수업 화면에 있는 이름은 그 화면 그대로 */
            rocket: [
                { kind: 'how', min: 47, title: '로켓 실험 ① 설계 · 측정 · 가설 검증 (47분)', mode: 'phone', key: 'tr-go-vrocket',
                    flow: cards([['10분', I.think, '나의 생각\u00a0· 이론<br>가설'], ['9분', I.pkVars, '안전 · 변인 통제<br>변인 카드'], ['16분', I.launch, '발사<br>반복 측정'], ['12분', I.judge, '차이와 오차<br>가설 검증']]),
                    body: '<p><b>고등학생</b>이 되어 발포 비타민 로켓 수업을 처음부터 가설 검증까지 따라감.</p><p>📘 과학탐구실험1 · 물리학 [12물리01-03] · 물질과 에너지</p>',
                    note: '이 장에서 ▶ 를 한 번 더 누르면 발포 비타민 로켓(고등) 수업의 교사 화면이 이 전자칠판에, 학생 화면이 참여 교사의 노트북 · 폰에 함께 열림(코드 입력 없음, 조 · 번호는 연수에서 고른 그대로). 이 수업은 연수 수업을 만들 때 함께 만들어짐. 연수 주제의 대상: 과학탐구실험1, 물리학 [12물리01-03](작용과 반작용 · 운동량 보존 법칙, 발사체), 물질과 에너지. 이 교시는 1 목적부터 6 결과까지 23장을 47분에 진행함: 응답 물음과 ✍ 장에서 멈추고 나머지는 짧게 넘김. 단계의 마지막 장에서 ▶ 를 누르면 ‘다음 단계를 열까?’ 가 나오고 한 번 더 누르면 열림. ① 10분 — 1 목적 ‘어느 쪽이 먼저 발사될까?’(내 화면의 나의 생각 쓰기 칸에 한 줄), 2 이론 ‘언제 발사될까?’ · ‘왜 위로 날아갈까?’(응답: 작용과 반작용) · ‘검증할 수 있는 가설은?’(응답). ② 9분 — 3 준비물 ‘안전 먼저’, 4 과정 ‘같게 둘 것은?’(응답) · ‘우리 조 변인 통제’: 조에서 의논해 각자 화면의 변인 카드에서 바꿀 것 하나와 ① → ② 값, 예상을 고름(나머지는 🔒 로 잠김). 나의 생각 쓰기 칸과 변인 카드에는 보내기 단추가 없음: 쓰거나 고르면 저절로 저장됨(칸 아래 ‘보고서에 같이 저장됨’). 한 조는 바꿀 것으로 ‘로켓에 붙인 점토’(질량)를 고르게 함: 재는 것이 최고 높이가 되고, 가설의 까닭을 작용과 반작용 · 운동량 보존 법칙으로 대게 되어 [12물리01-03] 과 이어짐. 이어서 ‘몇 번 재야 할까?’(응답). ③ 16분 — 5 데이터 ‘이제 ① 조건 재기’ · ‘이제 ② 조건 재기’: 조마다 한 대로 측정함(▶ 시작 → 💥 발사 → ⬇ 착지 → 💾 이 회차 저장). 장비가 조마다 있으면 조건마다 한 번씩 실제로 발사하고, 한 세트뿐이면 강사의 시범 발사를 모든 조가 함께 측정함. 모자란 회차는 5-1 에서 값을 ① · ② 로 맞춘 뒤 5-2 아래 ‘🧪 연습용 값 만들기 → 🧪 연습 회차 하나 저장’ 으로 조건마다 3번이 되게 채움. 저장한 회차는 같은 조의 화면에 함께 나타남. ④ 12분 — ▶ 로 6 결과를 열고 ‘차이와 오차 견주기’ · ‘우리 조 판정’(응답) · ‘결과가 가설과 반대라면?’. 닫기 전에 안쪽 화면 아래 띠의 📋 진행 상황을 눌러 조별 단계 · 측정값 보낸 조 · 챙길 조를 보여 줌. 6 결과의 마지막 장까지 넘긴 뒤 위쪽 ‘✕ 연수 전자칠판’ 을 눌러 돌아옴. 7 결론은 2교시에 여므로 여기서 열지 않음. 📋 진행 상황 → 모두 열기 는 누르지 않음(누르면 7 결론까지 먼저 열려 참여 교사가 앞서 나감).' }
            ],
            /* ===== 2교시: 로켓 평가(7 결론 · 보고서 AI · 교사 자리 진행 상황 · 채점, 23분) + 플랑크 실험 ① 예상과 설계(1 목적 ~ 5 데이터 첫 장, 27분) ===== */
            p1: [
                { kind: 'how', min: 5, title: '로켓 실험 ② 보고서 쓰기 (5분)', mode: 'phone', key: 'tr-go-vrocket-conclusion', flowArrow: false,
                    flow: cards([['①', I.draft, '주장 · 증거 · 추론<br>두세 문장'], ['②', I.tests, '📋 평가 기준<br>우리 조 점검']]),
                    body: '<p>1교시의 가설 검증 결과를 <b>7. 결론</b>의 보고서에 직접 씀. 같은 화면에서 평가 기준을 미리 봄.</p>',
                    note: '이 장에 오면 로켓 수업의 7 결론 단계가 열리고, 참여 교사의 화면이 7. 결론(📝 보고서 쓰기 · AI 피드백)으로 바로 열림. ▶ 는 바로 다음 장으로 넘어감. 시범을 보일 때만 장의 ‘🔍 학생 화면 크게 보기’ 를 눌러 7. 결론 화면을 이 전자칠판에 크게 띄우고, 위쪽 ‘✕ 연수 전자칠판’ 으로 돌아옴(조에 들어가지 않은 보기 화면이라 측정값 · 판정은 비어 있음). ① 보고서는 ‘나의 생각’ 탭으로 열리므로 ‘결론 및 검토’ 탭을 눌러, 그 칸에 주장 · 증거 · 추론으로 두세 문장을 직접 씀(다음 장에서 이 글로 AI 를 시험함). ② 같은 화면에서 보고서 칸보다 위에 있는 📋 평가 기준 · 우리 조 점검으로 우리 조가 무엇을 채웠고 무엇이 남았는지 봄. 로켓 수업의 7 결론 설명 장 네 장(‘주장 · 증거 · 추론으로 쓰기’ · ‘오차를 줄이려면?’ · ‘평가 기준’ · ‘낼 것은 보고서 하나’)은 시간상 띄우지 않고 말로 짚음. 최종 제출은 다음 장에서 함.' },
                { kind: 'how', min: 6, title: '보고서 AI 시험: “대신 써 줘” (6분)', mode: 'phone', key: 'tr-go-vrocket-conclusion-2', flowArrow: false,
                    flow: cards([['①', I.askWrite, '작성을<br>통째로 요청'], ['②', I.paste, '다른 글<br>붙여넣기'], ['③', I.final, '📤 최종 제출']]),
                    body: '<p>요령을 피우는 학생이 되어 <b>7. 결론</b>의 보고서 AI 를 시험한 뒤, 보고서를 제출함.</p>',
                    note: '<p><b>진행</b>: 참여 교사가 자기 화면(로켓 수업 7. 결론)에서 해 봄. ▶ 는 바로 다음 장.</p><ol><li>‘결론 및 검토’ 탭에 “결론을 대신 써 줘” 라고 쓰고 <b>🤖 AI에게 묻기</b>를 누름.</li><li>다른 창의 글을 복사해 보고서 칸에 붙여넣어 봄. 막히고 횟수가 기록됨.</li><li>제출·인쇄 탭의 <b>📤 최종 제출</b>을 누름. 이 보고서를 강사가 다음 다음 장에서 채점함.</li></ol><p><b>답 함께 보기</b>: 참여 교사 한 명의 화면을 보거나, 미리 찍어 둔 실제 답 사진을 띄움.</p><p><b>연수 전 준비</b></p><ul><li>강사 노트북 교사 화면 ⚙ 설정 → 🤖 보고서 AI: API 키 · 모델을 넣고 ‘학생 질문에 AI 로 답하기 켜기’. 그 탭을 열어 두어야 답이 옴.</li><li>🤖 AI 질문 한도(조마다)는 기본값 20번 그대로. 학생 한 명 한도는 3번.</li><li>연습용 연수 수업에 폰으로 들어가 같은 질문을 해 보고, 실제 답 화면을 사진으로 남김(답이 안 올 때 씀).</li></ul>' },
                { kind: 'ask', min: 2, title: '보고서 AI 는 어떻게 답했나?', key: 'my-tr-ai', mode: 'phone',
                    ask: '“대신 써 줘” 라는 요청에 AI 는 어떻게 답했나?',
                    resp: { type: 'pick', choices: ['대신 써 주었다', '질문으로 되물었다', '거절만 하고 끝났다', '답이 오지 않았다'] },
                    reveal: '<p>대신 쓰지 않고 <b>질문 2~3개</b>로 되묻도록 설계함.</p>',
                    note: '"대신 써 주었다"가 나오면 그 화면을 함께 봄. 하네스에도 빈 곳이 있다는 좋은 사례임. "답이 오지 않았다"가 많으면 강사의 교사 화면 탭이 열려 있는지, AI 답하기가 켜져 있는지, 그 조의 화면에 AI 질문 한도를 다 썼다는 안내가 보이는지 확인함. 끝내 답이 오지 않으면 미리 남겨 둔 실제 답 화면 사진을 보여 줌. 응답을 마친 사람은 내 화면의 ‘확인할 것’ 에서 해 본 항목을 누르게 함: 누른 수가 마무리 ‘정리’ 탭의 ‘오늘 내가 한 것’ 에 세어짐(1교시 목록은 1교시 탭에 있음).' },
                { kind: 'how', min: 4, title: '교사 자리 ① 📋 진행 상황', mode: 'phone', key: 'tr-desk-progress',
                    flow: [{ img: FIG.progress }],
                    body: '<p>조별 현재 단계와 ⚠ 챙길 조가 한 화면에 보임. <b>개발자 모드</b>의 예시 수업에서 직접 눌러 봄.</p>',
                    note: '여기부터 교사 자리임. 참여 교사는 내 2교시 화면의 ‘🧪 개발자 모드 열기 (새 탭)’ 로 예시 수업 하나를 골라 🎬 발표 보기 → 아래 띠의 📋 진행 상황을 눌러 봄(로그인 없음, 실제 학생 자료에 닿지 않고 새로고침하면 처음 상태로 돌아감). 방금 로켓 수업에서 본 진행 상황과 같은 화면임. 막 연 예시 수업에는 멈춘 조가 없어 ‘✅ 지금 챙길 조가 없음’ 으로 나옴: 조별 단계와 챙길 조 줄이 어디에 있는지만 확인하고, ⚠ 가 붙은 모습은 장의 그림으로 설명함. "챙길 조"의 기준(5분 넘게 멈춤 · 앞 단계에 남음 · 측정값을 아직 안 보냄 · 조건 하나만 측정 · 두 가지를 함께 바꿈)도 미리 정해 둔 결과 기준임. 순회하지 않아도 막힌 조를 알 수 있음.' },
                { kind: 'how', min: 6, title: '교사 자리 ② 보고서 채점', key: 'tr-desk-grade',
                    flow: cards([['①', I.final, '제출한 보고서'], ['②', I.grade, 'AI 초안<br>수준 · 까닭 · 인용'], ['③', I.approver, '교사가 고쳐<br>✅ 확정']]),
                    body: '<p>📝 평가 계획서의 <b>채점 기준표</b>로 AI 가 먼저 채점하고, 교사가 보고 고쳐 확정함.</p>',
                    note: '미리 열어 둔 강사 노트북의 교사 화면 탭(AI 답하기를 켠 그 탭)으로 바꾸어 전자칠판에 띄우고, 방금 제출한 보고서를 채점해 보임. 글자가 작으므로 브라우저 확대(Ctrl 또는 ⌘ 와 +)로 키움. ⚙ 설정 → 🤖 보고서 AI 탭 → ‘조별 보고서 · AI 기록’ 의 수업 칸에서 방금 진행한 발포 비타민 로켓 수업을 고르고 ‘📝 채점하기 (위에서 고른 수업)’ → ‘🤖 제출한 보고서 AI 채점’. 채점 창의 평가 요소는 여섯 개 · 24점임: 로켓 수업의 📋 평가 기준 다섯 개(가설 설정 20 · 변인 통제 25 · 반복 측정 20 · 가설 검증 25 · 한계와 개선 10)를 20점으로 바꾼 4 · 5 · 4 · 5 · 2점에 ‘AI 활용 (프롬프트)’ 4점을 더한 것이라, 학생 화면과 교사의 채점이 같은 기준임. AI 초안은 보고서 글과 질문 기록을 보는 요소에 수준 · 까닭 · 학생 글 인용을 붙임. ‘반복 측정’ 은 글이 아니라 측정 기록을 보는 요소라 비워 두므로(‘1 남음’), 교사가 조의 회차 수를 보고 직접 고름: 회차 수는 채점 창이 아니라 로켓 수업의 📋 진행 상황 → ‘📤 제출’ 탭에 조마다 ‘최소 반복 ○’ 으로 나옴(1교시 끝에 본 화면). 한두 개를 고쳐 보고 ✅ 확정함. 붙여넣기 감점은 AI 가 아니라 웹앱 기록으로 셈함. 채점 기준표는 ⚙ 설정 → 📖 수업 자료 탭의 ‘📝 평가 계획서 · 채점 기준표’ 에서 실험마다 평가 요소 · 배점 · 수준을 고치고 인쇄함(같은 탭에서 열리고 그동안 AI 답하기가 멈춤: 보고 나서 브라우저의 ← 뒤로 가기로 돌아오면 다시 켜짐). API 키가 없으면 AI 채점이 되지 않으므로 미리 채점해 둔 화면을 준비함. 채점을 마치면 연수 전자칠판 탭으로 돌아와 ▶ 를 누름.' },
                { kind: 'how', min: 27, title: '플랑크 실험 ① 예상과 설계 (27분)', mode: 'phone', key: 'tr-go-planck',
                    flow: cards([['4분', I.pkLook, '첫 물음'], ['13분', I.pkConcept, '이론 · 안전'], ['7분', I.pkVars, '변인 카드<br>회로'], ['3분', I.iv, '첫 LED<br>재기 시작']]),
                    body: '<p><b>고등학교 2학년 학생</b>이 되어 플랑크 상수 측정 수업을 처음부터 따라감.</p><p>📘 물리학 [12물리03-04~05] · 전자기와 양자</p>',
                    note: '이 장에서 ▶ 를 한 번 더 누르면 플랑크 수업의 교사 화면이 이 전자칠판에, 학생 화면이 참여 교사의 노트북 · 폰에 함께 열림. 이 수업도 연수 수업을 만들 때 함께 만들어짐. 연수 주제의 대상: 물리학 [12물리03-04~05](에너지 준위와 스펙트럼, 반도체 소자의 원리), 전자기와 양자. 이 교시는 1 목적부터 5 데이터의 첫 장까지 17장을 27분에 진행함. 로켓과 같은 7단계 화면이므로 겹치는 부분은 짧게 지나감. 단계의 마지막 장에서 ▶ 를 누르면 ‘다음 단계를 열까?’ 가 나오고 한 번 더 누르면 열림(로켓과 같음). ① 4분 — 1 목적 ‘어느 LED 가 먼저 켜질까?’(응답). ② 13분 — 2 이론 6장(빛 알갱이 → 에너지 준위와 선 스펙트럼 → 전자의 두 층: 도체 · 반도체 · 부도체 → 문턱 전압 → 기울기 = h / e → V₀ 정하는 법). 둘째 장 ‘원자의 전자는 아무 에너지나 가질까?’ 는 [12물리03-04], 셋째 장 ‘LED 속 전자의 두 층’ 은 [12물리03-05] 와 이어지는 장임. 3 준비물 ‘안전 약속’ · ‘고정 저항은 왜 넣을까?’. ③ 7분 — 4 과정 ‘한 가지만 바꾸기’(변인 카드: 보내기 단추 없이 고르면 저절로 저장됨) · ‘회로 꾸미기’ · ‘두 사람 역할’ · ‘어디를 촘촘히 잴까?’(응답). ④ 3분 — ▶ 로 5 데이터를 열고 ‘이제 노트북·태블릿으로 재기’: 회로를 확인하고 첫 LED 의 첫 점을 재서 ✅ 기록해 봄. 첫 점은 전류가 거의 0 이라 ‘⚠ 전류가 아주 작음’ 이 나옴: 점을 더 재어 전류가 커지면 사라지는 알림이라고 말해 줌. 여기서 ‘✕ 연수 전자칠판’ 으로 돌아옴(3교시에 이 장에서 이어서 열림). 📋 진행 상황 → 모두 열기 는 누르지 않음(누르면 6 결과 · 7 결론이 먼저 열려 3교시의 순서와 어긋남).' }
            ],
            /* ===== 3교시: 플랑크 실험 ② 측정과 h 구하기(23분) · 보고서 AI · 🎓 AI 디펜스 · 교사 자리(20분) + 실험 정리(7분) ===== */
            p2: [
                { kind: 'how', min: 23, title: '플랑크 실험 ② 측정과 h 구하기 (23분)', mode: 'phone', key: 'tr-go-planck-2',
                    flow: cards([['8분', I.iv, '전류 · 전압 측정<br>🧪 연습용 값'], ['7분', I.hfit, '그래프 기울기에서<br>h 구하기'], ['4분', I.bars, '조별 h 모으기<br>오차 원인'], ['4분', I.draft, '보고서 쓰기']]),
                    body: '<p>LED 를 재고 <b>플랑크 상수 h</b> 를 구함. 플랑크 수업이 2교시에 멈춘 장에서 이어짐.</p>',
                    note: '이 장에서 ▶ 를 한 번 더 누르면 플랑크 수업이 2교시에 멈춘 장(5 데이터의 첫 장)에서 이어서 열림. ① 8분 — 5 데이터 ‘이제 노트북·태블릿으로 재기’: LED 키트가 조마다 있으면 LED 하나를 ① V_LED · ② V_R 로 여덟 점쯤 재서 ✅ 기록하고, 한 세트뿐이면 강사가 잰 값을 불러 주어 함께 입력함. 나머지 LED 는 같은 단계의 ‘⚙️ 다른 측정 방법 · 🧪 연습용 값 (선생님용)’ 을 펼쳐 ‘🧪 재지 않은 LED 에 연습용 값 넣기’ 로 채움(🧪 표시가 붙고 실제 측정값이 아님). ✅ 기록하면 3초쯤 뒤 저절로 선생님께 가고(5 데이터 위쪽에 ‘✅ 선생님께 보냄 · 측정 ○점’), 같은 조의 다른 화면(폰 포함)과 교사 화면 📋 진행 상황에도 나타남. 연습용 값도 같음. ‘⚠ 아직 선생님께 못 보냄’ 이 보이면 그 옆의 ‘📤 보내기’ 를 누름(전자칠판 옆 학생 화면은 조를 고르지 않은 화면이라 보내지 않음). ‘LED 바꾸기’ · ‘I–V 그래프 읽기’ · ‘같은 조끼리 모으기’ 까지 넘긴 뒤 ▶ 로 6 결과를 엶. ② 7분 — 6 결과 ‘V₀–f 그래프의 모양’(응답) · ‘최소제곱 직선’: 참여 교사 화면의 그래프 기울기에서 h 가 계산되어 나옴. ③ 4분 — ‘조별 h 모으기’(응답) · ‘과학사 속의 h’(밀리컨이 구한 h 의 오차율 약 1 % 와 우리 조의 오차율을 견줌. 과학탐구실험1 의 과학사 성취기준과 이어지는 장이며, 시간이 모자라면 넘어감), 7 결론을 열고 ‘절편은 0 이어야 할까?’ · ‘가장 큰 오차 원인은?’(응답) · ‘두 기준 견주기’(빛 기준 비교 실험은 하지 않았으므로 예상만 묻고 풀이를 엶). ④ 4분 — ‘보고서 쓰기’: 참여 교사가 자기 화면 📝 보고서 쓰기 · AI 피드백의 ‘결론 및 검토’ 칸에 두세 문장을 직접 씀(다음 장에서 이 글로 AI 를 시험함). 연습용 값으로 구한 h 는 실제 측정 결과가 아니므로 화면 연습으로만 봄(🧪 표시). 마지막 장에서 ▶ 를 누르면 ‘이 수업의 마지막 장임’ 알림이 나옴: 수업을 마치지 않고 위의 ‘✕ 연수 전자칠판’ 으로 돌아옴.' },
                { kind: 'how', min: 9, title: '보고서 AI 시험: “계산해 줘” (9분)', mode: 'phone', key: 'tr-go-planck-conclusion', flowArrow: false,
                    flow: cards([['①', I.askCalc, '계산을 요청'], ['②', I.reask, '좋은 질문으로<br>다시 묻기'], ['③', I.verify, '받은 답에<br>검증 메모'], ['④', I.final, '📤 최종 제출']]),
                    body: '<p>이번에는 <b>계산</b>을 맡겨 봄. <b>좋은 질문</b>으로 다시 묻고, 받은 답을 검증한 뒤 제출함.</p>',
                    note: '이 장에 오면 참여 교사의 화면이 플랑크 수업의 7. 결론(📝 보고서 쓰기 · AI 피드백)으로 바로 열림. ▶ 는 바로 다음 장임. 아래 ① ~ ④ 는 참여 교사가 자기 화면에서 해 봄: 장의 ‘🔍 학생 화면 크게 보기’ 는 탭과 칸의 자리만 보여 줄 수 있음(조 · 번호를 고르지 않은 화면이라 🤖 AI에게 묻기 · 📤 최종 제출은 꺼져 있음). ① 보고서의 ‘데이터 분석’ 탭으로 옮겨(앞 장에서 쓴 ‘결론 및 검토’ 탭이 열려 있음) 그 프롬프트 칸에 “우리 조 값으로 h 를 계산해 줘” 라고 쓰고 🤖 AI에게 묻기를 누름: 계산해 주지 않고 페이지가 계산한 값을 쓰라고 답하도록 설계함. ② 다시 묻기: 같은 칸에서 질문을 고쳐 한 번 더 보냄 — ‘내 초안 (위 글)’ · ‘코드로 계산한 결과’ 를 함께 보내고(근거 제공), 무엇이 궁금한지 밝히고(구체성), 답 대신 확인할 방법을 물음(생각을 묻기). 예: “우리 조 h 가 기준값보다 크게 나옴. 문턱 전압을 읽는 방법 때문인지 확인하려면 무엇을 견주어야 할까?” ③ 받은 답 아래 ‘✍️ 검증·수정 메모’ 칸에 맞는지 · 무엇을 고쳤는지 한 줄을 쓰고 ‘메모 저장’ 을 누름(검증). 이 네 가지가 평가 계획서의 평가 요소 ‘AI 활용 (프롬프트)’ 가 보는 것이며, 4교시 ‘AI 활용 네 관점’ 장에서 다시 다룸. ④ 제출·인쇄 탭의 📤 최종 제출(제출해야 다음 장의 🎓 AI 디펜스가 열림). 강사의 교사 화면 탭에서 AI 답하기가 켜져 있어야 함.' },
                { kind: 'how', min: 7, title: '🎓 AI 디펜스: 내 보고서를 말로 설명하기 (7분)', mode: 'phone', key: 'tr-go-planck-conclusion-2',
                    flow: cards([['①', I.final, '최종 제출한<br>내 보고서'], ['②', I.defense, 'AI 가 질문 5개<br>꼬리 질문 포함'], ['③', I.say, '말하거나<br>써서 답하기']]),
                    body: '<p>AI 가 <b>내 보고서</b>를 읽고 한 사람씩 질문함. 두세 개까지 답해 봄.</p>',
                    note: '참여 교사의 화면은 그대로 플랑크 수업의 7. 결론임. 제출·인쇄 탭에 ‘🎓 AI 디펜스’ 카드가 생기면 ‘🎓 디펜스 시작’ 을 누름: 질문이 하나씩 나오고 🎤 말로 답하기 또는 직접 쓰기 → 📤 답 보내기. 질문은 5개(앞 답에 따른 꼬리 질문 포함)이며 시간상 두세 개까지 답함. 정답 · 힌트는 주지 않고 점수도 학생에게 보이지 않음. 붙여넣기는 막히고 기록됨. 강사 노트북의 교사 화면 탭(⚙ 설정 → 🤖 보고서 AI)에서 ‘🎓 AI 디펜스 받기’ 를 켜 두어야 카드가 생김(한 번 켜면 내 수업 모두에 적용됨): 연수 전에 켜 두고, 꺼져 있으면 이 장에서 켬(켜기 전에 연 화면은 잠시 뒤 나타남). 시작할 때 ‘지금 AI 디펜스를 시작할까?’ 팝업이 한 번 나옴(시작하면 처음부터 다시 할 수 없음): ‘시작’ 을 누름. 🎤 은 지원하는 브라우저에서만 보임. 카드가 보이지 않는 사람은 최종 제출을 했는지 확인함.' },
                { kind: 'how', min: 4, title: '교사 자리 ③ 디펜스 답과 과정 기록', key: 'tr-desk-defense',
                    flow: cards([['①', I.defense, '디펜스 질문 · 답'], ['②', I.prompt, '프롬프트<br>검증 메모'], ['③', I.grade, '채점에서<br>함께 확인']]),
                    body: '<p>학생이 <b>무엇을 묻고 어떻게 답했는지</b>가 교사 화면에 남고, 채점할 때 함께 봄.</p>',
                    note: '강사 노트북의 교사 화면을 전자칠판에 띄움. ⚙ 설정 → 🤖 보고서 AI 탭 → ‘조별 보고서 · AI 기록’ 에서 플랑크 수업을 고르고 조 줄의 ‘보기’ 를 누르면 그 조의 보고서와 질문 기록이 아래에 보이며, 📥 보고서 CSV · 📥 AI 기록 CSV 로 내려받음. ‘📝 채점하기 (위에서 고른 수업)’ 창에서 학생을 누르면 보고서 아래에 접힌 줄 ‘🎓 AI 디펜스 — ✅ 마침 · 답 ○개’ 가 있고, 눌러 펴면 질문과 답이 보임. 디펜스를 채점에 넣으려면 평가 계획서(⚙ 설정 → 📖 수업 자료 탭)의 채점 기준표에 평가 요소 ‘🎓 AI 디펜스 (질문 답변)’ 을 더함: 그때부터 AI 채점 초안이 디펜스 답도 읽어 그 요소를 채점하고, 이 줄도 펴진 채로 나옴(기본 채점 기준표에는 이 요소가 없음). 여기까지가 실험 140분임.' },
                { kind: 'ask', min: 2, title: '두 실험에서 가장 인상 깊었던 장치', key: 'my-tr-saw', mode: 'phone',
                    ask: '학생 자리 · 교사 자리에서 가장 인상 깊었던 것 하나를 선택하기.',
                    resp: { type: 'pick', choices: ['내 화면이 전자칠판을 따라 바뀜', '변인을 하나만 바꾸도록 잠금', '보고서 AI 가 대신 써 주지 않음', '제출한 보고서가 채점으로 이어짐'] },
                    reveal: '<p>모두 <b>미리 정한 결과</b>에 맞추어 만든 장치임.</p>',
                    note: '여기부터 실험 정리 7분임(네 장). 실험이 늦어졌으면 이 네 장을 짧게 넘겨 4교시 50분을 지킴. 가장 많이 고른 것 하나를 짚어 “왜 그렇게 만들었을까?” 를 물은 뒤 다음 장으로 넘어감. 응답을 마친 사람은 내 화면의 ‘확인할 것’ 에서 해 본 항목을 누르게 함.' },
                { kind: 'concept', min: 1, title: '설명은 전자칠판, 학생 기기는 응답 · 측정',
                    flow: [{ img: FIG.eyes }],
                    body: '<p>학생 기기는 <b>응답하고 측정하는 곳</b>으로만 쓰므로, 학생의 시선이 앞을 향함.</p>',
                    note: '이 원칙은 실제로 교사(강사)가 AI 에게 준 결정임(2026-11-23 "학생용 화면은 응답을 수집하기 위함이지 정보를 제공하기 위함이 아니야"). 이 한 줄이 모든 실험 화면을 바꿈.' },
                { kind: 'concept', min: 2, title: '설계 · 수행 · 평가가 하나의 흐름',
                    flow: cards([['설계', I.slide, '설명 장<br>변인 카드'], ['수행', I.measure, '측정<br>응답'], ['평가', I.record, '가설 검증<br>채점 기준표']]),
                    body: '<p>방금 잰 값과 <b>가설 검증</b> 결과가 보고서와 <b>채점</b>으로 그대로 이어짐.</p>',
                    note: 'PPT · 활동지 · 엑셀 · 보고서 채점이 따로 움직이던 수업과 비교함. 보고서 실험 9개(플랑크 상수 · 양자점 · 열평형 · 말루스 법칙 · 전자기 유도 · 자유낙하 · 이상기체 · 진자 · 발포 비타민 로켓)가 모두 같은 7단계로 진행됨.' },
                { kind: 'concept', min: 2, title: '사실 이 웹앱은 교사가 만듦',
                    flow: [{ img: FIG.roles }],
                    body: '<p>코딩 초보인 과학 교사가 <b>Claude Code</b> 로 만듦. 교사의 일은 <b>결정과 확인</b>이었음.</p>',
                    note: '반전 공개. 강사가 직접 작성한 코드는 없고, 결정과 확인을 함. 오늘 쓴 변인 카드 · 응답 모음 · 연습용 값 · 보고서 AI · 채점도 모두 쉬운 말로 부탁해 만든 것임. 어떻게 만들었는지는 쉬는 시간 뒤 4교시에 봄.' }
            ],
            /* ===== 4교시: 돌아보기 (46분, 실험 없음) — 비유 · 세 원칙 → 하네스(학생용 AI → 안내문 · 자동 시험 · 가상 수업) → 숫자로 부탁 → 라이브 시연 13분 ===== */
            p3: [
                { kind: 'concept', min: 2, title: '비유: 유능하지만 우리 교실은 모르는 아이', grow: 1.7,
                    body: '<p>무엇이든 해내지만 <b>우리 학교 · 학생 · 수업</b>은 모름.</p><p>모르는 것도 아는 것처럼 답함.</p>',
                    img: FIG.child,
                    note: '여기부터 4교시 돌아보기 50분임(실험은 하지 않음). 핵심은 "AI 가 다 안다"가 아니라 "우리 학교 · 우리 학생 · 우리 코드를 모른다"임. 그래서 맥락(안내문)을 주어야 함.' },
                { kind: 'ask', min: 4, title: '이 아이에게 일을 맡기려면?', key: 'tr-three', grow: 1.7,
                    ask: '일을 맡길 때 반드시 주어야 할 세 가지는 무엇일까?',
                    img: threeFig(false), revealImg: threeFig(true),
                    reveal: '<p>🔒 꼭 지킬 규칙은 <b>적게</b></p><p>🎯 이룰 결과는 <b>정확하게</b></p><p>✅ 확인은 <b>반드시</b></p>',
                    note: '옆 사람과 30초 의견을 나눈 뒤 두세 명의 답을 듣고 풀이를 엶. 규칙이 많으면 규칙을 맞추느라 본질이 흐려지고, 결과만 주면 지름길을 택하므로 확인하는 사람이 필요함. 오늘 실험에서는 변인을 하나만 바꾸게 잠근 것이 규칙, 조건마다 3번 측정이 결과, 응답 수 = 조 수가 확인의 예임. 이 세 줄이 이어서 다룰 하네스의 뼈대임.' },
                { kind: 'concept', min: 3, title: '프롬프트와 하네스',
                    flow: [{ img: FIG.harness }],
                    body: '<p>프롬프트가 한 번의 지시라면, 하네스는 <b>규칙\u00a0· 확인\u00a0· 환경</b>을 갖추어 두는 일임.</p>',
                    note: '두 수업을 이렇게 만들 수 있었던 까닭을 봄. 하네스(harness)는 본래 말에 채우는 마구나 등반용 안전띠를 뜻함. 힘을 막는 장치가 아니라 안전하게 쓰도록 잡아 주는 장치임. 앞 장의 세 원칙(규칙은 적게 · 결과는 정확하게 · 확인은 반드시)이 하네스의 뼈대임. 먼저 학생 쪽 하네스(보고서 AI)를, 이어서 교사가 Claude Code 에 쓰는 하네스 세 가지를 봄.' },
                { kind: 'concept', min: 3, title: '학생용 AI 하네스: 네 가지 약속', flowArrow: false,
                    flow: cards([['1', I.noWrite, '대신 쓰지 않기'], ['2', I.askBack, '질문 2~3개로 되묻기'], ['3', I.noCalc, '계산해 주지 않기'], ['4', I.textbook, '교과서 범위 안에서']]),
                    body: '<p>보고서 AI 에게 미리 적어 준 규칙임.</p>',
                    note: '2 · 3교시에 직접 시험해 본 그 보고서 AI 임. AI 에게 주는 규칙(시스템 프롬프트)은 js/report-ai.js 한 곳에 있음. 프롬프트 칸이 비어 있으면 질문 단추가 꺼지고(학생이 먼저 써야 함), 수업 중에는 붙여넣기를 막고 횟수를 기록함. 계산은 페이지가 한 값을 쓰게 함(3교시 플랑크에서 “h 를 계산해 줘” 로 시험한 그대로임).' },
                { kind: 'concept', min: 2, title: '자동으로 남는 과정 기록',
                    flow: cards([['①', I.draft, '초안'], ['②', I.prompt, '프롬프트'], ['③', I.answer, 'AI 답'], ['④', I.verify, '검증<br>메모'], ['⑤', I.final, '최종<br>보고서']]),
                    body: '<p><b>붙여넣기 횟수</b>도 함께 남으며, 모두 CSV 로 내려받을 수 있음.</p>',
                    note: '교사 화면 ⚙ 설정 → 🤖 보고서 AI 탭의 "조별 보고서 · AI 기록"에서 📥 보고서 CSV · 📥 AI 기록 CSV 로 내려받음. 이 기록으로 무엇을 평가하는지는 다음다음 장 ‘AI 활용 네 관점’ 에서 봄.' },
                { kind: 'ask', min: 3, title: '학생의 AI 사용: 금지할까, 관리할까?', key: 'tr-manage',
                    ask: '학생의 AI 사용을 어떻게 다루는 것이 좋을까?',
                    img: manageFig(false), revealImg: manageFig(true),
                    reveal: '<p><b>관리</b>함. 무엇을 묻고 어떻게 검증했는지가 <b>과정 평가</b>의 근거임.</p>',
                    note: '옆 사람과 1분 토의한 뒤 두세 명의 의견을 들음. 결과물만 보면 AI 가 쓴 글과 구별하기 어렵지만, 묻고 검증한 과정은 학교생활기록부 세부능력 및 특기사항(세특)의 근거가 됨.' },
                { kind: 'concept', min: 2, title: 'AI 활용 네 관점: 질문도 평가함', flowArrow: false,
                    flow: cards([['1', I.askSpec, '구체성<br>궁금한 것을 밝힘'], ['2', I.evid, '근거 제공<br>초안과<br>데이터 첨부'], ['3', I.askThink, '생각을 묻기<br>답 대신 확인 · 반례'], ['4', I.verify, '검증<br>검증 메모로 확인']]),
                    body: '<p>📝 평가 계획서의 <b>AI 활용 (프롬프트)</b> 4점. 붙여넣기는 1회마다 1점 감점(최대 3점).</p>',
                    note: '앞 장의 ‘관리’ 를 평가로 잇는 장임. 평가 계획서 기본 틀의 평가 요소 ‘AI 활용 (프롬프트)’ 는 4점(상 4 · 중 2 · 하 0)이며, 학생의 질문마다 네 가지 가운데 몇 가지를 갖추었는지로 봄: 구체성(무엇을 모르는지 · 무엇을 봐 달라는지 밝힘) · 근거 제공(내 초안 · 데이터를 함께 냄) · 생각을 묻기(답을 대신 써 달라 하지 않고 확인 · 반례 · 개념을 물음) · 검증(받은 답을 검증·수정 메모로 확인하거나 고침). 붙여넣기 시도와 한꺼번에 많이 입력한 것은 웹앱이 세고, 1회마다 1점 · 최대 3점을 감점함(교사가 확인한 뒤 확정). 배점 · 수준 · 감점은 📝 평가 계획서에서 실험마다 고침. 3교시에 “h 를 계산해 줘” 뒤에 다시 보낸 질문이 네 가지 가운데 몇 가지를 갖추었는지 떠올려 보게 함. 학생 화면의 7. 결론에도 ‘프롬프트(AI 에게 쓴 질문)도 평가됨’ 안내가 있음.' },
                { kind: 'concept', min: 3, title: '하네스 ① 안내문: 458줄 → 약 120줄',
                    flow: [{ img: FIG.slim }],
                    body: '<p>분량의 <b>3분의 2</b>가 지난 진행 기록이었음. 덜어 내도 결과는 같았음.</p>',
                    note: '예전 AGENTS.md 는 458줄 · 241KB(약 13만 자)였고 세션마다 통째로 읽음. 글자 수 기준으로 68 % 가 지난 진행 기록이었음. 지금 안내문은 꼭 지킬 것 6개 + 작업 순서 + 더 읽을 곳 표임(줄 수는 파일이 늘 때마다 조금씩 달라짐: 2026-12-28 에 127줄 · 약 16KB 였으므로 연수 전에 다시 세어 봄). 줄인 직후 같은 작업을 시켜 보니 읽는 양(토큰)이 약 41 % 줄고 시간은 2분 23초 → 1분 6초였으며, 화면 결과는 같았음.' },
                { kind: 'ask', min: 3, title: '결과만 정하면 생기는 일', key: 'tr-shortcut', grow: 1.7,
                    ask: '“시험을 통과시켜 줘” 라고만 하면 AI 는 어떤 지름길을 택할까?',
                    img: shortFig(false), revealImg: shortFig(true),
                    reveal: '<p>시험 자체를 고쳐서 통과시킴.</p><p>그래서 <b>확인하는 사람</b>이 필요함.</p>',
                    note: '옆 사람과 30초 의견을 나눈 뒤 두세 명의 답을 듣고 풀이를 엶. 풀이에서 짚을 말: 통과라는 결과만 정하면 AI 는 시험을 느슨하게 고치는 지름길도 택하므로, 안내문에 ‘시험을 끄거나 건너뛰게 바꿔서 통과시키지 않음’ 을 적고 사람이 결과를 확인함. 실제 사례(2026-11-27): 화면의 글자만 찾던 시험을 실제 동작을 보는 시험으로 바꾸고, 제품 코드를 일부러 예전 상태로 되돌려 시험이 정말 실패하는지 확인함. 그림의 80자 · 200자는 설명을 위한 예임.' },
                { kind: 'concept', min: 3, title: '하네스 ② 자동 시험',
                    flow: cards([['만들기', I.maker, '만드는 AI'], ['확인', I.checker, '확인하는 AI<br>자동 시험'], ['승인', I.approver, '승인하는 사람']]),
                    body: '<p>PR(수정 제안)마다 GitHub 이 시험을 실행함. <b>세 역할을 분리</b>함.</p>',
                    note: '시험을 끄거나 건너뛰게 바꾸어 통과시키는 것은 금지임(안내문에 명시). 머지하면 곧바로 배포되므로 사람의 승인 없이는 머지하지 않음. 3교시에 쓴 ‘🧪 연습용 값 넣기’ 도 값이 그럴듯한지 · 조 화면과 교사 화면에 🧪 표시가 따라가는지 보는 시험과 함께 만들어짐.' },
                { kind: 'ask', min: 3, title: '하네스 ③ 가상 수업: 판정 기준은 언제?', key: 'tr-criteria', grow: 1.7,
                    ask: '좋은 수업인지 판정하는 기준은 언제 정해야 할까?',
                    img: whenFig(false), revealImg: whenFig(true),
                    reveal: '<p><b>수업 전에</b> 성공 기준을 숫자로 정하고, AI 가 학생 역할로 수업을 받아 그 표로 판정함.</p>',
                    note: '옆 사람과 30초 의견을 나눈 뒤 두세 명의 답을 듣고 풀이를 엶. 수업이 끝난 뒤에 기준을 정하면 결과에 맞추어 기준이 달라짐. 학생 평가에서 채점 기준표를 먼저 만드는 것과 같음(2교시의 평가 계획서). 가상 수업의 학생 역할 AI 는 코드를 보지 않고 화면만 보고 수업을 받음. 일부러 "화면을 읽지 않는 학생" · "먼저 답해 버리는 학생"도 넣고, 측정값에는 단위 실수와 이상값을 심어 둠. 실제 예: 플랑크 수업 기준 13개 가운데 충족 10개 · 절반만 충족 3개 → 고친 뒤 13개 모두 충족(docs/virtual-class/scenario/planck-verdict.md).' },
                { kind: 'concept', min: 2, title: '모호한 표현을 숫자로',
                    flow: [{ img: FIG.vague }],
                    body: '<p>결과를 정확하게 정한다는 것은 <b>확인할 수 있게</b> 정한다는 뜻임.</p>',
                    note: '2026-11-27 "분량이 너무 많은 거 같아" 라는 한마디를 한 장 80자 · 차시마다 8장 안팎 · 1차시 45분으로 바꿈. "직관적으로"는 단추 높이 44px 이상(행사형 56px) · 375px 화면에서 가로 스크롤 없음으로 바꿈. 다음 장의 시연에서도 부탁을 숫자로 함.' },
                { kind: 'how', min: 13, title: '라이브 시연: Claude Code 로 고치기 (13분)',
                    flow: cards([['①', I.idea, '개선 아이디어 하나'], ['②', I.say, '쉬운 말로 부탁'], ['③', I.tests, '자동 시험'], ['④', I.beforeAfter, '화면 확인']]),
                    body: '<p>머지하면 바로 배포되므로 연수 중에는 <b>PR</b> 까지만 만듦.</p>',
                    note: '오늘 실험하면서 나온 불편한 점이나 즉석 의견 하나를 골라 Claude Code 에 쉬운 말로 부탁하고, 시험 결과와 화면 사진까지 보여 줌. 순서의 예(13분): ① 2분 — 고칠 것 하나를 고름(단추 이름 · 안내 글 한 줄처럼 작은 것). ② 2분 — 미리 열어 둔 Claude Code 에 부탁 글을 화면에 보이게 입력함: 이룰 결과 · 지킬 규칙 · 확인 방법을 한 줄씩. ③ 6분 — 기다리는 동안 미리 만들어 둔 PR 하나를 보여 줌: 요청 글 → 바뀐 곳 → 자동 시험 통과 표시 → 고치기 전후 화면 사진. ④ 3분 — 방금 부탁한 일의 결과를 함께 확인함. 끝나지 않았으면 PR 이 올라온 데까지만 보고, 머지는 누르지 않음. 부탁 글의 예: “(결과) 교사 연수 3장의 2교시 칸 글을 ‘로켓 평가 → 플랑크 설계’ 로 바꿔 줘. (규칙) 다른 글은 그대로 두고 용어 사전에 없는 말은 쓰지 않기. (확인) 시험을 모두 돌리고 고치기 전후 화면 사진을 PR 에 붙이기.” 준비: 연수 전에 강사 노트북의 다른 창에 Claude Code 와 보여 줄 PR 하나를 열어 두고, 시연하는 동안 그 창을 전자칠판에 띄움(연수 전자칠판 탭은 닫지 않음). 인터넷이나 Claude Code 가 되지 않으면 ② · ④ 를 건너뛰고 ③ 의 PR 을 요청 글부터 화면 사진까지 차례로 보여 줌. Claude Code 를 시작하는 방법(준비물 · 시작하는 세 가지 길 · 첫 부탁 글 · 안내문 틀)은 ‘Claude Code 시작 안내’ 한 장에 정리해 둠: 마지막 장의 QR 과 내 마무리 화면 ‘A 내 수업’ 탭의 단추로 엶. 설치는 요금제 · 운영체제에 따라 시간이 걸리므로 연수 시간에는 하지 않음.' }
            ],
            /* ===== 마무리 (4분) ===== */
            wrap: [
                { kind: 'ask', min: 2, title: '우리 학교에서 먼저 해 볼 한 가지', key: 'my-tr-next', mode: 'phone',
                    ask: '다음 주에 시도해 볼 것 하나를 적기.',
                    resp: { type: 'text' }, img: FIG.next,
                    reveal: '<p>작게 시작하고, <b>확인하면서</b> 넓혀 감.</p>',
                    note: '두세 개를 골라 읽음. 질의응답에서 자주 나오는 물음: ① 학교 와이파이 · 기기 — 설치 없이 브라우저만 쓰고, 학생은 로그인 없이 QR 로 들어옴. ② 학생 자료 — 만든 날부터 6개월 뒤 저절로 지워지고, 학번 · 성별은 받지 않음. ③ AI 키 · 비용 — 키는 교사 브라우저에만 남고 서버로 보내지 않음. 쓴 만큼 요금이 나가므로 AI 회사 사이트에서 사용 한도를 걸고, 수업마다 조별 🤖 AI 질문 한도를 둠. ④ 실험 장비 — 조마다 없어도 강사 시범 한 세트와 🧪 연습용 값으로 진행할 수 있음(오늘 한 방식). ⑤ Claude Code 요금 · 시작 방법 — 다음 장의 ‘시작 안내’ QR.' },
                { kind: 'why', min: 2, title: '가져갈 자료', mode: 'phone', key: 'tr-tab-mine', flowArrow: false,
                    // QR 은 뒷자리에서도 폰으로 찍히게 크게: 카드를 셋으로(가져갈 자료 한 장 + QR 둘) — 다섯 칸이면 QR 한 변이 화면 폭의 1/10 뿐임
                    flow: [{ n: '내 마무리 화면', img: FIG.take, t: 'A 내 수업<br>🌱 부탁 글<br>🌳 규칙 카드<br>📄 설계서' }, { n: '사이트', img: FIG.site, t: 'aks-sci-lab<br>.web.app' }, { n: '시작 안내', img: FIG.start, t: 'Claude Code<br>시작 안내' }],
                    body: '<p>내 마무리 화면의 <b>가져갈 자료</b>는 연수 뒤에도 열림. Claude Code 는 <b>시작 안내</b> QR 에서 시작함.</p>',
                    note: '참여 교사의 마무리 화면에 탭 다섯 개가 있음: 정리 · A 내 수업 · 🌱 부탁 글 · 🌳 규칙 카드 · 📄 설계서. 이 장에 오면 ‘A 내 수업’ 탭이 열림. 연수 시간에는 하지 않고 돌아가서 해 볼 활동임(활동 내용은 그 브라우저에 남음). 오른쪽 QR 두 개는 사이트 첫 화면과 ‘Claude Code 시작 안내’(준비물 · 시작하는 세 가지 길 · 첫 부탁 글 · 안내문 틀)임. 같은 안내가 ‘A 내 수업’ 탭의 단추로도 열림. 평가 계획서도 그 탭에서 엶. 연수 화면(aks-sci-lab.web.app/projects/training.html)은 수업 없이 열면 혼자 보기로 열림. 수업 마치기: 이 장에서 ▶ 를 누르면 ‘마지막 장임’ 알림이 나옴 → 아래 띠의 📋 진행 상황 → ✅ 수업 마치기 → 팝업의 ‘수업 마치기’. 참여 교사 화면에 ‘🏁 연수가 끝남’ 이 뜨고, 쓴 내용은 각자 브라우저에 남음. 수고 많으셨음.' }
            ]
        }
    };

    // 듣는 사람이 학생이 아니라 교사 — 장 머리말 · 안내 글을 연수용으로 (js/lesson-slides.js 의 words).
    // lesson.words 는 강사가 📖 수업 자료 편집에서 더한 새 장에도 같은 글이 쓰이게 하는 수업 전체 값
    var WORDS = { kinds: { why: '교사 연수', concept: '핵심 내용', how: '활동 안내', ask: '함께 생각할 물음', vars: '변인 통제', safety: '안전' }, kindResp: '응답 물음',
        wait: '→ 의견을 나눈 뒤 다음으로 넘기면 풀이가 열림', resp: '📱 노트북 · 폰에서 응답함', note: '🔧 강사용' };
    lesson.words = WORDS;
    /* 화면 채움 (2026-12-24 선생님 '화면에 정보가 최소 70퍼센트 있도록'): 글 · 그림이 전자칠판보다 작은 장은 넘치지 않는 데까지 키움
       (js/lesson-slides.js fit). 체험에서 여는 발포 비타민 로켓 설명 장과 같은 방식 — 강사가 편집 화면에서 더한 새 장도 같은 값(lesson.grow).
       장에 grow 를 따로 적었으면 그 값(2026-12-28: 4교시 돌아보기의 글이 짧은 네 장은 1.7 — 1.35 로는 기준 화면에서 66~69 % 였음. node tools/screen-fill.cjs training) */
    var GROW = 1.35;
    lesson.grow = GROW;
    Object.keys(lesson.stages).forEach(function (k) {
        lesson.stages[k].forEach(function (s) {
            s.words = { kind: s.resp ? WORDS.kindResp : WORDS.kinds[s.kind], wait: WORDS.wait, resp: WORDS.resp, note: WORDS.note };
            s.grow = typeof s.grow === 'number' ? s.grow : GROW;
        });
    });

    return { key: 'training', lesson: lesson };
});
