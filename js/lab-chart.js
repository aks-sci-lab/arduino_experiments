/* 공통 그래프 — LabChart (외부 라이브러리 없음, <canvas> 하나에 그림)
 *
 * 2026-12-11 사용자 결정: "실험마다 그래프를 그리고 분석해야 하므로 일관성을 위해 그래프 기능을 따로 구현해 두고
 * 필요할 때 호출해 쓴다", "실험 저장소에는 공통 파일 사용을 허용". 실험 페이지는 이 파일 하나를 불러
 * LabChart.draw(canvas, spec) 로 그린다. 눈금·글자·색·여백이 모든 실험에서 같게 나온다.
 *
 * 쓰는 법
 *   <script src="../js/lab-chart.js"></script>
 *   LabChart.draw(canvas, {
 *     x: { label: '시간 t (s)' },  y: { label: '거리 (mm)', zero: true },
 *     series: [
 *       { label: '측정', pts: [{x, y}], line: false, dots: 5, color: '#c62828' },
 *       { label: '2차 함수 맞춤', pts: LabChart.curve(f, 0, 1), dash: [6, 4] }
 *     ]
 *   });
 *
 * spec (모두 고를 수 있음)
 *   x, y, y2: 축 { label, min, max, zero(0 포함), pad(여백 비율, 기본 0.06), symmetric(0 기준 위아래 같게),
 *             ticks(눈금 수 또는 눈금 값 배열), fmt(v → 글), decimals, reverse(위아래 뒤집기), color }
 *             y2 는 오른쪽 세로축 (series 의 y2: true 인 것만 씀)
 *   series: [{ pts: [{x, y, e(오차 막대), hollow, color, fill, r, gap(이 점에서 선 끊기)}],
 *              label, color, width, dash, line(선, 기본 true), dots(점 반지름, 기본 0), hollow, alpha,
 *              y2, area('zero' = 0 까지 옅게 칠함), hidden, tip(false = 값 말풍선에서 뺌) }]
 *   vlines: [{ x, color, dash, width }]   hlines: [{ y, color, dash, width, y2 }]
 *   bands: [{ x0, x1, color }]            labels: [{ x, y, text, color, dot }]
 *   colorBar: { color: x → css 색, step } 가로축 아래 색 띠 (분광 그래프의 무지개 띠)
 *   legend: true(이름 있는 series 자동) | [{ text, color }] | '글 한 줄'
 *   empty: 그릴 점이 없을 때 글,  message: 늘 가운데에 보일 글
 *   height: 캔버스 높이(px) — 캔버스에 CSS 높이가 없을 때만 (폭은 100%)
 *   tools: false 면 값 말풍선·그래프 펼치기 단추를 끔 (아주 작은 실시간 그래프 등)
 *   title: 그래프 펼치기 창 제목,  file: 저장 파일 이름 앞부분,  tip: (점, series) → 말풍선 글
 *
 * 손가락으로 쓰기 (스마트폰처럼)
 *   - 점을 톡 누르면 그 점의 값이 말풍선으로 (마우스는 올리기만 해도)
 *   - 범례 이름을 누르면 그 선을 숨기기/보이기
 *   - 오른쪽 위 ⤢ 를 누르면 그래프 펼치기 창: 🖼 그림 저장 · 📄 CSV 저장 · 닫기
 *
 * 계산 도우미
 *   LabChart.fit.linear(pts, { origin })  → { slope, intercept, r2, f }
 *   LabChart.fit.poly(pts, 2)             → { coef: [a, b, c], r2, f }   (y = a + b x + c x²)
 *   LabChart.curve(f, x0, x1, n)          → [{x, y}] 매끈한 곡선 점
 *   LabChart.niceTicks(lo, hi, n)         → 1·2·5 단위 눈금 값
 *   LabChart.csv(rows) / LabChart.download(이름, 글, 형식)
 *
 * 작은 선 그래프 입구
 *   LabChart.mini(canvas, series, o) — 예전 plot(cv, series, o) 모양 그대로 (아래 mini 설명 참고)
 */
