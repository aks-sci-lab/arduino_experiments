const test = require('node:test');
const assert = require('node:assert/strict');
const P = require('../js/planck-math.js');

const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, (msg || '') + ` ${a} vs ${b}`);

// 문턱 전압 vt 위에서 직선으로 늘어나는 I–V (mA), 그 아래는 아주 작은 지수 전류
function ledIV(vt, slope, vs) {
    return vs.map(v => ({ v, i: v > vt ? slope * (v - vt) : 0.001 * Math.exp((v - vt) / 0.05) }));
}

test('leastSquares recovers slope, intercept and gives zero error for exact data', () => {
    const xs = [1, 2, 3, 4, 5], ys = xs.map(x => 2.5 * x - 1);
    const f = P.leastSquares(xs, ys);
    near(f.slope, 2.5, 1e-12); near(f.intercept, -1, 1e-12);
    near(f.sSlope, 0, 1e-12); near(f.r2, 1, 1e-12);
});

test('leastSquares standard error matches the textbook formula', () => {
    const xs = [1, 2, 3, 4], ys = [1.1, 1.9, 3.2, 3.8];
    const f = P.leastSquares(xs, ys);
    // 손으로 계산: Sxy = 4.7, Sxx = 5 → slope = 0.94, intercept = 0.15, SSR = 0.082, s² = 0.041
    near(f.slope, 0.94, 1e-12); near(f.intercept, 0.15, 1e-12);
    near(f.sSlope, Math.sqrt(0.041 / 5), 1e-12);
});

test('leastSquares through the origin', () => {
    const f = P.leastSquares([1, 2, 3], [2, 4, 6], { origin: true });
    near(f.slope, 2, 1e-12); assert.equal(f.intercept, 0);
    assert.equal(P.leastSquares([2, 2], [1, 3]), null);
});

test('extrapolation finds where the straight part of the I–V curve meets I = 0', () => {
    const vs = []; for (let v = 1.5; v <= 2.21; v += 0.05) vs.push(+v.toFixed(2));
    const r = P.thresholdByExtrapolation(ledIV(1.8, 40, vs), 1);
    near(r.v0, 1.8, 1e-9);
    assert.ok(r.used >= 2);
    assert.ok(P.thresholdByExtrapolation(ledIV(1.8, 40, [1.5, 1.6]), 1).error);
});

test('reference current threshold interpolates on a log scale', () => {
    const pts = [{ v: 1.6, i: 0.01 }, { v: 1.7, i: 1 }, { v: 1.5, i: 0 }];
    // ln 보간: 0.1 mA 는 0.01 과 1 의 로그 중간 → 1.65 V
    near(P.thresholdAtCurrent(pts, 0.1).v0, 1.65, 1e-12);
    // 0 mA 와 이웃하면 직선 보간
    near(P.thresholdAtCurrent([{ v: 1, i: 0 }, { v: 2, i: 0.2 }], 0.1).v0, 1.5, 1e-12);
    assert.ok(P.thresholdAtCurrent(pts, 5).error);
    assert.ok(P.thresholdAtCurrent([{ v: 2, i: 3 }], 0.1).error);
});

test('glow threshold averages trials', () => {
    const r = P.thresholdByGlow([1.7, 1.8, 1.9]);
    near(r.v0, 1.8, 1e-12); near(r.sd, 0.1, 1e-12); assert.equal(r.n, 3);
    assert.ok(P.thresholdByGlow([]).error);
});

test('planckFit recovers h from ideal LEDs, with or without an offset', () => {
    const lams = [625, 590, 525, 470];
    const ideal = lams.map(l => ({ lambda: l, v0: P.photonVolt(l) }));
    const a = P.planckFit(ideal, { origin: true });
    near(a.h / P.H_TRUE, 1, 1e-9); near(a.errorPct, 0, 1e-6);
    // 모든 LED 문턱 전압이 0.2 V 낮게 나와도 기울기(h)는 그대로, 절편이 0.2 eV
    const shifted = lams.map(l => ({ lambda: l, v0: P.photonVolt(l) - 0.2 }));
    const b = P.planckFit(shifted);
    near(b.h / P.H_TRUE, 1, 1e-9); near(b.workEv, 0.2, 1e-9);
    assert.equal(P.planckFit([{ lambda: 600, v0: 2 }]), null);
});

