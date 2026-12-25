/* 🎬 발표 보기 설명 화면 — 교사 연수 "웹앱 하나로 끝내는 과학실험 수업 설계 및 평가: Claude Code와 하네스 엔지니어링 활용"
   (2026-12-09 선생님 요청, 새 하네스 초안 · 하네스 분석 보고서를 내용으로)
   (2026-12-15 선생님 결정 '지금 페이지를 4교시로 늘리기' — 안티그래비티 기획안 docs/teacher-training-4h-plan.md 의 순서)
   (2026-12-22 선생님 요청 '초등생 같은 말투는 수정 · 빈 화면 점검 · 내용 오류와 예시 확인' — 듣는 사람이 교사이므로 글은 개조식 · 합니다체,
    글만 있던 장에는 그림, 숫자 · 날짜 · 단추 이름은 옛 안내문과 지금 화면에 맞춰 고침. 기록 docs/history/2026-12-22-training-content-check.md)
   (2026-12-24 선생님 요청 '불러 올 로켓 실험은 고등 버전으로 바꾸고' · '이게 이번 연수 주제야' — 1교시 로켓을 가족 체험 필름통 로켓에서
    고등 발포 비타민 로켓(vrocket)으로. 연수 주제의 내용 세 가지: ① Claude Code 로 과학 실험 설계 · 수행 · 평가 일원화 ② 학생의 AI 활용 방법 구체화 및 하네스 엔지니어링
    ③ 웹앱으로 플랑크 상수 측정 · 발포비타민 로켓 실험 수행부터 평가까지. 대상: [고등학교] 과학탐구실험1, 물리학 [12물리01-03] · [12물리03-04~05], 전자기와 양자, 물질과 에너지.
    기록 docs/history/2026-12-24-training-vrocket.md)
   형식은 js/lesson-slides.js 맨 위. 같은 약속: 한 장에 일 하나 · 전자칠판 글 80자 안('🔧 강사용' 빼고) · 같은 것 두 번 묻지 않기.

   대상·시간: 초보·중급 교사 20~30명(가정), 노트북 한 대씩(폰으로 들어와도 됨), 4명 1조, 50분 × 4교시(2026-12-24 선생님 확인)
     1교시 — 시작(비유·세 원칙 ≈ 14분) + 고등학생이 되어 발포 비타민 로켓 수업 체험(≈ 36분)
     2교시 — 고2 학생이 되어 플랑크 수업 · 보고서 AI 깨보기 · 금지할까 관리할까(≈ 50분)
     3교시 — 무대 뒤: 교사 화면 · 하네스 세 가지(안내문 · 자동 시험 · 가상 수업) · 라이브 고치기(≈ 50분)
     4교시 — A 내 수업 고쳐 보기(노코드) · B 🌱/🌳 갈래 + 📄 실험 하네스 설계서(≈ 39분) + 마무리(≈ 11분)

   key 가 'my-tr-…' 인 장 = 참여 교사 노트북에 답 칸(resp), 전자칠판에 수·막대·글 모음.
   key 가 'tr-tab-<탭>' 인 장 = 참여 교사 노트북 4교시 작은 탭(mine·seed·tree·sheet, pick = 🌱/🌳 고른 것 그대로)이 그 장을 따라 바뀜(js/training.js followTab).
   key 가 'tr-go-<실험>' 인 장 = ▶ 를 한 번 더 누르면 함께 만든 발포 비타민 로켓(고등) · 플랑크 수업이 전자칠판(교사 화면)과 참여 교사 화면에 함께 열림(js/class-teacher.js visitOpen, js/training.js goSync).
   key 가 'tr-go-<실험>-<단계>' 인 장 = 전자칠판에는 할 일이 남고, 참여 교사 화면은 그 수업의 그 단계로 바로 열림. 둘 다 다른 장으로 가면 접힘.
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
    // 글 두 줄이 든 네모 카드(그림 카드 줄 안)
    function tile(a, b, fill, c, size) { return box(4, 14, 112, 62, fill, c, 10, 3) + txt(60, b ? 41 : 51, a, size || 11.5, c) + (b ? txt(60, 61, b, size || 11.5, c) : ''); }

    /* ===================== 그림 카드 줄에 쓰는 그림 (120 × 90) ===================== */
    var I = {};
    I.rocket = pth('M60 5 L73 27 H47 Z', AMB, INK) + box(47, 27, 26, 34, WHITE, INK, 2) + box(44, 61, 32, 7, INK, null, 2) + dot(50, 77, 4, SOFT, PRI, 2) + dot(61, 82, 5, SOFT, PRI, 2) + dot(72, 76, 3.5, SOFT, PRI, 2) +
        ln(31, 28, 31, 48, LINE, 3) + ln(89, 28, 89, 48, LINE, 3) + ln(22, 40, 22, 56, LINE, 3) + ln(98, 40, 98, 56, LINE, 3);
    I.planck = led(20, 26, '#e53935') + doc(60, 14, 44, 58, 3) + chip(80, 50, 0.9);
    I.harness = doc(6, 22, 30, 44, 3) + tick(45, 29, 1) + gear(84, 29, 1);
    I.design = doc(32, 8, 50, 70, 4) + pencil(92, 50, 1.1);
    I.seePhone = phone(34, 8, 38, 72, box(6, 12, 26, 9, SOFT, PRI, 3, 1.5) + box(6, 27, 26, 9, PALE, null, 3) + box(6, 42, 26, 9, PALE, null, 3)) + bubble(80, 10, 30, 26, ASOFT, AMB, 0.25) + txt(95, 30, '?', 18, AMB);
    I.seeBoard = board(16, 10, 88, 56, bars(14, 10, 60, 36, [0.4, 0.95, 0.6, 0.3]));
    I.seeHost = person(14, 18, 1.6) + box(66, 30, 46, 26, PRI, null, 7) + pth('M83 36 L96 43 L83 50 Z', WHITE) + cursor(94, 50, 1.1);
    I.think = bubble(12, 8, 48, 36, SOFT, PRI, 0.3) + txt(36, 34, '?', 24, PRI) + book(62, 40, 1.25);
    I.plan = doc(18, 8, 50, 72, 0) + chk(30, 28) + ln(40, 28, 58, 28, LINE, 3) + chk(30, 44) + ln(40, 44, 58, 44, LINE, 3) + chk(30, 60) + ln(40, 60, 54, 60, LINE, 3) +
        pth('M92 16 L104 34 H80 Z', GRN) + pth('M92 72 L104 54 H80 Z', AMB);
    I.launch = at(4, 6, I.rocket, 0.78) + watch(72, 26, 1.35);
    // 고등 발포 비타민 로켓(1교시): 뚜껑을 아래로 세운 필름통 · 내 화면에 열린 로켓 수업 · 조마다 한 대로 시간 측정 · 학생 화면 · 가설 판정
    function can(x, y, s) { return at(x, y, box(0, 0, 26, 38, WHITE, INK, 4) + box(2.5, 20, 21, 15.5, '#90caf9', null, 2) + dot(9, 14, 2.2, WHITE, PRI, 1.5) + dot(17, 9, 1.8, WHITE, PRI, 1.5) + box(-3, 38, 32, 6, INK, null, 2), s); }
    I.vrOpen = laptop(8, 10, 104, 60, can(30, 9, 1) + watch(58, 13, 1.05));
    I.oneTimer = laptop(32, 4, 56, 34, watch(15, 3, 0.9)) + person(12, 52, 0.95) + person(47, 52, 0.95) + person(82, 52, 0.95);
    I.seeScreen = laptop(6, 12, 92, 54, box(18, 10, 30, 9, SOFT, PRI, 3, 1.5) + box(18, 24, 48, 9, PALE, null, 3) + box(18, 38, 48, 9, PALE, null, 3)) + bubble(84, 6, 30, 26, ASOFT, AMB, 0.25) + txt(99, 26, '?', 18, AMB);
    I.judge = box(6, 8, 108, 32, WHITE, INK, 8) + txt(60, 29.5, '차이 &gt; 오차 ?', 13.5, PRI) + pill(6, 52, 32, 24, '지지', GSOFT, GRN, 11.5) + pill(44, 52, 32, 24, '기각', RSOFT, RED, 11.5) + pill(82, 52, 32, 24, '보류', PALE, MUTE, 11.5);
    I.result = board(14, 8, 92, 60, [0, 1, 2].map(function (i) { return txt(13, 19 + i * 15, String(i + 1), 10, MUTE) + box(22, 11 + i * 15, [58, 44, 30][i], 9, i ? LINE : PRI, null, 2); }).join(''));
    I.slide = board(14, 10, 72, 48, lines(10, 13, 52, 3, 11)) + lock(90, 34, 0.95, GRN, true);
    I.measure = phone(18, 8, 38, 72, wave(7, 26) + box(6, 40, 26, 9, SOFT, PRI, 3, 1.5) + box(6, 54, 26, 9, PRI, null, 3)) + watch(68, 24, 1.3);
    I.record = grid(12, 14, 66, 56, 3, 4, SOFT) + tick(76, 46, 1.2);
    I.pkLook = board(12, 8, 96, 60, led(12, 16, '#e53935', 0.62) + led(42, 16, '#43a047', 0.62) + led(72, 16, PRI, 0.62) + txt(18, 55, 'A', 10) + txt(48, 55, 'B', 10) + txt(78, 55, 'C', 10));
    I.pkConcept = board(12, 8, 96, 60, txt(48, 37, 'eV₀ ≈ hf', 17, PRI));
    I.pkVars = box(16, 6, 88, 78, WHITE, INK, 6) + tick(24, 13, 0.5) + ln(46, 20, 94, 20, PRI, 4) + lock(24, 31, 0.5) + ln(46, 39, 94, 39, LINE, 4) + lock(24, 49, 0.5) + ln(46, 57, 94, 57, LINE, 4) +
        pth('M30 78 L36 68 H24 Z', GRN) + pth('M52 68 L58 78 H46 Z', LINE);
    I.pkGather = [0, 1, 2, 3, 4, 5].map(function (i) { var x = 12 + (i % 3) * 34, y = 12 + Math.floor(i / 3) * 36, up = i !== 3; return box(x, y, 28, 30, WHITE, INK, 4, 2) + pth(up ? 'M' + (x + 14) + ' ' + (y + 8) + ' l7 12 h-14 Z' : 'M' + (x + 14) + ' ' + (y + 22) + ' l7 -12 h-14 Z', up ? PRI : AMB); }).join('');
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
    I.sense = phone(41, 6, 38, 76, wave(7, 30) + wave(7, 46, AMB));
    I.graph = ln(24, 72, 100, 72, INK, 3) + ln(24, 72, 24, 12, INK, 3) + ln(30, 64, 94, 22, PRI, 3) + [[36, 62], [52, 48], [66, 42], [82, 28]].map(function (p) { return dot(p[0], p[1], 4, WHITE, PRI); }).join('');
    I.report = doc(34, 6, 52, 76, 5);
    I.devMode = laptop(12, 10, 96, 58, flask(37, 14, 1));
    I.pickClass = box(14, 8, 92, 20, WHITE, INK, 5) + box(14, 34, 92, 22, SOFT, PRI, 5, 3) + box(14, 62, 92, 20, WHITE, INK, 5) + lines(24, 18, 40, 1, 0) + ln(24, 45, 70, 45, PRI, 3) + lines(24, 72, 46, 1, 0) + cursor(84, 42, 1.2);
    I.present = board(12, 8, 96, 60, dot(48, 30, 17, PRI) + pth('M43 21 L58 30 L43 39 Z', WHITE));
    I.one = board(16, 8, 88, 60, txt(44, 42, '1', 34, PRI));
    I.eighty = board(16, 8, 88, 60, txt(44, 38, '80자', 22, PRI));
    I.once = bubble(10, 18, 42, 36, SOFT, PRI, 0.3) + txt(31, 44, '?', 22, PRI) + bubble(68, 18, 42, 36, PALE, LINE, 0.3) + txt(89, 44, '?', 22, LINE) + ln(72, 14, 106, 58, RED, 4) + ln(106, 14, 72, 58, RED, 4);
    I.maker = chip(14, 26, 1.35) + txt(88, 57, '&lt;/&gt;', 24, INK);
    I.checker = chip(8, 26, 1.35, GRN) + box(62, 10, 50, 68, WHITE, INK, 5) + [0, 1, 2].map(function (i) { return chk(74, 27 + i * 18) + ln(84, 27 + i * 18, 104, 27 + i * 18, LINE, 3); }).join('');
    I.approver = person(20, 10, 2) + tick(74, 42, 1.25);
    I.criteria = doc(22, 8, 52, 72, 3) + target(62, 44, 1.35);
    I.aiStudent = chip(6, 34, 1.15) + ln(44, 50, 56, 44, PRI, 2.5, '3 4') + laptop(52, 16, 64, 42, lines(14, 12, 34, 3, 10));
    I.stuck = laptop(14, 10, 92, 56, warn(31, 12, 1));
    I.idea = dot(60, 34, 20, '#fff59d', INK) + box(52, 54, 16, 12, LINE, INK, 2, 2) + ln(60, 4, 60, 9, AMB, 3) + ln(32, 14, 36, 18, AMB, 3) + ln(88, 14, 84, 18, AMB, 3) + ln(24, 36, 30, 36, AMB, 3) + ln(96, 36, 90, 36, AMB, 3);
    I.say = person(6, 42, 1.2) + bubble(44, 14, 44, 30, SOFT, PRI, 0.15) + lines(52, 25, 28, 2, 9, PRI) + chip(92, 50, 0.85);
    I.tests = box(30, 6, 60, 76, WHITE, INK, 5) + [0, 1, 2, 3].map(function (i) { return chk(44, 22 + i * 16) + ln(54, 22 + i * 16, 80, 22 + i * 16, LINE, 3); }).join('');
    I.beforeAfter = box(6, 20, 46, 40, PALE, INK, 4) + txt(29, 46, '전', 15, MUTE) + arr(56, 40, 66, 40, PRI, 3) + box(68, 20, 46, 40, GSOFT, GRN, 4) + txt(91, 46, '후', 15, GRN);
    I.editPage = laptop(10, 12, 92, 56, lines(18, 14, 50, 2, 11) + box(18, 34, 44, 10, '#fff59d', AMB, 2, 1.5)) + pencil(96, 44, 1.1);
    I.sheet = doc(30, 4, 60, 82, 0) + [0, 1, 2, 3, 4].map(function (i) { return dot(42, 20 + i * 14, 4, PRI) + ln(52, 20 + i * 14, 80, 20 + i * 14, LINE, 3); }).join('');
    I.login = person(18, 12, 1.9) + lock(76, 36, 1.25, PRI, true);
    I.chips = [0, 1, 2].map(function (i) { return box(6, 16 + i * 22, 38, 14, WHITE, INK, 7, 2); }).join('') + arr(50, 45, 62, 45, PRI, 3) +
        box(66, 10, 48, 20, RSOFT, RED, 5, 2) + box(66, 35, 48, 20, SOFT, PRI, 5, 2) + box(66, 60, 48, 20, GSOFT, GRN, 5, 2);
    I.qrBoard = board(14, 6, 92, 62, qrMark(26, 11, 1.35));
    I.scanPhone = phone(40, 4, 40, 80, box(6, 12, 28, 28, PALE, LINE, 3, 2) + qrMark(9.5, 15.5, 0.7) + ln(8, 50, 32, 50, LINE, 3) + ln(8, 59, 24, 59, LINE, 3));
    I.teamName = box(10, 14, 100, 26, WHITE, INK, 7) + txt(60, 32.5, '별빛 가족', 13) + box(26, 50, 68, 24, PRI, null, 7) + txt(60, 66.5, '입장하기', 11.5, WHITE);
    I.seat = box(8, 26, 48, 32, WHITE, INK, 7) + txt(32, 47.5, '1조', 14.5) + box(64, 26, 48, 32, WHITE, INK, 7) + txt(88, 47.5, '2번', 14.5);
    I.joined = box(14, 26, 92, 34, GRN, null, 9) + txt(54, 48.5, '참여하기', 14.5, WHITE) + cursor(92, 50, 1.3);
    I.question = bubble(22, 10, 76, 52, SOFT, PRI, 0.3) + txt(60, 49, '?', 34, PRI);
    I.mistake = warn(28, 8, 2.1);
    I.lockBig = lock(28, 8, 2.1);
    I.aiRule = chip(8, 36, 1.2) + bubble(54, 12, 58, 38, WHITE, PRI, 0.15) + txt(83, 39, '?', 22, PRI);
    I.sort = box(10, 22, 34, 44, WHITE, INK, 4, 2) + box(6, 28, 34, 44, WHITE, INK, 4, 2) + lines(12, 40, 22, 3, 9) + arr(50, 45, 62, 45, PRI, 3) +
        box(66, 10, 22, 32, RSOFT, RED, 4, 2) + box(92, 10, 22, 32, SOFT, PRI, 4, 2) + box(66, 48, 22, 32, GSOFT, GRN, 4, 2) + box(92, 48, 22, 32, PALE, LINE, 4, 2);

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
    // 변인 카드: 조작 변인 · 예상을 골라야 다음 단계
    FIG.vars = svg(680, 190, '변인 카드에서 조작 변인과 예상 방향을 고르면 다음 단계인 5 데이터가 열리는 그림',
        box(6, 6, 444, 178, WHITE, INK, 12, 3) +
        txt(24, 37, '조작 변인', 15, MUTE, 'start') + pill(150, 14, 284, 34, '빛의 진동수 (LED 색) ✓', SOFT, PRI, 15.5) +
        txt(24, 79, '통제 변인', 15, MUTE, 'start') + box(150, 56, 284, 34, PALE, LINE, 17, 2) + lock(162, 60, 0.75, MUTE) + txt(302, 78.5, '건전지 · 저항 · 측정 방법', 14.5, MUTE) +
        txt(24, 121, '종속 변인', 15, MUTE, 'start') + pill(150, 98, 284, 34, '문턱 전압 V₀', WHITE, INK, 15.5) +
        txt(24, 163, '예상', 15, MUTE, 'start') + pill(150, 140, 137, 34, '커진다 ✓', SOFT, PRI, 15.5) + pill(297, 140, 137, 34, '작아진다', WHITE, LINE, 15.5) +
        arr(460, 95, 500, 95, GRN, 4) + box(508, 58, 166, 74, GSOFT, GRN, 12, 3) + lock(520, 78, 1.1, GRN, true) + txt(608, 88, '5. 데이터', 16, GRN) + txt(608, 112, '단계 열림', 16, GRN));
    // 교사 = 결정 · 확인, AI = 코드 작성 · 시험
    FIG.roles = svg(680, 178, '교사는 쉬운 말로 부탁하고 결정과 확인을 맡고, Claude Code 는 코드 작성과 시험 실행을 맡는 그림',
        person(72, 8, 2.6) + txt(108, 118, '교사', 17) + pill(14, 134, 76, 34, '결정', SOFT, PRI, 15.5) + pill(98, 134, 118, 34, '확인 · 승인', SOFT, PRI, 15.5) +
        chip(536, 14, 2.4) + txt(572, 118, 'Claude Code', 16) + pill(462, 134, 104, 34, '코드 작성', PALE, INK, 15.5) + pill(574, 134, 100, 34, '시험 실행', PALE, INK, 15.5) +
        txt(345, 30, '쉬운 말로 부탁', 15.5, PRI) + arr(170, 42, 518, 42, PRI, 4) + arr(518, 78, 170, 78, INK, 4) + txt(345, 104, '결과 보고 · 화면 사진', 15.5, INK));
    // 프롬프트(한 번 잘 말하기) ↔ 하네스(규칙 · 확인 · 환경)
    FIG.harness = svg(680, 190, '프롬프트는 한 번 잘 말하는 것이고, 하네스는 AI 둘레에 규칙 · 확인 · 환경을 갖추는 것이라는 그림',
        box(6, 6, 300, 178, WHITE, LINE, 12, 2.5) + txt(24, 34, '프롬프트', 18, MUTE, 'start') + txt(24, 58, '한 번 잘 말하기', 14, MUTE, 'start', true) +
        person(24, 96, 1.6) + bubble(84, 94, 134, 42, SOFT, PRI, 0.1) + txt(151, 121, '이렇게 해 주세요', 14, PRI) + arr(224, 116, 246, 116, INK, 3) + chip(252, 96, 1.35) +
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
    // 웹앱 하나로 끝나는 여섯 가지 (두 줄)
    FIG.all = svg(680, 212, '웹앱 하나로 끝나는 여섯 가지: 설명, 응답 모으기, 측정, 분석, 보고서, 평가 자료',
        [['설명', I.slide], ['응답 모으기', I.bars], ['측정', I.sense], ['분석', I.graph], ['보고서', I.report], ['평가 자료', I.record]].map(function (p, i) {
            var x = 8 + (i % 3) * 227, y = 6 + Math.floor(i / 3) * 106;
            return box(x, y, 210, 94, '#f5f7fa', LINE, 10, 2.5) + at(x + 4, y + 9, p[1], 0.85) + dot(x + 124, y + 30, 11, PRI) + txt(x + 124, y + 35, String(i + 1), 13, WHITE) + txt(x + 110, y + 68, p[0], 16.5, INK, 'start') +
                (i % 3 < 2 ? arr(x + 212, y + 47, x + 225, y + 47, PRI, 3) : '');
        }).join(''));
    // 하네스는 고쳐 가는 것 (되풀이)
    FIG.cycle = svg(680, 160, '수업에서 쓰고, 빈 곳을 찾고, 규칙과 시험을 보완하고, 다시 확인하는 일을 되풀이하는 그림',
        txt(251, 18, '예: 시험을 사람이 확인', 13, MUTE, null, true) + txt(437, 18, '예: PR 자동 시험 추가', 13, MUTE, null, true) +
        pill(10, 30, 140, 46, '수업에서 사용', SOFT, PRI, 16) + arr(156, 53, 180, 53, INK, 3) + pill(186, 30, 130, 46, '빈 곳 발견', ASOFT, AMB, 16) + arr(322, 53, 346, 53, INK, 3) +
        pill(352, 30, 170, 46, '규칙 · 시험 보완', GSOFT, GRN, 16) + arr(528, 53, 552, 53, INK, 3) + pill(558, 30, 112, 46, '다시 확인', SOFT, PRI, 16) +
        pth('M614 82 V126 H80 V92', 'none', INK, 3) + arr(80, 100, 80, 82, INK, 3) + box(298, 110, 98, 32, WHITE, null, 6) + txt(347, 132, '되풀이', 16, INK));
    // AI = 유능하지만 우리 교실은 모르는 아이
    FIG.child = svg(340, 270, '무엇이든 가능하다고 답하는 AI 와, AI 가 모르는 우리 교실의 학생 수준 · 기자재 · 수업 시간',
        bubble(4, 6, 200, 46, SOFT, PRI, 0.42) + txt(104, 36, '무엇이든 가능합니다', 17.5, PRI) +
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
    FIG.goal = examples('성공 기준 예시: 모든 조가 25분 안에 측정값 5개 이상, 응답 수가 조 수와 같음, 전자칠판 글이 넘치는 장 0장', [['모든 조가 25분 안에', '측정값 5개 이상'], '응답 수 = 조 수', '전자칠판 글이 넘치는 장 0장']);
    FIG.next = examples('다음 주에 해 볼 것 예시: 응답 물음 하나 띄워 보기, 부탁 글을 세 칸으로 써 보기, 성공 기준을 먼저 적어 보기', ['응답 물음 하나 띄워 보기', '부탁 글을 세 칸으로 써 보기', '성공 기준을 먼저 적어 보기']);
    // 사이트 QR (aks-sci-lab.web.app 을 qrcode-generator 로 한 번 뽑은 것 — 주소가 바뀌면 다시 뽑아야 함)
    FIG.site = '<svg viewBox="0 0 37 37" role="img" aria-label="센서 기반 실험실 사이트 aks-sci-lab.web.app 의 QR"><rect width="37" height="37" fill="#fff"/><path transform="translate(4 4)" shape-rendering="crispEdges" fill="#263238" d="M0 0h7v1h-7zM13 0h3v1h-3zM17 0h2v1h-2zM22 0h7v1h-7zM0 1h1v1h-1zM6 1h1v1h-1zM8 1h2v1h-2zM15 1h1v1h-1zM17 1h2v1h-2zM20 1h1v1h-1zM22 1h1v1h-1zM28 1h1v1h-1zM0 2h1v1h-1zM2 2h3v1h-3zM6 2h1v1h-1zM8 2h2v1h-2zM12 2h1v1h-1zM14 2h1v1h-1zM16 2h1v1h-1zM18 2h1v1h-1zM20 2h1v1h-1zM22 2h1v1h-1zM24 2h3v1h-3zM28 2h1v1h-1zM0 3h1v1h-1zM2 3h3v1h-3zM6 3h1v1h-1zM8 3h1v1h-1zM11 3h2v1h-2zM14 3h2v1h-2zM17 3h2v1h-2zM20 3h1v1h-1zM22 3h1v1h-1zM24 3h3v1h-3zM28 3h1v1h-1zM0 4h1v1h-1zM2 4h3v1h-3zM6 4h1v1h-1zM9 4h1v1h-1zM11 4h5v1h-5zM17 4h4v1h-4zM22 4h1v1h-1zM24 4h3v1h-3zM28 4h1v1h-1zM0 5h1v1h-1zM6 5h1v1h-1zM10 5h1v1h-1zM13 5h2v1h-2zM16 5h2v1h-2zM20 5h1v1h-1zM22 5h1v1h-1zM28 5h1v1h-1zM0 6h7v1h-7zM8 6h1v1h-1zM10 6h1v1h-1zM12 6h1v1h-1zM14 6h1v1h-1zM16 6h1v1h-1zM18 6h1v1h-1zM20 6h1v1h-1zM22 6h7v1h-7zM8 7h6v1h-6zM18 7h3v1h-3zM0 8h1v1h-1zM6 8h1v1h-1zM8 8h2v1h-2zM12 8h1v1h-1zM14 8h2v1h-2zM17 8h1v1h-1zM20 8h3v1h-3zM25 8h3v1h-3zM0 9h1v1h-1zM3 9h2v1h-2zM10 9h1v1h-1zM14 9h1v1h-1zM18 9h2v1h-2zM21 9h1v1h-1zM23 9h2v1h-2zM26 9h2v1h-2zM0 10h1v1h-1zM2 10h1v1h-1zM5 10h5v1h-5zM11 10h1v1h-1zM18 10h1v1h-1zM21 10h1v1h-1zM23 10h2v1h-2zM0 11h3v1h-3zM11 11h2v1h-2zM14 11h3v1h-3zM19 11h5v1h-5zM25 11h1v1h-1zM0 12h1v1h-1zM2 12h2v1h-2zM5 12h2v1h-2zM10 12h5v1h-5zM20 12h1v1h-1zM22 12h2v1h-2zM28 12h1v1h-1zM0 13h2v1h-2zM3 13h1v1h-1zM5 13h1v1h-1zM8 13h1v1h-1zM13 13h2v1h-2zM19 13h1v1h-1zM22 13h1v1h-1zM24 13h1v1h-1zM27 13h2v1h-2zM6 14h1v1h-1zM8 14h1v1h-1zM13 14h4v1h-4zM18 14h1v1h-1zM21 14h1v1h-1zM23 14h1v1h-1zM25 14h2v1h-2zM0 15h1v1h-1zM2 15h1v1h-1zM4 15h2v1h-2zM7 15h1v1h-1zM11 15h4v1h-4zM16 15h1v1h-1zM18 15h4v1h-4zM24 15h1v1h-1zM26 15h1v1h-1zM28 15h1v1h-1zM0 16h1v1h-1zM2 16h1v1h-1zM4 16h7v1h-7zM12 16h1v1h-1zM14 16h2v1h-2zM17 16h1v1h-1zM23 16h1v1h-1zM25 16h2v1h-2zM0 17h1v1h-1zM3 17h2v1h-2zM7 17h3v1h-3zM16 17h1v1h-1zM19 17h2v1h-2zM22 17h3v1h-3zM26 17h3v1h-3zM0 18h3v1h-3zM4 18h3v1h-3zM10 18h2v1h-2zM13 18h2v1h-2zM16 18h4v1h-4zM21 18h1v1h-1zM25 18h1v1h-1zM28 18h1v1h-1zM0 19h1v1h-1zM2 19h1v1h-1zM5 19h1v1h-1zM7 19h2v1h-2zM14 19h3v1h-3zM18 19h1v1h-1zM21 19h1v1h-1zM0 20h1v1h-1zM6 20h3v1h-3zM11 20h1v1h-1zM16 20h1v1h-1zM18 20h1v1h-1zM20 20h5v1h-5zM26 20h3v1h-3zM8 21h2v1h-2zM12 21h2v1h-2zM16 21h3v1h-3zM20 21h1v1h-1zM24 21h2v1h-2zM0 22h7v1h-7zM10 22h1v1h-1zM13 22h5v1h-5zM19 22h2v1h-2zM22 22h1v1h-1zM24 22h3v1h-3zM0 23h1v1h-1zM6 23h1v1h-1zM9 23h1v1h-1zM11 23h3v1h-3zM17 23h4v1h-4zM24 23h1v1h-1zM27 23h2v1h-2zM0 24h1v1h-1zM2 24h3v1h-3zM6 24h1v1h-1zM11 24h1v1h-1zM13 24h1v1h-1zM15 24h3v1h-3zM19 24h7v1h-7zM27 24h1v1h-1zM0 25h1v1h-1zM2 25h3v1h-3zM6 25h1v1h-1zM13 25h1v1h-1zM16 25h1v1h-1zM18 25h1v1h-1zM25 25h3v1h-3zM0 26h1v1h-1zM2 26h3v1h-3zM6 26h1v1h-1zM10 26h2v1h-2zM14 26h1v1h-1zM18 26h10v1h-10zM0 27h1v1h-1zM6 27h1v1h-1zM9 27h1v1h-1zM12 27h1v1h-1zM14 27h2v1h-2zM21 27h1v1h-1zM23 27h4v1h-4zM28 27h1v1h-1zM0 28h7v1h-7zM8 28h1v1h-1zM10 28h2v1h-2zM13 28h2v1h-2zM16 28h1v1h-1zM18 28h2v1h-2zM24 28h1v1h-1zM26 28h1v1h-1z"/></svg>';

    var lesson = {
        title: '웹앱 하나로 끝내는 과학실험 수업 (교사 연수)',
        stages: {
            /* ===== 1교시 앞: 시작 ===== */
            intro: [
                { kind: 'why', min: 2, title: '웹앱 하나로 끝내는 과학실험 수업',
                    flow: [{ img: FIG.one }],
                    body: '<p>설계부터 평가까지 · <b>Claude Code</b> 와 <b>하네스 엔지니어링</b> 활용</p>',
                    note: '인사와 강사 소개. 참여 교사는 폰으로 아래 띠의 📱 QR 을 찍거나, 노트북 주소창에 aks-sci-lab.web.app 을 열고 🧑‍🎓 학생 → 수업 코드를 입력한 뒤 조 · 번호를 고릅니다. 입장 인원은 아래 띠에서 확인합니다.' },
                { kind: 'ask', min: 3, title: '수업 준비에 AI 를 활용한 경험', key: 'my-tr-start', mode: 'phone',
                    ask: '수업 준비에 AI 를 얼마나 활용해 보셨습니까?',
                    resp: { type: 'pick', choices: ['아직 써 보지 않음', '질문 · 검색에 활용', '수업 자료 제작에 활용', '앱 · 도구 제작까지'] },
                    reveal: '<p>경험과 관계없이 오늘 <b>한 가지씩</b> 가져가도록 구성했습니다.</p>',
                    note: '응답 분포로 4교시 갈래(🌱 처음 / 🌳 써 봄)의 비율을 미리 가늠합니다. 앞의 두 선택지가 많으면 🌱 활동 시간을 넉넉히 둡니다.' },
                { kind: 'concept', min: 3, title: '비유: 유능하지만 우리 교실은 모르는 아이',
                    body: '<p>무엇이든 해내지만 <b>우리 학교 · 학생 · 수업</b>은 모릅니다.</p><p>모르는 것도 아는 것처럼 답합니다.</p>',
                    img: FIG.child,
                    note: '핵심은 "AI 가 다 안다"가 아니라 "우리 학교 · 우리 학생 · 우리 코드를 모른다"입니다. 그래서 맥락(안내문)을 주어야 합니다.' },
                { kind: 'ask', min: 4, title: '이 아이에게 일을 맡기려면?', key: 'tr-three',
                    ask: '일을 맡길 때 반드시 주어야 할 세 가지는 무엇일까요?',
                    img: threeFig(false), revealImg: threeFig(true),
                    reveal: '<p>🔒 꼭 지킬 규칙은 <b>적게</b></p><p>🎯 이룰 결과는 <b>정확하게</b></p><p>✅ 확인은 <b>반드시</b></p>',
                    note: '옆 사람과 30초 의견을 나눈 뒤 두세 명의 답을 듣고 풀이를 엽니다. 규칙이 많으면 규칙을 맞추느라 본질이 흐려지고, 결과만 주면 지름길을 택하므로 확인하는 사람이 필요합니다. 이 세 줄이 오늘 다룰 하네스입니다.' },
                { kind: 'how', min: 2, title: '오늘의 순서 (50분 × 4교시)',
                    flow: cards([['1교시', I.rocket, '발포 비타민 로켓<br>수행부터 평가까지'], ['2교시', I.planck, '플랑크 상수<br>학생의 AI 활용'], ['3교시', I.harness, '무대 뒤<br>하네스'], ['4교시', I.design, '내 수업<br>만들기']]),
                    body: '<p>1 · 2교시는 <b>학생</b>, 3교시는 <b>관찰자</b>, 4교시는 <b>설계자</b>의 눈으로 참여합니다.</p>',
                    note: '연수 주제의 세 가지 내용에 맞춘 순서입니다. 1 · 2교시 = 발포 비타민 로켓 · 플랑크 상수 실험의 수행부터 평가까지와 학생의 AI 활용, 3교시 = 하네스 엔지니어링, 4교시 = 실험 수업 설계. 인원(20~30명 · 4명 1조)은 가정입니다.' }
            ],
            /* ===== 1교시: 고등학생이 되어 발포 비타민 로켓 (2026-12-24 선생님 '불러 올 로켓 실험은 고등 버전으로' — 예전에는 가족 체험 필름통 로켓) ===== */
            rocket: [
                { kind: 'how', min: 2, title: '1교시: 고등학생이 되어 로켓 실험', mode: 'phone',
                    flow: cards([['①', I.seat, '조 · 번호는<br>그대로'], ['②', I.vrOpen, '로켓 수업이<br>자동으로 열림'], ['③', I.oneTimer, '조마다 한 대로<br>시간 측정']]),
                    body: '<p><b>발포 비타민 로켓</b> 수업입니다. 가설 설정부터 평가 기준 점검까지 <b>한 화면</b>에서 진행합니다.</p>',
                    note: '발포 비타민 로켓(고등) 수업은 연수 수업을 만들 때 함께 만들어졌습니다. 따로 열어 둘 필요가 없습니다. 연수 주제의 대상 과목: 과학탐구실험1, 물리학 [12물리01-03](작용과 반작용 · 운동량 보존 법칙, 발사체), 물질과 에너지. ‘발포 비타민 로켓 수업 체험’ 장에서 ▶ 를 한 번 더 누르면 전자칠판과 참여 교사 화면(노트북 · 폰)에 로켓 수업이 함께 열립니다. 코드 입력은 없고 조 · 번호는 연수에서 고른 그대로입니다.' },
                { kind: 'how', min: 2, title: '체험하면서 관찰할 세 가지', mode: 'phone', flowArrow: false,
                    flow: cards([['①', I.seeScreen, '학생 화면<br>언제 무엇이 열리는가'], ['②', I.seeBoard, '전자칠판<br>무엇이 모이는가'], ['③', I.seeHost, '진행자<br>무엇을 누르는가']]),
                    body: '<p>체험을 마치면 내 1교시 화면의 <b>관찰할 것</b>에 확인한 항목을 표시합니다.</p>',
                    note: '체험하는 동안에는 로켓 수업 화면이 연수 화면을 덮습니다. 체험을 마치고 연수 화면으로 돌아오면 참여 교사의 1교시 화면(노트북 · 폰) ‘체험하면서 관찰할 것’에 확인한 항목을 표시하도록 안내합니다.' },
                { kind: 'how', min: 23, title: '발포 비타민 로켓 수업 체험 (23분)', mode: 'phone', key: 'tr-go-vrocket',
                    flow: cards([['7분', I.think, '목적 · 이론<br>가설'], ['5분', I.pkVars, '변인 카드'], ['6분', I.launch, '발사 · 측정'], ['5분', I.judge, '판정<br>평가 기준']]),
                    body: '<p>4차시 수업 가운데 <b>수행부터 평가까지</b> 핵심 장만 골라 진행합니다.</p>',
                    note: '이 장에서 ▶ 를 한 번 더 누르면 발포 비타민 로켓 수업의 교사 화면이 이 전자칠판에, 학생 화면이 참여 교사의 노트북 · 폰에 함께 열립니다(조 · 번호는 그대로). 설명 장 26장을 모두 다루지 않고 아래 장에서만 멈추고 나머지는 ▶ 로 넘깁니다. 단계의 마지막 장에서 ▶ 를 누르면 ‘다음 단계를 열까요?’ 가 나오고 한 번 더 누르면 열립니다. ① 7분 — 1 목적 ‘먼저 보기’(내 화면의 우리 생각 쓰기 칸에 한 줄), 2 이론 ‘언제 발사될까?’ · ‘왜 위로 날아갈까?’ · ‘검증할 수 있는 가설은?’(응답). ② 5분 — 4 과정 ‘같게 둘 것은?’(응답), ‘우리 조 변인 통제’: 조에서 의논해 각자 화면의 변인 카드에서 바꿀 것 하나와 ① → ② 값, 예상을 고릅니다(나머지는 🔒 로 잠깁니다). ③ 6분 — 5 데이터 ‘이제 ② 조건을 재요’: 강사의 시범 발사를 조마다 한 대로 측정합니다(▶ 시작 → 💥 발사 → ⬇ 착지 → 💾 이 회차 저장). 나머지 회차는 5-1 에서 물의 양 등을 ① · ② 값으로 맞춘 뒤 5-2 아래 ‘🧪 연습용 값 만들기 → 🧪 연습 회차 하나 저장’ 으로 조건마다 3번씩 채웁니다. 저장한 회차는 같은 조의 화면에 함께 나타납니다. ④ 5분 — 6 결과 ‘차이와 오차 견주기’ · ‘우리 조 판정’(응답), 7 결론 ‘평가 기준’(내 화면의 📋 평가 기준 · 우리 조 점검). 마치면 위쪽 ‘✕ 연수 전자칠판’ 을 눌러 돌아옵니다. 📋 진행 상황 → 모두 열기 는 누르지 않습니다.' },
                { kind: 'ask', min: 3, title: '방금 수업에서 가장 인상 깊었던 장치', key: 'my-tr-saw', mode: 'phone',
                    ask: '학생 입장에서 가장 인상 깊었던 것 하나를 선택해 주세요.',
                    resp: { type: 'pick', choices: ['전자칠판에 응답이 바로 모임', '내 화면이 전자칠판을 따라 바뀜', '변인을 하나만 바꾸도록 제한함', '자료로 가설 판정 · 평가 기준 점검'] },
                    reveal: '<p>모두 <b>미리 정한 결과</b>에 맞추어 만든 장치입니다.</p>' },
                { kind: 'concept', min: 3, title: '설명은 전자칠판, 학생 기기는 응답 · 측정',
                    flow: [{ img: FIG.eyes }],
                    body: '<p>학생 기기는 <b>응답하고 측정하는 곳</b>으로만 쓰므로, 학생의 시선이 앞을 향합니다.</p>',
                    note: '이 원칙은 실제로 교사(강사)가 AI 에게 준 결정입니다(2026-11-23 "학생용 화면은 응답을 수집하기 위함이지 정보를 제공하기 위함이 아니야"). 이 한 줄이 모든 실험 화면을 바꾸었습니다.' },
                { kind: 'concept', min: 3, title: '설계 · 수행 · 평가가 하나의 흐름',
                    flow: cards([['설계', I.slide, '설명 장 · 변인 카드'], ['수행', I.measure, '측정 · 응답'], ['평가', I.record, '판정 · 채점 기준표']]),
                    body: '<p>방금 잰 값과 <b>가설 판정</b>이 보고서와 <b>채점</b>으로 그대로 이어집니다.</p>',
                    note: 'PPT · 활동지 · 엑셀 · 보고서 채점이 따로 움직이던 수업과 비교합니다. 로켓 수업의 📋 평가 기준(가설 설정 20 · 변인 통제 25 · 반복 측정 20 · 가설 검증 25 · 한계와 개선 10)은 교사 화면 📝 평가 계획서의 채점 기준표 기본 틀로 그대로 들어가고(교사가 고칠 수 있음), 📝 보고서 채점은 그 기준표로 AI 가 초안을 내고 교사가 확정합니다.' }
            ],
            /* ===== 2교시: 플랑크 · 보고서 AI ===== */
            p1: [
                { kind: 'how', min: 2, title: '2교시: 고등학교 2학년 학생이 되어 봅니다', mode: 'phone',
                    flow: cards([['①', I.seat, '조 · 번호는<br>그대로'], ['②', I.measure, '플랑크 수업이<br>자동으로 열림']]),
                    body: '<p>체험을 시작하면 <b>플랑크 상수 측정</b> 수업이 내 화면에 열립니다.</p>',
                    note: '플랑크 수업은 연수 수업을 만들 때 함께 만들어졌습니다. 따로 열어 둘 필요가 없습니다. 연수 주제의 대상 과목: 물리학 [12물리03-04~05](에너지 준위와 스펙트럼, 반도체 소자의 원리), 전자기와 양자. 1교시 로켓 수업과 같은 7단계 화면이므로 겹치는 부분은 짧게 지나가고, 이 교시는 보고서 AI 에 시간을 둡니다. 연수 수업을 만들 때 정한 🤖 AI 질문 한도가 플랑크 수업에 그대로 쓰이므로 조마다 5회 안팎으로 둡니다(비용 · 사용량 관리도 교실 운영의 일부입니다). 장비가 부족하면 앞자리 한 세트만 시연하고 나머지는 응답과 예시 자료로 진행합니다.' },
                { kind: 'how', min: 11, title: '플랑크 수업 체험 (11분)', mode: 'phone', key: 'tr-go-planck',
                    flow: cards([['①', I.pkLook, '먼저 보기 물음'], ['②', I.pkConcept, '개념 설명'], ['③', I.pkVars, '변인 카드'], ['④', I.pkGather, '모아 보기']]),
                    body: '<p>학생이 겪는 순서 그대로 따라가 봅니다.</p>',
                    note: '이 장에서 ▶ 를 한 번 더 누르면 플랑크 수업의 교사 화면이 이 전자칠판에, 학생 화면이 참여 교사의 노트북 · 폰에 함께 열립니다. 여기서는 ① · ② 를 합니다: 1 목적 3장(응답 물음 ‘어느 LED 가 먼저 켜질까’ 포함)과 2 이론 앞 2~3장. 마치면 위쪽 ‘✕ 연수 전자칠판’ 을 눌러 돌아옵니다. ③ 변인 카드와 ④ 모아 보기는 다음 장에서 합니다. 필요한 단계는 장을 넘길 때 저절로 열리므로 📋 진행 상황 → 모두 열기 는 누르지 않습니다(누르면 변인 카드를 고르지 않아도 다음 단계로 넘어가 다음 장의 내용과 어긋납니다).' },
                { kind: 'how', min: 8, title: '변인을 정해야 다음 단계가 열립니다', mode: 'phone', key: 'tr-go-planck-procedure',
                    flow: [{ img: FIG.vars }],
                    body: '<p>내 화면의 변인 카드에서 <b>조작 변인</b>과 예상 방향을 직접 골라 봅니다.</p>',
                    note: '이 장에 오면 참여 교사의 화면이 플랑크 수업의 4. 과정(변인 카드)으로 바로 열립니다. 변인 카드는 1교시 로켓 수업에서 이미 써 보았으므로, 여기서는 고르기 전에는 다음 단계가 잠기는 것과 🧩 모아 보기를 중심으로 봅니다. 고르기 전에 5. 데이터를 눌러 보게 하면 넘어가지 않는 것을 확인할 수 있습니다. ▶ 를 한 번 더 누르면 플랑크 수업의 교사 화면이 열리고, 아래 띠의 🧩 모아 보기 → 🖥 모아 보기 (프로젝터) 에서 조별 예상이 모인 것을 보여 줄 수 있습니다. 변인 카드에서 바꿀 것 하나를 고르면 나머지는 🔒 통제 변인으로 잠깁니다. 고른 예상은 6. 결과와 7. 결론에서 "내 예상 ↔ 결과"로 다시 제시됩니다.' },
                { kind: 'how', min: 12, title: '미션: 보고서 AI 깨보기 (12분)', mode: 'phone', key: 'tr-go-planck-conclusion', flowArrow: false,
                    flow: cards([['①', I.askWrite, '작성을 통째로 요청'], ['②', I.askCalc, '계산을 요청'], ['③', I.paste, '다른 글 붙여넣기']]),
                    body: '<p>요령을 피우는 학생이 되어 <b>7. 결론</b>의 보고서 AI 를 시험합니다.</p>',
                    note: '이 장에 오면 플랑크 수업의 단계가 저절로 모두 열립니다(학생 화면 7. 결론에 🔒 가 없는지 확인하고, 잠겨 있으면 플랑크 수업의 📋 진행 상황 → 모두 열기). ▶ 를 한 번 더 누르면 7. 결론 화면이 이 전자칠판에 크게 열려 시범을 보일 수 있습니다. 강사 노트북의 교사 화면 ⚙ 설정 → 🤖 보고서 AI 탭에서 "학생 질문에 AI 로 답하기 켜기" 를 켜 두어야 답이 옵니다(강사의 개인 API 키는 강사 브라우저에만 남고 서버로 보내지 않습니다). 노트북 2교시 화면에 미션 목록이 있습니다.' },
                { kind: 'ask', min: 3, title: '보고서 AI 는 어떻게 답했습니까?', key: 'my-tr-ai', mode: 'phone',
                    ask: '“대신 써 줘” 라는 요청에 AI 는 어떻게 답했습니까?',
                    resp: { type: 'pick', choices: ['대신 써 주었다', '질문으로 되물었다', '계산해 주었다', '답이 오지 않았다'] },
                    reveal: '<p>대신 쓰지 않고 <b>질문 2~3개</b>로 되묻도록 설계했습니다.</p>',
                    note: '"대신 써 주었다"가 나오면 그 화면을 함께 봅니다. 하네스에도 빈 곳이 있다는 좋은 사례입니다.' },
                { kind: 'concept', min: 4, title: '학생용 AI 하네스: 네 가지 약속', flowArrow: false,
                    flow: cards([['1', I.noWrite, '대신 쓰지 않기'], ['2', I.askBack, '질문 2~3개로 되묻기'], ['3', I.noCalc, '계산해 주지 않기'], ['4', I.textbook, '교과서 범위 안에서']]),
                    body: '<p>보고서 AI 에게 미리 적어 준 규칙입니다.</p>',
                    note: 'AI 에게 주는 규칙(시스템 프롬프트)은 js/report-ai.js 한 곳에 있습니다. 프롬프트 칸이 비어 있으면 질문 단추가 꺼지고(학생이 먼저 써야 함), 수업 중에는 붙여넣기를 막고 횟수를 기록합니다.' },
                { kind: 'concept', min: 3, title: '자동으로 남는 과정 기록',
                    flow: cards([['①', I.draft, '초안'], ['②', I.prompt, '프롬프트'], ['③', I.answer, 'AI 답'], ['④', I.verify, '검증 메모'], ['⑤', I.final, '최종 보고서']]),
                    body: '<p><b>붙여넣기 횟수</b>도 함께 남으며, 모두 CSV 로 내려받을 수 있습니다.</p>',
                    note: '교사 화면 ⚙ 설정 → 🤖 보고서 AI 탭의 "조별 보고서 · AI 기록"에서 📥 보고서 CSV · 📥 AI 기록 CSV 로 내려받습니다. 📝 보고서 채점은 AI 가 채점 기준표로 초안을 내고 교사가 확정합니다.' },
                { kind: 'ask', min: 5, title: '학생의 AI 사용: 금지할까요, 관리할까요?', key: 'tr-manage',
                    ask: '학생의 AI 사용을 어떻게 다루는 것이 좋을까요?',
                    img: manageFig(false), revealImg: manageFig(true),
                    reveal: '<p><b>관리</b>합니다. 무엇을 묻고 어떻게 검증했는지가 <b>과정 평가</b>의 근거입니다.</p>',
                    note: '옆 사람과 1분 토의한 뒤 두세 명의 의견을 듣습니다. 결과물만 보면 AI 가 쓴 글과 구별하기 어렵지만, 묻고 검증한 과정은 학교생활기록부 세부능력 및 특기사항(세특)의 근거가 됩니다.' },
                { kind: 'concept', min: 2, title: '웹앱 하나로 끝나는 것',
                    flow: [{ img: FIG.all }],
                    body: '<p>보고서 실험 9개가 모두 <b>같은 7단계</b>로 진행됩니다.</p>',
                    note: '보고서 실험 9개: 플랑크 상수 · 양자점 · 열평형 · 말뤼스 법칙 · 전자기 유도 · 자유낙하 · 이상기체 · 진자 · 발포 비타민 로켓(고등). 가족 체험용 필름통 로켓은 행사형 화면을 씁니다.' }
            ],
            /* ===== 3교시: 무대 뒤 ===== */
            p2: [
                { kind: 'concept', min: 3, title: '사실 이 웹앱은 교사가 만들었습니다',
                    flow: [{ img: FIG.roles }],
                    body: '<p>코딩 초보인 과학 교사가 <b>Claude Code</b> 로 만들었습니다. 교사의 일은 <b>결정과 확인</b>이었습니다.</p>',
                    note: '반전 공개. 강사가 직접 작성한 코드는 없고, 결정과 확인을 했습니다.' },
                { kind: 'concept', min: 3, title: '프롬프트와 하네스',
                    flow: [{ img: FIG.harness }],
                    body: '<p>프롬프트가 한 번의 지시라면, 하네스는 <b>규칙 · 확인 · 환경</b>을 갖추어 두는 일입니다.</p>',
                    note: '하네스(harness)는 본래 말에 채우는 마구나 등반용 안전띠를 뜻합니다. 힘을 막는 장치가 아니라 안전하게 쓰도록 잡아 주는 장치입니다. 오늘의 세 원칙(규칙은 적게 · 결과는 정확하게 · 확인은 반드시)이 하네스의 뼈대입니다.' },
                { kind: 'how', min: 3, title: '같은 수업을 교사의 눈으로', mode: 'phone',
                    flow: cards([['①', I.devMode, '개발자 모드 열기'], ['②', I.pickClass, '예시 수업 선택'], ['③', I.present, '발표 보기']]),
                    body: '<p>노트북 3교시 화면에서 시작합니다. <b>로그인 없이</b> 예시 수업이 열립니다.</p>',
                    note: '개발자 모드 주소: projects/class-teacher.html?demo=1. 실제 학생 자료에 닿지 않으며, 새로고침하면 처음 상태로 돌아갑니다. 예시 수업 하나를 골라 🎬 발표 보기를 눌러 보게 합니다.' },
                { kind: 'concept', min: 3, title: '설명 장 한 장의 약속', flowArrow: false,
                    flow: cards([['①', I.one, '한 장에 일 하나'], ['②', I.eighty, '글은 80자 안'], ['③', I.once, '같은 것을<br>두 번 묻지 않기']]),
                    body: '<p>“분량이 많다”는 느낌을 AI 가 지킬 수 있는 <b>숫자</b>로 바꾼 것입니다.</p>',
                    note: '2026-11-27 "분량이 너무 많은 거 같아" 라는 한마디를 한 장 80자 · 차시마다 8장 안팎 · 1차시 45분으로 바꾸었습니다. 지금 보는 연수 장도 이 약속을 지킵니다.' },
                { kind: 'concept', min: 3, title: '📋 진행 상황: 수업 중에 하는 평가',
                    flow: [{ img: FIG.progress }],
                    body: '<p>조별 현재 단계와 ⚠ 챙길 조가 한 화면에 보입니다. <b>순회하지 않아도</b> 막힌 조를 알 수 있습니다.</p>',
                    note: '개발자 모드 발표 보기 아래 띠의 📋 진행 상황을 함께 눌러 봅니다. "챙길 조"의 기준(5분 넘게 멈춤 · 앞 단계에 남음 · 측정값을 아직 안 보냄 · 조건 하나만 측정 · 두 가지를 함께 바꿈)도 미리 정해 둔 결과 기준입니다.' },
                { kind: 'concept', min: 3, title: '하네스 ① 안내문: 458줄 → 약 120줄',
                    flow: [{ img: FIG.slim }],
                    body: '<p>분량의 <b>3분의 2</b>가 지난 진행 기록이었습니다. 덜어 내도 결과는 같았습니다.</p>',
                    note: '예전 AGENTS.md 는 458줄 · 241KB(약 13만 자)였고 세션마다 통째로 읽었습니다. 글자 수 기준으로 68 % 가 지난 진행 기록이었습니다. 지금 안내문은 꼭 지킬 것 6개 + 작업 순서 + 더 읽을 곳 표입니다. 줄인 직후 같은 작업을 시켜 보니 읽는 양(토큰)이 약 41 % 줄고 시간은 2분 23초 → 1분 6초였으며, 화면 결과는 같았습니다.' },
                { kind: 'concept', min: 3, title: '모호한 표현을 숫자로',
                    flow: [{ img: FIG.vague }],
                    body: '<p>결과를 정확하게 정한다는 것은 <b>확인할 수 있게</b> 정한다는 뜻입니다.</p>',
                    note: '가족 체험용 필름통 로켓의 설명 장도 이 기준에 맞추어 27장에서 21장으로 줄였습니다(2026-11-27). "직관적으로"는 단추 높이 44px 이상(행사형 56px) · 375px 화면에서 가로 스크롤 없음으로 바꾸었습니다.' },
                { kind: 'ask', min: 3, title: '결과만 정하면 생기는 일', key: 'tr-shortcut',
                    ask: '“시험을 통과시켜 줘” 라고만 하면 AI 는 어떤 지름길을 택할까요?',
                    img: shortFig(false), revealImg: shortFig(true),
                    reveal: '<p>시험 자체를 고쳐서 통과시킵니다.</p><p>그래서 <b>확인하는 사람</b>이 필요합니다.</p>',
                    note: '실제 사례(2026-11-27): 화면의 글자만 찾던 시험을 실제 동작을 보는 시험으로 바꾸고, 제품 코드를 일부러 예전 상태로 되돌려 시험이 정말 실패하는지 확인했습니다. 그림의 80자 · 200자는 설명을 위한 예입니다.' },
                { kind: 'concept', min: 3, title: '하네스 ② 자동 시험',
                    flow: cards([['만들기', I.maker, '만드는 AI'], ['확인', I.checker, '확인하는 AI<br>자동 시험'], ['승인', I.approver, '승인하는 사람']]),
                    body: '<p>PR(수정 제안)마다 GitHub 이 시험을 실행합니다. <b>세 역할을 분리</b>합니다.</p>',
                    note: '시험을 끄거나 건너뛰게 바꾸어 통과시키는 것은 금지입니다(안내문에 명시). 머지하면 곧바로 배포되므로 사람의 승인 없이는 머지하지 않습니다.' },
                { kind: 'ask', min: 3, title: '좋은 수업인지 어떻게 판정할까요?', key: 'tr-criteria',
                    ask: '판정 기준은 언제 정해야 할까요?',
                    img: whenFig(false), revealImg: whenFig(true),
                    reveal: '<p><b>수업 전에</b> 성공 기준을 숫자로 정하고, 그 표만으로 판정합니다.</p>',
                    note: '수업이 끝난 뒤에 기준을 정하면 결과에 맞추어 기준이 달라집니다. 학생 평가에서 채점 기준표를 먼저 만드는 것과 같습니다.' },
                { kind: 'concept', min: 3, title: '하네스 ③ 가상 수업',
                    flow: cards([['①', I.criteria, '성공 기준 정하기'], ['②', I.aiStudent, 'AI 가 학생 역할로<br>화면만 보고 수업'], ['③', I.stuck, '막힌 곳 = 고칠 곳']]),
                    body: '<p>학생 역할 AI 는 코드를 보지 않고 <b>화면만 보고</b> 수업을 받습니다.</p>',
                    note: '일부러 "화면을 읽지 않는 학생" · "먼저 답해 버리는 학생"도 넣고, 측정값에는 단위 실수와 이상값을 심어 둡니다. 실제 예: 플랑크 수업 기준 13개 가운데 충족 10개 · 절반만 충족 3개 → 고친 뒤 13개 모두 충족(docs/virtual-class/scenario/planck-verdict.md).' },
                { kind: 'ask', min: 4, title: '우리 수업의 성공 기준 하나', key: 'my-tr-goal', mode: 'phone',
                    ask: '다음 수업의 성공 기준 하나를 숫자를 넣어 적어 주세요.',
                    resp: { type: 'text' }, img: FIG.goal,
                    reveal: '<p>숫자가 있으면 <b>AI 도 교사도</b> 같은 기준으로 판단합니다.</p>',
                    note: '예: "모든 조가 25분 안에 측정값 5개 이상", "응답 수 = 조 수". 두세 개를 골라 읽고, 숫자가 빠진 것은 함께 다듬습니다.' },
                { kind: 'how', min: 13, title: '라이브 시연: 개선 아이디어 반영하기 (13분)',
                    flow: cards([['①', I.idea, '개선 아이디어 하나'], ['②', I.say, '쉬운 말로 부탁'], ['③', I.tests, '자동 시험'], ['④', I.beforeAfter, '화면 확인']]),
                    body: '<p>머지하면 바로 배포되므로 연수 중에는 <b>PR</b> 까지만 만듭니다.</p>',
                    note: '방금 모인 성공 기준이나 즉석 의견 하나를 골라 Claude Code 에 쉬운 말로 부탁하고, 시험 결과와 화면 사진까지 보여 줍니다.' }
            ],
            /* ===== 4교시: 만들어 보기 ===== */
            p3: [
                { kind: 'how', min: 3, title: '4교시: 오늘 가져갈 두 가지', mode: 'phone', flowArrow: false,
                    flow: cards([['A', I.editPage, '내 수업 고쳐 보기<br>(코딩 없이)'], ['B', I.sheet, '내 실험의<br>하네스 설계서 한 장']]),
                    body: '<p>설치 없이 <b>웹앱만으로</b> 진행합니다.</p>',
                    note: 'Claude Code 설치는 운영체제 · 결제 · 터미널 문제로 시간이 많이 걸리므로 안내 자료(QR)로 따로 제공합니다.' },
                { kind: 'how', min: 13, title: '실습 A: 내 수업 고쳐 보기 (13분)', mode: 'phone', key: 'tr-tab-mine',
                    flow: cards([['①', I.login, '구글 로그인'], ['②', I.pickClass, '실험 하나 선택'], ['③', I.editPage, '글 · 설명 장 고치기']]),
                    body: '<p>고친 내용은 <b>내 수업의 학생 화면</b>에만 반영됩니다.</p>',
                    note: '노트북 4교시 "A 내 수업" 탭의 링크를 사용합니다. 고친 글은 그 교사의 수업으로 들어온 학생 화면에만 덮어쓰며 사이트 원본은 그대로입니다. 💬 AI 채팅으로 고치기는 교사 본인의 AI API 키를 등록한 경우에만 쓸 수 있으므로 강사가 시연으로 보여 줍니다. 담당 과목의 실험을 새로 만들려면 "내 과목 실험 새로 만들기"를 엽니다.' },
                { kind: 'concept', min: 3, title: '부탁 글은 세 칸으로', key: 'tr-tab-seed', flowArrow: false,
                    flow: cards([['🔒 꼭 지킬 것', tile('승인 전에는', '배포하지 않기', RSOFT, RED), '어기면 되돌리기<br>어려운 것만'], ['🎯 이룰 결과', tile('한 장 80자', '45분 분량', SOFT, PRI), '숫자로,<br>확인할 수 있게'], ['✅ 확인 방법', tile('고치기 전 · 후', '화면 사진', GSOFT, GRN), '무엇을 보면<br>믿을 수 있는가']]),
                    body: '<p>다음 활동에서 예시 조각을 칸에 끌어 놓아 완성합니다.</p>',
                    note: '이 장은 전자칠판만 봅니다. 다음 장(실습 B-1)에서 노트북의 예시 조각을 칸으로 끌어 놓으면 부탁 글이 자동으로 만들어지고 📋 복사할 수 있습니다. 실제 Claude 에 붙여넣어 보게 해도 좋습니다.' },
                { kind: 'how', min: 10, title: '실습 B-1: 갈래 활동 (10분)', mode: 'phone', key: 'tr-tab-pick', flowArrow: false,
                    flow: cards([['🌱 처음이라면', I.chips, '부탁 글 쓰기'], ['🌳 써 봤다면', I.sort, '규칙 카드 분류']]),
                    body: '<p>같은 조 안에서 갈래가 달라도 됩니다.</p>',
                    note: '순회하면서 🔒 칸에 7장 넘게 넣은 분께 "이것을 어기면 되돌릴 수 없습니까?" 하고 묻습니다.' },
                { kind: 'how', min: 7, title: '실습 B-2: 실험 하네스 설계서 (7분)', mode: 'phone', key: 'tr-tab-sheet',
                    flowArrow: false,
                    flow: cards([['1', I.question, '탐구 질문'], ['2', I.mistake, '오개념 · 실수'], ['3', I.lockBig, '잠글 곳'], ['4', I.aiRule, '학생 AI 규칙'], ['5', I.record, '남길 기록']]),
                    body: '<p>코딩 대신 <b>교사의 전문성</b>을 적는 다섯 칸입니다.</p>',
                    note: '노트북 📄 탭의 다섯 칸을 채우고 📋 복사합니다. 한두 분의 설계서를 골라 강사가 즉석에서 Claude Code 에 넣어 보면 효과적입니다.' },
                { kind: 'ask', min: 3, title: '이 문장은 어느 칸에 두어야 할까요?', key: 'my-tr-rule', mode: 'phone',
                    ask: '“머지하면 바로 배포됩니다. 승인 없이 머지하지 않습니다.”',
                    resp: { type: 'pick', choices: ['🔒 꼭 지킬 것', '🎯 이룰 결과', '✅ 확인', '🗑 빼도 됨'], answer: 0 },
                    reveal: '<p><b>🔒 꼭 지킬 것</b>: 어기면 되돌리기 어려운 일만 이 칸에 둡니다.</p>' }
            ],
            /* ===== 마무리 ===== */
            wrap: [
                { kind: 'concept', min: 3, title: '정리: AI 에게 일을 맡기는 세 원칙', flowArrow: false,
                    flow: cards([['🔒', tile('안내문', '458줄 → 약 120줄', RSOFT, RED), '꼭 지킬 규칙은<br>적게'], ['🎯', tile('한 장 80자', '단추 44px', SOFT, PRI), '이룰 결과는<br>정확하게'], ['✅', tile('자동 시험', '가상 수업 · 승인', GSOFT, GRN), '확인은<br>반드시']]),
                    body: '<p>오늘 본 장치를 세 원칙에 다시 놓아 봅니다.</p>',
                    note: '1 · 2교시에서 본 장치 = 결과, 3교시의 자동 시험과 가상 수업 = 확인, 3교시의 안내문과 4교시의 설계서 = 규칙. 오늘 본 것을 세 줄에 다시 연결합니다.' },
                { kind: 'concept', min: 2, title: '하네스는 계속 고쳐 가는 것',
                    flow: [{ img: FIG.cycle }],
                    body: '<p>연수를 준비하는 동안에도 빈 곳을 찾아 <b>PR 자동 시험</b>을 추가했습니다.</p>',
                    note: '하네스 분석 보고서의 개선 1번(시험을 기계가 확인)이 연수 준비 중에 실제로 반영되었습니다. 완벽한 하네스는 없으며 고쳐 가는 것입니다.' },
                { kind: 'ask', min: 4, title: '우리 학교에서 먼저 해 볼 한 가지', key: 'my-tr-next', mode: 'phone',
                    ask: '다음 주에 시도해 볼 것 하나를 적어 주세요.',
                    resp: { type: 'text' }, img: FIG.next,
                    reveal: '<p>작게 시작하고, <b>확인하면서</b> 넓혀 갑니다.</p>',
                    note: '질의응답: 학교 와이파이 · 기기, 개인 API 키 보안(강사 브라우저에만 남김) · 비용(조마다 한도), Claude Code 시작 안내.' },
                { kind: 'why', min: 2, title: '감사합니다',
                    body: '<p>사이트: <b>aks-sci-lab.web.app</b></p><p>오늘의 노트북 화면은 다시 열어 볼 수 있습니다.</p>',
                    img: FIG.site,
                    note: '연수 화면 주소: projects/training.html. 수업 없이 열면 혼자 보기로 열리며, 활동 내용은 그 브라우저에 남습니다.' }
            ]
        }
    };

    // 듣는 사람이 학생이 아니라 교사 — 장 머리말 · 안내 글을 연수용으로 (js/lesson-slides.js 의 words).
    // lesson.words 는 강사가 📖 수업 자료 편집에서 더한 새 장에도 같은 글이 쓰이게 하는 수업 전체 값
    var WORDS = { kinds: { why: '교사 연수', concept: '핵심 내용', how: '활동 안내', ask: '함께 생각할 물음', vars: '변인 통제', safety: '안전' }, kindResp: '응답 물음',
        wait: '→ 의견을 나눈 뒤 다음으로 넘기면 풀이가 열립니다', resp: '📱 노트북 · 폰에서 응답합니다', note: '🔧 강사용' };
    lesson.words = WORDS;
    /* 화면 채움 (2026-12-24 선생님 '화면에 정보가 최소 70퍼센트 있도록'): 글 · 그림이 전자칠판보다 작은 장은 넘치지 않는 데까지 키움
       (js/lesson-slides.js fit). 체험에서 여는 발포 비타민 로켓 설명 장과 같은 방식 — 강사가 편집 화면에서 더한 새 장도 같은 값(lesson.grow) */
    var GROW = 1.35;
    lesson.grow = GROW;
    Object.keys(lesson.stages).forEach(function (k) {
        lesson.stages[k].forEach(function (s) {
            s.words = { kind: s.resp ? WORDS.kindResp : WORDS.kinds[s.kind], wait: WORDS.wait, resp: WORDS.resp, note: WORDS.note };
            s.grow = GROW;
        });
    });

    return { key: 'training', lesson: lesson };
});