(function (root) {
    'use strict';

    const PALETTE = ['#1565c0', '#c62828', '#2f9e44', '#e8590c', '#ae3ec9', '#0c8599', '#5c940d', '#495057'];
    const fin = Number.isFinite;

    // ---------- 색·글꼴: lab-base.css 변수 (없으면 기본값) ----------
    function cssVar(name, fb) {
        try {
            const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
            return v || fb;
        } catch (e) { return fb; }
    }
    function theme() {
        return {
            text: cssVar('--c-text', '#1f2933'),
            muted: cssVar('--c-muted', '#5f6b7a'),
            grid: cssVar('--c-line', '#e3e7ec'),
            card: cssVar('--c-card', '#fff'),
            primary: cssVar('--c-primary', '#1565c0'),
            frame: '#9aa5b1',
            font: cssVar('--font', '') || 'system-ui, -apple-system, "Segoe UI", "Noto Sans KR", sans-serif'
        };
    }

    // ---------- 눈금 ----------
    // 1·2·2.5·5 단위로 보기 좋은 눈금 (lo~hi 안의 값만)
    function niceStep(span, n) {
        if (!(span > 0)) return 1;
        const raw = span / Math.max(1, n), p = Math.pow(10, Math.floor(Math.log10(raw))), m = raw / p;
        return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 2.5 ? 2.5 : m <= 5 ? 5 : 10) * p;
    }
    function niceTicks(lo, hi, n) {
        if (!fin(lo) || !fin(hi) || hi <= lo) return [];
        const st = niceStep(hi - lo, n || 5), out = [];
        for (let v = Math.ceil(lo / st - 1e-9) * st, k = 0; v <= hi + st * 1e-9 && k < 60; v += st, k++) out.push(+v.toPrecision(12));
        return out;
    }
    function decimalsOf(ticks) {
        if (ticks.length < 2) return 2;
        const st = Math.abs(ticks[1] - ticks[0]);
        if (!(st > 0)) return 2;
        let d = Math.max(0, -Math.floor(Math.log10(st) + 1e-9));
        if (Math.abs(st * Math.pow(10, d) - Math.round(st * Math.pow(10, d))) > 1e-6) d++;   // 2.5 → 한 자리 더
        return Math.min(d, 8);
    }
    function tickText(v, ax, ticks) {
        if (ax.fmt) return String(ax.fmt(v));
        const d = ax.decimals != null ? ax.decimals : decimalsOf(ticks);
        const t = (Math.abs(v) < 1e-12 ? 0 : v).toFixed(d);
        return t === '-0' ? '0' : t;
    }
    // 값 말풍선·CSV 용: 유효 숫자 넉넉히
    function numText(v) {
        if (!fin(v)) return '-';
        const a = Math.abs(v);
        if (a !== 0 && (a < 1e-3 || a >= 1e6)) return v.toExponential(3);
        return String(+v.toPrecision(5));
    }

    // ---------- 범위 ----------
    function range(vals, ax, extra) {
        let lo = ax.min, hi = ax.max;
        const auto0 = lo == null, auto1 = hi == null;
        const v = vals.filter(fin);
        if (auto0) lo = v.length ? Math.min(...v) : 0;
        if (auto1) hi = v.length ? Math.max(...v) : 1;
        if (ax.zero) { if (auto0) lo = Math.min(lo, 0); if (auto1) hi = Math.max(hi, 0); }
        if (ax.symmetric) { const m = Math.max(Math.abs(lo), Math.abs(hi), 1e-9); lo = -m; hi = m; }
        if (!(hi > lo)) { const c = fin(lo) ? lo : 0, w = Math.abs(c) * 0.05 || 1; lo = c - w; hi = c + w; }
        const pad = ax.pad != null ? ax.pad : (extra || 0.06);
        const span = hi - lo;
        if (auto0 && !(ax.zero && lo === 0)) lo -= span * pad;
        if (auto1 && !(ax.zero && hi === 0)) hi += span * pad;
        if (ax.symmetric && auto0 && auto1) { const m = Math.max(Math.abs(lo), Math.abs(hi)); lo = -m; hi = m; }
        return [lo, hi];
    }
    function axisTicks(ax, lo, hi, n) {
        if (Array.isArray(ax.ticks)) return ax.ticks.filter(t => t >= lo - 1e-9 && t <= hi + 1e-9);
        return niceTicks(lo, hi, typeof ax.ticks === 'number' ? ax.ticks : n);
    }

    // ---------- 보기 좋게 점 줄이기 (선만 그리는 긴 자료: 화소 한 칸마다 가장 작은 값·큰 값만) ----------
    function thinForLine(pts, X, w) {
        if (pts.length <= w * 2.5) return pts;
        const out = [];
        let col = null, lo = null, hi = null, first = null, last = null;
        const flush = () => { if (!first) return; const a = [first, lo, hi, last].filter((p, i, arr) => p && arr.indexOf(p) === i); a.sort((p, q) => p.x - q.x); a.forEach(p => out.push(p)); };
        for (const p of pts) {
            const c = Math.round(X(p.x));
            if (c !== col || p.gap) { flush(); col = c; first = p; lo = p; hi = p; last = p; if (p.gap) out.push(p); continue; }
            if (p.y < lo.y) lo = p;
            if (p.y > hi.y) hi = p;
            last = p;
        }
        flush();
        return out;
    }

    // ---------- 그리기 ----------
    function draw(cv, spec) {
        if (!cv || !cv.getContext) return null;
        spec = spec || {};
        // 범례를 눌러 숨기거나 켠 선은, 페이지가 새 자료로 다시 그려도 그대로 (같은 이름의 선)
        const own = STATES.get(cv);
        if (own && own.user) (spec.series || []).forEach(s => { if (s && s.label != null && own.user.has(String(s.label))) s.hidden = own.user.get(String(s.label)); });
        const st = state(cv);
        st.spec = spec;
        if (spec.height && !st.sized) { cv.style.width = '100%'; cv.style.height = spec.height + 'px'; cv.style.display = 'block'; st.sized = true; }
        watch(cv);
        const W = cv.clientWidth;
        if (!W || cv.hidden) { st.layout = null; return null; }   // 숨은 단계: 보일 때 저절로 다시 그림
        const H = cv.clientHeight || spec.height || 240;
        const layout = paint(cv, spec, W, H, spec.tools !== false && !printing);
        // CSS 에 높이가 없어 캔버스 크기(height 속성)를 따라 커지는 경우: 지금 높이로 묶어 둠
        if (!cv.style.height && Math.abs(cv.clientHeight - H) > 1) cv.style.height = H + 'px';
        st.layout = layout; st.drawnW = W; st.drawnH = H;
        label(cv, st, spec, !!layout.tools);
        if (st.pop) st.pop.redraw();
        return layout;
    }

    function paint(cv, spec, W, H, tools) {
        const dpr = root.devicePixelRatio || 1;
        const pw = Math.round(W * dpr), ph = Math.round(H * dpr);
        if (cv.width !== pw) cv.width = pw;
        if (cv.height !== ph) cv.height = ph;
        const g = cv.getContext('2d');
        g.setTransform(dpr, 0, 0, dpr, 0, 0);
        g.clearRect(0, 0, W, H);
        const th = theme(), small = W < 380;
        const fs = spec.fontSize || (small ? 11 : 12);
        const font = (px, w) => (w ? w + ' ' : '') + px + 'px ' + th.font;
        g.font = font(fs); g.lineWidth = 1;

        const xa = spec.x || {}, ya = spec.y || {}, y2a = spec.y2 || null;
        const series = (spec.series || []).filter(s => s && Array.isArray(s.pts));
        const shown = series.filter(s => !s.hidden);
        const clean = s => s.pts.filter(p => p && fin(p.x) && fin(p.y));
        const P = shown.map(clean);
        const xs = [], ys = [], y2s = [];
        shown.forEach((s, i) => P[i].forEach(p => {
            xs.push(p.x);
            (s.y2 && y2a ? y2s : ys).push(p.y);
            if (fin(p.e) && !(s.y2 && y2a)) { ys.push(p.y - p.e); ys.push(p.y + p.e); }
        }));
        (spec.vlines || []).forEach(v => xs.push(v.x));
        (spec.bands || []).forEach(b => { if (xa.min == null && xa.max == null) { xs.push(b.x0); xs.push(b.x1); } });
        (spec.labels || []).forEach(l => { xs.push(l.x); ys.push(l.y); });
        (spec.hlines || []).forEach(h => (h.y2 && y2a ? y2s : ys).push(h.y));
        // 가로축이 정해져 있으면 세로 범위는 그 안의 점만으로
        let [x0, x1] = range(xs, xa, 0.03);
        if (xa.min != null || xa.max != null) {
            const inY = [];
            shown.forEach((s, i) => { if (!(s.y2 && y2a)) P[i].forEach(p => { if (p.x >= x0 && p.x <= x1) { inY.push(p.y); if (fin(p.e)) { inY.push(p.y - p.e); inY.push(p.y + p.e); } } }); });
            if (inY.length) ys.splice(0, ys.length, ...inY.concat((spec.hlines || []).filter(h => !h.y2).map(h => h.y)));
        }
        let [y0, y1] = range(ys, ya, 0.08);
        let [z0, z1] = y2a ? range(y2s, y2a, 0.08) : [0, 1];

        const legend = legendItems(spec, series);
        // 여백: 눈금 글 폭을 재서 정함
        const yt = axisTicks(ya, y0, y1, H < 180 ? 3 : 5), zt = y2a ? axisTicks(y2a, z0, z1, H < 180 ? 3 : 5) : [];
        const showYT = ya.ticks !== false, showXT = xa.ticks !== false;
        const yw = showYT ? Math.max(0, ...yt.map(t => g.measureText(tickText(t, ya, yt)).width)) : 0;
        const zw = y2a ? Math.max(0, ...zt.map(t => g.measureText(tickText(t, y2a, zt)).width)) : 0;
        const L = Math.ceil((showYT ? yw + 8 : 6) + (ya.label ? fs + 6 : 0)) + 2;
        const R = y2a ? Math.ceil(zw + 8 + (y2a.label ? fs + 6 : 0)) + 2 : (small ? 8 : 12);
        g.font = font(fs - 1);
        const lgRows = layoutLegend(g, legend, L, W - R - (tools ? 30 : 0));
        g.font = font(fs);
        const strLegend = typeof spec.legend === 'string' && spec.legend ? fs + 4 : 0;
        const T = 8 + (lgRows.height ? lgRows.height + 4 : strLegend || (tools ? 6 : 2));
        const cb = spec.colorBar ? 8 : 0;
        const B = cb + (showXT ? fs + 8 : 4) + (xa.label ? fs + 6 : 0) + 4;
        const pwid = Math.max(10, W - L - R), phei = Math.max(10, H - T - B);
        const X = x => L + (x - x0) / (x1 - x0) * pwid;
        const Ycore = (v, a, b, rev) => rev ? T + (v - a) / (b - a) * phei : T + (1 - (v - a) / (b - a)) * phei;
        const Y = v => Ycore(v, y0, y1, ya.reverse);
        const Y2 = v => Ycore(v, z0, z1, y2a && y2a.reverse);
        const layout = { W, H, L, R, T, B, x0, x1, y0, y1, z0, z1, X, Y, Y2, legend: lgRows.boxes, tools: null, series, P, shown };

        // 바탕 띠
        (spec.bands || []).forEach(b => {
            const a = Math.max(x0, Math.min(b.x0, b.x1)), z = Math.min(x1, Math.max(b.x0, b.x1));
            if (z > a) { g.fillStyle = b.color || 'rgba(255,193,7,.25)'; g.fillRect(X(a), T, Math.max(1, X(z) - X(a)), phei); }
        });
        // 격자 + 눈금 글
        const xt = axisTicks(xa, x0, x1, Math.max(2, Math.min(8, Math.floor(pwid / (small ? 70 : 85)))));
        g.strokeStyle = th.grid; g.fillStyle = th.muted;
        g.textAlign = 'right'; g.textBaseline = 'middle';
        yt.forEach(t => {
            const y = Math.round(Y(t)) + 0.5;
            g.beginPath(); g.moveTo(L, y); g.lineTo(L + pwid, y); g.stroke();
            if (showYT) { g.fillStyle = ya.color || th.muted; g.fillText(tickText(t, ya, yt), L - 5, y); }
        });
        if (y2a) {
            g.textAlign = 'left';
            zt.forEach(t => { g.fillStyle = y2a.color || th.muted; g.fillText(tickText(t, y2a, zt), L + pwid + 5, Y2(t)); });
        }
        g.textAlign = 'center'; g.textBaseline = 'top';
        let lastRight = -Infinity;
        xt.forEach(t => {
            const x = Math.round(X(t)) + 0.5;
            g.strokeStyle = th.grid; g.beginPath(); g.moveTo(x, T); g.lineTo(x, T + phei); g.stroke();
            if (!showXT) return;
            const s = tickText(t, xa, xt), w = g.measureText(s).width;
            if (x - w / 2 < lastRight + 4) return;   // 겹치는 눈금 글은 건너뜀
            g.fillStyle = xa.color || th.muted; g.fillText(s, Math.min(W - w / 2 - 1, Math.max(w / 2 + 1, x)), T + phei + cb + 4);
            lastRight = x + w / 2;
        });
        // 색 띠 (가로축 아래)
        if (spec.colorBar && typeof spec.colorBar.color === 'function') {
            const stp = spec.colorBar.step || (x1 - x0) / 120;
            for (let v = x0; v < x1; v += stp) { g.fillStyle = spec.colorBar.color(v); g.fillRect(X(v), T + phei + 2, Math.max(1, X(v + stp) - X(v) + 0.5), 5); }
        }
        // 축 이름
        g.fillStyle = th.text; g.textBaseline = 'alphabetic';
        if (xa.label) { g.textAlign = 'center'; g.fillText(xa.label, L + pwid / 2, H - 5); }
        const vlabel = (txt, x, color, rot) => { g.save(); g.translate(x, T + phei / 2); g.rotate(rot); g.textAlign = 'center'; g.fillStyle = color || th.text; g.fillText(txt, 0, 0); g.restore(); };
        if (ya.label) vlabel(ya.label, fs + 1, ya.color, -Math.PI / 2);
        if (y2a && y2a.label) vlabel(y2a.label, W - fs + 2, y2a.color, Math.PI / 2);
        // 테두리
        g.strokeStyle = th.frame; g.strokeRect(L + 0.5, T + 0.5, pwid - 1, phei - 1);

        // 그림 영역 안
        g.save(); g.beginPath(); g.rect(L, T - 1, pwid, phei + 2); g.clip();
        (spec.vlines || []).forEach(v => {
            if (!fin(v.x)) return;
            g.setLineDash(v.dash || [4, 4]); g.strokeStyle = v.color || '#999'; g.lineWidth = v.width || 1.5;
            g.beginPath(); g.moveTo(X(v.x), T); g.lineTo(X(v.x), T + phei); g.stroke(); g.setLineDash([]);
        });
        (spec.hlines || []).forEach(h => {
            if (!fin(h.y)) return;
            const yy = (h.y2 && y2a ? Y2 : Y)(h.y);
            g.setLineDash(h.dash || [4, 3]); g.strokeStyle = h.color || '#999'; g.lineWidth = h.width || 1;
            g.beginPath(); g.moveTo(L, yy); g.lineTo(L + pwid, yy); g.stroke(); g.setLineDash([]);
        });
        shown.forEach((s, i) => {
            const pts = P[i], YY = s.y2 && y2a ? Y2 : Y, col = s.color || PALETTE[series.indexOf(s) % PALETTE.length];
            if (s.area && pts.length > 1) {
                g.fillStyle = typeof s.area === 'string' && s.area !== 'zero' ? s.area : withAlpha(col, 0.15);
                g.beginPath(); g.moveTo(X(pts[0].x), YY(0));
                pts.forEach(p => g.lineTo(X(p.x), YY(p.y)));
                g.lineTo(X(pts[pts.length - 1].x), YY(0)); g.closePath(); g.fill();
            }
            if (s.line !== false && pts.length > 1) {
                const lp = s.dots ? pts : thinForLine(pts, X, pwid);
                g.setLineDash(s.dash || []); g.strokeStyle = col; g.lineWidth = s.width || 2; g.globalAlpha = s.alpha != null ? s.alpha : 1;
                g.lineJoin = 'round';
                g.beginPath();
                lp.forEach((p, k) => (k && !p.gap) ? g.lineTo(X(p.x), YY(p.y)) : g.moveTo(X(p.x), YY(p.y)));
                g.stroke(); g.setLineDash([]); g.globalAlpha = 1;
            }
            pts.forEach(p => {
                if (fin(p.e) && p.e > 0) {
                    g.strokeStyle = p.color || col; g.globalAlpha = 0.55; g.lineWidth = 1.5;
                    const xx = X(p.x);
                    g.beginPath(); g.moveTo(xx, YY(p.y - p.e)); g.lineTo(xx, YY(p.y + p.e));
                    g.moveTo(xx - 3, YY(p.y - p.e)); g.lineTo(xx + 3, YY(p.y - p.e));
                    g.moveTo(xx - 3, YY(p.y + p.e)); g.lineTo(xx + 3, YY(p.y + p.e)); g.stroke(); g.globalAlpha = 1;
                }
            });
            const r0 = s.dots || 0;
            if (r0 || pts.some(p => p.r)) {
                pts.forEach(p => {
                    const r = p.r || r0;
                    if (!r) return;
                    const c = p.color || col;
                    g.beginPath(); g.arc(X(p.x), YY(p.y), r, 0, 2 * Math.PI);
                    if (p.hollow || (s.hollow && p.hollow !== false)) { g.strokeStyle = c; g.lineWidth = 1.5; g.stroke(); }
                    else {
                        g.fillStyle = p.fill || c; g.fill();
                        if (p.fill || s.outline) { g.strokeStyle = c; g.lineWidth = s.outline || 2; g.stroke(); }
                        else if (r >= 4) { g.strokeStyle = 'rgba(0,0,0,.3)'; g.lineWidth = 1; g.stroke(); }
                    }
                });
            }
        });
        g.restore();
        // 글 붙은 점 (봉우리 표시 등) — 그림 영역 밖으로 나가지 않게
        g.font = font(fs);
        (spec.labels || []).forEach(l => {
            if (!fin(l.x) || !fin(l.y)) return;
            const YY = l.y2 && y2a ? Y2 : Y, x = X(l.x), y = YY(l.y);
            if (l.dot !== false) { g.fillStyle = l.color || th.primary; g.beginPath(); g.arc(x, y, 4, 0, 2 * Math.PI); g.fill(); }
            if (!l.text) return;
            const w = g.measureText(l.text).width;
            g.fillStyle = th.text; g.textBaseline = 'alphabetic';
            g.textAlign = 'left';
            const tx = Math.min(L + pwid - w - 2, Math.max(L + 2, x - w / 2));
            const ty = l.below ? Math.min(T + phei - 4, y + fs + 6) : Math.max(T + fs + 2, y - 8);
            g.fillText(l.text, tx, ty);
        });
        // 범례
        g.font = font(fs - 1); g.textBaseline = 'middle'; g.textAlign = 'left';
        lgRows.boxes.forEach(b => {
            const s = b.item;
            g.globalAlpha = s.hidden ? 0.35 : 1;
            g.fillStyle = s.color; g.fillRect(b.x, b.y + b.h / 2 - 5, 10, 10);
            g.fillStyle = th.text; g.fillText(s.text, b.x + 14, b.y + b.h / 2);
            if (s.hidden) { g.strokeStyle = th.text; g.beginPath(); g.moveTo(b.x + 14, b.y + b.h / 2); g.lineTo(b.x + b.w, b.y + b.h / 2); g.stroke(); }
            g.globalAlpha = 1;
        });
        if (typeof spec.legend === 'string') { g.fillStyle = th.muted; g.fillText(spec.legend, L, 8 + (fs - 1) / 2 + 2); }
        // 빈 그래프 · 가운데 글
        const none = !P.some(p => p.length);
        const center = spec.message || (none ? spec.empty : '');
        if (center) {
            g.font = font(fs + 1); g.fillStyle = th.muted; g.textAlign = 'center'; g.textBaseline = 'middle';
            wrapText(g, center, L + pwid / 2, T + phei / 2, pwid - 16, fs + 5);
        }
        // ⤢ 그래프 펼치기 단추 (오른쪽 위, 누르는 자리는 44px)
        if (tools) {
            const bx = W - 26, by = 4;
            g.globalAlpha = 0.9; g.fillStyle = th.card; g.strokeStyle = th.grid; g.lineWidth = 1;
            roundRect(g, bx, by, 22, 22, 5); g.fill(); g.stroke(); g.globalAlpha = 1;
            g.strokeStyle = th.muted; g.lineWidth = 1.6; g.beginPath();
            g.moveTo(bx + 13, by + 5); g.lineTo(bx + 17, by + 5); g.lineTo(bx + 17, by + 9);
            g.moveTo(bx + 17, by + 5); g.lineTo(bx + 12, by + 10);
            g.moveTo(bx + 9, by + 17); g.lineTo(bx + 5, by + 17); g.lineTo(bx + 5, by + 13);
            g.moveTo(bx + 5, by + 17); g.lineTo(bx + 10, by + 12);
            g.stroke();
            layout.tools = { x: W - 44, y: 0, w: 44, h: 44 };
        }
        g.textBaseline = 'alphabetic'; g.textAlign = 'left';
        return layout;
    }

    function legendItems(spec, series) {
        if (Array.isArray(spec.legend)) return spec.legend.map(l => ({ text: String(l.text), color: l.color || '#999', hidden: false }));
        if (spec.legend === true || (spec.legend == null && series.filter(s => s.label && s.legend !== false).length > 1)) {
            return series.filter(s => s.label && s.legend !== false).map(s => ({ text: String(s.label), color: s.color || PALETTE[series.indexOf(s) % PALETTE.length], hidden: !!s.hidden, series: s }));
        }
        return [];
    }
    function layoutLegend(g, items, left, right) {
        const boxes = [];
        if (!items.length) return { boxes, height: 0 };
        const h = 20;
        let x = left, y = 4;
        items.forEach(it => {
            const w = 14 + g.measureText(it.text).width;
            if (x > left && x + w > right) { x = left; y += h; }
            boxes.push({ x, y, w, h, item: it });
            x += w + 14;
        });
        return { boxes, height: y + h - 4 };
    }
    function wrapText(g, text, cx, cy, maxW, lh) {
        const words = String(text).split(/\s+/), lines = [];
        let cur = '';
        words.forEach(w => { const t = cur ? cur + ' ' + w : w; if (g.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t; });
        if (cur) lines.push(cur);
        lines.forEach((l, i) => g.fillText(l, cx, cy + (i - (lines.length - 1) / 2) * lh));
    }
    function roundRect(g, x, y, w, h, r) {
        g.beginPath(); g.moveTo(x + r, y); g.lineTo(x + w - r, y); g.quadraticCurveTo(x + w, y, x + w, y + r);
        g.lineTo(x + w, y + h - r); g.quadraticCurveTo(x + w, y + h, x + w - r, y + h); g.lineTo(x + r, y + h);
        g.quadraticCurveTo(x, y + h, x, y + h - r); g.lineTo(x, y + r); g.quadraticCurveTo(x, y, x + r, y); g.closePath();
    }
    function withAlpha(c, a) {
        const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(c || '');
        if (!m) return c;
        let h = m[1]; if (h.length === 3) h = h.split('').map(ch => ch + ch).join('');
        return 'rgba(' + parseInt(h.slice(0, 2), 16) + ',' + parseInt(h.slice(2, 4), 16) + ',' + parseInt(h.slice(4, 6), 16) + ',' + a + ')';
    }

    // ---------- 캔버스마다 기억 · 크기 바뀌면 다시 그림 ----------
    const STATES = new WeakMap();
    const WATCHED = new Set();
    function state(cv) { let s = STATES.get(cv); if (!s) { s = {}; STATES.set(cv, s); } return s; }
    let ro = null, printing = false;
    function watch(cv) {
        const st = state(cv);
        if (st.watched) return;
        st.watched = true;
        WATCHED.add(cv);
        bindPointer(cv);
        if (typeof ResizeObserver === 'function') {
            if (!ro) ro = new ResizeObserver(entries => entries.forEach(en => {
                const c = en.target, s = STATES.get(c);
                if (!s || !s.spec) return;
                const w = c.clientWidth, h = c.clientHeight;
                if (w && (w !== s.drawnW || h !== s.drawnH)) draw(c, s.spec);
            }));
            ro.observe(cv);
        }
    }

    // 인쇄(보고서 PDF)에는 ⤢ 단추가 찍히지 않게: 인쇄 전에 단추 없이 다시 그리고, 끝나면 되돌림
    function redrawWatched() {
        WATCHED.forEach(cv => {
            if (!cv.isConnected) { WATCHED.delete(cv); return; }
            const s = STATES.get(cv);
            if (s && s.spec) draw(cv, s.spec);
        });
    }
    if (typeof window !== 'undefined' && window.addEventListener) {
        window.addEventListener('beforeprint', () => { printing = true; redrawWatched(); });
        window.addEventListener('afterprint', () => { printing = false; redrawWatched(); });
    }

    // ---------- 화면 읽기·키보드 ----------
    // 캔버스는 화면 읽기 프로그램·키보드로는 안 보이므로: 그래프 이름을 붙이고,
    // ⤢ 가 있으면 Tab 으로 골라 Enter·Space 로도 펼칠 수 있게 함 (페이지가 직접 붙인 이름은 그대로)
    function chartTitle(spec) {
        return spec.title || [spec.y && spec.y.label, spec.x && spec.x.label].filter(Boolean).join(' – ') || '그래프';
    }
    function label(cv, st, spec, tools) {
        if (!cv.setAttribute) return;
        if (st.ariaOwn === undefined) st.ariaOwn = !cv.getAttribute('aria-label');
        if (!cv.getAttribute('role')) cv.setAttribute('role', 'img');
        if (st.ariaOwn) cv.setAttribute('aria-label', chartTitle(spec) + ' 그래프' + (tools ? ' (Enter: 그래프 펼치기)' : ''));
        if (tools && !st.isPop) { cv.tabIndex = 0; st.keyOpen = true; }
        else if (st.keyOpen) { cv.removeAttribute('tabindex'); st.keyOpen = false; }
    }

    // ---------- 손가락·마우스 ----------
    function bindPointer(cv) {
        cv.addEventListener('keydown', e => {
            const st = state(cv);
            if (!st.keyOpen || st.isPop || (e.key !== 'Enter' && e.key !== ' ')) return;
            e.preventDefault(); hideTip(cv); openPop(cv);
        });
        let down = null;
        const pos = e => { const r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
        cv.addEventListener('pointerdown', e => { down = { p: pos(e), t: Date.now() }; });
        cv.addEventListener('pointerup', e => {
            const st = state(cv);
            if (!down || !st.layout || st.spec.tools === false) { down = null; return; }
            const p = pos(e), moved = Math.hypot(p.x - down.p.x, p.y - down.p.y), dt = Date.now() - down.t;
            down = null;
            if (moved > 12 || dt > 700) return;
            tap(cv, st, p, e);
        });
        cv.addEventListener('pointermove', e => {
            if (e.pointerType !== 'mouse') return;
            const st = state(cv);
            if (!st.layout || st.spec.tools === false) return;
            const hit = nearest(st, pos(e));
            if (hit) showTip(cv, st, hit); else hideTip(cv);
        });
        cv.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') hideTip(cv); });
    }
    function tap(cv, st, p, e) {
        const lay = st.layout, tb = lay.tools;
        if (tb && p.x >= tb.x && p.y <= tb.y + tb.h && !st.isPop) { hideTip(cv); openPop(cv); return; }
        const lb = lay.legend.find(b => p.x >= b.x - 4 && p.x <= b.x + b.w + 4 && p.y >= b.y && p.y <= b.y + b.h);
        if (lb && lb.item.series) {
            lb.item.series.hidden = !lb.item.series.hidden;
            const owner = st.isPop ? state(st.src) : st;
            (owner.user = owner.user || new Map()).set(String(lb.item.series.label), lb.item.series.hidden);
            if (typeof st.spec.onToggle === 'function') st.spec.onToggle(lb.item.series);
            draw(st.isPop ? st.src : cv, st.spec);   // 원래 그래프를 다시 그리면 펼친 창도 함께 다시 그림
            return;
        }
        const hit = nearest(st, p);
        if (hit) showTip(cv, st, hit); else hideTip(cv);
    }
    function nearest(st, p) {
        const lay = st.layout;
        if (!lay || p.x < lay.L - 6 || p.x > lay.W - lay.R + 6 || p.y < lay.T - 6 || p.y > lay.H - lay.B + 6) return null;
        let best = null, bd = 28 * 28;
        lay.shown.forEach((s, i) => {
            if (s.tip === false) return;
            const YY = s.y2 && st.spec.y2 ? lay.Y2 : lay.Y;
            const pts = lay.P[i];
            const step = pts.length > 4000 ? Math.ceil(pts.length / 4000) : 1;
            for (let k = 0; k < pts.length; k += step) {
                const q = pts[k], dx = lay.X(q.x) - p.x, dy = YY(q.y) - p.y, d = dx * dx + dy * dy;
                if (d < bd) { bd = d; best = { s, p: q, x: lay.X(q.x), y: YY(q.y) }; }
            }
        });
        return best;
    }
    let tipEl = null, tipOwner = null;
    function showTip(cv, st, hit) {
        injectStyle();
        if (!tipEl) { tipEl = document.createElement('div'); tipEl.className = 'lc-tip'; tipEl.setAttribute('role', 'status'); document.body.appendChild(tipEl); }
        const spec = st.spec, xa = spec.x || {}, ya = (hit.s.y2 && spec.y2) ? spec.y2 : (spec.y || {});
        let text;
        if (typeof spec.tip === 'function') text = spec.tip(hit.p, hit.s);
        else text = [hit.s.label || '', (xa.label || 'x') + ' = ' + numText(hit.p.x), (ya.label || 'y') + ' = ' + numText(hit.p.y) + (fin(hit.p.e) ? ' ± ' + numText(hit.p.e) : '')].filter(Boolean).join('\n');
        tipEl.textContent = text;
        tipEl.hidden = false;
        const r = cv.getBoundingClientRect();
        const bw = tipEl.offsetWidth, bh = tipEl.offsetHeight;
        let left = r.left + hit.x - bw / 2, top = r.top + hit.y - bh - 12;
        if (top < 4) top = r.top + hit.y + 14;
        left = Math.max(4, Math.min(window.innerWidth - bw - 4, left));
        tipEl.style.left = left + 'px'; tipEl.style.top = top + 'px';
        tipOwner = cv;
    }
    function hideTip(cv) { if (tipEl && (!cv || tipOwner === cv)) tipEl.hidden = true; }
    if (typeof document !== 'undefined') {
        document.addEventListener('pointerdown', e => { if (tipEl && !tipEl.hidden && e.target !== tipOwner) tipEl.hidden = true; }, true);
        root.addEventListener && root.addEventListener('scroll', () => hideTip(), true);
    }

    // ---------- 그래프 펼치기 창 ----------
    function openPop(src) {
        injectStyle();
        const st = state(src);
        if (st.pop) return;
        const spec = st.spec;
        const wrap = document.createElement('div');
        wrap.className = 'lc-pop';
        wrap.setAttribute('role', 'dialog'); wrap.setAttribute('aria-modal', 'true'); wrap.setAttribute('aria-label', '그래프 펼치기');
        const title = chartTitle(spec);
        wrap.innerHTML = '<div class="lc-box"><div class="lc-head"><b class="lc-title"></b><button type="button" class="lc-x" aria-label="닫기">✕</button></div>' +
            '<div class="lc-body"><canvas class="lc-big"></canvas></div>' +
            '<div class="lc-foot"><span class="lc-hint">점을 누르면 값 · 범례를 누르면 숨기기</span>' +
            '<button type="button" class="lc-png">🖼 그림 저장</button><button type="button" class="lc-csv">📄 CSV 저장</button></div></div>';
        wrap.querySelector('.lc-title').textContent = title;
        document.body.appendChild(wrap);
        const big = wrap.querySelector('.lc-big');
        const bs = state(big);
        bs.isPop = true; bs.src = src;
        const redraw = () => {
            const s = state(src).spec;
            bs.spec = s;
            const W = big.clientWidth, H = big.clientHeight;
            if (!W) return;
            bs.layout = paint(big, s, W, H, false);
            bs.drawnW = W; bs.drawnH = H;
        };
        bindPointer(big);
        const close = () => {
            hideTip();
            wrap.remove(); st.pop = null;
            document.removeEventListener('keydown', onKey, true);
            window.removeEventListener('resize', redraw);
            if (st.focusBack && st.focusBack.focus) try { st.focusBack.focus(); } catch (e) { /* 무시 */ }
        };
        const onKey = e => { if (e.key === 'Escape') { e.preventDefault(); close(); } };
        st.pop = { redraw, close, el: wrap };
        st.focusBack = document.activeElement;
        wrap.addEventListener('click', e => { if (e.target === wrap) close(); });
        wrap.querySelector('.lc-x').addEventListener('click', close);
        wrap.querySelector('.lc-png').addEventListener('click', () => savePng(big, spec));
        wrap.querySelector('.lc-csv').addEventListener('click', () => saveCsv(state(src).spec));
        document.addEventListener('keydown', onKey, true);
        window.addEventListener('resize', redraw);
        requestAnimationFrame(redraw);
        redraw();
        wrap.querySelector('.lc-x').focus();
    }
    function fileBase(spec) {
        const base = spec.file || spec.title || (spec.y && spec.y.label) || '그래프';
        const d = new Date(), pad = n => String(n).padStart(2, '0');
        return String(base).replace(/[\\/:*?"<>|\s]+/g, '_').slice(0, 40) + '_' + d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()) + '-' + pad(d.getHours()) + pad(d.getMinutes());
    }
    function savePng(cv, spec) {
        const c = document.createElement('canvas');
        c.width = cv.width; c.height = cv.height;
        const g = c.getContext('2d');
        g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
        g.drawImage(cv, 0, 0);
        const a = document.createElement('a');
        a.href = c.toDataURL('image/png'); a.download = fileBase(spec) + '.png';
        document.body.appendChild(a); a.click(); a.remove();
    }
    // CSV: 한 줄 = 점 하나 (그래프 이름, 가로값, 세로값[, 오차])
    function specRows(spec) {
        const xa = spec.x || {}, ya = spec.y || {}, y2a = spec.y2 || {};
        const series = (spec.series || []).filter(s => s && Array.isArray(s.pts) && !s.hidden && s.tip !== false);
        const hasE = series.some(s => s.pts.some(p => p && fin(p.e)));
        const rows = [['그래프', xa.label || 'x', ya.label || 'y'].concat(spec.y2 ? [y2a.label || 'y2'] : []).concat(hasE ? ['오차'] : [])];
        series.forEach((s, i) => s.pts.forEach(p => {
            if (!p || !fin(p.x) || !fin(p.y)) return;
            const r = [s.label || ('계열 ' + (i + 1)), num(p.x)];
            if (spec.y2) { if (s.y2) r.push('', num(p.y)); else r.push(num(p.y), ''); } else r.push(num(p.y));
            if (hasE) r.push(fin(p.e) ? num(p.e) : '');
            rows.push(r);
        }));
        return rows;
    }
    function num(v) { return +(+v).toPrecision(10); }
    function saveCsv(spec) { download(fileBase(spec) + '.csv', csv(specRows(spec)), 'text/csv'); }
    function csv(rows) {
        const cell = v => { const s = v == null ? '' : String(v); return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
        return rows.map(r => r.map(cell).join(',')).join('\r\n') + '\r\n';
    }
    function download(name, text, type) {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob(['\uFEFF' + text], { type: (type || 'text/plain') + ';charset=utf-8' }));
        a.download = name;
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    }

    let styled = false;
    function injectStyle() {
        if (styled || typeof document === 'undefined') return;
        styled = true;
        const css = [
            '.lc-tip{position:fixed;z-index:10001;pointer-events:none;white-space:pre;max-width:80vw;overflow:hidden;text-overflow:ellipsis;',
            'background:var(--c-text,#1f2933);color:#fff;font:13px/1.4 var(--font,sans-serif);padding:6px 9px;border-radius:8px;box-shadow:0 2px 8px rgba(0,0,0,.25)}',
            '.lc-pop{position:fixed;inset:0;z-index:10000;background:rgba(15,23,42,.55);display:flex;align-items:center;justify-content:center;padding:12px}',
            '.lc-box{background:var(--c-card,#fff);color:var(--c-text,#1f2933);border-radius:14px;width:min(1100px,100%);max-height:100%;display:flex;flex-direction:column;box-shadow:0 10px 40px rgba(0,0,0,.35)}',
            '.lc-head{display:flex;align-items:center;gap:8px;padding:8px 8px 4px 14px}',
            '.lc-title{flex:1;font:600 16px/1.3 var(--font,sans-serif);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
            '.lc-body{padding:0 10px}',
            '.lc-big{display:block;width:100%;height:min(70vh,620px);touch-action:manipulation}',
            '.lc-foot{display:flex;flex-wrap:wrap;align-items:center;justify-content:flex-end;gap:8px;padding:8px 12px 12px}',
            '.lc-hint{flex:1 1 160px;color:var(--c-muted,#5f6b7a);font-size:13px}',
            '.lc-pop button{min-height:44px;min-width:44px;padding:0 14px;border-radius:10px;border:1px solid var(--c-line,#e3e7ec);background:var(--c-card,#fff);color:var(--c-text,#1f2933);font:15px var(--font,sans-serif);cursor:pointer}',
            '.lc-pop .lc-x{border:none;font-size:20px;padding:0}',
            '.lc-pop .lc-csv{background:var(--c-info,#0e7490);border-color:var(--c-info,#0e7490);color:#fff}'
        ].join('');
        const el = document.createElement('style');
        el.id = 'lab-chart-style'; el.textContent = css;
        (document.head || document.documentElement).appendChild(el);
    }

    // ---------- 계산 도우미 ----------
    // 최소제곱 다항식 y = c0 + c1 x + … (deg 차)
    function poly(pts, deg) {
        const P = (pts || []).filter(p => p && fin(p.x) && fin(p.y));
        const n = deg + 1;
        if (P.length < n) return null;
        const A = [], b = [];
        for (let i = 0; i < n; i++) { A.push(new Array(n).fill(0)); b.push(0); }
        P.forEach(p => {
            const pw = [1]; for (let k = 1; k <= 2 * deg; k++) pw.push(pw[k - 1] * p.x);
            for (let i = 0; i < n; i++) { b[i] += pw[i] * p.y; for (let j = 0; j < n; j++) A[i][j] += pw[i + j]; }
        });
        const coef = solve(A, b);
        if (!coef) return null;
        const f = x => coef.reduce((s, c, k) => s + c * Math.pow(x, k), 0);
        return { coef, f, r2: r2Of(P, f), n: P.length };
    }
    // 직선 y = slope·x + intercept (origin: true 면 원점을 지나는 직선 y = slope·x)
    function linear(pts, o) {
        const P = (pts || []).filter(p => p && fin(p.x) && fin(p.y));
        if (o && o.origin) {
            if (!P.length) return null;
            const sxx = P.reduce((s, p) => s + p.x * p.x, 0), sxy = P.reduce((s, p) => s + p.x * p.y, 0);
            if (!(sxx > 0)) return null;
            const slope = sxy / sxx, f = x => slope * x;
            return { slope, intercept: 0, f, r2: r2Of(P, f), n: P.length };
        }
        const r = poly(P, 1);
        if (!r) return null;
        return { slope: r.coef[1], intercept: r.coef[0], f: r.f, r2: r.r2, n: r.n };
    }
    function r2Of(P, f) {
        const m = P.reduce((s, p) => s + p.y, 0) / P.length;
        const tot = P.reduce((s, p) => s + (p.y - m) * (p.y - m), 0), res = P.reduce((s, p) => s + (p.y - f(p.x)) * (p.y - f(p.x)), 0);
        return tot > 0 ? 1 - res / tot : (res === 0 ? 1 : 0);
    }
    function solve(A, b) {
        const n = b.length, M = A.map((r, i) => r.concat([b[i]]));
        for (let c = 0; c < n; c++) {
            let piv = c;
            for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[piv][c])) piv = r;
            if (Math.abs(M[piv][c]) < 1e-300) return null;
            [M[c], M[piv]] = [M[piv], M[c]];
            for (let r = 0; r < n; r++) {
                if (r === c) continue;
                const k = M[r][c] / M[c][c];
                for (let j = c; j <= n; j++) M[r][j] -= k * M[c][j];
            }
        }
        return M.map((r, i) => r[n] / r[i]);
    }
    function curve(f, a, b, n) {
        const out = [], m = n || 100;
        for (let i = 0; i <= m; i++) { const x = a + (b - a) * i / m, y = f(x); if (fin(y)) out.push({ x, y }); }
        return out;
    }

    // 예전 작은 선 그래프 plot(cv, series, o) 와 같은 모양으로 받는 입구 (심박·자료 실험실·얼굴 심박)
    //   series: [{ pts, color, width, dots, dash, noLine, label }]
    //   o: { xlabel, ylabel, xmin, xmax, ymin, ymax, yticks(false = 세로 눈금 없음), pad(false = 위아래 여백 없음),
    //        bands, vlines, legend([{ text, color }]), empty, live(true = 실시간 파형: 말풍선·펼치기 끔), title }
    function mini(cv, series, o) {
        o = o || {};
        return draw(cv, {
            x: { min: o.xmin, max: o.xmax, label: o.xlabel, pad: 0 },
            y: { min: o.ymin, max: o.ymax, label: o.ylabel, ticks: o.yticks === false ? false : undefined, pad: o.pad === false ? 0 : undefined },
            series: (series || []).map(s => ({ pts: s.pts || [], color: s.color, width: s.width || 1.8, dash: s.dash, dots: s.dots || 0, line: !s.noLine, label: s.label })),
            bands: o.bands, legend: o.legend || false, empty: o.empty || '자료 없음',
            vlines: (o.vlines || []).map(v => Object.assign({ width: 2, dash: [4, 3] }, v)),
            tools: !o.live, title: o.title, file: o.file
        });
    }

    const LabChart = {
        draw, mini,
        open: cv => { if (STATES.get(cv) && STATES.get(cv).spec) openPop(cv); },
        close: cv => { const s = STATES.get(cv); if (s && s.pop) s.pop.close(); },
        layout: cv => { const s = STATES.get(cv); return s ? s.layout : null; },
        rows: specRows,
        fit: { linear, poly },
        curve, niceTicks, csv, download,
        PALETTE
    };
    root.LabChart = LabChart;
    if (typeof module === 'object' && module.exports) module.exports = LabChart;
})(typeof window !== 'undefined' ? window : globalThis);