test('potentiometer divider: safe knob limit for 10 kΩ and 1 kΩ', () => {
    // 4.5 V, 10 mA, 빨강 2.0 V: 10 kΩ 는 약 97.5 %, 1 kΩ 는 80 % 까지 안전
    near(P.safeLimit(4.5, 10000, 10, 2.0), 0.9755, 1e-3);
    near(P.safeLimit(4.5, 1000, 10, 2.0), 0.80, 1e-9);
    for (const R of [1000, 10000]) {
        const x = P.safeLimit(4.5, R, 10, 2.0);
        near(P.currentAt(4.5, R, x, 2.0), 10, 1e-9, 'I at limit');
        assert.ok(P.currentAt(4.5, R, x - 0.02, 2.0) < 10);
    }
    assert.equal(P.currentAt(4.5, 10000, 0.3, 2.0), 0);
    assert.equal(P.currentAt(4.5, 10000, 1, 2.0), Infinity);
    const g = P.potGuide(4.5, 10000, 10, [2.0, 3.1]);
    near(g.drainMa, 0.45, 1e-12);
    near(g.rLower, g.xMax * 10000, 1e-9);
    assert.ok(g.iHighAtLimit > 2 && g.iHighAtLimit < 10, String(g.iHighAtLimit));
    assert.equal(g.seriesR, 250);
    assert.equal(g.safeToEnd, false);
    // 3 V 건전지로는 파랑 LED 에 전류가 흐르지 않는다
    assert.equal(P.potGuide(3, 10000, 10, [2.0, 3.1]).iHighAtLimit, 0);
});

