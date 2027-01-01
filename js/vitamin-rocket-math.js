// 고등학교 발포 비타민 로켓 — 계산·변인 통제 점검·가설 판정·평가 기준 (브라우저·Node 공용, 시험 tests/vitamin-rocket-math.test.cjs)
// 가족 행사용 필름통 로켓(js/film-rocket-math.js)과는 따로: 이 실험은 '가설 검증'과 '변인 통제'를 평가하는 보고서 실험(exp 'vrocket').
//   회차(run) = { no, cond: { water, tablet, temp, piece, mass }, tWait(s), tFlight(s), how: 'timer'|'video'|'sim', at }
//   높이 h = g·t² / 8 (뜬 시간 t 동안 올라갔다 내려옴, 공기 저항 무시)
(function (root, factory) {
    var api = factory();
    if (typeof module === 'object' && module.exports) module.exports = api;
    else root.VRocketMath = api;
})(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    var G = 9.8;
    var PIECES = { whole: '통째로', half: '반 조각', quarter: '4조각' };
    var PIECE_ORDER = ['whole', 'half', 'quarter'];
    // 변인: kind 'num' 은 숫자(tol = 이 안이면 같은 값), 'cat' 은 고르기
    var VARS = {
        water: { name: '물의 양', unit: 'mL', kind: 'num', tol: 0.5, base: 10 },
        tablet: { name: '발포 비타민 양', unit: '알', kind: 'num', tol: 0.01, base: 1 },
        temp: { name: '물의 온도', unit: '°C', kind: 'num', tol: 3, base: 20 },
        piece: { name: '조각 크기', unit: '', kind: 'cat', base: 'whole' },
        mass: { name: '로켓에 붙인 점토', unit: 'g', kind: 'num', tol: 0.5, base: 0 }
    };
    var KEYS = ['water', 'tablet', 'temp', 'piece', 'mass'];
    var METRICS = { wait: { name: '발사까지 걸린 시간', short: '발사까지', unit: 's' }, h: { name: '최고 높이', short: 'h', unit: 'm' } };

    function num(v) { var n = Number(v); return isFinite(n) ? n : NaN; }
    function round(v, d) { if (!isFinite(v)) return NaN; var p = Math.pow(10, d == null ? 2 : d); return Math.round(v * p) / p; }
    function fmt(v, d) { return isFinite(v) ? String(round(v, d == null ? 2 : d)) : '–'; }
    function tabletLabel(q) {
        q = num(q);
        var m = { 0.25: '¼', 0.5: '½', 0.75: '¾', 1: '1', 1.25: '1¼', 1.5: '1½', 2: '2' };
        return (m[q] || fmt(q, 2)) + ' 알';
    }
    function valLabel(key, v) {
        var d = VARS[key];
        if (!d) return String(v);
        if (key === 'piece') return PIECES[v] || String(v || '–');
        if (key === 'tablet') return tabletLabel(v);
        return isFinite(num(v)) ? fmt(num(v), 1) + ' ' + d.unit : '–';
    }
    function condLabel(c) { return KEYS.map(function (k) { return valLabel(k, c && c[k]); }).join(' · '); }
    function cleanCond(c) {
        c = c || {};
        var o = {};
        KEYS.forEach(function (k) {
            if (k === 'piece') o.piece = PIECES[c.piece] ? c.piece : VARS.piece.base;
            else { var n = num(c[k]); o[k] = isFinite(n) ? n : VARS[k].base; }
        });
        return o;
    }
    function sameVal(key, a, b) {
        var d = VARS[key];
        if (d.kind === 'cat') return String(a) === String(b);
        return Math.abs(num(a) - num(b)) <= d.tol + 1e-9;
    }
    // 두 조건에서 다른 변인 key 들
    function condDiff(a, b) { return KEYS.filter(function (k) { return !sameVal(k, a[k], b[k]); }); }

    function height(tFlight) { var t = num(tFlight); return t > 0 ? round(G * t * t / 8, 2) : NaN; }
    function metricOf(run, m) { return m === 'h' ? height(run.tFlight) : num(run.tWait); }

    function stat(list) {
        var a = (list || []).map(num).filter(isFinite);
        if (!a.length) return null;
        var mean = a.reduce(function (s, x) { return s + x; }, 0) / a.length;
        var min = Math.min.apply(null, a), max = Math.max.apply(null, a);
        return { n: a.length, mean: round(mean, 2), min: round(min, 2), max: round(max, 2), range: round(max - min, 2) };
    }

    // 🧪 연습용 값(how: 'sim')은 실제로 잰 값이 아님 → 판정 · 자동 점검 · 선생님께 가는 요약에서 뺌 (2026-12-30, 연수 가상 검증에서 진짜 값과 섞였음)
    function isSim(r) { return !!r && r.how === 'sim'; }
    function measured(runs) { return (runs || []).filter(function (r) { return !isSim(r); }); }

    // 같은 조건끼리 묶기 (온도는 ±3 °C 안이면 같은 조건). 연습용 값은 같은 조건이어도 따로 묶음(sim: true)
    function groups(runs) {
        var gs = [];
        (runs || []).forEach(function (r) {
            var c = cleanCond(r.cond), g = null;
            for (var i = 0; i < gs.length; i++) if (gs[i].sim === isSim(r) && !condDiff(gs[i].cond, c).length) { g = gs[i]; break; }
            if (!g) { g = { no: gs.length + 1, cond: c, label: condLabel(c), sim: isSim(r), runs: [] }; gs.push(g); }
            g.runs.push(r);
        });
        gs.forEach(function (g) {
            var one = valLabel('temp', g.cond.temp), t = tempLabel(g.runs, one);
            if (t !== one) g.label = KEYS.map(function (k) { return k === 'temp' ? t : valLabel(k, g.cond[k]); }).join(' · ');
            g.wait = stat(g.runs.map(function (r) { return metricOf(r, 'wait'); }));
            g.h = stat(g.runs.map(function (r) { return metricOf(r, 'h'); }));
        });
        return gs;
    }

    // 계획 값 글('10 mL', '½ 알', '4조각' …)을 그 변인 값으로
    function parsePlanVal(key, text) {
        var t = String(text == null ? '' : text).trim();
        if (!t || !VARS[key]) return null;
        if (key === 'piece') {
            if (/가루|4|네|quarter/.test(t)) return 'quarter';
            if (/반|half|2\s*조각|두/.test(t)) return 'half';
            if (/통|한\s*알|whole|1\s*조각/.test(t)) return 'whole';
            return null;
        }
        if (key === 'tablet') {
            var fr = { '¼': 0.25, '½': 0.5, '¾': 0.75 }, m0 = /(\d+)?\s*([¼½¾])/.exec(t);
            if (m0) return (m0[1] ? Number(m0[1]) : 0) + fr[m0[2]];
            var mf = /(\d+)\s*\/\s*(\d+)/.exec(t);
            if (mf && Number(mf[2])) return Number(mf[1]) / Number(mf[2]);
        }
        var m = /-?\d+(?:\.\d+)?/.exec(t);
        return m ? Number(m[0]) : null;
    }

    // 기준 조건: 바꿀 것을 뺀 나머지가 가장 많이 같은 회차들의 조건 (같으면 먼저 잰 쪽). 처음 회차 하나가 어긋나도 나머지가 모두 ⚠ 로 몰리지 않게
    function refCond(runs, change) {
        var best = null;
        runs.forEach(function (r) {
            var c = cleanCond(r.cond), n = 0;
            runs.forEach(function (q) { if (!condDiff(c, cleanCond(q.cond)).filter(function (k) { return k !== change; }).length) n++; });
            if (!best || n > best.n) best = { c: c, n: n };
        });
        return best ? best.c : null;
    }
    // 변인 값의 차례 (숫자는 그대로, 조각 크기는 통째로 → 반 → 4조각)
    function levelRank(key, v) { return VARS[key].kind === 'cat' ? PIECE_ORDER.indexOf(v) : num(v); }
    // ±3 °C 안이라 한 조건으로 묶은 회차의 온도가 서로 다르면 그 범위를 적음 ('19~21 °C') — 한 값만 보이면 다르게 잰 줄 모름
    function tempLabel(runs, same) {
        var ts = runs.map(function (r) { return cleanCond(r.cond).temp; }).filter(isFinite), lo = Math.min.apply(null, ts), hi = Math.max.apply(null, ts);
        return ts.length && lo !== hi ? fmt(lo, 1) + '~' + fmt(hi, 1) + ' ' + VARS.temp.unit : same;
    }
    // 변인 통제 점검: 바꿀 것(change) 말고 다른 것이 바뀐 회차를 찾는다. 기준 = refCond
    //  → { change, ref, mixed: [{ run, keys, names }], levels: [{ value, label, runs(통제된 것만) }], others }
    function control(runs, change) {
        runs = (runs || []).slice();
        var out = { change: change || '', ref: null, mixed: [], levels: [], others: [] };
        if (!runs.length) return out;
        var ref = change ? refCond(runs, change) : cleanCond(runs[0].cond);
        out.ref = ref;
        var others = {};
        runs.forEach(function (r) {
            var c = cleanCond(r.cond), d = condDiff(ref, c);
            var extra = change ? d.filter(function (k) { return k !== change; }) : (d.length >= 2 ? d : []);
            extra.forEach(function (k) { others[k] = 1; });
            if (extra.length) { out.mixed.push({ run: r, keys: extra, names: extra.map(function (k) { return VARS[k].name; }) }); return; }
            if (!change) return;
            var v = c[change], lv = null;
            for (var i = 0; i < out.levels.length; i++) if (sameVal(change, out.levels[i].value, v)) { lv = out.levels[i]; break; }
            if (!lv) { lv = { value: v, label: valLabel(change, v), runs: [], first: out.levels.length }; out.levels.push(lv); }
            lv.runs.push(r);
        });
        if (change === 'temp') out.levels.forEach(function (l) { l.label = tempLabel(l.runs, l.label); });
        // 표 · 그래프는 작은 값부터 (먼저 잰 순서는 first 에 — 판정의 ① 고르기에 씀)
        if (change) out.levels.sort(function (a, b) { return levelRank(change, a.value) - levelRank(change, b.value); });
        out.others = Object.keys(others).map(function (k) { return VARS[k].name; });
        // 변인 카드를 안 정했을 때 — 달라진 변인이 하나뿐이면 그것을 바꿀 것으로 본다(점검용)
        if (!change) {
            var d1 = {};
            runs.forEach(function (r) { condDiff(ref, cleanCond(r.cond)).forEach(function (k) { d1[k] = 1; }); });
            out.guess = Object.keys(d1).length === 1 ? Object.keys(d1)[0] : '';
        }
        return out;
    }

    // 예상(변인 카드의 predict key) → 볼 값과 방향
    var PREDICT = {
        faster: { metric: 'wait', dir: -1, label: '② 에서 더 빨리 발사될 것이다 (걸린 시간이 짧아짐)' },
        slower: { metric: 'wait', dir: 1, label: '② 에서 더 늦게 발사될 것이다 (걸린 시간이 길어짐)' },
        higher: { metric: 'h', dir: 1, label: '② 에서 더 높이 올라갈 것이다' },
        lower: { metric: 'h', dir: -1, label: '② 에서 덜 올라갈 것이다' },
        same: { metric: '', dir: 0, label: '① 과 ② 가 거의 같을 것이다' }
    };
    function defaultMetric(change) { return change === 'mass' || change === 'water' ? 'h' : 'wait'; }   // 첫 물음이 '물의 양 → 어느 쪽이 더 높이'

    // 가설 글이 무엇을 말하나: 높이만 말하면 'h', 발사 시간만 말하면 'wait', 둘 다이거나 알 수 없으면 '' (판정이 가설과 다른 값으로 '지지' 를 내지 않게)
    function metricOfText(t) {
        t = String(t || '');
        var h = /높|덜 올라|더 올라/.test(t), w = /빨리|빠르|늦게|늦어|느리|걸린 시간|발사 시간|발사까지|먼저 발사/.test(t);
        return h === w ? '' : h ? 'h' : 'wait';
    }

    // 가설 판정: plan = { change, val1, val2, predict }, metric 은 없으면 예상에서
    //  → { state: 'none'|'nochange'|'onelevel'|'norep'|'unclear'|'clear', a, b, diff, jitter, dir, metric, verdict: 'support'|'reject'|'hold', why, text }
    //  연습용 값은 빼고 판정함. practice 가 true 면 연습용 값까지 넣어 봄(화면에서 '연습'이라고 밝히는 줄에만 씀)
    function verdict(runs, plan, metric, practice) {
        if (!practice) runs = measured(runs);
        plan = plan || {};
        var change = plan.change || '', p = PREDICT[plan.predict] || null;
        metric = metric || (p && p.metric) || defaultMetric(change);
        var res = { metric: metric, verdict: 'hold', state: 'none' };
        if (!(runs || []).length) { res.why = '아직 잰 회차가 없음.'; return res; }
        // 가설은 높이인데 예상에서 고른 것이 발사 시간이면(또는 반대) 그 값으로 가설을 판정할 수 없음 (2026-12-29 연수 가상 검증)
        if (plan.hypMetric && p && p.metric && p.metric !== plan.hypMetric) { res.state = 'othermetric'; res.why = '가설은 ' + METRICS[plan.hypMetric].name + ', 예상은 ' + METRICS[p.metric].name + ' — 변인 카드의 예상을 가설과 같은 값으로 고르기.'; return res; }
        if (!change) { res.state = 'nochange'; res.why = '변인 카드에서 바꿀 것을 먼저 정하기.'; return res; }
        var ctl = control(runs, change), lv = ctl.levels.slice().sort(function (a, b) { return a.first - b.first; });   // 먼저 잰 순서
        res.mixed = ctl.mixed.length;
        if (lv.length < 2) { res.state = 'onelevel'; res.why = (ctl.mixed.length ? '⚠ 다른 조건도 함께 바뀐 회차는 견주기에서 뺌. ' : '') + '바꿀 것(' + VARS[change].name + ')을 두 가지 값으로 재야 견줄 수 있음.'; return res; }
        // ① · ② 고르기: 계획 값과 맞는 묶음, 없으면 먼저 잰 두 값
        var v1 = parsePlanVal(change, plan.val1), v2 = parsePlanVal(change, plan.val2);
        function find(v) { if (v == null) return null; for (var i = 0; i < lv.length; i++) if (sameVal(change, lv[i].value, v)) return lv[i]; return null; }
        var A = find(v1) || lv[0], B = find(v2);
        if (!B || B === A) B = lv.filter(function (x) { return x !== A; })[0];
        var sa = stat(A.runs.map(function (r) { return metricOf(r, metric); })), sb = stat(B.runs.map(function (r) { return metricOf(r, metric); }));
        res.a = { label: A.label, stat: sa }; res.b = { label: B.label, stat: sb };
        if (!sa || !sb) { res.state = 'onelevel'; res.why = METRICS[metric].name + ' 값이 없는 회차가 있음.'; return res; }
        res.diff = round(sb.mean - sa.mean, 2);
        res.jitter = round(Math.max(sa.range, sb.range), 2);
        res.dir = res.diff > 0 ? 1 : res.diff < 0 ? -1 : 0;
        if (sa.n < 2 || sb.n < 2) { res.state = 'norep'; res.why = '한 번만 잰 조건이 있어 오차를 모름 — 같은 조건으로 더 재기 (3번 권장).'; }
        else if (Math.abs(res.diff) > res.jitter + 1e-9) res.state = 'clear';
        else { res.state = 'unclear'; res.why = '①·② 차이(' + fmt(Math.abs(res.diff)) + ' ' + METRICS[metric].unit + ')가 오차(' + fmt(res.jitter) + ' ' + METRICS[metric].unit + ')보다 크지 않음.'; }
        if (!p) { res.why = res.why || '변인 카드에서 예상을 고르면 판정해 줌.'; return res; }
        if (p.dir === 0) {
            if (res.state === 'clear') { res.verdict = 'reject'; res.why = '차이가 오차보다 커서 "거의 같다"와 맞지 않음.'; }
            else if (res.state === 'unclear' && Math.min(sa.n, sb.n) >= 3) { res.verdict = 'support'; res.why = '3번 이상 재도 차이가 오차 안임.'; }
        } else if (res.state === 'clear') {
            res.verdict = res.dir === p.dir ? 'support' : 'reject';
            res.why = res.verdict === 'support' ? '예상한 방향으로, 오차보다 크게 달라짐.' : '예상과 반대 방향으로 오차보다 크게 달라짐.';
        }
        // 두 번씩만 잰 자료는 방향만 말하고 판정은 미룸 — 설명 장 '3번 이상 재야 오차를 앎'과 같게 (2027-01-02 연수 가상 검증)
        if (res.verdict !== 'hold' && Math.min(sa.n, sb.n) < 3) {
            res.lean = res.verdict; res.verdict = 'hold';
            res.why = '지금 값은 ' + VERDICT_NAMES[res.lean] + ' 쪽이지만 2번만 잰 조건이 있음 — 조건마다 3번 이상 재고 판정하기.';
        }
        return res;
    }
    var VERDICT_NAMES = { support: '지지', reject: '기각', hold: '판단 보류' };
    // 예상 ↔ 결과 칸(ReportAI vars.result)용 방향 key
    function resultDir(v) {
        if (!v || !(v.state === 'clear' || v.state === 'unclear')) return 'unknown';
        if (v.state === 'unclear') return 'same';
        if (v.metric === 'h') return v.dir > 0 ? 'higher' : 'lower';
        return v.dir < 0 ? 'faster' : 'slower';
    }
    function verdictText(v) {
        if (!v || !v.a) return v && v.why ? v.why : '아직 결과가 없음.';
        var u = METRICS[v.metric].unit, nm = METRICS[v.metric].name;
        var s = '① ' + v.a.label + ' ' + nm + ' 평균 ' + fmt(v.a.stat.mean) + ' ' + u + ' (오차 범위 ' + fmt(v.a.stat.range) + ', ' + v.a.stat.n + '번) → ② ' + v.b.label + ' ' + fmt(v.b.stat.mean) + ' ' + u + ' (오차 범위 ' + fmt(v.b.stat.range) + ', ' + v.b.stat.n + '번). 차이 ' + fmt(v.diff) + ' ' + u + '.';
        return s + (v.why ? ' ' + v.why : '');
    }

    // ---------- 평가 기준 (가설 검증 · 변인 통제 중심) ----------
    // auto: 이 페이지가 자료로 수준을 매겨 볼 수 있는 기준. text: 글(보고서)을 읽어야 하는 기준 — 선생님·AI 채점 몫.
    var RUBRIC = {
        exp: 'vrocket',
        title: '발포 비타민 로켓 — 가설 검증 · 변인 통제',
        levels: ['상', '중', '하'],
        criteria: [
            { key: 'hyp', name: '가설 설정', weight: 20, from: ['hypothesis', 'design'],
                desc: { 상: '"(조작 변인)을 ①→② 로 바꾸면 (종속 변인)이 ~할 것이다" 처럼 재서 확인할 수 있게 쓰고, 기체 발생·압력·반응 속도로 까닭을 댐.', 중: '방향은 있으나 까닭이 없거나 무엇을 잴지(종속 변인)가 흐림.', 하: '확인할 수 없는 문장이거나 바꿀 것·잴 것이 없음.' } },
            { key: 'ctrl', name: '변인 통제', weight: 25, auto: true, from: ['design', 'data'],
                desc: { 상: '바꿀 것은 하나, 같게 둘 것을 적고 실제 측정에서도 같게 지킴 (⚠ 함께 바뀐 회차 없음).', 중: '바꿀 것은 하나지만 함께 바뀐 회차가 있음 (견주기에서 뺄 수 있음).', 하: '두 가지 이상이 함께 바뀌어 원인을 가릴 수 없거나 바꿀 것을 정하지 않음.' } },
            { key: 'data', name: '반복 측정', weight: 20, auto: true, from: ['data'],
                desc: { 상: '두 조건 이상을 조건마다 3번 이상 잼.', 중: '두 조건을 쟀으나 2번만 잰 조건이 있음.', 하: '한 조건만 쟀거나 한 번씩만 잼.' } },
            { key: 'verify', name: '가설 검증 (판정)', weight: 25, auto: true, from: ['analysis', 'verdict', 'conclusion'],
                desc: { 상: '①·② 차이와 오차(범위)를 숫자로 견주어 지지·기각·판단 보류를 정했고, 자료와 맞음.', 중: '판정은 자료와 맞지만 숫자 근거나 오차 비교가 빠짐.', 하: '판정이 없거나 자료와 맞지 않음 (오차 안의 차이로 "지지" 등).' } },
            { key: 'limit', name: '한계와 개선', weight: 10, from: ['verdict', 'conclusion'],
                desc: { 상: '반응 시간·뚜껑 상태·온도 변화 같은 오차 원인과 줄이는 구체적 방법을 씀.', 중: '오차 원인만 씀.', 하: '쓰지 않음.' } }
        ]
    };

    // 보고서 글에서 학생 판정 읽기: '[판정] 지지' 또는 글 속 '지지/기각'
    function studentVerdict(text) {
        var t = String(text || '');
        var m = /\[판정\]\s*(지지|기각|판단(?: 보류|하기 어려움))/.exec(t);
        if (m) return m[1] === '지지' ? 'support' : m[1] === '기각' ? 'reject' : 'hold';
        if (/기각/.test(t)) return 'reject';
        if (/판단하기 어려|판정(을|할 수)? (못|없)|보류/.test(t)) return 'hold';
        if (/지지/.test(t)) return 'support';
        return '';
    }

    // 자료로 매길 수 있는 기준 셋(ctrl·data·verify)의 수준과 근거. text = { verdict, conclusion, analysis } 보고서 글
    function autoCheck(runs, plan, text) {
        runs = measured(runs);
        plan = plan || {};
        var out = {}, change = plan.change || '';
        var ctl = control(runs, change), lv = ctl.levels;
        // 변인 통제
        if (!change) out.ctrl = { level: '하', why: '변인 카드에서 바꿀 것을 아직 정하지 않음.' };
        else if (!(runs || []).length) out.ctrl = { level: '하', why: '아직 잰 회차가 없음.' };
        else if (!ctl.mixed.length) out.ctrl = { level: lv.length >= 2 ? '상' : '중', why: lv.length >= 2 ? '바꾼 것은 ' + VARS[change].name + ' 하나, 나머지는 모두 같았음.' : '아직 한 조건만 잼 (나머지는 같게 지킴).' };
        else out.ctrl = { level: lv.length >= 2 ? '중' : '하', why: '⚠ ' + ctl.mixed.length + '회차에서 ' + ctl.others.join('·') + '도 함께 바뀜' + (lv.length >= 2 ? ' (견주기에서 뺌).' : ' — 원인을 가릴 수 없음.') };
        // 반복
        var ns = lv.map(function (l) { return l.runs.length; }), minN = ns.length ? Math.min.apply(null, ns) : 0;
        if (lv.length >= 2 && minN >= 3) out.data = { level: '상', why: lv.length + '조건 × ' + ns.join('·') + '번' };
        else if (lv.length >= 2 && minN >= 2) out.data = { level: '중', why: lv.length + '조건 × ' + ns.join('·') + '번 — 3번이면 더 믿을 수 있음.' };
        else out.data = { level: '하', why: lv.length < 2 ? '두 조건을 견줄 수 있게 재야 함.' : '한 번만 잰 조건이 있음 (' + ns.join('·') + '번).' };
        // 가설 판정
        var v = verdict(runs, plan), t = text || {}, all = [t.verdict, t.conclusion, t.analysis].join('\n');
        var mine = studentVerdict(t.verdict || t.conclusion || '');
        var hasNum = /\d/.test(String(t.verdict || '') + String(t.conclusion || '') + String(t.analysis || ''));
        var mentionsSpread = /오차|흔들|범위|↕|반복/.test(all);
        out.verify = { data: v.verdict, mine: mine };
        if (!mine) { out.verify.level = '하'; out.verify.why = '보고서에 가설 판정(지지·기각·판단 보류)이 아직 없음.'; }
        else if (v.lean && mine === v.lean) { out.verify.level = '중'; out.verify.why = '방향은 자료와 맞음 — 조건마다 3번 이상 재야 "' + VERDICT_NAMES[mine] + '"라고 말할 수 있음.'; }
        else if (mine !== v.verdict) { out.verify.level = '하'; out.verify.why = '내 판정 "' + VERDICT_NAMES[mine] + '" ↔ 자료가 말하는 것 "' + VERDICT_NAMES[v.verdict] + '" — 차이와 오차를 다시 보기.'; }
        else if (hasNum && mentionsSpread) { out.verify.level = '상'; out.verify.why = '판정이 자료와 맞고, 숫자와 오차를 함께 들었음.'; }
        else { out.verify.level = '중'; out.verify.why = '판정은 자료와 맞음 — ' + (hasNum ? '오차(범위)와 견준 말을 더하기.' : '근거 숫자를 더하기.'); }
        return out;
    }

    // ---------- 조 공유 ----------
    function summaryOf(runs, plan) {
        var nSim = (runs || []).length;
        runs = measured(runs); nSim -= runs.length;
        var ctl = control(runs, plan && plan.change), ns = ctl.levels.map(function (l) { return l.runs.length; });
        var v = verdict(runs, plan || {});
        var out = {
            '조건 수': groups(runs).length,
            '함께 바뀜': ctl.mixed.length,
            '최소 반복': ns.length ? Math.min.apply(null, ns) : 0,
            '자료 판정': VERDICT_NAMES[v.verdict]
        };
        if (nSim) out['🧪 연습용 값'] = nSim + '개 (판정에서 뺌)';
        return out;
    }
    function fin(v) { return isFinite(v) ? v : null; }
    function buildItems(runs, plan) {
        var sum = summaryOf(runs, plan);
        return (runs || []).map(function (r) {
            var c = cleanCond(r.cond);
            return {
                id: 'r' + r.no,
                title: (isSim(r) ? '🧪 연습용 · ' : '') + '회차 ' + r.no + ' · ' + valLabel('water', c.water) + ' · ' + valLabel('tablet', c.tablet),
                n: 1,
                // 조 전체 점검(교사 📋 챙길 조) 먼저, 그다음 이 회차 값. NaN 은 저장소가 받지 않아 null
                summary: Object.assign({}, sum, {
                    '물(mL)': c.water, '비타민(알)': c.tablet, '온도(°C)': c.temp, '조각': PIECES[c.piece], '점토(g)': c.mass,
                    '발사시간(s)': fin(round(num(r.tWait), 2)), '뜬시간(s)': fin(round(num(r.tFlight), 2)), '높이(m)': fin(height(r.tFlight))
                }),
                data: JSON.stringify({ no: r.no, cond: c, tWait: r.tWait, tFlight: r.tFlight, how: r.how || '', at: r.at || 0 })
            };
        });
    }
    function applyIncoming(ext, items) {
        var next = Object.assign({}, ext || {}), changed = false;
        (items || []).forEach(function (it) {
            var d = null;
            try { d = typeof it.data === 'string' ? JSON.parse(it.data) : it.data; } catch (e) { d = null; }
            if (!d || !d.cond) return;
            var k = (it.device || 'ext') + ':' + it.id;
            // 누가 쟀는지는 읽기 쉬운 이름으로('노트북 AB12' · '폰 AB12' — ClassShare.incomingFrom 이 붙여 줌). 기기 번호를 그대로 보이지 않음
            var who = String(it.from || '').replace(/^📱\s*/, '') || (it.device ? '기기 ' + String(it.device).slice(-4).toUpperCase() : '조원');
            var run = { no: d.no || 1, cond: cleanCond(d.cond), tWait: num(d.tWait), tFlight: num(d.tFlight), how: d.how || '', at: d.at || 0, from: who };
            if (JSON.stringify(next[k]) !== JSON.stringify(run)) { next[k] = run; changed = true; }
        });
        return { ext: next, changed: changed };
    }

    // ---------- 연습용 값 (센서·로켓 없이 화면 연습, 가상 수업) ----------
    // 반응 속도 r ∝ 양 × 표면적 × 2^((T−20)/10), 뚜껑이 열리는 압력까지 모을 기체 ∝ 빈 공간(통 35 mL − 물)
    function simulate(cond, rnd) {
        rnd = rnd || Math.random;
        var c = cleanCond(cond);
        var surf = { whole: 1, half: 1.3, quarter: 1.7 }[c.piece] || 1;
        var r = (c.tablet / 0.5) * surf * Math.pow(2, (c.temp - 20) / 10);
        var head = Math.max(5, 35 - c.water);
        var tWait = 3 + 12 * (head / 25) / Math.max(0.1, r);
        var v0 = 7 * Math.sqrt(10 / (10 + c.mass)) * (1 + 0.015 * (c.water - 10));
        var tFlight = 2 * v0 / G;
        function noise(a) { return 1 + a * (rnd() * 2 - 1); }
        return { tWait: round(tWait * noise(0.08), 2), tFlight: round(Math.max(0.2, tFlight * noise(0.06) + 0.1 * (rnd() * 2 - 1)), 2) };
    }

    return {
        levelRank: levelRank, G: G, VARS: VARS, KEYS: KEYS, PIECES: PIECES, PIECE_ORDER: PIECE_ORDER, METRICS: METRICS, PREDICT: PREDICT, RUBRIC: RUBRIC, VERDICT_NAMES: VERDICT_NAMES,
        round: round, fmt: fmt, tabletLabel: tabletLabel, valLabel: valLabel, condLabel: condLabel, cleanCond: cleanCond, condDiff: condDiff, sameVal: sameVal,
        isSim: isSim, measured: measured, height: height, metricOf: metricOf, stat: stat, groups: groups, parsePlanVal: parsePlanVal, control: control, refCond: refCond, defaultMetric: defaultMetric, metricOfText: metricOfText,
        verdict: verdict, resultDir: resultDir, verdictText: verdictText, studentVerdict: studentVerdict, autoCheck: autoCheck,
        summaryOf: summaryOf, buildItems: buildItems, applyIncoming: applyIncoming, simulate: simulate
    };
});
