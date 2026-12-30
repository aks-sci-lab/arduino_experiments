/* 🎬 발표 보기 설명 화면 — 발포 비타민 로켓 (고등학교 · 가설 검증 · 변인 통제, 7단계 · 가설연역)
   형식은 js/lesson-slides.js 맨 위. 개념 문장은 projects/vitamin-rocket.html 2. 이론과 같은 말.
   분량 기준(2026-11-27): 한 장에 일 하나 · 전자칠판 글 80자 안('🔧 선생님용' 빼고) · 차시마다 8장 안팎 · 같은 것을 두 번 묻지 않기.
   (2026-12-24 선생님 요청 '고등학교 버전도 화면에 정보가 최소 70퍼센트 있도록 · 수업에 맞는 문체인지 점검' —
    26장 모두에 그림(옆 그림 · 그림 카드 줄 · 큰 그림)이나 고를 답, 글 · 그림은 화면에 맞게 키움(grow),
    말은 고등학생에게 맞게: '펑' → 발사, '반응 빠르기' → 반응 속도, '겉넓이' → 표면적.
    연수 주제의 성취기준 물리학 [12물리01-03](작용 반작용 · 운동량 보존, 발사체)에 맞춰 '왜 위로 날아갈까' 한 장을 더함. 기록 docs/history/2026-12-24-training-vrocket.md)

   차시 시간표 (1차시 ≈ 45분, 실험 3차시 + 보고서 1차시)
     1차시 — 1 목적 · 2 이론               (설명 9장 ≈ 32분 + '나의 생각'·가설 쓰기 10분)
     2차시 — 3 준비물 · 4 과정 · ① 측정     (설명 7장 ≈ 22분 + 변인 카드·① 조건 3번 20분)
     3차시 — 5 데이터 · 6 결과              (설명 6장 ≈ 18분 + ② 조건 3번 15분 + 판정 10분)
     4차시 — 7 결론 · 보고서 쓰기           (설명 4장 ≈ 11분 + 보고서 30분)
   평가 중점: 가설 검증 · 변인 통제 (기준은 js/vitamin-rocket-math.js RUBRIC, 학생 화면 7. 결론 📋)

   key 가 'my-vr-…' 인 장 = 📱 학생이 답하는 물음(resp). 띄우면 학생 태블릿·노트북에 답 칸, 전자칠판에 수·막대(정답 ✅ 는 풀이 뒤).
   그 밖의 key = 학생 화면의 답(data-lesson-answer) 또는 말하는 자리(data-lesson-at)와 짝 — 풀이를 열면 학생 화면에서도 열림(같은 단계에 둠).

   그림: 아래 '그림 조각'(네모 · 글 · 화살표 · 필름통 · 그래프)을 모아 그림. 답이 보이는 그림은 revealImg(풀이를 연 뒤에만).
   그림 속 보기 숫자는 js/vitamin-rocket-math.js 의 판정(차이 > 오차(↕ 범위 가운데 큰 값))과 맞춤 — tests/vitamin-rocket-lesson.test.cjs 가 다시 계산해 봄. */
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
        RED = '#c62828', RSOFT = '#ffebee', LINE = '#b0bec5', PALE = '#eceff1', WHITE = '#fff', MUTE = '#546e7a', WATER = '#90caf9', LID = '#78909c', TAB = '#ffb74d', CLAY = '#a1887f';
    var r1 = function (n) { return Math.round(n * 10) / 10; };
    // 방울 자리를 고르게 흩는 수 (0~1, 늘 같은 값)
    function frac(n) { var v = Math.sin(n) * 43758.5453; return v - Math.floor(v); }
    function svg(w, h, label, inner) { return '<svg viewBox="0 0 ' + w + ' ' + h + '" role="img" aria-label="' + label + '">' + inner + '</svg>'; }
    function at(x, y, inner, s) { return '<g transform="translate(' + x + ' ' + y + ')' + (s ? ' scale(' + s + ')' : '') + '">' + inner + '</g>'; }
    function box(x, y, w, h, fill, stroke, rx, sw) { return '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="' + (rx == null ? 4 : rx) + '" fill="' + (fill || 'none') + '"' + (stroke ? ' stroke="' + stroke + '" stroke-width="' + (sw || 2.5) + '"' : '') + '/>'; }
    // 글: thin = 보통 굵기(작은 설명 줄), 기본은 굵게
    function txt(x, y, s, size, fill, anchor, thin) { return '<text x="' + x + '" y="' + y + '" font-size="' + (size || 13) + '" fill="' + (fill || INK) + '" text-anchor="' + (anchor || 'middle') + '"' + (thin ? '' : ' font-weight="700"') + '>' + s + '</text>'; }
    function ln(x1, y1, x2, y2, c, sw, dash) { return '<line x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '" stroke="' + (c || INK) + '" stroke-width="' + (sw || 2.5) + '" stroke-linecap="round"' + (dash ? ' stroke-dasharray="' + dash + '"' : '') + '/>'; }
    function dot(x, y, r, fill, stroke, sw) { return '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + (fill || 'none') + '"' + (stroke ? ' stroke="' + stroke + '" stroke-width="' + (sw || 2.5) + '"' : '') + '/>'; }
    function pth(d, fill, stroke, sw, dash) { return '<path d="' + d + '" fill="' + (fill || 'none') + '"' + (stroke ? ' stroke="' + stroke + '" stroke-width="' + (sw || 2.5) + '" stroke-linecap="round" stroke-linejoin="round"' : '') + (dash ? ' stroke-dasharray="' + dash + '"' : '') + '/>'; }
    function arr(x1, y1, x2, y2, c, sw) {
        var a = Math.atan2(y2 - y1, x2 - x1), h = 9, k = c || INK;
        return ln(x1, y1, r1(x2 - Math.cos(a) * 4), r1(y2 - Math.sin(a) * 4), k, sw || 2.5) +
            '<path d="M' + x2 + ' ' + y2 + 'L' + r1(x2 - h * Math.cos(a - 0.5)) + ' ' + r1(y2 - h * Math.sin(a - 0.5)) + 'L' + r1(x2 - h * Math.cos(a + 0.5)) + ' ' + r1(y2 - h * Math.sin(a + 0.5)) + 'Z" fill="' + k + '"/>';
    }
    // 둥근 딱지(바탕 연한 색) · 단추(바탕 진한 색, 흰 글)
    function pill(x, y, w, h, s, fill, c, size) { return box(x, y, w, h, fill || SOFT, c || PRI, h / 2, 2) + txt(x + w / 2, r1(y + h / 2 + (size || 13) * 0.36), s, size || 13, c || PRI); }
    function btn(x, y, w, h, s, fill, size) { return box(x, y, w, h, fill || PRI, null, 8) + txt(x + w / 2, r1(y + h / 2 + (size || 13) * 0.36), s, size || 13, WHITE); }
    // 작은 표시: 확인 · 주의 · 자물쇠 · 초시계 · 사람 (모두 30 × 30 안팎, s 로 크기)
    function tick(x, y, s, c) { return at(x, y, dot(15, 15, 15, c || GRN) + pth('M7.5 15.5 L13 21 L23 9.5', 'none', WHITE, 4), s); }
    function warn(x, y, s) { return at(x, y, pth('M15 2 L29 27 H1 Z', ASOFT, AMB, 3) + ln(15, 11, 15, 18, AMB, 3) + dot(15, 22.5, 1.8, AMB), s); }
    function lock(x, y, s, c) { var k = c || INK; return at(x, y, pth('M8 14 V9 a7 7 0 0 1 14 0 V14', 'none', k, 3.2) + box(3, 14, 24, 17, k, null, 4) + dot(15, 22.5, 2.8, WHITE), s); }
    function watch(x, y, s) { return at(x, y, box(12, 0, 6, 5, INK, null, 1) + dot(15, 18, 12.5, WHITE, INK, 3) + ln(15, 18, 15, 10, INK) + ln(15, 18, 21, 21, RED), s); }
    function person(x, y, s, fill) { return at(x, y, pth('M0 33 Q0 19 14 19 Q28 19 28 33 Z', fill || SOFT, INK) + dot(14, 9, 8, fill || SOFT, INK), s); }
    function doc(x, y, w, h, n) { var s = pth('M0 0 H' + (w - 12) + ' L' + w + ' 12 V' + h + ' H0 Z', WHITE, INK) + pth('M' + (w - 12) + ' 0 V12 H' + w, 'none', INK, 2), i; for (i = 0; i < n; i++) s += ln(9, 22 + i * r1((h - 36) / Math.max(1, n - 1)), i === n - 1 ? r1(w * 0.55) : w - 9, 22 + i * r1((h - 36) / Math.max(1, n - 1)), LINE, 3); return at(x, y, s); }
    /* 필름통 로켓: 뚜껑을 아래로 세운 모습 (x, y = 몸체 왼쪽 위). f = 물이 찬 비율(0~1)
       o = { w, h, tab: 비타민 조각, gas: 기체 방울 수(물 위 빈 공간까지 골고루), clay: 위에 붙인 점토 } */
    function can(x, y, f, o) {
        o = o || {};
        var w = o.w || 56, h = o.h || 96, wh = Math.round((h - 8) * f), s = box(0, 0, w, h, WHITE, INK, Math.min(8, w / 5), 3), i;
        if (wh > 0) s += box(3, h - 4 - wh, w - 6, wh, WATER, null, 3);
        if (o.tab) s += box(r1(w / 2 - w * 0.17), h - 13, r1(w * 0.34), 8, TAB, AMB, 3, 1.5);
        for (i = 0; i < (o.gas || 0); i++) s += dot(r1(w * (0.2 + 0.6 * frac(i * 12.9898 + 4.1))), r1(h - 22 - (h - 36) * frac(i * 78.233 + 1.7)), i % 3 ? 2.8 : 3.8, WHITE, LID, 1.5);
        if (o.clay) s += box(r1(w * 0.18), -13, r1(w * 0.64), 15, CLAY, INK, 7, 2.5);
        return at(x, y, s + box(-5, h - 4, w + 10, 11, LID, null, 3));
    }
    // 그래프 축: 원점 (x0, y0), 가로축 끝 x1, 세로축 끝 y1(위). 이름은 축 끝에
    function axes(x0, y0, x1, y1, xl, yl) { return arr(x0, y0, x1, y0, INK, 2.5) + arr(x0, y0, x0, y1, INK, 2.5) + txt(x1, y0 - 9, xl, 13, MUTE, 'end') + txt(x0 - 8, y1 - 9, yl, 13, MUTE, 'start'); }
    /* 반복 측정 한 줄: 값마다 점 ●, 평균은 세로 줄, ↕ 범위는 주황 띠(학생 화면 6-3 그래프의 주황 막대와 같은 뜻). sx = 값 → 가로 자리 */
    function stat(v) { var lo = Math.min.apply(null, v), hi = Math.max.apply(null, v); return { lo: lo, hi: hi, range: r1(hi - lo), mean: r1(v.reduce(function (a, b) { return a + b; }, 0) / v.length) }; }
    function dotRow(sx, y, vals, c, o) {
        o = o || {};
        var t = stat(vals), s = '';
        if (o.range) s += box(r1(sx(t.lo) - 8), y - 12, r1(sx(t.hi) - sx(t.lo) + 16), 24, ASOFT, AMB, 12, 1.8);
        if (o.dots !== false) vals.forEach(function (v) { s += dot(sx(v), y, 5.5, c); });
        if (o.mean) s += ln(sx(t.mean), y - 19, sx(t.mean), y + 19, c, 3.5);
        return s;
    }
    function numAxis(sx, y, ticks, x0, x1) { var s = ln(x0, y, x1, y, INK, 2.5); ticks.forEach(function (v) { s += ln(sx(v), y - 4, sx(v), y + 5, INK, 2) + txt(sx(v), y + 22, v, 13, MUTE); }); return s; }
    // 그림 카드 줄(flow): [번호, 그림 조각(w × h 안에 그림), 글] …
    function cards(list, w, h) { return list.map(function (x) { return { n: x[0], img: '<svg viewBox="0 0 ' + w + ' ' + h + '">' + x[1] + '</svg>', t: x[2] }; }); }

    /* ===================== 보기 숫자 (그림 · 글 · 시험이 함께 씀) ===================== */
    // 최고 높이 h (m) — 첫 물음 '어느 쪽이 더 높이 올라갈까?'에 맞춤(2026-12-29 선생님). 차이 = 두 평균의 차, 오차 = ↕ 범위 가운데 큰 값
    var EX = {
        base: [2.1, 2.4, 2.7],       // ① 물 5 mL: 평균 2.4, ↕ 0.6
        close: [2.4, 2.6, 2.8],      // ② 평균 2.6, ↕ 0.4 → 차이 0.2 < 오차 0.6: 판단 보류
        clear: [3.3, 3.5, 3.7],      // ② 평균 3.5, ↕ 0.4 → 차이 1.1 > 오차 0.6: 바꾼 것 때문
        opposite: [1.2, 1.4, 1.6]    // ② 평균 1.4, ↕ 0.4 → 차이 1.0 > 오차 0.6, 방향이 가설과 반대: 기각
    };

    /* ===================== 옆 그림 (260 × 320) ===================== */
    var FIG = {};
    // 1 목적 · 먼저 보기: 물만 다른 두 로켓
    FIG.two = svg(260, 320, '뚜껑을 아래로 세운 필름통 로켓 두 개. 발포 비타민 1알은 같고 물만 5 mL 와 15 mL 로 다름. 몇 m 올라갈지는 물음표',
        box(0, 289, 260, 31, PALE, null, 0) + pill(28, 6, 204, 30, '발포 비타민 1알 · 같은 통', SOFT, PRI, 13.5) +
        arr(52, 122, 52, 48, AMB, 5) + txt(88, 94, '? m', 22, AMB) + arr(164, 122, 164, 48, AMB, 5) + txt(200, 94, '? m', 22, AMB) +
        txt(74, 144, '물 5 mL', 16, PRI) + txt(186, 144, '물 15 mL', 16, PRI) +
        can(38, 154, 5 / 35, { w: 72, h: 128, tab: 1, gas: 5 }) + can(150, 154, 15 / 35, { w: 72, h: 128, tab: 1, gas: 5 }) + txt(130, 312, '뚜껑을 아래로 세움', 13, MUTE));
    // 1 목적 · 오늘 알아낼 것: 네 걸음 (풀이 전에는 물음, 풀이 뒤에는 이름)
    function planFig(done) {
        var q = ['무엇을 확인할까?', '어떻게 공정하게 견줄까?', '몇 번 잴까?', '무엇으로 판정할까?'],
            a = [['가설', '바꿀 것 · 잴 것 · 방향'], ['변인 통제', '하나만 바꾸기'], ['반복 측정', '조건마다 3번 이상'], ['판정', '차이 > 오차 ?']], s = '', i, y;
        for (i = 0; i < 4; i++) {
            y = 6 + i * 79;
            s += box(6, y, 248, 62, done ? GSOFT : SOFT, done ? GRN : PRI, 12, 2.5) + dot(36, y + 31, 18, done ? GRN : PRI) + txt(36, y + 38, i + 1, 20, WHITE) +
                (done ? txt(66, y + 27, a[i][0], 18, GRN, 'start') + txt(66, y + 50, a[i][1], 14, INK, 'start') : txt(66, y + 37, q[i], 15.5, INK, 'start'));
            if (i < 3) s += arr(130, y + 64, 130, y + 78, MUTE, 3);
        }
        return svg(260, 320, done ? '가설 → 변인 통제 → 반복 측정 → 판정, 네 걸음' : '짐작을 확인하는 네 걸음의 물음: 무엇을 확인할까, 어떻게 공정하게 견줄까, 몇 번 잴까, 무엇으로 판정할까', s);
    }
    // 2 이론 · 기체: 마른 알과 물에 넣은 알 (풀이 뒤에는 화학 반응식과 압력)
    function gasFig(done) {
        var s = '';
        if (!done) {
            s += txt(130, 22, '마른 알 — 변화 없음', 14, MUTE) + box(98, 40, 64, 22, TAB, AMB, 11, 2.5) +
                txt(48, 50, 'NaHCO₃', 14, PRI) + txt(48, 70, '탄산수소', 12.5, INK) + txt(48, 86, '나트륨', 12.5, INK) + ln(84, 50, 96, 50, LINE, 2.5) +
                txt(212, 50, 'C₆H₈O₇', 14, PRI) + txt(212, 70, '시트르산', 12.5, INK) + ln(164, 50, 176, 50, LINE, 2.5) +
                ln(10, 102, 250, 102, LINE, 2, '4 5') + txt(130, 126, '물에 넣고 뚜껑을 닫으면', 14, INK) +
                can(76, 140, 0.34, { w: 76, h: 150, tab: 1 }) + txt(196, 226, '?', 44, AMB) + dot(100, 212, 4, WHITE, LID, 1.5) + dot(118, 196, 5, WHITE, LID, 1.5) + dot(132, 216, 3.5, WHITE, LID, 1.5) +
                box(0, 301, 260, 19, PALE, null, 0);
        } else {
            s += box(6, 6, 248, 68, SOFT, null, 10) + txt(130, 32, '3NaHCO₃ + C₆H₈O₇', 15.5, PRI) + txt(130, 60, '→ Na₃C₆H₅O₇ + 3H₂O + 3CO₂↑', 15.5, PRI) +
                can(76, 92, 0.3, { w: 76, h: 156, tab: 1, gas: 14 }) + box(94, 104, 40, 24, WHITE, null, 6) + txt(114, 122, 'CO₂', 16, PRI) +
                arr(98, 160, 82, 160, RED, 3.5) + arr(130, 160, 146, 160, RED, 3.5) + arr(114, 206, 114, 228, RED, 3.5) +
                txt(36, 152, '기체가', 13.5, RED) + txt(36, 172, '쌓여', 13.5, RED) + txt(208, 152, '벽과 뚜껑을', 13.5, RED) + txt(208, 172, '밀어냄', 13.5, RED) +
                box(0, 259, 260, 12, PALE, null, 0) + pill(28, 284, 204, 30, 'CO₂ 가 쌓일수록 압력 ↑', RSOFT, RED, 13.5);
        }
        return svg(260, 320, done ? '화학 반응식 3NaHCO₃ + C₆H₈O₇ → Na₃C₆H₅O₇ + 3H₂O + 3CO₂. 닫힌 통에 이산화 탄소가 쌓여 압력이 커진다' : '마른 발포 비타민에는 탄산수소 나트륨과 시트르산이 들어 있고 변화가 없음. 물에 넣고 뚜껑을 닫으면 어떻게 될지는 물음표', s);
    }
    // 2 이론 · 반응 속도: 생긴 기체의 양 – 시간 그래프
    function rateFig(done) {
        var fast = 'M34 250 C 48 150, 78 110, 240 104', s = axes(34, 250, 252, 40, '시간', '생긴 기체의 양') +
            pth('M34 250 C 96 150, 150 112, 240 108', 'none', PRI, 4) + txt(166, 152, '처음', 14, PRI, 'start');
        if (!done) s += pth(fast, 'none', AMB, 4, '9 7') + txt(84, 92, '더 빠르게 ?', 15, AMB, 'start');
        else s += pth(fast, 'none', AMB, 4) + txt(250, 94, '온도 ↑ · 표면적 ↑', 13, AMB, 'end') + pth('M34 250 C 48 104, 84 62, 240 56', 'none', GRN, 4) + txt(250, 46, '비타민 양 ↑', 13, GRN, 'end');
        return svg(260, 320, done ? '온도를 높이거나 표면적을 넓히면 그래프가 더 가파르고, 비타민 양을 늘리면 더 가파르고 더 높이 올라간다' : '생긴 기체의 양과 시간 그래프. 처음 곡선보다 더 가파른 곡선을 만들 방법은 물음표',
            s + box(6, 276, 248, 38, SOFT, null, 10) + txt(130, 300, '기울기가 클수록 반응 속도가 큼', 13.5, PRI));
    }
    // 2 이론 · 압력과 빈 공간 (풀이 전: 두 통의 빈 공간, 풀이 뒤: 압력 – 시간 그래프)
    FIG.space = svg(260, 320, '물 5 mL 통은 빈 공간 30 mL, 물 15 mL 통은 빈 공간 20 mL. 뚜껑이 열리는 문턱 압력은 같다',
        txt(70, 26, '물 5 mL', 16, PRI) + txt(190, 26, '물 15 mL', 16, PRI) +
        can(34, 38, 5 / 35, { w: 72, h: 188, tab: 1 }) + can(154, 38, 15 / 35, { w: 72, h: 188, tab: 1 }) +
        txt(70, 112, '빈 공간', 14, MUTE) + txt(70, 136, '30 mL', 18, INK) + txt(190, 90, '빈 공간', 14, MUTE) + txt(190, 114, '20 mL', 18, INK) +
        box(0, 233, 260, 12, PALE, null, 0) + arr(96, 268, 76, 240, RED, 2.5) + arr(164, 268, 184, 240, RED, 2.5) +
        box(22, 266, 216, 48, RSOFT, RED, 10, 2) + txt(130, 286, '뚜껑이 열리는 압력', 13.5, RED) + txt(130, 305, '(문턱 압력)은 같음', 13.5, RED));
    FIG.press = svg(260, 320, '통 안 압력과 시간 그래프. 뚜껑을 닫을 때 이미 1기압에서 시작함. 물 15 mL(빈 공간 20 mL) 쪽이 더 가파르게 올라 문턱 압력에 먼저 닿아 먼저 발사된다',
        axes(40, 232, 252, 36, '시간', '통 안 압력') + ln(40, 196, 246, 196, MUTE, 1.5, '3 5') + txt(46, 214, '1기압 (닫을 때)', 12, MUTE, 'start') + ln(40, 84, 246, 84, RED, 2.5, '8 6') + txt(246, 74, '문턱 압력', 13.5, RED, 'end') +
        ln(40, 196, 140, 84, AMB, 4) + ln(40, 196, 190, 84, PRI, 4) + ln(140, 84, 140, 232, AMB, 2, '3 5') + ln(190, 84, 190, 232, PRI, 2, '3 5') +
        dot(140, 84, 5.5, AMB) + dot(190, 84, 5.5, PRI) + txt(132, 254, '먼저 발사', 13.5, AMB) + txt(200, 254, '발사', 13.5, PRI) +
        ln(10, 281, 34, 281, AMB, 4.5) + txt(42, 286, '물 15 mL · 빈 공간 20 mL', 13.5, INK, 'start') + ln(10, 305, 34, 305, PRI, 4.5) + txt(42, 310, '물 5 mL · 빈 공간 30 mL', 13.5, INK, 'start'));
    // 2 이론 · 왜 위로 날아갈까: 작용 반작용 · 운동량 보존 (물리학 [12물리01-03] 발사체)
    function pushFig(done) {
        var s = box(0, 206, 260, 10, PALE, null, 0) + box(99, 196, 62, 11, LID, null, 3) + box(104, 36, 52, 104, WHITE, INK, 8, 3) +
            ln(116, 146, 110, 188, WATER, 4.5) + ln(130, 146, 130, 190, WATER, 4.5) + ln(144, 146, 150, 188, WATER, 4.5) + dot(121, 170, 3.4, WHITE, LID, 1.5) + dot(138, 160, 2.8, WHITE, LID, 1.5) +
            txt(52, 74, '기체 · 물', 14, RED) + arr(52, 106, 52, 180, RED, 5) + txt(208, 74, '통', 14, PRI);
        if (!done) s += txt(52, 94, '아래로', 13.5, RED) + txt(208, 96, '?', 22, PRI) + ln(208, 180, 208, 122, PRI, 5, '10 9') + pth('M208 106 L199 124 H217 Z', PRI) +
            box(8, 228, 244, 84, PALE, null, 12) + txt(130, 259, '발사 전: 멈춰 있음', 15, INK) + txt(130, 290, '(운동량의 합 = 0)', 15, INK);
        else s += txt(52, 94, '받는 힘 ↓', 13.5, RED) + txt(208, 94, '받는 힘 ↑', 13.5, PRI) + arr(208, 180, 208, 106, PRI, 5) + txt(130, 24, '크기는 같고 방향은 반대', 14, INK) +
            box(8, 228, 244, 84, SOFT, PRI, 12, 2.5) + txt(130, 252, '운동량의 크기도 같음', 15, PRI) + txt(130, 277, '(질량 × 속도)', 13.5, INK) + txt(130, 301, '통의 질량이 클수록 느리게 출발', 13.5, AMB);
        return svg(260, 320, done ? '기체와 물이 받는 힘과 통이 받는 힘은 크기가 같고 방향이 반대. 운동량의 크기도 같아 통의 질량이 클수록 느리게 출발한다' : '뚜껑이 열리는 순간 기체와 물은 아래로 뿜어짐. 통이 위로 가는 까닭은 물음표. 발사 전에는 멈춰 있어 운동량의 합이 0', s);
    }
    // 2 이론 · 뜬 시간으로 높이
    function flightFig(done) {
        var s = ln(8, 250, 252, 250, INK, 3) + box(52, 241, 40, 9, LID, null, 3) +
            pth('M72 64 Q111 16 150 64', 'none', LINE, 3, '6 6') + arr(72, 234, 72, 66, PRI, 4) + arr(150, 66, 150, 244, AMB, 4) +
            box(99, 24, 24, 32, WHITE, INK, 5, 2.5) + txt(130, 20, '최고점', 13, MUTE, 'start') +
            txt(62, 142, '올라감', 14, PRI, 'end') + txt(62, 168, done ? 't/2' : '? 초', 18, PRI, 'end') + txt(160, 142, '내려옴', 14, AMB, 'start') + txt(160, 168, done ? 't/2' : '? 초', 18, AMB, 'start') +
            ln(232, 40, 232, 250, RED, 2.5) + ln(223, 40, 241, 40, RED, 2.5) + box(212, 130, 40, 32, WHITE, null, 4) + txt(232, 153, done ? 'h' : 'h ?', 19, RED) +
            dot(40, 280, 6, AMB) + ln(48, 280, 212, 280, INK, 2.5) + dot(220, 280, 6, PRI) + txt(130, 272, '뜬 시간 t', 14, INK) + txt(40, 306, '발사', 13.5, INK) + txt(220, 306, '착지', 13.5, INK) +
            (done ? txt(130, 306, '1.4 s → h ≈ 2.4 m', 14, GRN) : '');
        return svg(260, 320, done ? '올라간 시간과 내려온 시간은 각각 뜬 시간의 절반. 뜬 시간 1.4초면 높이 약 2.4 m' : '로켓이 올라갔다 내려오는 길. 올라간 시간, 내려온 시간, 높이 h 는 물음표. 발사부터 착지까지가 뜬 시간 t', s);
    }
    // 반복 측정 그림 (2 이론 '평균이 조금 다르면' · 6 결과 '차이와 오차' · '가설과 반대라면')
    function repeatFig(o) {
        var sx = function (v) { return r1(o.x0 + (v - o.v0) * o.k); }, A = EX.base, B = o.b, a = stat(A), b = stat(B), s = '', diff = r1(Math.abs(b.mean - a.mean)), err = Math.max(a.range, b.range);
        s += txt(130, 22, o.title, 14, INK) + numAxis(sx, 190, o.ticks, 14, 250) + txt(250, 182, 'm', 13, MUTE, 'end') +
            txt(16, 88, '①', 19, PRI) + txt(16, 152, '②', 19, GRN) + ln(30, 82, 246, 82, PALE, 2) + ln(30, 146, 246, 146, PALE, 2) +
            dotRow(sx, 82, A, PRI, { range: o.spread, dots: o.spread, mean: true }) + dotRow(sx, 146, B, GRN, { range: o.spread, dots: o.spread, mean: true }) +
            txt(sx(a.mean), 54, '평균 ' + a.mean.toFixed(1), 13.5, PRI) + txt(sx(b.mean), 118, '평균 ' + b.mean.toFixed(1), 13.5, GRN);
        if (o.spread) s += rangeText(sx, 82, a) + rangeText(sx, 146, b);
        return svg(260, 320, o.label, s + o.foot(diff.toFixed(1), err.toFixed(1)));
    }
    // ↕ 범위 글: 띠 오른쪽에, 자리가 모자라면 왼쪽에
    function rangeText(sx, y, t) { var right = sx(t.hi) + 54 < 258; return txt(r1(right ? sx(t.hi) + 13 : sx(t.lo) - 13), y + 5, '↕ ' + t.range.toFixed(1), 13.5, AMB, right ? 'start' : 'end'); }
    function footBox(fill, c, a, b, ca, cb) { return box(8, 232, 244, 80, fill, c, 12, 2.5) + txt(130, 263, a, 16.5, ca || INK) + txt(130, 294, b, 16.5, cb || c); }
    function spreadFig(done) {
        return repeatFig({ b: EX.close, x0: 40, v0: 2, k: 192, ticks: [2, 2.5, 3], spread: done, title: '최고 높이 h',
            label: done ? '반복해서 잰 값을 모두 그리면 ↕ 범위가 0.6 m, 평균의 차이는 0.2 m. 차이가 오차보다 작아 판단 보류' : '① 평균 2.4 m, ② 평균 2.6 m. 평균만 보면 차이 0.2 m',
            foot: function (d, e) { return done ? footBox(ASOFT, AMB, '차이 ' + d + ' m < 오차 ' + e + ' m', '→ 판단 보류') : footBox(SOFT, PRI, '평균의 차이 ' + d + ' m', '다시 재도 같을까?', INK, PRI); } });
    }
    function diffFig(done) {
        return repeatFig({ b: EX.clear, x0: 48, v0: 2, k: 92, ticks: [2, 2.5, 3, 3.5, 4], spread: true, title: '보기: ① 물 5 mL → ② 물 15 mL',
            label: '보기 자료. ① 평균 2.4 m ↕ 0.6, ② 평균 3.5 m ↕ 0.4. 차이 1.1 m 가 오차 0.6 m 보다 크다',
            foot: function (d, e) { return done ? footBox(GSOFT, GRN, '차이 ' + d + ' m > 오차 ' + e + ' m', '→ 바꾼 것 때문') : footBox(SOFT, PRI, '차이 ' + d + ' m', '오차 ' + e + ' m (↕ 가운데 큰 값)', PRI, AMB); } });
    }
    function oppositeFig(done) {
        return repeatFig({ b: EX.opposite, x0: 24, v0: 1, k: 100, ticks: [1, 1.5, 2, 2.5, 3], spread: true, title: '가설: ② 가 더 높이 올라갈 것이다',
            label: done ? '가설을 기각하고 까닭을 찾아 새 가설을 세운다' : '가설은 ② 가 더 높이 올라갈 것이라고 했지만 결과는 ② 평균 1.4 m 로 ① 평균 2.4 m 보다 낮음. 차이 1.0 m 는 오차 0.6 m 보다 크다',
            foot: function (d, e) {
                return done ? pill(4, 244, 70, 32, '기각', RSOFT, RED, 14) + arr(77, 260, 91, 260, INK, 2.5) + pill(94, 244, 78, 32, '까닭 찾기', ASOFT, AMB, 13.5) + arr(175, 260, 189, 260, INK, 2.5) + pill(192, 244, 64, 32, '새 가설', GSOFT, GRN, 13.5) + txt(130, 304, '자료는 그대로 둠', 14, INK)
                    : footBox(RSOFT, RED, '차이 ' + d + ' m > 오차 ' + e + ' m', '방향은 가설과 반대', INK, RED);
            } });
    }
    // 4 과정 · 두 가지가 함께 바뀌면: 조건 표
    function tableFig(done) {
        var rows = [['물의 양', '5 mL', '15 mL', 1], ['물 온도', '20 °C', '40 °C', 1], ['비타민', '1알', '1알', 0]], s = box(6, 6, 248, 36, SOFT, null, 8) + txt(54, 30, '조건', 14, MUTE) + txt(140, 31, '①', 18, PRI) + txt(216, 31, '②', 18, PRI), i, y;
        for (i = 0; i < 3; i++) {
            y = 44 + i * 42;
            s += (rows[i][3] ? box(180, y + 3, 72, 36, ASOFT, AMB, 8, 2) : '') + txt(54, y + 27, rows[i][0], 14.5, INK) + txt(140, y + 27, rows[i][1], 15.5, INK) + txt(216, y + 27, rows[i][2], 15.5, rows[i][3] ? AMB : INK) + ln(6, y + 42, 254, y + 42, LINE, 1.5);
        }
        s += box(6, 182, 248, 44, PALE, null, 8) + txt(54, 210, '발사까지', 14.5, INK) + txt(140, 210, '10.2 s', 15.5, INK) + txt(216, 210, '4.2 s', 15.5, RED);
        s += done ? box(8, 240, 244, 72, ASOFT, AMB, 12, 2.5) + warn(22, 256, 1.35) + txt(156, 269, '두 가지가 함께 바뀜', 15, AMB) + txt(156, 296, '원인을 가릴 수 없음', 15, INK)
            : pill(8, 244, 116, 34, '물 때문 ?', SOFT, PRI, 14.5) + pill(136, 244, 116, 34, '온도 때문 ?', SOFT, PRI, 14.5) + txt(130, 306, '②에서 바뀐 조건은 두 가지', 13.5, AMB);
        return svg(260, 320, done ? '물의 양과 물 온도가 함께 바뀌어 원인을 가릴 수 없다' : '조건 표. ①은 물 5 mL, 20 °C, 비타민 1알. ②는 물 15 mL, 40 °C, 비타민 1알. 발사 시간은 10.2초에서 4.2초로 짧아졌다', s);
    }
    // 4 과정 · 같게 둘 것: 로켓 둘레의 다섯 자리 (풀이 전에는 물음표)
    function keepFig(done) {
        var L = [[2, 40, '점토 질량', 90, 55, 110, 82], [2, 176, '물 온도', 90, 191, 104, 222], [170, 96, '통 종류', 170, 111, 160, 126], [170, 158, '비타민 양', 170, 173, 142, 240], [170, 216, '조각 크기', 170, 231, 144, 246]],
            s = box(0, 262, 260, 10, PALE, null, 0) + can(100, 96, 0.3, { w: 60, h: 158, tab: 1, clay: 1 });
        L.forEach(function (p) {
            s += ln(p[3], p[4], p[5], p[6], done ? GRN : MUTE, 2) + (done ? box(p[0], p[1], 88, 30, GSOFT, GRN, 8, 2) + lock(p[0] + 5, p[1] + 6, 0.56, GRN) + txt(p[0] + 55, p[1] + 20, p[2], 12.5, GRN)
                : '<rect x="' + p[0] + '" y="' + p[1] + '" width="88" height="30" rx="8" fill="' + WHITE + '" stroke="' + MUTE + '" stroke-width="2" stroke-dasharray="5 4"/>' + txt(p[0] + 44, p[1] + 22, '?', 19, MUTE));
        });
        return svg(260, 320, done ? '같게 둘 것: 점토 질량, 물 온도, 통 종류, 비타민 양, 조각 크기' : '물의 양만 바꾸는 로켓. 같게 둘 것 다섯 자리는 물음표',
            s + pill(14, 282, 232, 32, '바꿀 것: 물의 양 (5 → 15 mL)', SOFT, PRI, 13.5));
    }
    // 4 과정 · 변인 카드(보기): 하나만 고르고 나머지는 잠금
    FIG.card = (function () {
        var names = ['물의 양', '비타민 양', '물 온도', '조각 크기', '점토 질량'], s = box(4, 4, 252, 312, WHITE, LINE, 14, 2.5) + box(4, 4, 252, 42, SOFT, null, 14) + txt(130, 32, '변인 카드 (보기)', 15.5, PRI), i, y;
        for (i = 0; i < 5; i++) {
            y = 56 + i * 51;
            s += box(14, y, 232, 43, i ? PALE : SOFT, i ? null : PRI, 10, 2.5) + txt(28, y + 28, names[i], 15.5, i ? INK : PRI, 'start') +
                (i ? lock(206, y + 7, 0.92, MUTE) + txt(198, y + 27, '같게', 12.5, MUTE, 'end') : pill(118, y + 8, 120, 27, '① 5 → ② 15 mL', WHITE, PRI, 12.5));
        }
        return svg(260, 320, '변인 카드 보기. 바꿀 것은 물의 양 하나(① 5 mL → ② 15 mL), 비타민 양 · 물 온도 · 조각 크기 · 점토 질량은 같게 둔다', s);
    })();
    // 4 과정 · 몇 번 재야 할까: 1번 · 2번 · 3번 이상
    function repFig(done) {
        var rows = [['1번', [2.4]], ['2번', [2.1, 2.7]], ['3번 이상', EX.base]], notes = [['오차를 알 수 없음', RED], ['어느 값에 가까울까?', AMB], ['평균 2.4 m · ↕ 0.6 m', GRN]],
            sx = function (v) { return r1(40 + (v - 1.8) * 150); }, s = '';
        rows.forEach(function (r, i) {
            var y = 6 + i * 105, on = done && i === 2;
            s += box(6, y, 248, 94, on ? GSOFT : WHITE, on ? GRN : LINE, 12, 2.5) + txt(18, y + 27, r[0], 16.5, on ? GRN : INK, 'start') + ln(28, y + 54, 232, y + 54, LINE, 2.5) +
                dotRow(sx, y + 54, r[1], PRI, { range: done && i > 0, mean: on }) + (done ? txt(130, y + 84, notes[i][0], 13.5, notes[i][1]) : '');
        });
        return svg(260, 320, done ? '1번 재면 오차를 알 수 없고, 3번 이상 재면 평균 2.4 m 와 ↕ 범위 0.6 m 를 알 수 있다' : '같은 조건을 1번, 2번, 3번 잰 값을 점으로 나타낸 그림', s);
    }
    // 5 데이터 · 손의 반응 시간
    function reactFig(done) {
        var s = txt(10, 26, '발사까지 약 10 s', 15.5, INK, 'start') + box(10, 38, 240, 36, SOFT, PRI, 6, 2.5) + txt(10, 126, '뜬 시간 약 1.4 s', 15.5, INK, 'start') + box(10, 138, 240, 36, GSOFT, GRN, 6, 2.5);
        if (done) s += box(246, 38, 4, 36, RED, null, 0) + txt(250, 96, '0.15 s 는 약 2 %', 14, RED, 'end') + box(224, 138, 26, 36, RED, null, 4) + txt(250, 196, '0.15 s 는 약 11 %', 14, RED, 'end') +
            box(8, 232, 244, 80, RSOFT, RED, 12, 2.5) + txt(130, 263, 'h 는 t² 에 비례', 16, INK) + txt(130, 294, '→ 높이는 약 20 % 달라짐', 16, RED);
        else s += txt(250, 96, '늦게 누른 시간은 몇 % ?', 13.5, MUTE, 'end') + txt(250, 196, '늦게 누른 시간은 몇 % ?', 13.5, MUTE, 'end') +
            box(8, 232, 244, 80, PALE, null, 12) + txt(130, 263, '눈으로 보고 → 손으로 누름', 15, INK) + txt(130, 294, '그 사이에 걸리는 시간', 15, INK);
        return svg(260, 320, done ? '반응 시간 0.15초는 발사까지 걸린 시간 10초의 약 2 %, 뜬 시간 1.4초의 약 11 %. 높이는 약 20 % 달라진다' : '발사까지 걸린 시간 약 10초와 뜬 시간 약 1.4초를 나타낸 막대. 늦게 누른 시간이 몇 % 인지는 물음표', s);
    }
    // 6 결과 · 판정 갈림길
    FIG.decide = svg(260, 320, '판정 갈림길. 차이가 오차보다 크지 않으면 판단 보류. 크고 예상한 방향이면 지지, 반대 방향이면 기각',
        box(40, 6, 180, 48, SOFT, PRI, 12, 2.5) + txt(130, 37, '차이 > 오차 ?', 17.5, PRI) +
        arr(92, 54, 64, 100, INK, 2.5) + txt(42, 82, '아니요', 13, MUTE) + arr(168, 54, 196, 100, INK, 2.5) + txt(204, 80, '예', 13, MUTE) +
        box(6, 102, 112, 50, ASOFT, AMB, 12, 2.5) + txt(62, 134, '판단 보류', 16.5, AMB) + txt(62, 174, '재는 방법 점검', 13, MUTE) + txt(62, 193, '차이를 크게', 13, MUTE) +
        box(134, 102, 122, 50, SOFT, PRI, 12, 2.5) + txt(195, 133, '예상한 방향 ?', 15, PRI) +
        arr(172, 152, 160, 198, INK, 2.5) + arr(218, 152, 230, 198, INK, 2.5) +
        box(128, 200, 60, 62, GSOFT, GRN, 12, 2.5) + txt(158, 222, '예', 13, MUTE) + txt(158, 250, '지지', 18.5, GRN) +
        box(196, 200, 60, 62, RSOFT, RED, 12, 2.5) + txt(226, 222, '아니요', 13, MUTE) + txt(226, 250, '기각', 18.5, RED) +
        pill(10, 282, 240, 32, '근거는 차이 · 오차 두 숫자', SOFT, PRI, 14));
    // 7 결론 · 오차가 생기는 곳
    FIG.errors = (function () {
        var s = txt(130, 24, '오차가 생기는 곳', 15.5, INK) + ln(40, 62, 220, 62, INK, 2.5), others = ['뚜껑을 닫는 세기', '물 온도가 식음', '통에 남은 물기'];
        [['▶', '시작', 40], ['💥', '발사', 130], ['⬇', '착지', 220]].forEach(function (b) { s += dot(b[2], 62, 16, WHITE, PRI, 3) + txt(b[2], 68, b[0], 15, PRI) + txt(b[2], 100, b[1], 14, INK) + txt(b[2], 120, '±0.1~0.2 s', 12.5, RED); });
        s += txt(130, 148, '누를 때마다 손의 반응 시간', 13.5, MUTE);
        others.forEach(function (t, i) { var y = 164 + i * 50; s += box(8, y, 244, 40, PALE, null, 10) + dot(30, y + 20, 6, AMB) + txt(48, y + 26, t, 15, INK, 'start'); });
        return svg(260, 320, '오차가 생기는 곳. 시작 · 발사 · 착지 단추를 누를 때마다 손의 반응 시간 0.1~0.2초, 뚜껑을 닫는 세기, 물 온도가 식음, 통에 남은 물기', s);
    })();
    // 7 결론 · 평가 기준 (큰 그림 520 × 200). 비중은 js/vitamin-rocket-math.js RUBRIC
    var RUBRIC = [['가설 설정', 20, 0, '바꿀 것 · 잴 것 · 방향과 까닭'], ['변인 통제', 25, 1, '하나만 바꾸고 나머지는 같게'], ['반복 측정', 20, 1, '두 조건을 3번 이상'],
        ['가설 검증 (판정)', 25, 1, '차이와 오차를 숫자로 견줌'], ['한계와 개선', 10, 0, '오차 원인과 줄이는 방법']];
    FIG.rubric = (function () {
        var s = '';
        RUBRIC.forEach(function (r, i) {
            var y = 5 + i * 39, w = r[1] * 4;
            s += box(4, y, 512, 33, i % 2 ? WHITE : PALE, null, 8) + txt(14, y + 23, r[2] ? '🤖' : '', 15, INK, 'start') + txt(40, y + 22, r[0], 14.5, INK, 'start') +
                box(160, y + 7, w, 19, r[2] ? PRI : LID, null, 5) + txt(168 + w, y + 22, r[1] + ' %', 14.5, r[2] ? PRI : MUTE, 'start') + txt(316, y + 22, r[3], 13.5, INK, 'start');
        });
        return svg(520, 200, '평가 기준 다섯 가지와 비중: 가설 설정 20, 변인 통제 25, 반복 측정 20, 가설 검증 25, 한계와 개선 10 퍼센트. 변인 통제 · 반복 측정 · 가설 검증은 화면이 자료로 미리 점검', s);
    })();

    /* ===================== 그림 카드 줄에 쓰는 그림 ===================== */
    var I = {};
    // 안전 (160 × 120)
    I.goggles = box(30, 40, 46, 38, SOFT, INK, 15, 3.5) + box(84, 40, 46, 38, SOFT, INK, 15, 3.5) + ln(76, 56, 84, 56, INK, 3.5) + ln(30, 56, 10, 46, INK, 4.5) + ln(130, 56, 150, 46, INK, 4.5) + ln(40, 52, 50, 47, WHITE, 3.5) + ln(94, 52, 104, 47, WHITE, 3.5);
    I.back = ln(8, 102, 152, 102, INK, 2.5) + can(18, 50, 0.35, { w: 28, h: 46 }) + person(108, 50, 1.5) + arr(80, 84, 56, 84, PRI, 3) + arr(80, 84, 102, 84, PRI, 3) + txt(79, 72, '1 m', 16, PRI);
    I.wait30 = ln(8, 102, 152, 102, INK, 2.5) + can(22, 50, 0.35, { w: 28, h: 46, tab: 1, gas: 3 }) + watch(76, 12, 2.1) + txt(108, 96, '30초', 16, PRI);
    // 준비물 (120 × 110)
    I.cans = ln(6, 94, 114, 94, INK, 2.5) + can(12, 30, 0, { w: 24, h: 56 }) + can(48, 30, 0, { w: 24, h: 56 }) + can(84, 30, 0, { w: 24, h: 56 });
    I.tabs = dot(60, 46, 32, TAB, AMB, 2.5) + ln(44, 46, 76, 46, AMB, 2.5) + txt(60, 102, '1알', 16, INK);
    I.tools = box(10, 26, 50, 16, WHITE, INK, 3, 2.5) + ln(60, 34, 78, 34, INK, 3) + ln(78, 26, 78, 42, INK, 3) + ln(10, 34, 2, 34, INK, 2.5) + ln(22, 26, 22, 33, INK, 1.5) + ln(34, 26, 34, 33, INK, 1.5) + ln(46, 26, 46, 33, INK, 1.5) +
        box(94, 10, 10, 64, WHITE, INK, 5, 2.5) + ln(99, 40, 99, 78, RED, 4) + dot(99, 82, 9, RED, INK, 2.5) + box(14, 64, 46, 26, CLAY, INK, 13, 2.5);
    I.tablet = box(12, 16, 96, 72, WHITE, INK, 9, 4) + watch(24, 30, 1.25) + txt(82, 50, '12.48', 13.5, INK) + box(64, 60, 36, 14, PRI, null, 5);
    // 시간 재는 방법 (160 × 120)
    I.start = ln(8, 100, 152, 100, INK, 2.5) + can(22, 28, 0.35, { w: 40, h: 68, tab: 1, gas: 3 }) + btn(82, 44, 70, 34, '▶ 시작', PRI, 14);
    I.launch = ln(8, 100, 152, 100, INK, 2.5) + box(17, 92, 50, 9, LID, null, 3) + box(22, 6, 40, 58, WHITE, INK, 8, 3) + ln(32, 70, 28, 86, WATER, 4) + ln(42, 70, 42, 88, WATER, 4) + ln(52, 70, 56, 86, WATER, 4) + btn(82, 44, 70, 34, '💥 발사', AMB, 14);
    I.land = ln(8, 100, 152, 100, INK, 2.5) + box(8, 62, 58, 36, WHITE, INK, 8, 3) + btn(82, 26, 70, 30, '⬇ 착지', PRI, 13.5) + arr(117, 58, 117, 68, INK, 2.5) + btn(82, 70, 70, 30, '💾 저장', GRN, 13.5);
    // ① 조건 재기 (160 × 120): 학생 화면 5-1 조건 칸처럼 − 값 +
    I.setup = [[8, '물', '5 mL'], [64, '비타민', '1알']].map(function (r) {
        var y = r[0] + 24;
        return box(4, r[0], 152, 48, WHITE, LINE, 10, 2.5) + txt(13, y + 5, r[1], 14.5, INK, 'start') + dot(75, y, 12, PRI) + ln(69, y, 81, y, WHITE, 3) +
            txt(107.5, y + 5, r[2], 14, PRI) + dot(140, y, 12, PRI) + ln(134, y, 146, y, WHITE, 3) + ln(140, y - 6, 140, y + 6, WHITE, 3);
    }).join('');
    // ② 조건 재기 (160 × 120)
    I.run1 = dot(80, 40, 28, SOFT, PRI, 3.5) + txt(80, 52, '1', 34, PRI) + tick(36, 82, 0.9) + tick(67, 82, 0.9) + tick(98, 82, 0.9);
    I.rinse = can(28, 22, 0, { w: 40, h: 68 }) + pth('M96 20 q9 14 0 20 q-9 -6 0 -20 Z', WATER, PRI, 2) + pth('M120 36 q9 14 0 20 q-9 -6 0 -20 Z', WATER, PRI, 2) + box(84, 70, 60, 34, WHITE, INK, 6, 2.5) + pth('M92 82 q7 -7 14 0 t14 0 t14 0', 'none', LINE, 2.5) + pth('M92 94 q7 -7 14 0 t14 0 t14 0', 'none', LINE, 2.5);
    I.run2 = dot(80, 40, 28, GSOFT, GRN, 3.5) + txt(80, 52, '2', 34, GRN) + dot(49.5, 95.5, 12, WHITE, LID, 3) + dot(80.5, 95.5, 12, WHITE, LID, 3) + dot(111.5, 95.5, 12, WHITE, LID, 3);
    // 재는 동안 점검 (160 × 120)
    I.warnc = warn(44, 4, 2.4) + pill(20, 84, 120, 28, '물 15 mL · 40 °C', ASOFT, AMB, 12.5);
    I.same = person(16, 24, 2.1) + btn(84, 28, 68, 30, '💥 발사', AMB, 13) + btn(84, 66, 68, 30, '⬇ 착지', PRI, 13);
    I.sent = btn(8, 40, 66, 36, '💾 저장', PRI, 13.5) + arr(78, 58, 96, 58, INK, 3) + tick(100, 36, 1.45) + txt(122, 104, '보냄', 14, GRN);
    // 주장 · 증거 · 추론 (160 × 120)
    I.claim = pill(28, 8, 104, 28, '지지', GSOFT, GRN, 14.5) + pill(28, 46, 104, 28, '기각', RSOFT, RED, 14.5) + pill(28, 84, 104, 28, '판단 보류', ASOFT, AMB, 14.5);
    I.evid = (function () { var sx = function (v) { return r1(14 + (v - 2) * 66); }; return dotRow(sx, 26, EX.base, PRI, { range: true, mean: true }) + dotRow(sx, 60, EX.clear, GRN, { range: true, mean: true }) + ln(10, 82, 150, 82, INK, 2.5) + txt(46, 106, '차이 1.1', 13, PRI) + txt(116, 106, '오차 0.6', 13, AMB); })();
    I.reason = ln(8, 106, 152, 106, INK, 2.5) + can(26, 14, 0.3, { w: 48, h: 82, tab: 1, gas: 9 }) + txt(116, 46, 'CO₂', 17, PRI) + txt(116, 78, '압력 ↑', 16, RED);
    // 제출 (240 × 120)
    I.data = (function () { var s = '', i, y; for (i = 0; i < 3; i++) { y = 8 + i * 36; s += box(26, y, 188, 30, WHITE, LINE, 8, 2.5) + txt(38, y + 21, '회차 ' + (i + 1), 13.5, INK, 'start') + box(92, y + 10, 70 - i * 12, 10, SOFT, null, 5) + tick(182, y + 3, 0.8); } return s; })();
    I.report = doc(34, 8, 76, 104, 5) + btn(128, 40, 100, 40, '📤 최종 제출', PRI, 13.5);

    var lesson = {
        title: '발포 비타민 로켓 (고등 · 가설 검증)',
        stages: {
            /* ---------- 1차시 · 1. 목적 ---------- */
            purpose: [
                { kind: 'ask', title: '🚀 어느 쪽이 더 높이 올라갈까?', key: 'vr-think', mode: 'phone', stay: true, min: 4,
                    body: '<p>발포 비타민 1알은 같고, <b>물의 양</b>만 다름.</p>',
                    img: FIG.two,
                    ask: '물 5 mL 일까, 15 mL 일까? 그렇게 생각한 까닭은?',
                    reveal: '<p>떠오른 생각을 <b>나의 생각</b> 칸에 쓰기 — "○○하면 …, 왜냐하면 …"</p>',
                    note: '시연 한 번(물 10 mL, 1알)을 보여 주고 시작해도 좋음. 정답을 말하지 말고 조마다 생각과 까닭을 두세 개 들음. (선생님만: 물이 많으면 아래로 뿜을 물은 늘지만 모인 기체의 부피는 줄고 로켓도 무거워짐 — 어느 쪽이 큰지는 재어 봐야 앎.) 이 수업의 평가 중점은 가설 검증과 변인 통제 — 끝에 7. 결론의 📋 평가 기준을 보여 줌.' },
                { kind: 'ask', title: '🎯 오늘 알아낼 것', key: 'vr-purpose', min: 3,
                    body: '<p>방금 쓴 나의 생각은 아직 <b>짐작</b>임.</p>',
                    img: planFig(false), revealImg: planFig(true),
                    ask: '짐작이 맞는지 확인하려면 무엇을 해야 할까?',
                    reveal: '<p><b>가설</b>을 세우고, <b>하나만 바꿔</b> 여러 번 잰 뒤, 차이와 오차를 견주어 <b>판정</b>함.</p>',
                    note: '풀이를 열면 학생 화면 1. 목적의 "🎯 실험 목적 보기"가 열림. 가설연역 수업이면 ① 문제 인식 → ② 가설 설정 순서.' }
            ],

            /* ---------- 1차시 · 2. 이론: 한 장에 개념 하나 ---------- */
            theory: [
                { kind: 'ask', title: '🫧 물에 넣으면 무슨 일이?', key: 'vr-gas', min: 4,
                    body: '<p>발포 비타민에는 <b>탄산수소 나트륨</b>과 <b>시트르산</b>이 들어 있음.</p>',
                    img: gasFig(false), revealImg: gasFig(true),
                    ask: '물에 녹으면 무엇이 생기고, 닫힌 통 안은 어떻게 될까?',
                    reveal: '<p><b>이산화 탄소</b> 기체가 생김. 닫힌 통 안에 쌓이면 <b>압력</b>이 커짐.</p>',
                    note: '산과 염기가 물에 녹아야 반응함(마른 상태에서는 반응하지 않음). 반응식의 계수는 탄산수소 나트륨 3 : 시트르산 1 — 시트르산이 수소 이온을 셋 내놓는 산이기 때문.' },
                { kind: 'ask', title: '⚡ 기체를 더 빨리 만들려면?', key: 'vr-rate', min: 4,
                    body: '<p>기체가 생기는 빠르기를 <b>반응 속도</b>라고 함.</p>',
                    img: rateFig(false), revealImg: rateFig(true),
                    ask: '반응 속도를 빠르게 하는 방법에는 무엇이 있을까?',
                    reveal: '<ul><li><b>온도</b> 높이기</li><li>잘게 나눠 <b>표면적</b> 넓히기</li><li>비타민 <b>양</b> 늘리기</li></ul>',
                    note: '반응 속도에 영향을 주는 요인(화학). 온도가 10 °C 오르면 대략 2배 안팎. 양을 늘리면 빨라질 뿐 아니라 생기는 기체의 양도 늘어남(그래프의 초록 선). 이 셋이 곧 바꿀 수 있는 변인 후보 — 다음 장의 빈 공간(물의 양)과 점토(질량)까지 다섯.' },
                { kind: 'ask', title: '💥 언제 발사될까?', key: 'vr-pressure', min: 4,
                    body: '<p>뚜껑은 통 안 압력이 <b>문턱 압력</b>이 될 때까지 버팀.</p>',
                    img: FIG.space, revealImg: FIG.press,
                    ask: '물을 더 넣으면 빈 공간과 압력은 어떻게 될까?',
                    reveal: '<p class="formula">PV = nRT</p><p>💬 말로: 빈 공간 V 가 작으면 같은 양의 기체로도 압력이 빨리 커짐.</p>',
                    note: '필름통 약 35 mL. 물이 늘면 빈 공간이 줄어 같은 기체로도 압력이 빨리 오름. 다만 물에 녹는 CO₂, 비타민이 물에 퍼지는 속도 등 다른 효과도 있어 결과가 단순하지 않을 수 있다 — 그래서 실험으로 판정함. 그래프는 기체가 일정하게 생긴다고 본 어림.' },
                { kind: 'ask', title: '🚀 왜 위로 날아갈까?', key: 'my-vr-up', mode: 'phone', min: 3,
                    body: '<p>뚜껑이 열리면 기체와 물이 <b>아래로</b> 뿜어져 나옴.</p>',
                    img: pushFig(false), revealImg: pushFig(true),
                    ask: '통은 왜 위로 날아갈까?',
                    resp: { type: 'pick', choices: ['기체가 바닥을 밀어서', '기체 · 물이 통을 위로 밀어서', '기체가 가벼워 떠올라서'], answer: 1 },
                    reveal: '<p><b>작용 반작용</b> — 통이 기체 · 물을 아래로 밀면 기체 · 물도 통을 위로 밂. <b>운동량</b>은 보존됨.</p>',
                    note: '물리학 [12물리01-03] 작용과 반작용 관계 · 운동량 보존 법칙(발사체). 응답 물음(2026-12-28): \'바닥을 밀어서\'가 많으면 "공중에 매달아 놓고 쏘아도 날아갈까?"로 되묻기 — 통과 기체 · 물이 서로 미는 것이라 바닥이 없어도 날아감. 발사 전 운동량의 합은 0 → 통의 운동량과 뿜어진 기체 · 물의 운동량은 크기가 같고 방향이 반대. 같은 힘을 같은 시간 받으면 질량이 큰 통은 속력이 작아 덜 높이 올라간다 — 점토(질량)를 바꾸는 조의 가설 근거.' },
                { kind: 'ask', title: '📏 자 없이 높이 구하기', key: 'vr-height', min: 4,
                    body: '<p>로켓이 떠 있던 시간(<b>뜬 시간</b> t)만 잼.</p>',
                    img: flightFig(false), revealImg: flightFig(true),
                    ask: '올라간 시간과 내려온 시간은 어떤 관계일까?',
                    reveal: '<p class="formula">h = g t² / 8</p><p>💬 말로: 내려오는 데 t/2 가 걸리므로 h = ½ g (t/2)² 임.</p>',
                    note: '공기 저항을 무시한 어림. t = 1.4 s 면 약 2.4 m. 손으로 누르는 반응 시간(0.1~0.2 s)이 t² 에 들어가 높이 오차가 크다 — 3차시 물음으로 이어짐.' },
                { kind: 'ask', title: '✍️ 검증할 수 있는 가설은?', key: 'my-vr-hyp', mode: 'phone', min: 3,
                    ask: '측정해서 확인할 수 있는 가설은 어느 것일까?',
                    resp: { type: 'pick', choices: ['로켓은 멋지게 날 것이다', '물을 5 mL 에서 15 mL 로 늘리면 더 높이 올라갈 것이다', '발포 비타민은 몸에 좋을 것이다'], answer: 1 },
                    reveal: '<p><b>바꿀 것 · 잴 것 · 방향</b>이 모두 있음. 까닭도 붙여 쓰기.</p>',
                    note: '좋은 가설: (조작 변인)을 ①→② 로 바꾸면 (종속 변인)이 ~할 것이다, 왜냐하면 (개념). 학생 화면의 ② 가설 설정 칸(가설연역) 또는 변인 카드에 씀.' },
                { kind: 'ask', title: '↕ 조금 다르면 지지일까?', key: 'vr-spread', min: 3,
                    body: '<p>최고 높이가 ① 평균 2.4 m, ② 평균 2.6 m 였음.</p>',
                    img: spreadFig(false), revealImg: spreadFig(true),
                    ask: '이것만으로 가설이 지지되었다고 할 수 있을까?',
                    reveal: '<p><b>차이 &gt; 오차</b>일 때만 지지임. 아니면 <b>판단 보류</b> — 재는 방법 점검하기.</p>',
                    note: '오차 = 같은 조건 반복값의 범위(가장 큰 값 − 가장 작은 값), 두 조건 가운데 큰 쪽. 0.2 m 차이는 반복 범위가 0.6 m 면 말할 수 없음. 이것이 가설 판정 평가의 핵심.' }
            ],

            /* ---------- 2차시 · 3. 준비물 ---------- */
            materials: [
                { kind: 'safety', title: '⚠️ 안전 먼저', min: 3,
                    flow: cards([['', I.goggles, '보안경 쓰기'], ['', I.back, '세우면 바로<br>1 m 물러나기'], ['', I.wait30, '안 날아도<br>30초 기다리기']], 160, 120), flowArrow: false,
                    body: '<ul><li>뚜껑을 닫은 통은 <b>얼굴 쪽으로 향하지 않음</b>.</li><li>물은 <b>20 mL 이하</b>, 따뜻한 물은 <b>50 °C 이하</b></li></ul>',
                    note: '끼우는 뚜껑(필름통)만, 돌려 잠그는 병 금지. 천장·조명 아래 금지. 비타민 1알은 빨리 발사되니(따뜻한 물이면 몇 초) 세우자마자 물러나게 함. 물 20 mL 는 통(약 35 mL)의 절반을 조금 넘는 양 — 학생 화면의 물 조건도 5~20 mL 까지만 고를 수 있음.' },
                { kind: 'how', title: '🧰 준비물 (조마다)', min: 2,
                    flow: cards([['', I.cans, '필름통<br>3~4개'], ['', I.tabs, '발포 비타민<br>6~8알'], ['', I.tools, '주사기 · 점토<br>온도계'], ['', I.tablet, '태블릿<br>⏱ 초시계']], 120, 110), flowArrow: false,
                    body: '<p>통과 비타민은 <b>같은 종류</b>로 준비하기 — 통의 종류도 <b>통제 변인</b>임.</p>',
                    note: '비타민은 한 알씩 지퍼백에(비타민 양을 바꾸는 조만 칼로 ½ 알로 나눔). 같은 상표·같은 통을 씀. 그 밖에 보안경 · 전자저울 · 쟁반 · 휴지.' }
            ],

            /* ---------- 2차시 · 4. 과정: 변인 통제 → 하는 방법 ---------- */
            procedure: [
                { kind: 'ask', title: '⚠ 두 가지가 함께 바뀌면?', min: 3,
                    body: '<p>② 에서 물을 늘리면서 <b>따뜻한 물</b>도 씀.</p>',
                    img: tableFig(false), revealImg: tableFig(true),
                    ask: '발사가 빨라졌다면 무엇 때문일까?',
                    reveal: '<p><b>알 수 없음.</b> 바꿀 것은 하나만 — 함께 바뀌면 화면에 ⚠ 가 뜸.</p>',
                    note: '학생 화면 5-1 은 처음 회차와 다른 조건이 있으면 ⚠(막지는 않음), 6-1 변인 통제 점검에서 그 회차를 견주기에서 뺌. 물 온도는 ±3 °C 안이면 같은 조건으로 봄.' },
                { kind: 'ask', title: '🔒 같게 둘 것은?', key: 'my-vr-keep', mode: 'phone', min: 4,
                    body: '<p>이 조는 <b>물의 양</b>만 바꾸기로 함.</p>',
                    img: keepFig(false), revealImg: keepFig(true),
                    ask: '같게 둘 것(통제 변인)을 세 가지 쓰기.',
                    resp: { type: 'text' },
                    reveal: '<p>비타민 양 · 조각 크기 · 물 온도 · 통 · 점토 질량 — 화면 🔒 칸에 있음.</p>',
                    note: '전자칠판 답 모음에서 "누르는 사람", "통 헹구기"처럼 화면에 없는 통제 변인을 쓴 답을 칭찬함(방법의 통제).' },
                { kind: 'vars', title: '⚖️ 우리 조 변인 통제 (① → ②)', mode: 'phone', key: 'vars-card', min: 4,
                    img: FIG.card,
                    vars: {
                        change: '변인 카드에서 하나만',
                        keep: ['나머지는 모두 🔒'],
                        measure: '뜬 시간(→ 높이 h) 또는 t<sub>발사</sub>',
                        predict: '① → ② 로 바꾸면 어떻게 될까?'
                    },
                    note: '바꿀 것 후보: 물의 양 · 비타민 양 · 물 온도 · 조각 크기 · 점토(질량, 높이를 볼 때). 변인 카드에서 바꿀 것·①→② 값·예상을 고르게 함. 비워 두고 다음 단계로 가면 화면에 \'🔮 변인 카드 [지금 채우기]\' 알림이 뜸(막지는 않음). 예상이 곧 무엇을 잴지(h 또는 t<sub>발사</sub>)를 정함.' },
                { kind: 'how', title: '⏱ 시간 재는 방법', min: 3,
                    flow: cards([[1, I.start, '뚜껑 닫아 세우며<br>▶ 시작'], [2, I.launch, '날아오르는 순간<br>💥 발사'], [3, I.land, '바닥에 닿으면<br>⬇ 착지 → 💾 저장']], 160, 120),
                    body: '<p>단추는 <b>한 사람</b>이 끝까지 누르기 — 누르는 사람도 통제 변인임.</p>',
                    note: '스페이스바도 됨. 느린 영상으로 쟀다면 ✏️ 직접 넣기. 수업이면 저장할 때 선생님께 저절로 감. 착지를 못 봤으면 💥 뒤에 바로 💾 — 높이 없이 t<sub>발사</sub>만 저장됨. 높이를 견주는 조는 착지까지 꼭 잼.' },
                { kind: 'ask', title: '🔁 몇 번 재야 할까?', key: 'my-vr-rep', mode: 'phone', min: 3,
                    img: repFig(false), revealImg: repFig(true),
                    ask: '한 조건을 몇 번 재야 오차를 알 수 있을까?',
                    resp: { type: 'pick', choices: ['1번', '2번', '3번 이상'], answer: 2 },
                    reveal: '<p><b>3번 이상</b> 재야 평균과 ↕ 오차 범위를 알 수 있음.</p>',
                    note: '다음 장(5. 데이터 첫 장)에서 바로 ① 조건을 3번 잼. 조마다 두 조건 × 3번 = 6번을 재므로 비타민은 1알씩 6알 — 다시 잴 것까지 조마다 8알쯤 준비함.' }
            ],

            /* ---------- 3차시 · 5. 데이터 ---------- */
            data: [
                // 2차시 끝: 재는 단추는 5. 데이터에 있으므로 그 단계의 첫 장에서 ① 조건을 잼 (2026-12-24 전수 조사 25)
                { kind: 'how', title: '🧪 이제 ① 조건 재기', key: 'vr-first', mode: 'phone', min: 2,
                    flow: cards([[1, I.setup, '물 · 비타민 조건을<br>①에 맞추기'], [2, I.run1, '① 조건<br>3번'], [3, I.sent, '회차마다<br>💾 저장']], 160, 120),
                    body: '<p>이번 시간에는 <b>① 조건만</b>. 조건은 5-1, 초시계는 5-2 에 있음.</p>',
                    note: '2차시 끝: 이 장에서 5. 데이터를 열고 측정 시간(약 15분) — 3차시는 다음 장부터. 📋 진행 상황에서 조마다 ① 조건 3번이 들어왔는지 확인.' },
                { kind: 'how', title: '🧪 이제 ② 조건 재기', mode: 'phone', min: 2,
                    flow: cards([[1, I.run1, '① 조건<br>3번'], [2, I.rinse, '통을 헹구고<br>물기 닦기'], [3, I.run2, '② 조건<br>3번']], 160, 120),
                    body: '<p>① 을 다 못 잰 조는 ① 부터 마저 잼. 회차마다 <b>💾 저장</b>을 누르기.</p>',
                    note: '화면 5-1 위 줄이 "지금 조건은 ② … 몇 번 잼"를 보여 줌. 수업이면 저장할 때 선생님께 저절로 감.' },
                { kind: 'ask', title: '⏱ 손으로 재면 오차는?', key: 'my-vr-react', mode: 'phone', min: 3,
                    img: reactFig(false), revealImg: reactFig(true),
                    ask: '단추를 누르는 손의 반응 시간은 얼마쯤일까?',
                    resp: { type: 'pick', choices: ['0.01 s', '0.1~0.2 s', '1 s'], answer: 1 },
                    reveal: '<p>약 <b>0.1~0.2 s</b> — 짧은 <b>뜬 시간</b>에서 더 크게 드러남.</p>',
                    note: 't<sub>발사</sub>(약 10 s)에서는 2 % 안팎이지만 h = g t²/8 에서는 t 오차의 두 배 비율이 됨(0.15 s 면 약 20 %). 한계·개선(느린 영상, 같은 사람이 누르기)으로 이어짐.' },
                { kind: 'how', title: '✅ 재는 동안 점검', key: 'vr-runs', mode: 'phone', min: 2,
                    flow: cards([['', I.warnc, '⚠ 가 떴나?'], ['', I.same, '같은 사람이<br>누르나?'], ['', I.sent, '💾 저장하면<br>✅ 보냄']], 160, 120), flowArrow: false,
                    body: '<p>⚠ 는 바꿀 것 말고 <b>다른 조건</b>도 달라졌다는 표시임.</p>',
                    note: '📋 진행 상황에서 "⚠ 두 가지가 함께 바뀐 회차", "↕ 반복 3번 안 됨" 조를 찾아 먼저 감.' }
            ],

            /* ---------- 3차시 · 6. 결과 ---------- */
            result: [
                { kind: 'ask', title: '📊 차이와 오차 견주기', key: 'vr-diff', mode: 'phone', min: 4,
                    body: '<p>6-2 표에서 ① · ② 의 <b>평균</b>과 <b>↕ 오차 범위</b>를 찾기.</p>',
                    img: diffFig(false), revealImg: diffFig(true),
                    ask: '우리 조는 ① · ② 차이가 오차보다 큰가?',
                    reveal: '<p>크면 <b>바꾼 것의 영향</b>일 가능성이 큼. 크지 않으면 재는 방법 점검하기.</p>',
                    note: '조마다 두 숫자(차이, 오차)를 소리 내어 말하게 한 뒤 풀이. 6-3 그래프의 주황 막대가 ↕ 오차 범위. 그림은 보기 자료 — 우리 조 숫자는 학생 화면에 있음.' },
                { kind: 'ask', title: '⚖️ 우리 조 판정', key: 'my-vr-verdict', mode: 'phone', min: 4,
                    img: FIG.decide,
                    ask: '자료로 볼 때 우리 조 가설은 어떻게 판정되나?',
                    resp: { type: 'pick', choices: ['지지', '기각', '판단 보류'] },
                    reveal: '<p>판정의 근거는 <b>두 숫자</b>(차이 · 오차)임.</p>',
                    note: '정답 없는 물음. 전자칠판 막대를 보고 "판단 보류" 조에 무엇을 더 재면 되는지 물음. 학생 화면 6-3 판정 도우미와 다르게 고른 조는 다시 확인. 갈림길 그림은 방향이 있는 예상일 때 — "거의 같을 것이다"라고 예상한 조는 차이가 오차보다 크면 기각, 3번 이상 재도 오차 안이면 지지.' },
                { kind: 'ask', title: '🔄 결과가 가설과 반대라면?', min: 3,
                    body: '<p>"더 높이 올라갈 것이다"라고 했는데 ② 가 더 낮음.</p>',
                    img: oppositeFig(false), revealImg: oppositeFig(true),
                    ask: '자료를 버려야 할까, 가설을 고쳐야 할까?',
                    reveal: '<p>자료는 그대로 두고 가설을 <b>기각</b>함. 까닭을 찾아 <b>새 가설</b>을 세우기.</p>',
                    note: '기각도 좋은 결과임. 물이 많으면 로켓이 무거워지거나 모인 기체의 부피가 줄어드는 등 새 가설로 이어짐.' }
            ],

            /* ---------- 4차시 · 7. 결론 ---------- */
            conclusion: [
                { kind: 'how', title: '✍️ 주장 · 증거 · 추론으로 쓰기', key: 'vr-report', mode: 'phone', min: 3,
                    flow: cards([['주장', I.claim, '가설의 판정'], ['증거', I.evid, '차이와 오차<br>(숫자로)'], ['추론', I.reason, '기체 발생 · 압력<br>반응 속도']], 160, 120), flowArrow: false,
                    body: '<p>보고서의 결론에는 이 세 가지가 <b>모두</b> 들어가야 함.</p>' },
                { kind: 'ask', title: '🛠 오차를 줄이려면?', key: 'my-vr-fix', mode: 'phone', min: 3,
                    img: FIG.errors,
                    ask: '우리 조 측정에서 오차를 줄일 방법 한 가지를 쓰기.',
                    resp: { type: 'text' },
                    reveal: '<p>느린 영상으로 재기 · 같은 사람이 누르기 · 더 여러 번 재기 — <b>무엇이 줄어드는지</b>도 쓰기.</p>' },
                { kind: 'how', title: '📋 평가 기준', key: 'vr-rubric', mode: 'phone', min: 3,
                    flow: [{ img: FIG.rubric }],
                    body: '<p>표의 오른쪽은 <b>상</b> 수준임. 🤖 기준은 내 화면 <b>우리 조 점검</b>에서 지금 확인하기.</p>',
                    note: '학생 화면이 7. 결론의 📋 평가 기준 · 우리 조 점검으로 열림. 기준: 가설 설정 20 · 변인 통제 25 · 반복 측정 20 · 가설 검증 25 · 한계와 개선 10 (%). 🤖 는 자료로 미리 매긴 참고 수준이고 최종은 선생님이 보고서 글로 매김.' },
                { kind: 'how', title: '📝 낼 것은 보고서 하나', key: 'vr-submit', mode: 'phone', min: 2,
                    flow: cards([['측정값', I.data, '저장할 때 저절로 ✅ 보냄'], ['보고서', I.report, '다 쓰면 📤 최종 제출']], 240, 120), flowArrow: false,
                    body: '<p>측정값은 이미 선생님께 가 있음. <b>보고서</b>만 내면 끝남.</p>' }
            ]
        }
    };

    /* 화면 채움 (2026-12-24 선생님 '화면에 정보가 최소 70퍼센트 있도록'): 글 · 그림이 화면보다 작은 장은 넘치지 않는 데까지 키움 (js/lesson-slides.js fit).
       선생님이 편집 화면에서 더한 새 장도 같은 값(lesson.grow) */
    var GROW = 1.35;
    lesson.grow = GROW;
    Object.keys(lesson.stages).forEach(function (k) { lesson.stages[k].forEach(function (s) { s.grow = GROW; }); });

    return { key: 'vrocket', lesson: lesson, examples: EX, rubric: RUBRIC };
});
