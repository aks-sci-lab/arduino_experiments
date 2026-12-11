/* 발포비타민 필름통 로켓 (가족 행사) — 계산·문항·요약 (브라우저·Node 공용, 시험 tests/film-rocket-math.test.cjs)
   화면은 js/film-rocket.js. 이름·학번은 없고, 아이 키(cm)는 폰에만 두고 보내지 않는다(%만). 영상도 폰에만. */
(function (root, factory) {
    if (typeof module === 'object' && module.exports) module.exports = factory();
    else root.FilmRocketMath = factory();
})(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    // ---------- 선생님 예비 실험 값 (교사 화면에서 정함, 없으면 이 기본값) ----------
    var DEFAULT_SETUP = {
        waterMin: 5, waterMax: 15, waterStep: 5, waterBase: 10,       // 물의 양 (mL — ⅓ 이하로 물 튐 방지)
        tabletMin: 1, tabletMax: 4, tabletBase: 2,                    // 발포비타민 양 (¼ 알 단위: 2 = ½ 알)
        tempMin: 10, tempMax: 40, tempStep: 10, tempBase: 20,         // 물의 온도 (°C) — 2026-11-29 바꿀 것에서 뺌, 예전 기록 보기·'같게 할 것' 용으로만 남김
        pieces: 'whole,half,quarter', pieceBase: 'whole',             // 조각 크기 (가루는 뚜껑 닫기 전 터질 위험이 있어 기본값에서 뺌)
        targetTime: 15, tolTime: 2, repeats: 3,                       // 1차시 도전 목표(초)·'맞췄다' 허용 오차(초)·같은 조건 반복 횟수
        targetPct: 100, tolPct: 10                                    // 2차시 목표(아이 키의 %)·허용 오차(%)
    };
    function num(v, d) { var n = Number(v); return v === '' || v == null || !isFinite(n) ? d : n; }
    function mergeSetup(s) {
        s = s || {};
        var o = {};
        Object.keys(DEFAULT_SETUP).forEach(function (k) { o[k] = k === 'pieces' || k === 'pieceBase' ? (s[k] ? String(s[k]) : DEFAULT_SETUP[k]) : num(s[k], DEFAULT_SETUP[k]); });
        if (o.waterMax < o.waterMin) o.waterMax = o.waterMin;
        if (o.tabletMax < o.tabletMin) o.tabletMax = o.tabletMin;
        if (o.tempMax < o.tempMin) o.tempMax = o.tempMin;
        o.waterBase = clamp(o.waterBase, o.waterMin, o.waterMax);
        o.tabletBase = clamp(o.tabletBase, o.tabletMin, o.tabletMax);
        o.tempBase = clamp(o.tempBase, o.tempMin, o.tempMax);
        var ps = o.pieces.split(',').filter(function (x) { return PIECES[x]; });
        o.pieces = (ps.length ? ps : ['whole']).join(',');
        if (o.pieces.split(',').indexOf(o.pieceBase) < 0) o.pieceBase = o.pieces.split(',')[0];
        // 2026-12-06 선생님 '평균내는 과정은 생략하고 목표만 성취하도록': ① 한 번 → ② 한 번 → 도전 (예전 설정의 반복 횟수는 읽기만, 늘 1)
        o.repeats = 1;
        return o;
    }
    function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

    // ---------- 바꿀 수 있는 조건 ----------
    var PIECES = { whole: '한 덩어리', half: '2조각', quarter: '4조각', powder: '가루' };
    var PIECE_ORDER = ['whole', 'half', 'quarter', 'powder'];
    var NOSES = { point: '뾰족한 앞코', round: '둥근 앞코', none: '앞코 없음' };
    var NOSE_ORDER = ['none', 'round', 'point'];
    function tabletLabel(q) {
        q = Math.round(Number(q));
        var whole = Math.floor(q / 4), part = q % 4, f = ['', '¼', '½', '¾'][part];
        return (whole ? whole + (f ? ' ' + f : '') : f || '0') + ' 알';
    }
    /* 조건 정의: key → { name(쉬운 말), unit, kind: 'num'|'cat', 값 목록 } (setup 으로 범위를 정함) */
    function vars1(setup) {
        var s = mergeSetup(setup);
        return {
            tablet: { name: '발포비타민 양', unit: '알', values: range(s.tabletMin, s.tabletMax, 1), base: s.tabletBase, label: tabletLabel },
            water: { name: '물의 양', unit: 'mL', values: range(s.waterMin, s.waterMax, s.waterStep), base: s.waterBase, label: function (v) { return v + ' mL'; } },
            piece: { name: '조각 크기', unit: '', cat: true, values: PIECE_ORDER.filter(function (k) { return s.pieces.split(',').indexOf(k) >= 0; }), base: s.pieceBase, label: function (v) { return PIECES[v] || v; } },
            temp: { name: '물의 온도', retired: true, unit: '°C', values: range(s.tempMin, s.tempMax, s.tempStep), base: s.tempBase, label: function (v) { return v + ' °C'; } }
        };
    }
    function vars2(setup) {
        var s = mergeSetup(setup), v1 = vars1(s);
        return {
            // 2026-12-11 로켓 몸체 = 뒤집은 컵 + 위에 붙인 필름통, 질량은 그 위 필름통에 넣은 물로 (날개·앞코·점토 없음)
            // 2026-12-12 점검: 짧은 이름 '몸체 질량 0 mL'(질량을 mL 로) → '위 통의 물 0 mL' (앞 화면 '바꿀 것은 위 통의 물(몸체 질량)')
            mass: { name: '몸체 질량 (위 필름통의 물)', short: '위 통의 물', unit: 'mL', values: range(0, 30, 5), base: 0, label: function (v) { return v + ' mL'; } },
            water: v1.water, tablet: v1.tablet,
            // 날개·앞코는 바꿀 것에서 뺌 (예전 기록만 보여 줌)
            fins: { name: '날개 수', gone: true, unit: '장', values: [0, 2, 3, 4], base: 3, label: function (v) { return v + '장'; } },
            nose: { name: '앞코 모양', gone: true, unit: '', cat: true, values: NOSE_ORDER.slice(), base: 'point', label: function (v) { return NOSES[v] || v; } }
        };
    }
    function range(lo, hi, step) {
        var out = [], st = Math.max(0.01, Number(step) || 1);
        for (var v = lo, k = 0; v <= hi + 1e-9 && k < 200; v = Math.round((v + st) * 100) / 100, k++) out.push(v);
        return out.length ? out : [lo];
    }
    // +/− 단추: 값 목록에서 한 칸 옮기기
    function stepIn(values, v, dir) {
        var i = values.indexOf(v);
        if (i < 0) { i = 0; for (var k = 0; k < values.length; k++) if (typeof v === 'number' && values[k] <= v) i = k; }
        return values[clamp(i + (dir > 0 ? 1 : dir < 0 ? -1 : 0), 0, values.length - 1)];
    }
    // 그래프 가로축 값 (고르기형 조건은 순서 번호)
    function axisValue(def, v) { return def.cat ? def.values.indexOf(v) : Number(v); }

    // ---------- 계산 ----------
    function mean(a) { a = (a || []).filter(function (x) { return isFinite(x); }); return a.length ? a.reduce(function (s, x) { return s + x; }, 0) / a.length : NaN; }
    function sd(a) {
        a = (a || []).filter(function (x) { return isFinite(x); });
        if (a.length < 2) return 0;
        var m = mean(a); return Math.sqrt(a.reduce(function (s, x) { return s + (x - m) * (x - m); }, 0) / (a.length - 1));
    }
    function round(v, d) { var p = Math.pow(10, d == null ? 1 : d); return Math.round(v * p) / p; }
    /* 같은 조건 반복 → 조건 값마다 평균: trials [{ value, y }] → [{ value, n, mean, sd, ys }] (값 순서대로) */
    /* 값마다 묶어 평균. plan = 팀이 정한 [①, ②] 이면 ① → ② 차례를 먼저 (가상 수업 5차 중 1: 줄인 팀도 계획한 차례대로), 나머지 값은 그 뒤 크기 차례 */
    function byValue(trials, def, plan) {
        var map = {}, order = [];
        (trials || []).forEach(function (t) {
            if (!isFinite(t.y)) return;
            var k = String(t.value);
            if (!map[k]) { map[k] = { value: t.value, ys: [] }; order.push(k); }
            map[k].ys.push(Number(t.y));
        });
        var out = order.map(function (k) { var g = map[k]; return { value: g.value, n: g.ys.length, mean: mean(g.ys), sd: sd(g.ys), ys: g.ys }; });
        if (def) out.sort(function (a, b) { return axisValue(def, a.value) - axisValue(def, b.value); });
        if (Array.isArray(plan) && plan.length === 2 && String(plan[0]) !== String(plan[1])) {
            var at = function (v) { var i = plan.map(String).indexOf(String(v)); return i < 0 ? 2 : i; };
            out = out.map(function (r, i) { return { r: r, i: i }; }).sort(function (a, b) { return at(a.r.value) - at(b.r.value) || a.i - b.i; }).map(function (x) { return x.r; });
        }
        return out;
    }
    /* 목표와 차이: diff = 실제 − 목표, ok = |diff| ≤ 허용 오차 */
    function targetDiff(actual, target, tol) {
        var a = Number(actual), t = Number(target);
        if (!isFinite(a) || !isFinite(t)) return null;
        var d = a - t;
        return { diff: d, abs: Math.abs(d), ok: Math.abs(d) <= (Number(tol) || 0) + 1e-9 };
    }
    /* 영상 위 세 점 → 아이 키의 몇 % 높이까지 올랐나 (화면 위쪽이 y 작음, 폰을 세로로 세워 찍음)
       foot: 아이 발끝, head: 아이 정수리, top: 로켓 꼭대기 (같은 장면). 발끝 높이를 0 으로 본다 */
    function heightPct(foot, head, top) {
        if (!foot || !head || !top) return { error: '세 곳을 모두 눌러 주세요.' };
        var kid = foot.y - head.y;
        if (!(kid > 5)) return { error: '아이 정수리가 발끝보다 위에 있어야 해요. 순서대로 다시 눌러 주세요 (① 발끝 ② 정수리 ③ 로켓 꼭대기).' };
        var h = foot.y - top.y;
        var pct = h / kid * 100;
        if (pct < -20) return { error: '로켓 꼭대기가 발끝보다 아래예요. 로켓이 가장 높이 오른 장면을 골라 다시 눌러 주세요.' };
        return { pct: round(Math.max(0, pct), 0), raw: pct };
    }
    function cmFrom(pct, childCm) { var c = Number(childCm); return c > 0 && isFinite(pct) ? round(c * pct / 100, 0) : null; }
    // 손 입력 (영상 없이): 아이 키보다 높다/비슷/낮다 → 그래프용 대략 값 (화면에 '눈으로' 표시)
    var HAND = { high: { label: '아이 키보다 높다', pct: 120 }, same: { label: '아이 키와 비슷', pct: 100 }, low: { label: '아이 키보다 낮다', pct: 70 } };
    function handPct(k) { return HAND[k] ? HAND[k].pct : NaN; }

    // ---------- 생각 열기 · 정의 퀴즈 (과학 원리 문구는 운영계획서와 같게) ----------
    var DEF = {
        force: '힘 = 물체의 모양이나 운동 상태를 바꾸는 원인',
        bubble: '기체 발생 = 물질이 반응해 처음에 없던 새로운 기체가 생기는 것',
        pressure: '압력 = 일정한 넓이에 작용하는 힘',
        gas: '발포비타민이 물과 만나 생긴 이산화 탄소가 닫힌 필름통 안에 쌓여 압력이 커지고, 기체가 뚜껑을 미는 힘이 뚜껑이 버티는 힘보다 커지면 뚜껑이 열린다',
        control: '한 가지만 바꾸고 나머지는 같게 한다. 두 가지를 함께 바꾸면 무엇 때문에 결과가 달라졌는지 알 수 없다 (1차시는 발포비타민 양만 바꾸고 물의 양·물 온도는 같게)',
        action: '통 안에 생긴 기체가 뚜껑과 컵 로켓을 위로 밀어 올리면(작용), 뚜껑과 컵 로켓도 같은 때에 같은 크기의 힘으로 기체를 아래로 민다(반작용)',
        design: '위 필름통에 넣는 물의 양으로 로켓의 질량을 바꿀 수 있다. 질량에 따라 높이가 어떻게 달라지는지는 재어 보고 알아본다'
    };
    // 생각 열기 (처음 생각 = 점수 없음, 정리 때 다시 풀면 퀴즈 점수). common: 흔한 생각
    /* 2026-12-11 선생님: '어린 학생이 가지는 오개념 위주', 힘 = 축구공 한 장면, 가속도 장 → '거품 = 기체가 생긴다', 압력 = 실제로 겪는 일(풍선, 처음엔 과자 봉지)
       보기마다 흔한 오개념(common) 둘 + 맞는 것 하나, 길이를 비슷하게. 보기 키는 뜻이 바뀌면 새 키 (지난 기록의 답이 엉뚱한 글로 보이지 않게) */
    var CONCEPTS = [
        // 힘 오개념 (2026-12-11 선생님 '임페투스(힘이 물체에 담긴다·계속 민다)가 아닌 다른 실제 오개념'):
        //  '힘은 살아 있는 것만 낸다'(→ 1·2차시 기체가 뚜껑·로켓을 밈) · '움직이는 동안 계속 미는 것이 있다'(선생님 '전의 보기가 더 나아'로 되살림)
        { key: 'force', word: '힘', q: '축구공을 발로 찼어요. 힘에 대해 맞는 말은?', def: DEF.force,
          ex: '발이 닿는 순간 공이 찌그러지고(모양) 앞으로 날아가요(운동 상태). 이렇게 바꾸는 원인이 힘이에요. 발이 떨어진 뒤에는 공을 미는 것이 없어요. 사람이 아닌 기체도 로켓을 밀어요.',
          opts: [{ k: 'alive', t: '힘은 사람이나 동물만 낼 수 있어요', common: true }, { k: 'ok', t: '힘은 공의 모양이나 움직임을 바꿔요' }, { k: 'keep', t: '굴러가는 동안 공을 계속 미는 것이 힘이에요', common: true }] },
        // 기체 발생 (2026-12-11 선생님 '발포비타민의 언어적 정의부터 확인하고 기포 속 기체의 정체를 생각해 보게, 주성분 탄산수소나트륨과 탄산음료 기포(이산화 탄소)를 비교')
        //  비교의 함정: 탄산음료는 미리 녹여 둔 이산화 탄소가 나오는 것 → '알약 속에 들어 있던 것'으로 굳지 않게 풀이에서 '새로 생김'을 나눠 말함
        { key: 'bubble', word: '기체 발생', q: '발포비타민을 물에 넣으면 거품이 나요. 거품 속 기체는 무엇일까요?', def: DEF.bubble,
          ex: '발포 = 거품을 일으킴. 성분인 탄산수소나트륨(베이킹 소다)이 물속에서 시트르산과 반응해 이산화 탄소가 새로 생겨요. 탄산음료 거품도 이산화 탄소지만, 음료에는 미리 녹여 둔 것이 나와요. 마른 알약에서는 거품이 안 나요.',
          opts: [{ k: 'air', t: '알약 틈에 숨어 있던 공기', common: true }, { k: 'steam', t: '물이 끓어서 생긴 수증기', common: true }, { k: 'ok', t: '탄산음료 거품과 같은 이산화 탄소' }] },
        { key: 'pressure', word: '압력', q: '빵빵한 풍선을 두 손으로 꾹 누르면 손을 밀어내요. 왜 그럴까요?', def: DEF.pressure,
          ex: '풍선 안 기체 알갱이는 뭉쳐 멈추지 않고 계속 움직이며 풍선 안쪽 모든 곳을 밀어요. 고무는 그대로예요. 같은 넓이를 미는 힘이 압력이에요. 꾹 누르면 기체가 좁은 곳에 모여 더 세게 밀어요.',
          opts: [{ k: 'block', t: '풍선은 미는 게 아니라 손을 막고만 있어요', common: true }, { k: 'ok', t: '풍선 안 공기가 눌린 만큼 손을 더 세게 밀어요' }, { k: 'rubber', t: '누르면 고무가 더 질겨져요', common: true }] }
    ];
    // 중간 정의 퀴즈 (점수): 처음 맞히면 10점, 두 번째 5점, 그 뒤 0점
    var QUIZ = {
        gas: { q: '닫힌 필름통의 뚜껑이 ‘펑’ 열리는 까닭은?', def: DEF.gas, word: '기체 발생과 압력',
               opts: [{ k: 'boil', t: '물이 끓어올라 뚜껑을 밀어서' }, { k: 'ok', t: '생긴 기체가 통 안에 쌓여 뚜껑을 밀어서' }, { k: 'float', t: '가벼운 기체가 떠올라 뚜껑을 들어서' }] },
        pressure: { q: '압력이란?', def: DEF.pressure, word: '압력',
               opts: [{ k: 'push', t: '누르는 힘의 크기' }, { k: 'ok', t: '일정한 넓이에 작용하는 힘' }, { k: 'air', t: '공기의 무게' }] },
        control: { q: '물의 양과 발포비타민 양을 함께 바꿨더니 열리는 시간이 달라졌어요. 무엇 때문일까요?', def: DEF.control, word: '변인 통제',
               opts: [{ k: 'pill', t: '발포비타민 때문이에요' }, { k: 'water', t: '물 때문이에요' }, { k: 'ok', t: '둘 다 바꿔서 알 수 없어요' }] },
        // 2026-12-12 점검: '로켓을 밀면 필름통이 밀린다'는 반작용 짝이 아님 → 격파(손이 송판을 밀면 송판도 손을 민다)와 같은 꼴로. 흔한 생각 둘: 밀려 가는 쪽은 밀지 않는다 · 반작용은 나중에
        action: { q: '기체가 컵 로켓을 위로 밀 때, 컵 로켓도 기체를 밀까요?', def: DEF.action, word: '작용 반작용',
               opts: [{ k: 'nopush', t: '컵 로켓은 밀려 올라가기만 하고 기체를 밀지 않아요' }, { k: 'ok', t: '컵 로켓도 같은 때에 기체를 아래로 밀어요' }, { k: 'later', t: '컵 로켓이 날아간 다음에야 기체를 아래로 밀어요' }] },
        mass: { q: '위 필름통에 물을 더 넣으면 로켓의 무엇이 달라질까요?', def: DEF.design, word: '질량',
               opts: [{ k: 'ok', t: '로켓의 질량이 커져요' }, { k: 'none', t: '통 안에 든 물이라 아무것도 안 달라져요' }, { k: 'push', t: '로켓을 미는 기체가 많아져요' }] }
    };
    // late: 설명 화면을 쓴 반에서 그 장 풀이가 이미 열린 뒤 처음 고른 퀴즈 → 맞혀도 5점까지 (2026-11-21)
    function quizPoints(tries, correct, late) { var p = !correct ? 0 : tries <= 1 ? 10 : tries === 2 ? 5 : 0; return late ? Math.min(p, 5) : p; }
    /* 퀴즈 기록 { key: { tries, correct, picks } } → { points, correct, total } */
    function score(quiz) {
        var o = { points: 0, correct: 0, total: 0 };
        Object.keys(quiz || {}).forEach(function (k) {
            var q = quiz[k]; if (!q) return;
            o.total++;
            if (q.correct) { o.correct++; o.points += quizPoints(q.tries, true, q.late); }
        });
        return o;
    }
    // 처음 생각 → 정리 때 생각: 바뀌어 맞게 된 것 ✨
    function conceptChanges(first, last) {
        return CONCEPTS.map(function (c) {
            var a = first && first[c.key], b = last && last[c.key];
            return { key: c.key, word: c.word, first: a || '', last: b || '', firstOk: a === 'ok', lastOk: b === 'ok', changed: !!a && !!b && a !== b, sparkle: !!a && a !== 'ok' && b === 'ok' };
        });
    }
    function optText(list, k) { var o = (list || []).filter(function (x) { return x.k === k; })[0]; return o ? o.t : ''; }

    /* 초3 쉬운 말 (2026-11-21 선생님 "초3 쉬운 말 한 줄"): 폰 화면과 발표 보기 설명 장(js/lesson-content/rocket.js)에 같은 말로
       KEY_WORDS: 정의(📘)마다 함께 보일 쉬운 말 */
    var EASY = {
        '원인': '어떤 일이 일어나게 한 까닭',
        '운동 상태': '움직이는 빠르기와 방향',
        '기체 발생': '물질이 바뀌면서 기체가 새로 생기는 것',
        '발포': '거품을 일으킴',
        '탄산수소나트륨': '베이킹 소다(빵을 부풀리는 가루)',
        '일정한 넓이': '정해 둔 같은 넓이',
        '이산화 탄소': '발포비타민에서 나오는 거품 속 기체',
        '변인 통제': '한 가지만 바꾸고 나머지는 똑같이 하기',
        '반작용': '내가 밀면 나도 반대쪽으로 밀리는 것',
        '질량': '물체를 이루는 물질의 양, 무거울수록 커요',
        '%': '아이 키를 100으로 놓고 견준 로켓 높이',
        '정수리': '머리 꼭대기',
        '1차시': '첫 번째 시간'
    };
    var KEY_WORDS = { force: ['원인', '운동 상태'], bubble: ['발포', '탄산수소나트륨', '기체 발생', '이산화 탄소'], pressure: ['일정한 넓이'], gas: ['이산화 탄소'], control: ['변인 통제'], action: ['반작용'], mass: ['질량'] };
    function easyLine(words) {
        return (words || []).filter(function (w) { return EASY[w]; }).map(function (w) { return w + ' = ' + EASY[w]; }).join(' · ');
    }

    /* 예측·정리 문장 (2026-11-21 선생님 '예측·정리 문장 적는 칸'): 행사형이라 고르기 먼저, 까닭은 짧은 칸(40자, 안 써도 됨)
       dir: up(늘어남)·down(줄어듦)·same(비슷) — 1차시는 열리는 시간, 2차시는 높이 */
    var GUESS = {
        t1: { what: '열리는 시간이', up: '길어질 것 같아요', down: '짧아질 것 같아요', same: '비슷할 것 같아요', upDone: '길어졌어요', downDone: '짧아졌어요', sameDone: '비슷했어요', word: { up: '길어짐', down: '짧아짐', same: '비슷' } },
        t2: { what: '로켓이', up: '더 높이 올라갈 것 같아요', down: '덜 올라갈 것 같아요', same: '비슷할 것 같아요', upDone: '더 높이 올라갔어요', downDone: '덜 올라갔어요', sameDone: '비슷했어요', word: { up: '더 높이', down: '덜 높이', same: '비슷' } }   // 2026-12-11 '높이가 높아지다' 겹말 고침
    };
    // 정리 '왜냐하면' 고르기 (직접 쓰기도 됨) — 2026-11-21 비계 4: 팀이 고른 변인에 맞춘 보기 (잠긴 변인 이야기는 넣지 않음)
    //   _ = 변인을 모를 때. 보기마다 40자 안 (cleanShort)
    var BECAUSE = {
        t1: {
            _: ['기체(거품)가 더 빨리 생겨서', '기체가 더 많이 생겨서', '통 안 압력이 달라져서', '잘 모르겠어요'],
            water: ['물이 많으면 발포비타민이 묽어져 기체가 천천히 생겨서', '물이 많으면 생긴 기체가 물에 더 많이 녹아서', '통 안 빈 공간(기체가 모일 자리)이 달라져서', '잘 모르겠어요'],   // 2026-12-11 선생님 관찰 '물의 양이 많을수록 더 천천히 열려'
            temp: ['따뜻하면 기체(거품)가 더 빨리 생겨서', '차가우면 반응이 느려져서', '기체가 빨리 쌓여 압력이 빨리 커져서', '잘 모르겠어요'],
            tablet: ['기체가 생기는 빠르기가 달라져서', '알약이 다 녹는 데 걸리는 시간이 달라서', '물·뚜껑이 조금씩 달라 오차가 생겨서', '잘 모르겠어요'],
            piece: ['조각이 작으면 물에 닿는 면이 넓어 빨리 녹아서', '기체(거품)가 더 빨리 생겨서', '기체가 빨리 쌓여 압력이 빨리 커져서', '잘 모르겠어요']
        },
        t2: {
            _: ['로켓 질량이 달라져서', '기체가 로켓을 미는 정도가 달라져서', '공기에 덜 막혀서', '잘 모르겠어요'],
            mass: ['로켓 질량이 달라져서', '물이 있어 날아가는 모양이 달라져서', '쏠 때마다 조건이 조금씩 달라 오차가 생겨서', '잘 모르겠어요'],
            water: ['물이 많아 기체가 모일 빈 공간이 좁아져서', '물이 적어 반응이 덜 일어나 기체가 부족해서', '빈 공간이 넉넉해 기체가 세게 밀어 올려서', '잘 모르겠어요'],
            tablet: ['기체가 더 많이 생겨 세게 밀어서', '기체가 빨리 쌓여 압력이 커져서', '물에 다 녹지 않아서', '잘 모르겠어요'],
            fins: ['날개가 공기에 막혀서(공기 저항)', '날개가 있어 똑바로 날아가서', '날개 질량이 달라져서', '잘 모르겠어요'],
            nose: ['공기에 덜 막혀서(공기 저항)', '똑바로 날아가서', '앞코 질량이 달라져서', '잘 모르겠어요']
        }
    };
    /* 결과(방향)에 맞춘 까닭 보기 (2026-12-12 점검: 보기가 모두 한 방향 결과만 설명 → '비슷했어요'·반대 결과를 고른 팀은 고를 까닭이 없음)
       dir: down·up·same (정리 문장에서 고른 결과). 뒤에 오차·모르겠어요 보기를 함께 */
    var BECAUSE_DIR = {
        t1: { tablet: {
            down: ['기체가 더 빨리 생겨 압력이 빨리 커져서', '거품이 한꺼번에 많이 나서'],
            up: ['알약이 많아 다 녹는 데 오래 걸려서', '알약이 뭉쳐 물에 닿는 면이 좁아서'],
            same: ['차이가 오차보다 작아서', '뚜껑이 버티는 정도가 그때그때 달라서'],
            tail: ['물·뚜껑이 조금씩 달라 오차가 생겨서', '잘 모르겠어요'] } },
        t2: { mass: {
            down: ['기체가 물까지 함께 들어 올려야 해서', '기체가 미는 힘은 비슷한데 질량이 커져서'],
            up: ['물이 있어 로켓이 똑바로 날아가서', '가벼우면 옆으로 기울어 날아가서'],
            same: ['차이가 오차보다 작아서', '물이 조금이라 질량 차이가 작아서'],
            tail: ['쏠 때마다 조건이 조금씩 달라 오차가 생겨서', '잘 모르겠어요'] } }
    };
    // dir 을 주면(빈 글 = 아직 안 고름) 결과에 맞춘 보기, 안 주면 예전 보기 목록
    function becauseFor(part, k, dir) {
        var bd = BECAUSE_DIR[part] && BECAUSE_DIR[part][k];
        if (bd && dir != null) return dir && bd[dir] ? bd[dir].concat(bd.tail) : [];
        var b = BECAUSE[part] || BECAUSE.t1; return (b[k] || b._).slice();
    }
    // 🔮 예측 까닭 칸의 보기 글 (차시·변인에 맞게)
    var WHY_EG = {
        // 2026-12-12 점검: '많이 넣으면 기체가 많이 생겨서'·'무거우면 덜 올라가서'처럼 결과를 정답처럼 담지 않게 — 바꾸는 것만 쓰고 결과는 ○○
        t1: { _: '예: 많이 넣으면 ○○해서', water: '예: 물이 많으면 ○○해서', temp: '예: 따뜻하면 ○○해서', tablet: '예: 알약이 많으면 ○○해서', piece: '예: 조각이 작으면 ○○해서' },
        t2: { _: '예: 무거우면 ○○해서', mass: '예: 위 통에 물이 있으면 ○○해서', water: '예: 물이 많으면 ○○해서', tablet: '예: 기체가 많으면 ○○해서', fins: '예: 날개가 많으면 ○○해서', nose: '예: 뾰족하면 ○○해서' }
    };
    function whyExample(part, k) { var w = WHY_EG[part] || WHY_EG.t1; return w[k] || w._; }
    // 🔎 우리 팀 물음 (바꿀 것을 고르면 측정·결과·정리 화면 위에)
    var QUESTION = {
        t1: { water: '물을 많이 넣으면 뚜껑이 열리는 시간은 어떻게 될까?', temp: '물을 따뜻하게 하면 뚜껑이 더 빨리 열릴까?', tablet: '발포비타민 양을 바꾸면 ‘펑’까지 걸리는 시간은 어떻게 될까?', piece: '조각을 작게 하면 뚜껑이 더 빨리 열릴까?' },
        t2: { mass: '위 통의 물을 늘리면 로켓 높이는 어떻게 될까?', water: '물을 많이 넣으면 로켓이 더 높이 올라갈까?', tablet: '발포비타민을 더 넣으면 로켓이 더 높이 올라갈까?', fins: '날개 수를 바꾸면 로켓 높이는 어떻게 될까?', nose: '앞코 모양을 바꾸면 로켓 높이는 어떻게 될까?' }
    };
    function teamQuestion(part, k) { return (QUESTION[part] && QUESTION[part][k]) || ''; }
    /* 📏 우리 숫자 (정리 문장의 증거): 바꾼 조건의 값마다 평균 → { labels, means, text, short }
       part 't1' 은 열리는 시간(초), 't2' 는 아이 키의 %. 한 가지 값뿐이면 one: true, norep 은 늘 false (2026-12-06 ① · ② 한 번씩이면 바로 말함, 예전 값 모양만 남김) */
    function evidence(part, p, setup) {
        var defs = part === 't2' ? vars2(setup) : vars1(setup), d = p && defs[p.changed];
        if (!d) return null;
        var plan = planOf(p);
        var rows = byValue(((p && p.trials) || []).filter(function (t) { return d.values.indexOf(t.value) >= 0; }).map(function (t) { return { value: t.value, y: part === 't2' ? t.pct : t.y }; }), d, plan);
        if (!rows.length) return null;
        var unit = function (m) { return part === 't2' ? Math.round(m) + '%' : round(m, 1) + '초'; };
        var labels = rows.map(function (r) { return d.label(r.value); }), means = rows.map(function (r) { return unit(r.mean); });
        // 결과판용 두 값: 계획한 ① · ② 를 둘 다 쟀으면 그 둘, 아니면 처음·끝 (5차 중 2)
        var pair = pairRows(rows, plan), name = d.short || d.name, first = pair[0], last = pair[1];
        var one = rows.length < 2;
        var avgW = rows.some(function (r) { return r.n > 1; }) ? '평균 ' : '';   // 한 번씩만 쟀으면 '평균' 없이 (2026-12-06)
        var text = one ? josa(name, '을를') + ' ' + labels[0] + ' 로 했더니 ' + avgW + means[0]
            : josa(name, '을를') + ' ' + labels.join(' → ') + ' 로 ' + planVerb(d, plan) + ' ' + avgW + means.join(' → ');
        // 계획한 ① → ② 의 결과 방향 (정리 문장과 견줌, 5b 중 3)
        var dir = one ? '' : last.mean > first.mean ? 'up' : last.mean < first.mean ? 'down' : 'same';
        // 선생님 결과판용 (40자 안): 계획한 ① → ② (또는 처음·끝) 값만
        var short = one ? name + ' ' + labels[0] + ': ' + means[0] : name + ' ' + d.label(first.value) + '→' + d.label(last.value) + ': ' + unit(first.mean) + '→' + unit(last.mean);
        // 값은 두 가지 넘는데 같은 조건 반복이 하나도 없으면 오차을 몰라 아직 말할 수 없음 (2026-11-23 가상 수업 4차: 2차시를 값마다 1발씩만 쏴도 결론이 열림)
        // 같은 조건 반복은 빼서(2026-12-06) '반복이 없어 아직 말할 수 없음' 도 없음 — ① · ② 한 번씩이면 결과를 말함
        var norep = false;
        return { one: one, norep: norep, labels: labels, means: means, text: text, short: cleanShort(short), rows: rows, dir: dir };
    }
    // 조사 (5b 하 5 '온도을(를)'): 끝 글자가 한글이면 받침에 맞춰 하나로, 숫자·기호로 끝나면 '을(를)' 그대로
    function josa(word, pair) {
        var w = String(word == null ? '' : word), c = w.charCodeAt(w.length - 1), a = pair.charAt(0), b = pair.charAt(1);
        if (!(c >= 0xac00 && c <= 0xd7a3)) return w + a + '(' + b + ')';
        return w + ((c - 0xac00) % 28 ? a : b);
    }
    /* ① · ② 한 번씩 잰 결과 (2026-12-06 '①→② 한 번씩 보고 도전'): 계획한 ① 값·② 값의 (마지막) 결과와 방향
       → { a, b, ya, yb, dir: 'up'|'down'|'same', fast: '①'|'②'|'' } — 1차시 dir 은 시간, 2차시는 높이(%) 기준. 거의 같으면 'same' */
    var SMALL = { t1: 2, t2: 10 };   // 초 · %p
    var SMALL_TXT = '🤏 차이가 작아요 — 한 번만 쟀으니 다시 재면 달라질 수도 있어요';
    function pairOutcome(part, p) {
        var plan = planOf(p); if (!plan) return null;
        var key = part === 't2' ? 'pct' : 'y', last = function (v) { var r = null; ((p && p.trials) || []).forEach(function (t) { if (String(t.value) === String(v) && isFinite(t[key])) r = t[key]; }); return r; };
        var ya = last(plan[0]), yb = last(plan[1]);
        if (ya == null || yb == null) return { a: plan[0], b: plan[1], ya: ya, yb: yb, dir: '', done: false };
        var tol = part === 't2' ? 3 : Math.max(0.3, Math.abs(ya) * 0.05);
        var dir = Math.abs(yb - ya) <= tol ? 'same' : yb > ya ? 'up' : 'down';
        // 🤏 차이가 작음 (2026-12-06 최종 2회 판정 뒤 선생님 고름): 1차시 2초 이하 · 2차시 10 %p 이하 — 한 번씩만 쟀으니 다시 재면 달라질 수 있음
        var small = Math.abs(yb - ya) <= (part === 't2' ? SMALL.t2 : SMALL.t1) + 1e-9;
        return { a: plan[0], b: plan[1], ya: ya, yb: yb, dir: dir, done: true, small: small };
    }
    function planOf(p) { var pl = p && p.plan; return Array.isArray(pl) && pl.length === 2 && String(pl[0]) !== String(pl[1]) ? pl : null; }
    // 견줄 두 줄: 계획한 ① · ② 가 둘 다 있으면 그 둘, 아니면 처음·끝
    function pairRows(rows, plan) {
        if (plan) {
            var a = rows.filter(function (r) { return String(r.value) === String(plan[0]); })[0], b = rows.filter(function (r) { return String(r.value) === String(plan[1]); })[0];
            if (a && b) return [a, b];
        }
        return [rows[0], rows[rows.length - 1]];
    }
    // 정리 문장의 말: ① → ② 가 늘림이면 '늘렸더니', 줄임이면 '줄였더니', 모양처럼 크기가 없거나 계획이 없으면 '바꿨더니' (5차 중 1)
    function planVerb(def, plan) {
        if (!def || def.cat || !plan) return '바꿨더니';
        var a = axisValue(def, plan[0]), b = axisValue(def, plan[1]);
        return b > a ? '늘렸더니' : b < a ? '줄였더니' : '바꿨더니';
    }
    /* 반복 오차: 같은 조건 반복의 가장 작은 값~가장 큰 값. 계획한 ① · ② (없으면 처음·끝) 값의 범위가 겹치면 '오차 안' */
    function spread(rows, plan) {
        rows = (rows || []).map(function (r) { var ys = r.ys || []; return { value: r.value, n: ys.length, lo: Math.min.apply(null, ys), hi: Math.max.apply(null, ys) }; });
        var rep = rows.some(function (r) { return r.n >= 2; });
        if (rows.length < 2 || !rep) return { rows: rows, rep: rep, verdict: '' };
        var ab = pairRows(rows, plan), a = ab[0], b = ab[1];
        // 견주는 두 값 모두 2번 이상 재야 오차을 앎 — 한 번만 잰 값이 있으면 '더 재야 해요' (6차 상 3)
        if (a.n < 2 || b.n < 2) return { rows: rows, rep: rep, pair: [a.value, b.value], verdict: 'more', need: (a.n < 2 ? [a.value] : []).concat(b.n < 2 ? [b.value] : []) };
        return { rows: rows, rep: rep, pair: [a.value, b.value], verdict: a.lo <= b.hi && b.lo <= a.hi ? 'overlap' : 'clear' };
    }
    function cleanShort(t) { return String(t == null ? '' : t).replace(/[\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 40); }

    // 예측과 왜 달랐을까? (고르기형)
    var WHY = [
        { k: 'speed', t: '기체가 생각보다 빨리(또는 늦게) 생겼어요', fb: '발포비타민 양·조각 크기에 따라 기체가 쌓이는 빠르기가 달라질 수 있어요. 우리 팀이 잰 값에서 어떻게 달라졌는지 다시 보며 확인해 봐요.' },   // 2026-12-11 선생님 '논리로만 파악하려는 경향' → 방향을 사실로 말하지 않고 잰 값으로 확인
        { k: 'lid', t: '뚜껑이 꽉(또는 헐겁게) 닫혔어요', fb: '기체가 뚜껑을 얼마나 세게 밀어야 열리는지가 달라져요. 닫는 방법도 같게 하면 좋아요.' },
        { k: 'amount', t: '물이나 발포비타민 양이 조금 달랐어요', fb: '계량스푼·스포이트로 같은 양을 맞추면 결과가 더 고르게 나와요.' },
        { k: 'hand', t: '시간을 재는 손이 늦었어요', fb: '녹화로 재고 영상에서 ‘펑’ 장면을 고르면 손보다 정확해요.' },
        { k: 'right', t: '예측이 거의 맞았어요!', fb: '우리 결과 표를 보고 다음 조건의 시간도 예측해 보세요.' }
    ];

    // 재 본 값의 가짓수 (같은 조건 반복은 하나로): '한 가지 바꿔 한 번 더' — 2 가지 이상이어야 그래프·도전으로
    function valueKinds(trials) { var seen = {}; (trials || []).forEach(function (t) { if (t && t.value != null && isFinite(t.y != null ? t.y : t.pct)) seen[String(t.value)] = 1; }); return Object.keys(seen).length; }
    /* 선생님께 보낼 요약 (아이 키 cm·영상은 보내지 않음) */
    function summary(st, setup) {
        var s = mergeSetup(setup), sc = score(st.quiz);
        var t1 = (st.t1 && st.t1.trials) || [], t2 = (st.t2 && st.t2.trials) || [];
        var ch1 = (st.t1 && st.t1.challenge) || [], ch2 = (st.t2 && st.t2.challenge) || [];
        var best = function (list) { var b = null; list.forEach(function (c) { if (isFinite(c.diff) && (!b || Math.abs(c.diff) < Math.abs(b.diff))) b = c; }); return b; };
        var b1 = best(ch1), b2 = best(ch2);
        var ch = conceptChanges(st.think && st.think.first, st.think && st.think.last);
        var out = { '팀 점수': sc.points, '퀴즈 맞힘': sc.correct, '열림 측정 수': t1.length + ch1.length };
        if (b1) { out['시간 도전 차이(초)'] = round(b1.diff, 1); out['시간 도전 성공'] = Math.abs(b1.diff) <= s.tolTime + 1e-9 ? 1 : 0; }
        out['로켓 발사 수'] = t2.length + ch2.length;
        // 바꾼 조건의 값 가짓수 (1 이하 = 아직 한 가지 값으로만 잼 → 교사 발표 화면 '값 안 바꾼 팀')
        // 2026-11-27: 두 칸을 한 칸으로 ('1차시·2차시', 예 '2·1') — 요약 칸 20개 안에 '만들기' 자리를 내려고. 교사 화면은 예전 두 칸도 읽음
        //  6차 중 6: 두 값은 쟀는데 견줄 ① · ② 가운데 한 번만 잰 값이 있으면 뒤에 '*' (예 '2*·0' → 교사 📋 '📏 한 번만 잰 값')
        var rep = function (part) {
            var p = st[part] || {}, defs = part === 't2' ? vars2(s) : vars1(s), d = defs[p.changed];
            if (!d || valueKinds(p.trials) < 2) return '';
            var plan = planOf(p), sp = spread(byValue((p.trials || []).map(function (t) { return { value: t.value, y: part === 't2' ? t.pct : t.y }; }), d, plan), plan);
            return '';   // 2026-12-06: 같은 조건 반복을 빼서 '한 번만 잰 값' 표시는 쓰지 않음 (예전 줄의 '*' 는 교사 화면이 읽기만)
        };
        out['값 가짓수'] = valueKinds(t1) + rep('t1') + '·' + valueKinds(t2) + rep('t2');
        // 🛠 만들기 (2026-11-27 가상 수업 5차 상 1): 2차시 만들기 화면을 연 팀만 — 1 다 만듦 · 0 아직 (교사 📋 진행 상황 '챙길 팀')
        if (st.build) out['만들기'] = st.build.done ? 1 : 0;
        // 예측·정리 문장 (교사 결과판 '💬 생각'): 짧은 글만, 40자까지
        ['t1', 't2'].forEach(function (k, i) {
            var p = st[k] || {}, G = GUESS[k], n = (i + 1) + '차시';
            // 예측 = '짧아짐(까닭)' 한 칸 (요약 칸은 20개까지)
            if (p.guess && G.word[p.guess.dir]) out[n + ' 예측'] = cleanShort(G.word[p.guess.dir] + (p.guess.why ? '(' + p.guess.why + ')' : ''));
            var c = st.concl && st.concl[k], ev = p.changed && p.trials && p.trials.length ? evidence(k, p, s) : null;
            // 한 가지 값만 잰 차시는 결과를 말할 수 없음 (결과 없는 결론 막기)
            if (ev && (ev.one || ev.norep)) out[n + ' 결과'] = '아직 말할 수 없음';
            else {
                if (c && G.word[c.dir]) out[n + ' 결과'] = G.word[c.dir];
                if (c && c.why) out[n + ' 까닭'] = cleanShort(c.why);
            }
            // 📏 증거: 바꾼 것과 우리 숫자 (예: '물의 온도 30 °C→50 °C: 14.2초→9.8초')
            if (ev) out[n + ' 증거'] = ev.short;
        });
        // 🎯 도전 장면 (교사 결과판 📷 ▶): 차시마다 한 글자 — v 사진+영상 · p 사진만 · x 얼굴 가리기를 못 해 안 보냄 · n 팀이 확인하고 안 보냄 · - 없음
        // (2026-11-23 '결과판에서 최고 높이는 필요 없어' → 그 칸 대신. 요약 칸은 20개까지)
        var md = st.media || {}, mc = function (k) { return /^[vgpxn]$/.test(md[k] || '') ? md[k] : '-'; };
        if (md.t1 || md.t2) out['도전 장면'] = mc('t1') + mc('t2');
        if (b2) { out['높이 도전 차이(%)'] = Math.round(b2.diff); out['높이 도전 성공'] = Math.abs(b2.diff) <= s.tolPct + 1e-9 ? 1 : 0; }
        out['생각 바뀜 ✨'] = ch.filter(function (c) { return c.sparkle; }).length;
        return out;
    }
    // 보낼 자료 (교사 JSON 내려받기용, 숫자·고른 것만)
    function payload(st) {
        var t1 = st.t1 || {}, t2 = st.t2 || {};
        var pick = function (list, keys) { return (list || []).map(function (x) { var o = {}; keys.forEach(function (k) { if (x[k] !== undefined) o[k] = x[k]; }); return o; }); };
        return {
            v: 1, stage: st.stage || '',
            think: { first: (st.think && st.think.first) || {}, last: (st.think && st.think.last) || {} },
            quiz: st.quiz || {},
            t1: { changed: t1.changed || '', plan: Array.isArray(t1.plan) ? t1.plan.slice(0, 2) : null, base: t1.base || {}, trials: pick(t1.trials, ['value', 'predict', 'y', 'method', 'at']), why: t1.why || '', challenge: pick(t1.challenge, ['value', 'predict', 'y', 'diff', 'ok', 'method', 'at']) },
            t2: { changed: t2.changed || '', plan: Array.isArray(t2.plan) ? t2.plan.slice(0, 2) : null, base: t2.base || {}, trials: pick(t2.trials, ['value', 'pct', 'method', 'hand', 'at']), challenge: pick(t2.challenge, ['value', 'pct', 'diff', 'ok', 'method', 'hand', 'at']) },
            guess: { t1: t1.guess || null, t2: t2.guess || null }, concl: st.concl || {},
            // 🛠 만들기 (2026-11-27): 네 단계 체크·다 만들었어요 (교사 발표 보기 '다 만든 팀 N / M')
            build: { done: !!(st.build && st.build.done), n: st.build && st.build.steps ? Object.keys(st.build.steps).filter(function (k) { return st.build.steps[k]; }).length : 0 }
        };
    }

    return {
        DEFAULT_SETUP: DEFAULT_SETUP, mergeSetup: mergeSetup, valueKinds: valueKinds, EASY: EASY, KEY_WORDS: KEY_WORDS, easyLine: easyLine, GUESS: GUESS, BECAUSE: BECAUSE, becauseFor: becauseFor, whyExample: whyExample, teamQuestion: teamQuestion, evidence: evidence, spread: spread, cleanShort: cleanShort, PIECES: PIECES, NOSES: NOSES, tabletLabel: tabletLabel, vars1: vars1, vars2: vars2,
        range: range, stepIn: stepIn, axisValue: axisValue, mean: mean, sd: sd, round: round, byValue: byValue, planVerb: planVerb, josa: josa, pairOutcome: pairOutcome, SMALL: SMALL, SMALL_TXT: SMALL_TXT, planOf: planOf, targetDiff: targetDiff,
        heightPct: heightPct, cmFrom: cmFrom, HAND: HAND, handPct: handPct,
        DEF: DEF, CONCEPTS: CONCEPTS, QUIZ: QUIZ, quizPoints: quizPoints, score: score, conceptChanges: conceptChanges, optText: optText, WHY: WHY,
        summary: summary, payload: payload
    };
});
