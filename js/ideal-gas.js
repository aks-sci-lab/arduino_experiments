// 이상기체 상태 방정식 실험: 감압 용기 속 피코 환경 센서(BME280)의 압력·온도로 보일 법칙과 샤를·게이뤼삭 법칙을 확인한다.
// 측정값은 조 공유(js/class-share.js, 구글 로그인 없음)로 같은 조 노트북·사이트 저장소와 나누고, 보고서는 인쇄(PDF)로 낸다.
// 예전에 구글 로그인으로 제출한 보고서는 메인 '사이트 관리'의 기록 목록에서 ?report=문서id 로 계속 볼 수 있다.
(function () {
    'use strict';
    const G = window.IdealGasMath;
    const GS = window.IdealGasShare;
    const $ = id => document.getElementById(id);
    const STORE_KEY = 'ideal-gas-v1';
    const MAX_GAY = 1500;            // 실험 2 자동 기록 최대 개수 (제출 문서 크기 제한)
    const LIVE_KEEP_MS = 10 * 60 * 1000;
    const STABLE_P = 0.05, STABLE_T = 0.15;   // 10초 동안 이만큼 이하로 변하면 '안정' (kPa, °C)

    const state = {
        tab: 'purpose',
        method: 'boyle',         // 'boyle' (실험 1) | 'gay' (실험 2)
        dir: 'down',             // 실험 1 과정: 'down' (감압) | 'up' (복귀)
        setup: { vMax: '50', vStart: '20', dead: '0', vol: '' },
        boyle: [],               // [{ v (mL), p (kPa), t (°C), dir, src: 'sensor' | 'hand' }]
        gay: [],                 // [{ at (ms), t (°C), p (kPa), src }]
        gInt: '5',               // 실험 2 자동 기록 간격 (초)
        extend: false,           // 결과 그래프를 절대 영도까지 연장
        draft: { v: '', p: '', t: '', gp: '', gt: '' },
        text: { hypo: '', result: '', concl: '', a1: '', a2: '', a3: '', a4: '', a5: '' },
        student: { name: '', members: '' },   // 인쇄할 보고서에 넣을 이름 (이 기기에만) — 학번은 받지 않음
        submitted: '',           // (예전) 마지막 구글 제출 시각 — 지금은 쓰지 않음
        ext: {}                  // 다른 노트북·CSV 에서 불러온 값 { 출처: { from, sentAt, boyle, gay } } (js/ideal-gas-share.js)
    };

    // ---------- 저장 ----------
    // 사생활 보호 모드 등으로 저장할 수 없으면 알림을 띄운다 (실험은 계속 할 수 있음)
    // 🎬 발표용(?present=1: 전자칠판의 교사 화면 · 그 옆 학생 화면 · 연수 화면 안 틀)은 단계를 그 화면이 정함 → 이 브라우저의 기록을 읽기만 함.
    //   쓰면 같은 브라우저의 다른 창이 그 '하던 단계'까지 따라감 (2026-12-28: 옆 학생 화면이 6. 결과로 가며 전자칠판의 교사 화면도 6. 결과가 되던 것)
    const PRESENT = !!(window.LabUI && window.LabUI.present);
    function save() {
        if (PRESENT) return;
        try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); $('store-warn').hidden = true; }
        catch (e) { $('store-warn').hidden = false; }
    }
    function load() {
        let d = null;
        try { d = JSON.parse(localStorage.getItem(STORE_KEY) || 'null'); } catch (e) { d = null; }
        if (!d || typeof d !== 'object') return;
        for (const k of ['tab', 'method', 'dir', 'gInt', 'submitted']) if (typeof d[k] === 'string') state[k] = d[k];
        state.extend = !!d.extend;
        for (const k of ['setup', 'draft', 'text', 'student']) Object.assign(state[k], d[k] || {});
        // 학번은 받지 않는다 — 예전에 이 기기에 적어 둔 학번은 읽지 않고, 저장돼 있던 것도 지운다
        if (d.student && 'id' in d.student) { delete state.student.id; try { delete d.student.id; localStorage.setItem(STORE_KEY, JSON.stringify(d)); } catch (e) { /* 저장 못 해도 계속 */ } }
        state.boyle = Array.isArray(d.boyle) ? d.boyle : [];
        state.gay = Array.isArray(d.gay) ? d.gay : [];
        state.ext = {};
        if (d.ext && typeof d.ext === 'object') for (const k of Object.keys(d.ext)) {
            const e = d.ext[k] || {};
            state.ext[k] = { from: String(e.from || k), sentAt: String(e.sentAt || ''), boyle: GS.cleanBoyle(e.boyle), gay: GS.cleanGay(e.gay) };
        }
        if (state.method !== 'gay') state.method = 'boyle';
        if (state.dir !== 'up') state.dir = 'down';
    }

    // ---------- 도우미 ----------
    const num = v => { const x = parseFloat(String(v == null ? '' : v).replace(',', '.')); return isFinite(x) ? x : null; };
    const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const fx = (v, d) => v == null || !isFinite(v) ? '–' : v.toFixed(d);
    const SUP = { '-': '⁻', 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' };
    function sci(v, d) {
        if (v == null || !isFinite(v) || v === 0) return fx(v, d);
        const e = Math.floor(Math.log10(Math.abs(v)));
        return (v / Math.pow(10, e)).toFixed(d) + ' × 10' + String(e).split('').map(c => SUP[c]).join('');
    }
    const dirName = d => d === 'up' ? '복귀' : '감압';

    // 장치 값 (숫자)
    function setupNums(s) {
        const v = num(s.vMax), st = num(s.vStart), dead = num(s.dead), vol = num(s.vol);
        return {
            vMax: v > 0 ? v : null, vStart: st > 0 ? st : null,
            dead: dead != null && dead >= 0 ? dead : 0, vol: vol > 0 ? vol : null
        };
    }
    // 실험 2 기록 → 시간(s) 붙인 점
    const gayPoints = GS.gayPoints;
    function analyses(d) {
        const su = setupNums(d.setup);
        return {
            su,
            ba: G.boyleAnalysis(d.boyle, { dead: su.dead }),
            ga: G.gayLussacAnalysis(d.gayPts, { volume: su.vol })
        };
    }
    // 내 기록 + 다른 노트북·CSV 에서 불러온 값 (불러온 점에는 from 이 붙음)
    const current = () => { const c = GS.combined(state); return analyses({ setup: state.setup, boyle: c.boyle, gayPts: c.gay }); };
    const mine = () => analyses({ setup: state.setup, boyle: state.boyle, gayPts: gayPoints(state.gay) });
    const fromTag = f => f ? '<span class="from-tag">📥 ' + esc(f) + '</span>' : '';

    // ---------- 그래프 (Canvas) ----------
    // o.pts: [{x, y, color, hollow, r}], o.lines: [{pts, color, dash, width, y2}], o.vlines: [{x, color}]
    // o.y2: { min, max, label, color } 오른쪽 눈금 (o.lines 의 y2: true 인 선이 사용)
    function drawChart(cv, o) {
        // 공통 그래프(js/lab-chart.js)로 그림. o 의 모양(pts·lines·vlines·y2)은 예전 그대로
        LabChart.draw(cv, {
            x: { min: o.xmin, max: o.xmax, label: o.xl },
            y: { min: o.ymin, max: o.ymax, label: o.yl, color: o.ylColor, ticks: o.yticks || undefined, fmt: o.yfmt },
            y2: o.y2 ? { min: o.y2.min, max: o.y2.max, label: o.y2.label, color: o.y2.color } : null,
            series: (o.lines || []).map(ln => ({ pts: ln.pts, color: ln.color, dash: ln.dash, width: ln.width || 2, y2: !!ln.y2, tip: false }))
                .concat(o.pts && o.pts.length ? [{ label: '측정값', pts: o.pts.map(p => Object.assign({ r: p.r || 5 }, p)), line: false }] : []),
            vlines: o.vlines, message: o.empty, title: o.title
        });
    }
    // 값 목록의 범위에 여백을 둔다 (범위가 너무 좁으면 minSpan 으로 넓힘)
    function padRange(vals, minSpan, frac) {
        let lo = Math.min(...vals), hi = Math.max(...vals);
        if (hi - lo < minSpan) { const m = (lo + hi) / 2; lo = m - minSpan / 2; hi = m + minSpan / 2; }
        const pad = (hi - lo) * (frac == null ? 0.08 : frac);
        return [lo - pad, hi + pad];
    }
    // 그래프 함수 (화면과 보고서가 함께 쓴다)
    const DIR_COLOR = { down: '#007bff', up: '#e67e22' };
    function curve(f, a, b, n) { const out = []; for (let i = 0; i <= n; i++) { const x = a + (b - a) * i / n; out.push({ x, y: f(x) }); } return out; }
    function drawPV(cv, ba, mode) {
        if (!ba) { drawChart(cv, { xmin: 0, xmax: 60, ymin: 0, ymax: 110, xl: 'V (mL)', yl: 'P (kPa)', empty: '실험 1 기록이 없음' }); return; }
        const xmax = Math.max(...ba.rows.map(r => r.vol)) * 1.15, ymax = Math.max(...ba.rows.map(r => r.p)) * 1.1;
        const xmin = Math.min(...ba.rows.map(r => r.vol)) * 0.7;
        const lines = [];
        if (mode === 'fit' && ba.fit) {
            const b = ba.fit.intercept;
            lines.push({ pts: curve(v => ba.k / (v - b), xmin, xmax, 60), color: '#007bff', width: 2 });
        } else {
            const pv0 = ba.rows[0].pv;
            lines.push({ pts: curve(v => pv0 / v, xmin, xmax, 60), color: '#aaa', dash: [6, 4], width: 1.5 });
        }
        drawChart(cv, {
            xmin, xmax, ymin: 0, ymax,
            xl: ba.dead ? 'V (mL, 눈금 + 숨은 부피)' : 'V (mL)', yl: 'P (kPa)', lines,
            pts: ba.rows.map(r => ({ x: r.vol, y: r.p, color: DIR_COLOR[r.dir] || DIR_COLOR.down, hollow: !!r.from }))
        });
    }
    function drawVinv(cv, ba) {
        if (!ba) { drawChart(cv, { xmin: 0, xmax: 0.03, ymin: 0, ymax: 60, xl: '1/P (1/kPa)', yl: 'V (mL)', empty: '실험 1 기록이 없음' }); return; }
        const xmax = Math.max(...ba.rows.map(r => 1 / r.p)) * 1.1;
        const ys = ba.rows.map(r => r.vol);
        const lines = [{ pts: [{ x: 0, y: 0 }, { x: xmax, y: 0 }], color: '#ccc', width: 1 }];
        let ymin = 0;
        if (ba.fit) {
            const f = x => ba.fit.slope * x + ba.fit.intercept;
            lines.push({ pts: [{ x: 0, y: f(0) }, { x: xmax, y: f(xmax) }], color: '#007bff', width: 2 });
            lines.push({ pts: [{ x: 0, y: 0 }, { x: xmax, y: ba.fit.slope * xmax }], color: '#999', dash: [4, 4], width: 1 });
            ymin = Math.min(0, f(0) * 1.3);
        }
        drawChart(cv, {
            xmin: 0, xmax, ymin, ymax: Math.max(...ys) * 1.12, xd: 4,
            xl: '1/P (1/kPa)', yl: 'V (mL)', lines,
            pts: ba.rows.map(r => ({ x: 1 / r.p, y: r.vol, color: DIR_COLOR[r.dir] || DIR_COLOR.down, hollow: !!r.from }))
        });
    }
    function drawPT(cv, ga, extend) {
        if (!ga) { drawChart(cv, { xmin: 10, xmax: 50, ymin: 60, ymax: 80, xl: '온도 t (°C)', yl: 'P (kPa)', empty: '실험 2 기록이 없음' }); return; }
        const r = ga.rows.length > 400 ? 2.5 : ga.rows.length > 100 ? 3.5 : 5;
        const pts = ga.rows.map(q => ({ x: q.t, y: q.p, color: '#dc3545', r, hollow: !!q.from }));
        const lines = [], vlines = [];
        let xmin, xmax, ymin, ymax;
        const fitOk = ga.fit && ga.fit.slope > 0;
        if (extend && fitOk) {
            xmin = Math.min(-300, ga.t0 - 20); xmax = ga.tMax + 15; ymin = 0; ymax = ga.pMax * 1.1;
            lines.push({ pts: [{ x: ga.t0, y: 0 }, { x: xmax, y: ga.fit.slope * xmax + ga.fit.intercept }], color: '#007bff', width: 2, dash: [6, 4] });
            vlines.push({ x: -G.ZERO_C, color: '#888' });
            pts.push({ x: ga.t0, y: 0, color: '#007bff', r: 6 });
        } else {
            [xmin, xmax] = padRange(ga.rows.map(q => q.t), 2);
            [ymin, ymax] = padRange(ga.rows.map(q => q.p), 0.5);
            if (ga.fit) lines.push({ pts: [{ x: xmin, y: ga.fit.slope * xmin + ga.fit.intercept }, { x: xmax, y: ga.fit.slope * xmax + ga.fit.intercept }], color: '#007bff', width: 2 });
        }
        drawChart(cv, { xmin, xmax, ymin, ymax, xd: extend && fitOk ? 0 : undefined, xl: '온도 t (°C)' + (extend && fitOk ? ' — 회색 점선: −273.15 °C' : ''), yl: 'P (kPa)', pts, lines, vlines });
    }

    // ---------- 결과 HTML (화면과 보고서가 함께 쓴다) ----------
    const box = (label, value, note) => '<div>' + label + '<b>' + value + '</b>' + (note ? '<span class="note">' + note + '</span>' : '') + '</div>';
    function boyleTable(ba) {
        if (!ba) return '<p class="note">실험 1 기록이 없음.</p>';
        return '<div class="tbl-wrap" style="max-height:none"><table class="sum-table"><thead><tr><th>#</th><th>과정</th><th>눈금 (mL)</th>' +
            (ba.dead ? '<th>V (mL)</th>' : '') + '<th>P (kPa)</th><th>t (°C)</th><th>PV (kPa·mL)</th><th>PV/T (kPa·mL/K)</th></tr></thead><tbody>' +
            ba.rows.map((r, i) => '<tr><td>' + (i + 1) + '</td><td class="dir-' + (r.dir || 'down') + '">' + dirName(r.dir) + fromTag(r.from) + '</td><td>' + fx(r.v, 1) + '</td>' +
                (ba.dead ? '<td>' + fx(r.vol, 1) + '</td>' : '') + '<td>' + fx(r.p, 2) + '</td><td>' + fx(r.t, 1) + '</td><td>' + fx(r.pv, 0) + '</td><td>' + fx(r.pvt, 3) + '</td></tr>').join('') +
            '<tr><td colspan="' + (ba.dead ? 6 : 5) + '"><b>평균 ± 표준편차</b></td><td><b>' + fx(ba.pvMean, 0) + ' ± ' + fx(ba.pvSd, 0) + '</b></td><td><b>' + fx(ba.pvtMean, 3) + '</b></td></tr>' +
            '</tbody></table></div>';
    }
    // 실험 2 표: 점이 많으면 고르게 골라 maxRows 줄만 보인다
    function gayTable(ga, maxRows) {
        if (!ga) return '<p class="note">실험 2 기록이 없음.</p>';
        const n = ga.rows.length;
        const idx = [];
        if (n <= maxRows) for (let i = 0; i < n; i++) idx.push(i);
        else for (let k = 0; k < maxRows; k++) idx.push(Math.round(k * (n - 1) / (maxRows - 1)));
        return '<div class="tbl-wrap" style="max-height:none"><table class="sum-table"><thead><tr><th>#</th><th>시간 (s)</th><th>t (°C)</th><th>T (K)</th><th>P (kPa)</th><th>P/T (kPa/K)</th></tr></thead><tbody>' +
            idx.map(i => { const r = ga.rows[i]; return '<tr><td>' + (i + 1) + fromTag(r.from) + '</td><td>' + fx(r.s, 0) + '</td><td>' + fx(r.t, 2) + '</td><td>' + fx(r.T, 2) + '</td><td>' + fx(r.p, 3) + '</td><td>' + fx(r.pt, 4) + '</td></tr>'; }).join('') +
            '</tbody></table></div>' + (n > maxRows ? '<p class="note">전체 ' + n + '개 중 ' + maxRows + '개를 고르게 골라 보임. 계산에는 모두 씀.</p>' : '');
    }
    function boyleResults(ba) {
        if (!ba) return '';
        const out = [
            box('PV 평균', fx(ba.pvMean, 0) + ' kPa·mL', '± ' + fx(ba.pvSd, 0)),
            box('PV 변동 (표준편차 ÷ 평균)', fx(ba.pvCv, 2) + ' %', '작을수록 PV 가 일정'),
            box('측정 압력 범위', fx(ba.pMin, 1) + ' ~ ' + fx(ba.pMax, 1) + ' kPa'),
            box('온도 변화 폭', fx(ba.tSpan, 1) + ' °C', '평균 ' + fx(ba.tMean, 1) + ' °C')
        ];
        if (ba.fit) {
            out.push(box('V–1/P 기울기 k', fx(ba.k, 0) + ' kPa·mL', 'R² = ' + fx(ba.fit.r2, 4)));
            out.push(box('V–1/P 절편 b', fx(ba.fit.intercept, 2) + ' mL', ba.extra > 0 ? '눈금에 안 보이는 부피 약 ' + fx(ba.extra, 1) + ' mL' : '0 이면 이상적'));
            out.push(box('ln P–ln V 기울기', fx(ba.power, 3), 'P ∝ 1/V 이면 −1'));
        }
        out.push(box('주사기 속 공기의 양 n', sci(ba.molMean, 2) + ' mol', '분자 약 ' + sci(ba.molMean * G.N_A, 1) + ' 개'));
        return out.join('');
    }
    function gayResults(ga) {
        if (!ga) return '';
        const out = [
            box('측정 온도 범위', fx(ga.tMin, 1) + ' ~ ' + fx(ga.tMax, 1) + ' °C', '폭 ' + fx(ga.tMax - ga.tMin, 1) + ' °C (15 °C 이상 추천)'),
            box('측정 압력 범위', fx(ga.pMin, 2) + ' ~ ' + fx(ga.pMax, 2) + ' kPa', ga.rows.length + '개 점')
        ];
        if (ga.fit) {
            out.push(box('기울기 a', fx(ga.fit.slope, 4) + ' kPa/°C', 'R² = ' + fx(ga.fit.r2, 4)));
            out.push(box('절편 b (0 °C 의 압력)', fx(ga.fit.intercept, 2) + ' kPa'));
        }
        if (ga.t0 != null) {
            out.push(box('절대 영도 추정 t₀ = −b/a', fx(ga.t0, 0) + ' °C', ga.sT0 != null ? '표준오차 ± ' + fx(ga.sT0, 0) + ' °C' : ''));
            out.push(box('기준값(−273.15 °C)과 차이', (ga.errK >= 0 ? '+' : '') + fx(ga.errK, 0) + ' °C', '오차율 ' + fx(ga.errPct, 1) + ' %'));
        } else if (ga.fit) {
            out.push(box('절대 영도 추정', '계산 불가', '온도가 오를 때 압력이 오르지 않음. 공기가 새는지 확인하기'));
        }
        out.push(box('P/T 평균', fx(ga.ptMean, 4) + ' kPa/K', '변동 ' + fx(ga.ptCv, 2) + ' %'));
        if (ga.molMean != null) out.push(box('용기 속 공기의 양 n', sci(ga.molMean, 2) + ' mol', '용기 부피 ' + ga.volume + ' L 로 계산'));
        return out.join('');
    }
    function combHtml(ba, ga, su) {
        if (!ba && !ga) return '<p class="note">5. 데이터 수집에서 측정하면 여기에 종합 결과가 나옴.</p>';
        const rows = [];
        if (ba) rows.push('<tr><td>실험 1 (주사기, n·T 일정)</td><td>PV/T = ' + fx(ba.pvtMean, 3) + ' kPa·mL/K</td><td>' + fx(ba.pvtCv, 2) + ' %</td><td>' + sci(ba.molMean, 2) + ' mol</td></tr>');
        if (ga) rows.push('<tr><td>실험 2 (용기, n·V 일정)</td><td>P/T = ' + fx(ga.ptMean, 4) + ' kPa/K' + (su.vol ? '<br>PV/T = ' + fx(ga.ptMean * su.vol * 1000, 1) + ' kPa·mL/K' : '') + '</td><td>' + fx(ga.ptCv, 2) + ' %</td><td>' + (ga.molMean != null ? sci(ga.molMean, 2) + ' mol' : '<span class="note">용기 부피를 넣으면 계산</span>') + '</td></tr>');
        return '<div class="tbl-wrap" style="max-height:none"><table class="sum-table"><thead><tr><th>실험</th><th>일정해야 하는 값</th><th>변동</th><th>n = PV/RT</th></tr></thead><tbody>' + rows.join('') + '</tbody></table></div>' +
            '<p class="note">두 실험 모두에서 PV/T (= nR) 가 거의 일정하면, P·V·T 를 함께 묶은 PV = nRT 가 성립한다고 볼 수 있음. 변동이 몇 % 안쪽이면 측정 오차 범위로 봄. n 은 R = 8.314 J/(mol·K) 로 계산한 값임 (kPa·mL = 10⁻³ J).</p>';
    }
    function calcHtml(ba, ga) {
        const part = (title, f, xn, yn, xd, yd, tail) => {
            const s = f.sums;
            return '<p><b>' + title + '</b> (x = ' + xn + ', y = ' + yn + ')<br>' +
                'n = ' + s.n + ', Σx = <code>' + s.sx.toFixed(xd) + '</code>, Σy = <code>' + s.sy.toFixed(yd) + '</code>, Σx² = <code>' + s.sxx.toPrecision(6) + '</code>, Σxy = <code>' + s.sxy.toPrecision(6) + '</code><br>' +
                'a = (nΣxy − ΣxΣy) / (nΣx² − (Σx)²) = <b>' + f.slope.toPrecision(5) + '</b><br>' +
                'b = (Σy − aΣx) / n = <b>' + f.intercept.toPrecision(5) + '</b>' + (f.sSlope != null ? '<br>표준오차: a ± ' + f.sSlope.toPrecision(2) + ', b ± ' + f.sIntercept.toPrecision(2) : '') + tail + '</p>';
        };
        const out = [];
        if (ba && ba.fit) out.push(part('실험 1: V = a·(1/P) + b', ba.fit, '1/P (1/kPa)', 'V (mL)', 5, 1, '<br>→ PV 상수 k = a = ' + fx(ba.k, 0) + ' kPa·mL'));
        if (ga && ga.fit) out.push(part('실험 2: P = a·t + b', ga.fit, 't (°C)', 'P (kPa)', 1, 2, ga.t0 != null ? '<br>→ t₀ = −b / a = ' + fx(ga.t0, 1) + ' °C' : ''));
        return out.join('') || '<p class="note">점이 2개 이상 (온도·압력이 서로 다른 값) 있어야 계산할 수 있음.</p>';
    }
    function conclSummary(ba, ga) {
        const rows = [];
        if (ba) rows.push(['실험 1: PV 평균 (변동)', fx(ba.pvMean, 0) + ' kPa·mL (' + fx(ba.pvCv, 1) + ' %)']);
        if (ba && ba.fit) rows.push(['실험 1: V–1/P 직선 R² / 절편', fx(ba.fit.r2, 4) + ' / ' + fx(ba.fit.intercept, 2) + ' mL']);
        if (ba && ba.power != null) rows.push(['실험 1: ln P–ln V 기울기 (이론 −1)', fx(ba.power, 3)]);
        if (ga && ga.t0 != null) rows.push(['실험 2: 절대 영도 추정 (오차율)', fx(ga.t0, 0) + ' °C (' + fx(ga.errPct, 1) + ' %)']);
        if (ga && ga.fit) rows.push(['실험 2: P–t 직선 R²', fx(ga.fit.r2, 4)]);
        if (ga) rows.push(['실험 2: P/T 변동', fx(ga.ptCv, 2) + ' %']);
        if (!rows.length) return '<p class="note">5. 데이터 수집에서 측정하면 결과가 여기에 요약됨.</p>';
        return '<div class="tbl-wrap" style="max-height:none"><table class="sum-table"><tbody>' +
            rows.map(r => '<tr><td>' + r[0] + '</td><td><b>' + r[1] + '</b></td></tr>').join('') + '</tbody></table></div>';
    }

    // ---------- 3. 준비물: 주사기 계획 ----------
    function pNow() { const a = G.recentAverage(live, 3000); return connected() && a ? a.p : G.P_ATM; }
    function stopPressure(su) {
        const lim = su.vStart && su.vMax ? G.syringeLimit(su.vStart, su.vMax, pNow()) : null;
        return { lim, stop: Math.max(40, lim ? Math.ceil(lim * 1.1) : 40) };
    }
    function renderPlan() {
        const su = setupNums(state.setup);
        const { lim, stop } = stopPressure(su);
        document.querySelectorAll('.stop-p').forEach(e => { e.textContent = '약 ' + stop + ' kPa'; });
        if (!lim) { $('plan-out').innerHTML = '주사기 최대 눈금과 처음 부피를 넣으면, 펌프질을 어디까지 해도 되는지 계산함.'; return; }
        const lines = [];
        if (su.vStart >= su.vMax) lines.push('⚠️ 처음 부피가 최대 눈금보다 작아야 함.');
        else {
            lines.push('처음 ' + su.vStart + ' mL 의 공기는 압력이 <b>약 ' + lim.toFixed(0) + ' kPa</b> 가 되면 ' + su.vMax + ' mL 눈금(끝)에 닿음.');
            lines.push('🛑 실험 1 은 압력이 <b class="big">' + stop + ' kPa</b> 가 될 때까지만 펌프질하기' + (stop === 40 ? ' (센서 측정 한계 30 kPa 보다 여유를 둠).' : ' (피스톤이 빠지지 않게 여유를 둠).'));
            const vEnd = (su.vStart + su.dead) * pNow() / stop - su.dead;
            lines.push('그때 주사기 눈금은 약 <b>' + vEnd.toFixed(0) + ' mL</b> 가 됨.');
            if (stop > 65) lines.push('⚠️ 압력 범위가 좁아 점을 많이 얻기 어려움. 처음 부피를 <b>' + Math.round(su.vMax * 0.35) + ' mL</b> 정도로 줄이기.');
        }
        $('plan-out').innerHTML = lines.join('<br>');
    }

    // ---------- 5. 센서 (블루투스) ----------
    const SERVICE = '19b10000-e8f2-537e-4f6c-d104768a1214';
    const TX_CHAR = '19b10001-e8f2-537e-4f6c-d104768a1214';
    const CMD_CHAR = '19b10002-e8f2-537e-4f6c-d104768a1214';
    let device = null, dataChar = null, cmdChar = null, connecting = false, setupFailure = null, pageLeaving = false;
    let live = [];              // [{ at, p, t, h }] 최근 10분
    let lastSampleAt = null;
    const connected = () => !!(device && device.gatt.connected && dataChar);
    const fresh = () => connected() && live.length && Date.now() - live[live.length - 1].at < 3000;
    const receiver = new EnvironmentProtocol.Receiver(onSample, onSensorError, EnvironmentProtocol.validateSample);
    const onNotify = e => receiver.push(e.target.value);

    function setStatus(text) { $('ble-status').textContent = text; }
    async function connect() {
        if (connecting) return;
        connecting = true; setupFailure = null;
        $('btn-connect').disabled = true;
        if (device) { const prev = device; prev.removeEventListener('gattserverdisconnected', onDisconnected); onDisconnected(); if (prev.gatt.connected) prev.gatt.disconnect(); }
        try {
            const dev = await navigator.bluetooth.requestDevice({ filters: [{ namePrefix: 'PicoEnv-' }], optionalServices: [SERVICE] });
            if (pageLeaving) throw new Error('페이지 이동으로 연결을 취소함.');
            device = dev;
            setStatus('연결 중: ' + dev.name);
            await PicoBLE.discover(dev, SERVICE, [TX_CHAR, CMD_CHAR],
                attempt => setStatus('연결 재시도 ' + attempt + '/2: ' + dev.name),
                {
                    isCancelled: () => pageLeaving || device !== dev || setupFailure !== null,
                    cleanup: () => {
                        if (dataChar) dataChar.removeEventListener('characteristicvaluechanged', onNotify);
                        dataChar = null; cmdChar = null; receiver.reset();
                    },
                    prepare: async ([d, c]) => {
                        dataChar = d; cmdChar = c;
                        // 펌웨어 판 확인 (예전 판이면 한 줄 안내, 측정은 막지 않음). 페이지 알림을 붙이기 전에 한 번.
                        if (typeof PicoFirmware !== 'undefined') {
                            PicoFirmware.showNotice(await PicoFirmware.probe(d, c), $('ble-status'));
                            if (setupFailure) throw setupFailure;
                        }
                        d.addEventListener('characteristicvaluechanged', onNotify);
                        await d.startNotifications();
                        // VOC 센서(히터)는 켜지 않고 온도·습도·기압만 1초마다 받는다
                        for (const command of ['STOP', 'SET_ENV_RATE:1000', 'START:ENV']) {
                            if (setupFailure) throw setupFailure;
                            await c.writeValueWithResponse(new TextEncoder().encode(command));
                        }
                    }
                });
            if (pageLeaving) { dev.gatt.disconnect(); throw new Error('페이지 이동으로 연결을 취소함.'); }
            dev.addEventListener('gattserverdisconnected', onDisconnected);
            lastSampleAt = Date.now();
            setStatus('연결됨: ' + dev.name + ' — 센서 값 기다리는 중');
            $('btn-connect').hidden = true; $('btn-disconnect').hidden = false;
        } catch (error) {
            if (device && device.gatt.connected) device.gatt.disconnect();
            onDisconnected();
            if (error.name !== 'NotFoundError') setStatus('연결 실패: ' + (setupFailure || error).message);
            else setStatus('연결 안 됨 (장치를 고르지 않음)');
        } finally {
            connecting = false;
            $('btn-connect').disabled = false;
        }
    }
    function disconnect() {
        if (device && device.gatt.connected) device.gatt.disconnect();
        onDisconnected();
    }
    function onDisconnected() {
        stopAuto();
        if (dataChar) dataChar.removeEventListener('characteristicvaluechanged', onNotify);
        if (device) device.removeEventListener('gattserverdisconnected', onDisconnected);
        device = null; dataChar = null; cmdChar = null; lastSampleAt = null;
        receiver.reset();
        setStatus('연결 해제됨');
        $('btn-connect').hidden = false; $('btn-disconnect').hidden = true;
        renderLive();
    }
    function onSensorError(error) {
        if (connecting) setupFailure = error;
        disconnect();
        const low = /outside its specified range/.test(error.message) || (live.length && live[live.length - 1].p < 35);
        setStatus('센서 오류: ' + error.message + (low ? ' — 압력이 30 kPa 아래로 내려가 측정이 멈춤. 밸브로 공기를 조금 넣은 뒤 다시 연결하기.' : ''));
    }
    function onSample(packet) {
        const d = packet.data;
        const now = Date.now();
        lastSampleAt = now;
        live.push({ at: now, p: d.pressure, t: d.temp, h: d.humidity });
        while (live.length && live[0].at < now - LIVE_KEEP_MS) live.shift();
        if (device) setStatus('연결됨: ' + device.name);
        renderLive();
    }
    // 15초 동안 값이 없으면 연결을 정리한다
    setInterval(() => {
        if (connected() && lastSampleAt && Date.now() - lastSampleAt > 15000) onSensorError(new Error('15초 동안 센서 값이 없음. 센서 전원과 거리를 확인하고 다시 연결하기.'));
    }, 1000);

    function renderLive() {
        const ok = fresh();
        const a = ok ? G.recentAverage(live, 3000) : null;
        const last = live[live.length - 1];
        $('live-p').textContent = ok ? last.p.toFixed(2) : '–';
        $('live-t').textContent = ok ? last.t.toFixed(1) : '–';
        $('live-h').textContent = ok ? last.h.toFixed(0) : '–';
        const badge = $('live-stable');
        const span = ok ? G.recentSpan(live, 10000) : null;
        if (!ok) { badge.className = 'badge'; badge.textContent = connected() ? '센서 값 기다리는 중' : '센서 연결 안 됨 (직접 입력)'; }
        else if (!span) { badge.className = 'badge wait'; badge.textContent = '⏳ 확인 중'; }
        else if (span.p <= STABLE_P && span.t <= STABLE_T) { badge.className = 'badge ok'; badge.textContent = '✅ 안정'; }
        else { badge.className = 'badge wait'; badge.textContent = '⏳ 변하는 중 (10초 동안 ' + span.p.toFixed(2) + ' kPa, ' + span.t.toFixed(1) + ' °C)'; }
        $('live-warn').textContent = ok && last.p < 40 ? '⚠️ 40 kPa 아래임. 30 kPa 아래로 내려가면 측정이 멈추니 펌프질을 멈추기.' : '';
        // 센서가 연결되어 있으면 입력 칸에 최근 3초 평균을 넣고 고칠 수 없게 한다
        for (const [id, key, d] of [['in-p', 'p', 2], ['in-t', 't', 1], ['in-gp', 'p', 3], ['in-gt', 't', 2]]) {
            const el = $(id);
            el.readOnly = !!a;
            if (a) el.value = a[key].toFixed(d);
        }
        if (state.tab === 'data') drawLive();
    }
    function drawLive() {
        const cv = $('chart-live');
        const now = Date.now();
        const use = live.filter(s => s.at >= now - 300000);
        if (use.length < 2) { drawChart(cv, { xmin: -300, xmax: 0, ymin: 0, ymax: 110, xd: 0, xl: '시간 (초 전)', yl: '압력 (kPa)', empty: connected() ? '센서 값 기다리는 중' : '센서를 연결하면 실시간 그래프가 나옴' }); return; }
        const [pmin, pmax] = padRange(use.map(s => s.p), 0.2);
        const [tmin, tmax] = padRange(use.map(s => s.t), 0.5);
        drawChart(cv, {
            xmin: -300, xmax: 0, xd: 0, ymin: pmin, ymax: pmax, xl: '시간 (초 전)', yl: '압력 (kPa)', ylColor: '#007bff',
            y2: { min: tmin, max: tmax, label: '온도 (°C)', color: '#dc3545' },
            lines: [
                { pts: use.map(s => ({ x: (s.at - now) / 1000, y: s.p })), color: '#007bff', width: 2 },
                { pts: use.map(s => ({ x: (s.at - now) / 1000, y: s.t })), color: '#dc3545', width: 1.5, y2: true }
            ]
        });
    }

    // ---------- 5. 실험 1 기록 ----------
    function addBoyle() {
        const v = num($('in-v').value);
        const a = fresh() ? G.recentAverage(live, 3000) : null;
        const p = a ? a.p : num($('in-p').value), t = a ? a.t : num($('in-t').value);
        const msg = $('boyle-msg');
        if (!(v > 0)) { msg.textContent = '⚠️ 주사기 눈금 V 를 넣기.'; $('in-v').focus(); return; }
        if (!(p > 0 && p < 200)) { msg.textContent = '⚠️ 압력 P (kPa) 를 넣기. 센서를 연결하면 자동으로 들어감.'; return; }
        if (t == null || t < -30 || t > 80) { msg.textContent = '⚠️ 온도 t (°C) 를 넣기.'; return; }
        state.boyle.push({ v, p: +p.toFixed(3), t: +t.toFixed(2), dir: state.dir, src: a ? 'sensor' : 'hand' });
        const span = a ? G.recentSpan(live, 10000) : null;
        msg.textContent = '기록함: V = ' + v + ' mL, P = ' + p.toFixed(2) + ' kPa, t = ' + t.toFixed(1) + ' °C' +
            (span && (span.p > STABLE_P || span.t > STABLE_T) ? ' — ⚠️ 아직 값이 변하는 중이었음. 이상하면 지우고 안정된 뒤 다시 기록하기.' : '');
        $('in-v').value = ''; state.draft.v = '';
        save(); renderData(); renderResults(); sendToTeacher(800);
        // 방금 기록한 줄이 표 안에서 보이게 (표가 길면 표 안에서만 스크롤됨 — 화면은 움직이지 않음)
        const row = $('boyle-body').rows[state.boyle.length - 1], wrap = row && row.closest('.tbl-wrap');
        if (wrap) { const d = row.getBoundingClientRect().bottom - wrap.getBoundingClientRect().bottom; if (d > 0) wrap.scrollTop += d + 2; }
        $('in-v').focus();
    }

    // ---------- 5. 실험 2 기록 ----------
    let autoTimer = null;
    function addGayPoint(fromTimer) {
        const msg = $('gay-msg');
        if (state.gay.length >= MAX_GAY) { stopAuto(); msg.textContent = '⚠️ 최대 ' + MAX_GAY + '개까지 기록할 수 있음. 기록 간격을 늘려 다시 하기.'; return; }
        let p, t, src;
        if (fresh()) {
            const a = G.recentAverage(live, Math.min(3000, parseFloat(state.gInt) * 1000));
            p = a.p; t = a.t; src = 'sensor';
        } else if (fromTimer) {
            msg.textContent = '⚠️ 센서 값이 들어오지 않아 이번 기록을 건너뜀.';
            return;
        } else {
            p = num($('in-gp').value); t = num($('in-gt').value); src = 'hand';
            if (!(p > 0 && p < 200) || t == null || t < -30 || t > 80) { msg.textContent = '⚠️ 압력 P (kPa) 와 온도 t (°C) 를 넣기.'; return; }
            $('in-gp').value = ''; $('in-gt').value = ''; state.draft.gp = ''; state.draft.gt = '';
        }
        state.gay.push({ at: Date.now(), p: +p.toFixed(3), t: +t.toFixed(2), src });
        save(); renderData(); sendToTeacher(fromTimer ? 8000 : 800);
        if (state.tab === 'result') renderResults();
    }
    function startAuto() {
        if (!fresh()) { $('gay-msg').textContent = '⚠️ 자동 기록은 센서를 연결해야 쓸 수 있음. 센서가 없으면 \'지금 값 한 번 기록\'으로 직접 입력하기.'; return; }
        stopAuto();
        addGayPoint(true);
        autoTimer = setInterval(() => addGayPoint(true), parseFloat(state.gInt) * 1000);
        renderAutoBtn();
    }
    function stopAuto() {
        if (!autoTimer) return;
        clearInterval(autoTimer); autoTimer = null;
        renderAutoBtn(); renderData();
    }
    function renderAutoBtn() {
        const b = $('btn-auto');
        b.textContent = autoTimer ? '⏹ 정지' : '▶ 자동 기록 시작';
        b.className = autoTimer ? 'danger' : 'good';
    }

    function renderData() {
        $('box-boyle').hidden = state.method !== 'boyle';
        $('box-gay').hidden = state.method !== 'gay';
        document.querySelectorAll('input[name=method]').forEach(r => { r.checked = r.value === state.method; });
        const { ba, ga } = current();
        $('boyle-body').innerHTML = state.boyle.map((q, i) =>
            '<tr><td>' + (i + 1) + '</td><td class="dir-' + q.dir + '">' + dirName(q.dir) + '</td><td>' + fx(q.v, 1) + '</td><td>' + fx(q.p, 2) + '</td><td>' + fx(q.t, 1) + '</td><td>' + fx(q.p * (q.v + setupNums(state.setup).dead), 0) +
            '</td><td class="acts"><button class="danger" data-del-b="' + i + '">삭제</button></td></tr>').join('') ||
            '<tr><td colspan="7" class="note">아직 기록이 없음.</td></tr>';
        // 다른 노트북·CSV 에서 불러온 값 (삭제는 '👥 조 공유'의 '불러온 값 지우기')
        const ex = GS.combined({ boyle: [], gay: [], ext: state.ext });
        $('boyle-body').innerHTML += ex.boyle.map((q, i) =>
            '<tr class="ext-row"><td>' + (state.boyle.length + i + 1) + '</td><td class="dir-' + q.dir + '">' + dirName(q.dir) + fromTag(q.from) + '</td><td>' + fx(q.v, 1) + '</td><td>' + fx(q.p, 2) + '</td><td>' + fx(q.t, 1) + '</td><td>' + fx(q.p * (q.v + setupNums(state.setup).dead), 0) +
            '</td><td></td></tr>').join('');
        const gp = gayPoints(state.gay);
        $('gay-body').innerHTML = gp.map((q, i) => ({ q, i })).reverse().map(({ q, i }) =>
            '<tr><td>' + (i + 1) + '</td><td>' + fx(q.s, 0) + '</td><td>' + fx(q.t, 2) + '</td><td>' + fx(q.p, 3) + '</td><td>' + fx(q.p / G.kelvin(q.t), 4) +
            '</td><td class="acts"><button class="danger" data-del-g="' + i + '">삭제</button></td></tr>').join('') ||
            '<tr><td colspan="6" class="note">아직 기록이 없음.</td></tr>';
        if (ex.gay.length) $('gay-body').innerHTML += '<tr class="ext-row"><td colspan="6">📥 불러온 값 ' + ex.gay.length + '개 (' + esc([...new Set(ex.gay.map(q => q.from))].join(', ')) + ') — 그래프·결과에 함께 씀</td></tr>';
        if (ga) {
            $('gay-msg').textContent = (autoTimer ? '⏺ 자동 기록 중 · ' : '') + ga.rows.length + '개 기록, 온도 ' + fx(ga.tMin, 1) + ' ~ ' + fx(ga.tMax, 1) + ' °C (폭 ' + fx(ga.tMax - ga.tMin, 1) + ' °C)' +
                (ga.tMax - ga.tMin < 15 ? ' — 15 °C 이상이 되도록 더 데우거나 식혀 보기.' : ' ✅');
        }
        $('sel-dir').value = state.dir;
        $('sel-gint').value = state.gInt;
        if (state.tab === 'data') { drawPV($('chart-pv'), ba, 'first'); drawPT($('chart-pt'), ga, false); drawLive(); }
    }

    // ---------- 6. 결과 ----------
    // 6. 결과 맨 위 '🔎 우리 조 점검' (이 기기가 잰 값만, 답은 주지 않고 물음으로)
    function checkHtml() {
        const { ba, ga } = mine();
        if (!ba && !ga) return '';
        const nos = a => a.join('·') + '번';
        const items = G.groupCheck(ba, ga).map(c => {
            if (c.kind === 'outlier') return '<li data-check="outlier">❓ 실험 1 의 <b>' + nos(c.nos) + ' 점</b>은 V–1/P 직선(그래프 2)에서 많이 벗어남. 그때 무슨 일이 있었을까? 지우고 다시 잴지 조원과 정하기.</li>';
            if (c.kind === 'cool') return '<li data-check="cool">❓ 실험 1 의 <b>' + nos(c.nos) + ' 점</b>은 첫 점보다 온도가 <b>' + fx(c.dt, 1) + ' °C</b> 낮을 때 기록함. 왜 낮았을까? 이 점들의 PV 는 어떻게 되었나?</li>';
            if (c.kind === 'leak') return '<li data-check="leak">❓ 실험 2 에서 식혀 처음 온도 가까이 돌아온 <b>' + nos(c.nos) + ' 점</b>의 압력이, 처음 점으로 기대한 값보다 <b>' + fx(c.drop, 2) + ' kPa</b> 낮음. 데울 때와 식힐 때 무엇이 달라졌을까?</li>';
            return '';
        });
        return '<h3>🔎 우리 조 점검</h3>' + (items.length
            ? '<ul>' + items.join('') + '</ul>'
            : '<p class="note" data-check="none">튀는 점 · 식은 채 기록한 점 · 공기가 샌 흔적이 눈에 띄지 않음. 그래프를 보며 조원과 한 번 더 확인하기.</p>');
    }

    function renderResults() {
        const { su, ba, ga } = current();
        $('res-boyle-table').innerHTML = boyleTable(ba);
        $('res-boyle').innerHTML = boyleResults(ba);
        $('res-gay-table').innerHTML = gayTable(ga, 15);
        $('res-gay').innerHTML = gayResults(ga);
        $('res-comb').innerHTML = combHtml(ba, ga, su);
        $('res-check').innerHTML = checkHtml();
        $('calc').innerHTML = calcHtml(ba, ga);
        $('chk-extend').checked = state.extend;
        if (state.tab === 'result') {
            drawPV($('chart-pv2'), ba, 'fit');
            drawVinv($('chart-vinv'), ba);
            drawPT($('chart-pt2'), ga, state.extend);
        }
        $('concl-sum').innerHTML = conclSummary(ba, ga);
    }

    // ---------- 6. 내보내기 ----------
    function download(name, text, type) {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob(['﻿' + text], { type }));
        a.download = name;
        document.body.appendChild(a); a.click(); a.remove();
    }
    $('btn-csv').addEventListener('click', () => {
        const { ba, ga } = current();
        const rows = ['experiment,no,process,time_s,scale_volume_mL,air_volume_mL,pressure_kPa,temp_C,PV_kPa_mL,P_over_T_kPa_per_K,source'];
        // source: sensor | hand | from:<불러온 출처> (CSV 로 다시 불러올 때 from: 줄은 빼서 겹치지 않게)
        const srcOf = (r, list, i) => r.from ? 'from:' + String(r.from).replace(/[,\r\n]/g, ' ') : list[i] ? list[i].src : '';
        if (ba) ba.rows.forEach((r, i) => rows.push(['boyle', i + 1, r.dir || 'down', '', r.v, r.vol, r.p, r.t, r.pv.toFixed(2), '', srcOf(r, state.boyle, i)].join(',')));
        if (ga) ga.rows.forEach((r, i) => rows.push(['gay-lussac', i + 1, '', r.s.toFixed(1), '', '', r.p, r.t, '', r.pt.toFixed(5), srcOf(r, state.gay, i)].join(',')));
        download('ideal-gas.csv', rows.join('\n'), 'text/csv');
    });
    $('btn-copy').addEventListener('click', async () => {
        const { ba, ga } = current();
        const lines = [];
        if (ba) {
            lines.push(['실험 1', '과정', '눈금 V (mL)', '공기 부피 (mL)', 'P (kPa)', 't (°C)', 'PV (kPa·mL)'].join('\t'));
            ba.rows.forEach((r, i) => lines.push([i + 1, dirName(r.dir), r.v, r.vol, r.p, r.t, r.pv.toFixed(1)].join('\t')));
            lines.push(['PV 평균', ba.pvMean.toFixed(1), '변동(%)', ba.pvCv.toFixed(2)].join('\t'), '');
        }
        if (ga) {
            lines.push(['실험 2', '시간 (s)', 't (°C)', 'P (kPa)', 'P/T (kPa/K)'].join('\t'));
            ga.rows.forEach((r, i) => lines.push([i + 1, r.s.toFixed(0), r.t, r.p, r.pt.toFixed(5)].join('\t')));
            if (ga.fit) lines.push(['기울기 a', ga.fit.slope.toFixed(5), '절편 b', ga.fit.intercept.toFixed(3), '절대 영도 추정 (°C)', ga.t0 != null ? ga.t0.toFixed(1) : ''].join('\t'));
        }
        try {
            await navigator.clipboard.writeText(lines.join('\n'));
            $('copy-status').textContent = lines.length ? '복사함. 시트에서 A1 을 선택하고 붙여넣기(Ctrl+V) 하기.' : '복사할 측정값이 없음.';
        } catch (e) {
            $('copy-status').textContent = '복사하지 못함. CSV 다운로드를 이용하기.';
        }
    });
    // 지우기: 공통 팝업으로 한 번 묻고, 지운 뒤에는 알림의 '↶ 되돌리기'로 되살릴 수 있음 (docs/kit.md)
    const K = window.LabKit;
    function cleared(text, back) {
        save(); renderAll(); sendToTeacher(0);
        K.notice(text, { undo: () => { back(); save(); renderAll(); sendToTeacher(0); } });
    }
    $('btn-clear-all').addEventListener('click', async () => {
        if (!(await K.confirm('모든 측정값을 지울까?', { text: '실험 1·2 의 측정값과 불러온 값이 모두 지워짐. 쓴 글은 남음.', ok: '모두 지우기', danger: true }))) return;
        const was = { boyle: state.boyle, gay: state.gay, ext: state.ext };
        stopAuto(); state.boyle = []; state.gay = []; state.ext = {};
        cleared('모든 측정값을 지움', () => { state.boyle = was.boyle; state.gay = was.gay; state.ext = was.ext; });
    });
    $('btn-clear-boyle').addEventListener('click', async () => {
        if (!state.boyle.length || !(await K.confirm('실험 1 기록을 모두 지울까?', { text: '기록한 ' + state.boyle.length + '점이 지워짐.', ok: '지우기', danger: true }))) return;
        const was = state.boyle;
        state.boyle = [];
        cleared('실험 1 기록을 지움', () => { state.boyle = was; });
    });
    $('btn-clear-gay').addEventListener('click', async () => {
        if (!state.gay.length || !(await K.confirm('실험 2 기록을 모두 지울까?', { text: '기록한 ' + state.gay.length + '점이 지워짐.', ok: '지우기', danger: true }))) return;
        const was = state.gay;
        stopAuto(); state.gay = [];
        cleared('실험 2 기록을 지움', () => { state.gay = was; });
    });

    // ---------- 보고서 (미리보기·인쇄·제출한 보고서 보기) ----------
    // 보고서에 넣을 것 (내 기록 + 불러온 값)
    function snapshot() {
        const c = GS.combined(state);
        return {
            v: 1,
            student: Object.assign({}, state.student),
            setup: Object.assign({}, state.setup),
            boyle: c.boyle,
            gay: c.gay.map(q => Object.assign({}, q, { s: +q.s.toFixed(1) })),
            text: textNow()
        };
    }
    const answer = s => '<div class="answer' + (String(s || '').trim() ? '' : ' empty') + '">' + (String(s || '').trim() ? esc(s) : '(쓰지 않음)') + '</div>';
    // 결론과 분석 질문의 답은 📝 보고서 한 곳에만 씀 (2026-12-28 선생님 '합치기'). 예전 칸(결론 · 검토 1~5)의 글은 보고서에 한 번 옮김 — 원래 글은 이 기기에 그대로 남음
    // [옮길 항목, 이름표, 예전 칸, 물음]
    const REVIEW = [
        ['analysis', 'PV 는 일정했을까?', 'a1', '실험 1 의 PV 값의 변동(%)과 그래프 2 의 직선·절편을 근거로 보일 법칙이 성립하는지?'],
        ['analysis', '절대 영도 추정값', 'a2', '실험 2 에서 구한 t₀ 와 −273.15 °C 를 비교한 오차율은? 측정한 온도 범위가 좁을수록 연장한 값의 오차가 커지는 까닭은?'],
        ['analysis', '실제 공기와 이상기체', 'a3', '이 실험 조건에서 공기를 이상기체로 보아도 되는 까닭을 분자의 크기와 분자 사이의 힘으로 설명하면?'],
        ['conclusion', '오차의 원인', 'a4', '우리 실험에서 가장 크게 영향을 준 원인과 그 근거(데이터)는? (원인 후보는 요약 칸 아래)'],
        ['conclusion', '개선 방법', 'a5', '더 정확하게 측정하려면 실험을 어떻게 바꾸면 좋을까?']
    ];
    const asksOf = sec => REVIEW.filter(q => q[0] === sec).map(q => q[1].replace(/\?$/, '') + ' — ' + q[3]);
    function moveOldText() {
        const old = [['conclusion', '', state.text.concl]].concat(REVIEW.map(q => [q[0], q[1], state.text[q[2]]])).filter(x => String(x[2] || '').trim());
        if (!old.length || state.text.moved || !lab.report || !lab.report.adopt(old)) return;
        state.text.moved = '1'; save();
    }
    // 인쇄할 글: 가설 · 결과 정리는 이 페이지 칸, 데이터 분석 · 결론은 보고서 칸 (낸 보고서라 옮기지 못했으면 예전 글도 함께)
    function textNow() {
        const t = Object.assign({}, state.text), rep = lab && lab.report;
        if (!rep) return t;
        t.analysis = String(rep.state().sections.analysis || '');
        if (rep.conclusion().trim() || t.moved) t.concl = rep.conclusion();
        if (t.moved) REVIEW.forEach(q => { t[q[2]] = ''; });
        return t;
    }
    function reportHtml(r, meta) {
        const d = { setup: r.setup || {}, boyle: r.boyle || [], gayPts: r.gay || [] };
        const { su, ba, ga } = analyses(d);
        const st = r.student || {}, tx = r.text || {};
        const goals = $('goal-list').innerHTML;
        const mats = $('mat-table').outerHTML.replace(' id="mat-table"', '');
        return '<div class="card">' +
            '<h1>이상기체 상태 방정식 검증 실험 보고서</h1>' +
            // 학번은 예전에 제출된 보고서(?report=)에 들어 있을 때만 그대로 보여 준다 — 새로 받지는 않음
            '<div class="meta">' + (st.id ? '학번 <b>' + esc(st.id) + '</b> · ' : '') + '이름 <b>' + esc(st.name || '–') + '</b>' + (st.members ? ' · 조원 ' + esc(st.members) : '') +
            (meta.email ? '<br>계정 ' + esc(meta.email) : '') + '<br>' + esc(meta.when) + '</div>' +
            '<h2>1. 실험 목적</h2><ol class="big-list">' + goals + '</ol><h3>가설</h3>' + answer(tx.hypo) +
            '<h2>2. 실험 이론</h2><ul>' +
            '<li>보일 법칙 (n, T 일정): <b>PV = 일정</b></li>' +
            '<li>샤를·게이뤼삭 법칙 (n, V 일정): <b>P / T = 일정</b>, T(K) = t(°C) + 273.15 → P–t 직선을 연장하면 −273.15 °C (절대 영도) 에서 P = 0</li>' +
            '<li>이상기체 상태 방정식: <b>PV = nRT</b> (R = 8.314 J/(mol·K), kPa·mL = 10⁻³ J)</li>' +
            '<li>최소제곱법: 실험 1 은 V = k·(1/P) + b, 실험 2 는 P = a·t + b 로 직선 적합</li></ul>' +
            '<h2>3. 실험 준비물</h2>' + mats +
            '<p class="note">주사기 최대 눈금 ' + esc(d.setup.vMax || '–') + ' mL, 처음 부피 ' + esc(d.setup.vStart || '–') + ' mL, 숨은 부피 ' + su.dead + ' mL' + (su.vol ? ', 감압 용기 부피 ' + su.vol + ' L' : '') + '</p>' +
            '<h2>4. 실험 과정</h2><ol>' +
            '<li>피코 환경 센서 모듈(압력·온도)과 끝을 막은 주사기를 감압 용기에 넣고, 블루투스로 실시간 값을 받음.</li>' +
            '<li>실험 1: 손 펌프로 공기를 조금씩 빼면서, 온도·압력이 안정될 때마다 주사기 눈금 V 와 압력 P, 온도 t 를 기록함.</li>' +
            '<li>실험 2: 용기를 약 70 kPa 로 감압해 밀폐하고, 따뜻한 물에 담갔다가 식히는 동안 압력과 온도를 자동으로 기록함.</li></ol>' +
            '<h2>5. 데이터</h2><h3>표 1. 실험 1 (압력과 부피)</h3>' + boyleTable(ba) +
            '<h3>표 2. 실험 2 (온도와 압력)</h3>' + gayTable(ga, 30) +
            '<h2>6. 결과</h2>' +
            '<canvas class="chart" data-rv="pv"></canvas><p class="note">그래프 1. P–V (파란 곡선: PV = k)</p>' +
            '<canvas class="chart" data-rv="vinv"></canvas><p class="note">그래프 2. V–1/P (파란 선: 최소제곱 직선)</p>' +
            '<div class="results">' + boyleResults(ba) + '</div>' +
            '<canvas class="chart" data-rv="pt"></canvas><p class="note">그래프 3. P–t (압력 0 까지 연장)</p>' +
            '<div class="results">' + gayResults(ga) + '</div>' +
            '<h3>종합</h3>' + combHtml(ba, ga, su) +
            '<h3>결과 정리</h3>' + answer(tx.result) +
            '<h2>7. 결론 및 검토</h2>' + (tx.analysis != null ? '<h3>데이터 분석</h3>' + answer(tx.analysis) : '') + '<h3>결론</h3>' + answer(tx.concl) +
            // 예전에 제출된 보고서(?report=)에는 검토 1~5 가 따로 있음
            REVIEW.map((q, i) => tx.analysis == null || String(tx[q[2]] || '').trim() ? '<h3>' + (i + 1) + '. ' + esc(q[1] + ' ' + q[3]) + '</h3>' + answer(tx[q[2]]) : '').join('') +
            '</div>';
    }
    function showReport(r, meta) {
        $('rv-body').innerHTML = reportHtml(r, meta);
        document.body.classList.add('report-mode');
        window.scrollTo(0, 0);
        const { ba, ga } = analyses({ setup: r.setup || {}, boyle: r.boyle || [], gayPts: r.gay || [] });
        requestAnimationFrame(() => {
            drawPV(document.querySelector('[data-rv=pv]'), ba, 'fit');
            drawVinv(document.querySelector('[data-rv=vinv]'), ba);
            drawPT(document.querySelector('[data-rv=pt]'), ga, true);
        });
    }
    $('btn-print').addEventListener('click', () => {
        showReport(snapshot(), { when: '작성 중 (미리보기) · ' + new Date().toLocaleString('ko-KR') });
    });
    $('rv-print').addEventListener('click', () => window.print());
    $('rv-back').addEventListener('click', () => {
        if (reportId) { location.href = '../index.html'; return; }
        document.body.classList.remove('report-mode');
        showTab(state.tab);
    });

    // ---------- 수업(?c=)이면 기록할 때마다 선생님께 저절로 보내기 (2026-12-09 가상 수업: 4차시 전까지 선생님이 값을 못 봄) ----------
    // ClassShare autoSendOnSave(수업일 때만) + share.saved(). 실험 2 자동 기록 중에는 8초에 한 번만 보낸다.
    const IN_CLASS = !!new URLSearchParams(location.search).get('c');
    const sendSt = { at: 0, sig: '', busy: false, err: '', timer: null, due: 0 };
    const dataSig = () => state.boyle.length + '|' + state.gay.length + '|' + JSON.stringify(state.boyle[state.boyle.length - 1] || 0) + JSON.stringify(state.gay[state.gay.length - 1] || 0);
    function renderSent() {
        const els = document.querySelectorAll('.ig-sent');
        if (!IN_CLASS || !share || share.isPresent() || !myPoints() && !sendSt.at) { els.forEach(e => { e.hidden = true; e.textContent = ''; }); return; }
        let k = 'busy', html = '📤 선생님께 보내는 중…';
        if (!sendSt.busy && !sendSt.timer) {
            if (sendSt.at && sendSt.sig === dataSig()) {
                const d = new Date(sendSt.at);
                k = 'ok'; html = '✅ 선생님께 보냄 (' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0') + ') · 실험 1 ' + state.boyle.length + '점 · 실험 2 ' + state.gay.length + '점';
            } else {
                k = 'no'; html = '⚠ 아직 선생님께 못 보냄' + (sendSt.err ? ' — ' + esc(sendSt.err) : '') + ' <button type="button" data-ig-resend>📤 다시 보내기</button>';
            }
        }
        // 머리 한 줄의 보내기 상태는 짧게(시각 없이), 5. 데이터의 기록 칸에는 그대로
        const short = k === 'ok' ? '✅ 선생님께 보냄 · 실험 1 ' + state.boyle.length + '점 · 실험 2 ' + state.gay.length + '점' : k === 'no' ? '⚠ 아직 못 보냄 <button type="button" data-ig-resend>📤 다시 보내기</button>' : html;
        els.forEach(e => { e.hidden = false; e.dataset.sent = k; e.innerHTML = e.id === 'sentLine' ? short : html; });
    }
    function sendToTeacher(delay) {
        if (!IN_CLASS || !share || share.isPresent()) return;
        const due = Date.now() + (delay || 0);
        if (sendSt.timer && sendSt.due <= due) { renderSent(); return; }
        clearTimeout(sendSt.timer);
        sendSt.due = due;
        sendSt.timer = setTimeout(flushSend, delay || 0);
        renderSent();
    }
    function flushSend() {
        sendSt.timer = null;
        if (sendSt.busy) { sendToTeacher(1500); return; }
        const sig = dataSig();
        sendSt.busy = true; sendSt.err = ''; renderSent();
        Promise.resolve(share.saved()).then(r => {
            sendSt.busy = false;
            if (r && r.busy) { sendToTeacher(1500); return; }
            if (r && r.ok && !r.skipped) { sendSt.at = Date.now(); sendSt.sig = sig; }
            else if (r && r.skipped) sendSt.err = '위 수업 참여 띠에서 조·번호를 먼저 고르기.';
            else sendSt.err = r && r.error ? String(r.error) : '인터넷 연결을 확인하기.';
            renderSent();
        }, () => { sendSt.busy = false; sendSt.err = '인터넷 연결을 확인하기.'; renderSent(); });
    }
    document.addEventListener('click', e => { if (e.target.closest('[data-ig-resend]')) sendToTeacher(0); });

    // ---------- 조 공유 · 수업 참여: 공통 부품 js/class-share.js (docs/class-share.md) ----------
    // 구글 로그인 없이 조 코드로: 이 노트북이 직접 잰 실험 1·2 를 사이트 저장소(공용 submissions)로 보내고,
    // 같은 조 다른 노트북이 보낸 것은 state.ext 에 따로 두어 표·그래프·결과에 합친다 (js/ideal-gas-share.js)
    let share = null;
    const myPoints = () => state.boyle.length + state.gay.length;
    function shareOptions() {
        if (!window.ClassShare || !window.PendulumCloud || !window.ClassCloud) return null;
        return {
            autoSendOnSave: IN_CLASS,   // 수업이면 기록·지우기 때 저절로 보냄
            shareMount: '#share-mount',
            csvHint: '6. 결과 → CSV 다운로드',
            sendButtons: ['#btn-send2'],
            getStep: () => state.tab,
            getPoints: myPoints,
            pollWhen: () => ['data', 'result', 'conclusion'].includes(state.tab),
            getItems() {
                const { ba, ga } = mine();
                return GS.buildItems({ boyle: state.boyle, gay: state.gay, dead: setupNums(state.setup).dead, ba, ga });
            },
            onIncoming(items) {
                const changed = GS.applyIncoming(state.ext, items);
                if (changed) { save(); renderAll(); }
                return changed;
            },
            async csvImport(files) {
                const msgs = [];
                let changed = false;
                for (const f of files) {
                    const r = GS.parseCsv(await f.text());
                    if (r.error) { msgs.push('⚠ ' + esc(f.name) + ': ' + esc(r.error)); continue; }
                    state.ext['f:' + f.name] = { from: '파일 ' + f.name, sentAt: new Date().toISOString(), boyle: r.boyle, gay: r.gay };
                    changed = true;
                    msgs.push('✅ ' + esc(f.name) + ': 실험 1 ' + r.boyle.length + '점, 실험 2 ' + r.gay.length + '점을 불러옴.');
                }
                if (changed) { save(); renderAll(); }
                return { html: msgs.join('<br>'), error: msgs.some(m => m.startsWith('⚠')) };
            },
            incomingCount: () => GS.extCount(state.ext),
            clearIncoming() { state.ext = {}; save(); renderAll(); }
        };
    }
    $('btn-send2').addEventListener('click', () => {
        if (!share) { $('send2-status').textContent = '조 공유 기능을 불러오지 못함. 6. 결과에서 CSV 를 받아 선생님께 내기.'; return; }
        if (!window.PendulumCloud.isGroupCode(share.group())) { $('send2-status').textContent = '먼저 5. 데이터 수집 아래쪽 \'👥 조 공유\'에서 조 코드를 정하기.'; return; }
        share.send('#send2-status');
    });

    // ---------- 예전 보고서 보기 (?report=문서id, 메인 '사이트 관리' 기록 목록의 링크) ----------
    // 2026-11-16 까지 구글 로그인으로 제출한 보고서. 학생에게는 로그인을 요구하지 않으므로, 이 주소로 열 때만 Firebase 를 불러온다.
    const firebaseConfig = {
        projectId: "web-experiment-f9b24",
        appId: "1:718758606428:web:e11ed8d0b64a471ee65899",
        storageBucket: "web-experiment-f9b24.firebasestorage.app",
        apiKey: "AIzaSyCYVme6ZP-iyspRmHTtuUSsKXe7K_D0vJQ",
        authDomain: "web-experiment-f9b24.firebaseapp.com",
        messagingSenderId: "718758606428"
    };
    const reportId = new URLSearchParams(location.search).get('report');
    let auth = null, db = null, user = null;
    function loadScript(src) {
        return new Promise((ok, fail) => { const sc = document.createElement('script'); sc.src = src; sc.onload = ok; sc.onerror = () => fail(new Error('불러오지 못함: ' + src)); document.head.appendChild(sc); });
    }
    async function startReportView() {
        try {
            const base = 'https://www.gstatic.com/firebasejs/9.22.2/';
            for (const f of ['firebase-app-compat.js', 'firebase-auth-compat.js', 'firebase-firestore-compat.js']) await loadScript(base + f);
            firebase.initializeApp(firebaseConfig);
            auth = firebase.auth();
            db = firebase.firestore();
            auth.onAuthStateChanged(u => { user = u; loadReport(); });
        } catch (e) {
            $('rv-body').innerHTML = '<div class="card"><p>❌ 로그인 도구를 불러오지 못함: ' + esc(e.message) + '</p><p class="note">인터넷 연결을 확인하고 다시 열기.</p></div>';
        }
    }
    function signIn() {
        if (!auth) return;
        auth.signInWithPopup(new firebase.auth.GoogleAuthProvider()).catch(err => K.notice('로그인하지 못함: ' + err.message, { kind: 'warn', ms: 0 }));
    }
    // 본인 또는 선생님만 읽을 수 있다 (firestore.rules)
    async function loadReport() {
        document.body.classList.add('report-mode');
        if (!user) {
            $('rv-body').innerHTML = '<div class="card"><p>🔒 예전에 제출한 보고서를 보려면 구글 로그인이 필요함 (선생님·제출한 학생).</p><button id="rv-login">구글 로그인</button></div>';
            $('rv-login').addEventListener('click', signIn);
            return;
        }
        $('rv-body').innerHTML = '<div class="card"><p class="note">보고서를 불러오는 중…</p></div>';
        try {
            const doc = await db.collection('experiments').doc(reportId).get();
            const data = doc.exists ? doc.data() : null;
            if (!data || !data.report) throw new Error('보고서를 찾을 수 없음.');
            const when = data.timestamp && data.timestamp.toDate ? data.timestamp.toDate().toLocaleString('ko-KR') : '';
            showReport(data.report, { when: '제출 ' + when, email: data.userEmail });
        } catch (e) {
            $('rv-body').innerHTML = '<div class="card"><p>❌ 보고서를 열 수 없음: ' + esc(e.message) + '</p><p class="note">본인이 제출한 보고서이거나 선생님 계정이어야 볼 수 있음.</p></div>';
        }
    }

    // ---------- 입력 칸 ----------
    document.querySelectorAll('[data-text]').forEach(el => el.addEventListener('input', () => { state.text[el.dataset.text] = el.value; save(); }));
    document.querySelectorAll('[data-student]').forEach(el => el.addEventListener('input', () => { state.student[el.dataset.student] = el.value; save(); }));
    for (const [id, key] of [['in-vmax', 'vMax'], ['in-vstart', 'vStart'], ['in-dead', 'dead'], ['in-vol', 'vol']]) {
        $(id).addEventListener('input', e => { state.setup[key] = e.target.value; save(); renderPlan(); renderData(); renderResults(); });
    }
    for (const [id, key] of [['in-v', 'v'], ['in-p', 'p'], ['in-t', 't'], ['in-gp', 'gp'], ['in-gt', 'gt']]) {
        $(id).addEventListener('input', e => { if (!e.target.readOnly) { state.draft[key] = e.target.value; save(); } });
    }
    $('in-v').addEventListener('keydown', e => { if (e.key === 'Enter') addBoyle(); });
    $('btn-add-boyle').addEventListener('click', addBoyle);
    $('btn-add-gay').addEventListener('click', () => addGayPoint(false));
    $('btn-auto').addEventListener('click', () => (autoTimer ? stopAuto() : startAuto()));
    $('sel-dir').addEventListener('change', e => { state.dir = e.target.value; save(); });
    $('sel-gint').addEventListener('change', e => { state.gInt = e.target.value; save(); if (autoTimer) startAuto(); });
    document.querySelectorAll('input[name=method]').forEach(r => r.addEventListener('change', () => { state.method = r.value; save(); renderData(); }));
    $('chk-extend').addEventListener('change', e => { state.extend = e.target.checked; save(); renderResults(); });
    document.addEventListener('click', e => {
        const b = e.target.closest('[data-del-b], [data-del-g]');
        if (!b) return;
        const list = b.dataset.delB != null ? state.boyle : state.gay, at = +(b.dataset.delB != null ? b.dataset.delB : b.dataset.delG);
        const gone = list.splice(at, 1)[0];
        const again = () => { save(); renderData(); renderResults(); sendToTeacher(800); };
        again();
        // 잘못 눌러도 바로 되살릴 수 있게 (그 사이 다른 줄을 지웠어도 제자리 가까이에 넣음)
        if (gone) K.notice((list === state.boyle ? '실험 1 ' : '실험 2 ') + (at + 1) + '번 기록을 지움', { undo: () => { list.splice(Math.min(at, list.length), 0, gone); again(); } });
    });
    document.addEventListener('click', e => {
        if (!e.target.closest('[data-step="result"] .subtabs button, [data-step="result"] [data-tab-go]')) return;
        requestAnimationFrame(renderResults);
    });
    $('btn-connect').addEventListener('click', connect);
    $('btn-disconnect').addEventListener('click', disconnect);
    if (!window.isSecureContext || !navigator.bluetooth) {
        $('btn-connect').disabled = true;
        setStatus('이 브라우저는 블루투스 연결을 지원하지 않음 (PC 나 안드로이드의 크롬·엣지에서 됨). 센서 값을 보고 직접 입력하기.');
    }
    window.addEventListener('pagehide', () => { pageLeaving = true; disconnect(); });
    window.addEventListener('pageshow', () => { pageLeaving = false; });

    // ---------- 탭 ----------
    const TABS = ['purpose', 'theory', 'materials', 'procedure', 'data', 'result', 'conclusion'];
    function renderAll() {
        renderPlan();
        renderData();
        renderResults();
        renderLive();
        if (share) share.render();
    }
    // 단계 탭 · 이전/다음 단추는 실험 틀(js/kit/frame.js)이 그린다 (7단계 / 가설연역 6단계). 페이지 쪽은 7단계 패널 키만 안다
    let lab = null;
    function onStep(t) {
        if (!TABS.includes(t)) t = 'purpose';
        state.tab = t;
        save();
        renderAll();   // 숨겨져 있던 그래프는 보일 때 크기에 맞춰 다시 그린다
        if (share) share.stepChanged();   // 수업 참여 중이면 선생님께 지금 단계를 알림
    }
    function showTab(t) { if (lab) lab.show(t); }

    // 저장된 값을 화면 입력 칸에 넣기
    function applyControls() {
        document.querySelectorAll('[data-text]').forEach(el => { el.value = state.text[el.dataset.text] || ''; });
        document.querySelectorAll('[data-student]').forEach(el => { el.value = state.student[el.dataset.student] || ''; });
        $('in-vmax').value = state.setup.vMax; $('in-vstart').value = state.setup.vStart;
        $('in-dead').value = state.setup.dead; $('in-vol').value = state.setup.vol;
        $('in-v').value = state.draft.v;
        $('in-gp').value = state.draft.gp; $('in-gt').value = state.draft.gt;
        if (!fresh()) { $('in-p').value = state.draft.p; $('in-t').value = state.draft.t; }
    }

    load();
    applyControls();
    if (reportId) {
        document.body.classList.add('report-mode');
        $('rv-body').innerHTML = '<div class="card"><p class="note">보고서를 불러오는 중…</p></div>';
        startReportView();
    } else {
        // 실험 틀: 머리 한 줄 · 단계 탭 · 두 칸 배치 · 수업 연결 · 보고서를 한 번에 (docs/kit.md)
        lab = K.frame({
            exp: 'idealgas',
            steps: { key: 'ideal-gas', start: state.tab, onShow: onStep, flows: true },
            share: shareOptions(),
            // 📝 보고서 쓰기 · AI 피드백 + 4. 과정의 변인 카드 (실험 1 = 압력을, 실험 2 = 온도를 바꿈)
            report: {
                vars: {
                    vars: [{ key: 'pres', name: '용기 압력 P (실험 1 — 감압)', keepWhen: [] },
                        { key: 'temp', name: '온도 t (실험 2 — 가열·냉각)', keepWhen: ['pres'], keepName: '온도 t (방 온도 그대로 — 펌프질 뒤 식기를 기다림)' },
                        { key: 'vol', name: '부피 V', keepWhen: ['temp'], keepName: '부피 V (밀폐 용기 그대로)' },
                        { key: 'amount', name: '기체의 양 (새지 않게 밀폐)' }, { key: 'device', name: '용기·주사기·센서' }],
                    choose: ['pres', 'temp'],
                    measure: { '': '실험 1 → 주사기 부피 V · 실험 2 → 압력 P (바꿀 것을 고르면 하나로)', pres: '주사기 부피(V)', temp: '용기 압력(P)' },
                    predictQ: { '': '— {var}을(를) 바꾸면 잴 값은?', pres: '— {var}을(를) 낮추면(감압) 주사기 부피(V)는?', temp: '— {var}을(를) 높이면 용기 압력(P)은?' },
                    predict: [{ key: 'up', label: '커진다' }, { key: 'down', label: '작아진다' }, { key: 'same', label: '거의 같다' }, { key: 'unknown', label: '잘 모르겠다' }]
                },
                asks: {
                    analysis: asksOf('analysis'),
                    conclusion: ['실험 목적 1~3 에 대한 답을 측정값(숫자)을 들어 쓰면? 이상기체 상태 방정식 PV = nRT 가 성립한다고 할 수 있나?'].concat(asksOf('conclusion'))
                },
                contextFrom: '#concl-sum, #res-boyle, #res-gay, #res-comb'
            }
        });
        share = lab.share || null;
        moveOldText();
        // 보낸 표시를 머리 한 줄에도 (수업으로 들어온 화면에서만 글이 생김)
        const sentLine = document.createElement('span');
        sentLine.id = 'sentLine'; sentLine.className = 'ig-sent'; sentLine.hidden = true; sentLine.setAttribute('role', 'status'); sentLine.setAttribute('aria-live', 'polite');
        lab.slot('status').appendChild(sentLine);
        renderAll();
        if (myPoints()) sendToTeacher(3000);   // 수업이면 새로 열 때도 한 번 (이미 보낸 값이면 같은 줄을 고쳐 씀)
    }
    // 같은 브라우저의 다른 창(탭)에서 바꾼 내용을 따라간다. 그렇지 않으면 이 창이 저장할 때 다른 창의 기록을 덮어쓴다.
    window.addEventListener('storage', e => {
        if (PRESENT || e.key !== STORE_KEY || reportId) return;
        load();
        applyControls();
        showTab(state.tab);
    });
    let resizeTimer = null;
    window.addEventListener('resize', () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(() => { if (!document.body.classList.contains('report-mode')) renderAll(); }, 150); });
})();