test('every preset has a wavelength and a display color', () => {
    for (const p of P.LED_PRESETS) {
        assert.ok(p.lambda > 300 && p.lambda < 1100, p.key);
        assert.match(P.wavelengthColor(p.lambda), /^#[0-9a-f]{6}$/);
    }
});

test('메인 화면에 플랑크 상수 실험 링크가 있고 페이지의 로컬 파일이 모두 존재한다', () => {
    const fs = require('node:fs');
    const path = require('node:path');
    const root = path.join(__dirname, '..');
    assert.ok(fs.readFileSync(path.join(root, 'index.html'), 'utf8').includes('href="projects/planck-led.html"'));
    const html = fs.readFileSync(path.join(root, 'projects', 'planck-led.html'), 'utf8');
    for (const m of html.matchAll(/\b(?:src|href)="([^"#:]+)"/g)) {
        assert.ok(fs.existsSync(path.resolve(root, 'projects', m[1])), m[1]);
    }
});

test('a series resistor makes the full knob turn safe', () => {
    // 330 Ω 를 넣으면 끝까지 돌려도 (4.5 − 2.0) / 330 ≈ 7.6 mA
    const g = P.potGuide(4.5, 10000, 10, [2.0, 3.1], 330);
    assert.equal(g.safeToEnd, true); assert.equal(g.xMax, 1);
    near(g.endLow, 2.5 / 330 * 1000, 1e-9);
    near(g.iHighAtLimit, 1.4 / 330 * 1000, 1e-9);
    // 너무 작은 저항이면 끝 근처에 여전히 한계가 있고, 그 위치에서 전류가 정확히 최대 전류
    const x = P.safeLimit(4.5, 10000, 10, 2.0, 100);
    assert.ok(x < 1);
    near(P.currentAt(4.5, 10000, x, 2.0, 100), 10, 1e-9);
});

test('averageSensor averages valid samples and rejects too few or reversed wiring', () => {
    const r = P.averageSensor([{ voltage: 2.0, current: 5 }, { voltage: 2.02, current: 5.2 }, { voltage: NaN, current: 1 }, null]);
    near(r.v, 2.01, 1e-9); near(r.i, 5.1, 1e-9); assert.equal(r.n, 2);
    near(r.sdI, Math.sqrt(0.02), 1e-9);
    assert.ok(P.averageSensor([{ voltage: 2, current: 5 }]).error);
    assert.ok(P.averageSensor([]).error);
    assert.match(P.averageSensor([{ voltage: 2, current: -1 }, { voltage: 2, current: -1.2 }]).error, /VIN/);
    // 0 근처에서 살짝 음수로 흔들리는 값은 0 으로
    assert.equal(P.averageSensor([{ voltage: 1.5, current: -0.02 }, { voltage: 1.5, current: 0 }]).i, 0);
});

// ---------- 🧪 연습용 값 (장비 없이 화면 연습 · 교사 연수, 2026-12-28 '실험이 70퍼센트 분량') ----------
test('sampleIV: 8점 · 전압 순 · 직선 부분 점이 넉넉함 · 전류는 10 mA 아래 · 모두 연습용 표시', () => {
    for (const led of P.LED_PRESETS) {
        const pts = P.sampleIV(led.lambda, { rand: P.seededRand('t:' + led.lambda) });
        assert.equal(pts.length, 8, led.name);
        assert.ok(pts.every((p, k) => k === 0 || p.v > pts[k - 1].v), led.name + ' 전압 순');
        assert.ok(pts.every(p => p.src === 'sim' && p.r === 330 && p.i >= 0 && p.vr >= 0), led.name + ' 표시 · 저항');
        assert.ok(pts.every(p => Math.abs(p.i - p.vr / p.r * 1000) < 1e-4), led.name + ' I = V_R ÷ R');
        assert.ok(Math.max(...pts.map(p => p.i)) < 10, led.name + ' 가장 큰 전류');
        assert.ok(pts.filter(p => p.i >= 1).length >= 4, led.name + ' 1 mA 넘는 점');
        assert.ok(pts.filter(p => p.i < 0.5).length >= 2, led.name + ' 문턱 아래 점');
        const t = P.thresholdByExtrapolation(pts, 1);
        assert.ok(!t.error, led.name + ' ' + t.error);
        // 문턱 전압은 광자 에너지 전압보다 조금 낮다(0.03 ~ 0.2 V)
        const gap = P.photonVolt(led.lambda) - t.v0;
        assert.ok(gap > 0.02 && gap < 0.22, led.name + ' 어긋남 ' + gap);
    }
    assert.deepEqual(P.sampleIV(0), []);
    assert.equal(P.sampleIV(625, { n: 5, r: 100 }).length, 5);
    assert.equal(P.sampleIV(625, { n: 5, r: 100 })[0].r, 100);
});

test('sampleIV: 같은 씨앗은 같은 값(같은 조는 같은 연습용 값), 씨앗이 다르면 다른 값', () => {
    const a = P.sampleIV(525, { rand: P.seededRand('3-0001:525') }), b = P.sampleIV(525, { rand: P.seededRand('3-0001:525') });
    const c = P.sampleIV(525, { rand: P.seededRand('3-0002:525') });
    assert.deepEqual(a, b);
    assert.notDeepEqual(a, c);
    const r = P.seededRand('x');
    for (let k = 0; k < 50; k++) { const v = r(); assert.ok(v >= 0 && v < 1); }
    assert.equal(P.seededRand(''), Math.random);
});

test('sampleIV 로 LED 다섯 개를 채우면 h 가 기준값보다 조금 큼(재료마다 어긋남) — 조마다 3 ~ 22 % 안', () => {
    const errs = [];
    for (let jo = 1; jo <= 12; jo++) {
        const items = P.LED_PRESETS.filter(l => l.on).map(l => ({ lambda: l.lambda, v0: P.thresholdByExtrapolation(P.sampleIV(l.lambda, { rand: P.seededRand(jo + '-000' + jo + ':' + l.lambda) }), 1).v0 }));
        const f = P.planckFit(items);
        assert.ok(f && f.fit.r2 > 0.97, jo + '조 R² ' + (f && f.fit.r2));
        errs.push(f.errorPct);
    }
    assert.ok(errs.every(e => e > 3 && e < 22), errs.map(e => e.toFixed(1)).join(' '));
    assert.ok(new Set(errs.map(e => e.toFixed(1))).size > 6, '조마다 값이 달라야 함');
});
