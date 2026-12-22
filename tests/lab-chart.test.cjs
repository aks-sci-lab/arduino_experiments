// 공통 그래프 js/lab-chart.js (LabChart) — 브라우저 없이 가짜 캔버스로 계산·배치를 확인
//  2026-12-11: 실험 페이지마다 따로 있던 그래프 그리기를 이 파일 하나로 모음 (사용자: "그래프 기능을 따로 구현해 두고 필요할 때 호출")
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');

// 그리기 명령만 받아 두는 가짜 캔버스 (글 폭 = 글자 수 × 6px)
function fakeCanvas(w, h) {
    const calls = [];
    const ctx = new Proxy({}, {
        get(t, k) {
            if (k === 'measureText') return s => ({ width: String(s).length * 6 });
            if (k in t) return t[k];
            return (...a) => { calls.push([k, a]); };
        },
        set(t, k, v) { t[k] = v; return true; }
    });
    return { clientWidth: w, clientHeight: h, width: 0, height: 0, style: {}, hidden: false, getContext: () => ctx, addEventListener() {}, calls, ctx };
}
globalThis.devicePixelRatio = 2;
const L = require('../js/lab-chart.js');
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, (msg || '') + ` ${a} vs ${b}`);
const texts = cv => cv.calls.filter(c => c[0] === 'fillText').map(c => String(c[1][0]));

test('눈금은 1·2·2.5·5 단위의 보기 좋은 값', () => {
    assert.deepEqual(L.niceTicks(0, 10, 5), [0, 2, 4, 6, 8, 10]);
    assert.deepEqual(L.niceTicks(0.13, 0.91, 4), [0.2, 0.4, 0.6, 0.8]);
    assert.deepEqual(L.niceTicks(380, 750, 4), [400, 500, 600, 700]);
    assert.deepEqual(L.niceTicks(5, 5, 4), []);
});

test('최소제곱 맞춤: 직선과 2차 함수의 계수를 되찾음', () => {
    const lin = L.fit.linear([1, 2, 3, 4].map(x => ({ x, y: 2 * x + 1 })));
    near(lin.slope, 2, 1e-12); near(lin.intercept, 1, 1e-12); near(lin.r2, 1, 1e-12); near(lin.f(10), 21, 1e-9);
    const org = L.fit.linear([{ x: 1, y: 2 }, { x: 2, y: 4.2 }], { origin: true });
    near(org.intercept, 0, 0); near(org.slope, (2 + 8.4) / 5, 1e-12);
    // y = 3 + 0.5 t + 4.9 t² (자유낙하 모양)
    const poly = L.fit.poly([0, 0.1, 0.2, 0.3, 0.4].map(t => ({ x: t, y: 3 + 0.5 * t + 4.9 * t * t })), 2);
    near(poly.coef[0], 3, 1e-9); near(poly.coef[1], 0.5, 1e-9); near(poly.coef[2], 4.9, 1e-9);
    assert.equal(L.curve(x => x * x, 0, 2, 4).length, 5);
});

test('그리기: 점이 그림 칸 안에 들어가고, 축 이름·눈금 글이 나옴', () => {
    const cv = fakeCanvas(600, 300);
    const lay = L.draw(cv, {
        x: { label: '시간 (s)' }, y: { label: '거리 (mm)', zero: true },
        series: [{ label: '측정', pts: [{ x: 0, y: 0 }, { x: 1, y: 5 }, { x: 2, y: 20 }], line: false, dots: 5 }]
    });
    assert.ok(lay, '보이는 캔버스는 배치를 돌려줌');
    assert.equal(cv.width, 1200, '화면 배율(2)만큼 선명하게');
    assert.equal(cv.height, 600);
    [[0, 0], [1, 5], [2, 20]].forEach(([x, y]) => {
        const px = lay.X(x), py = lay.Y(y);
        assert.ok(px >= lay.L && px <= lay.W - lay.R, '가로 ' + px);
        assert.ok(py >= lay.T && py <= lay.H - lay.B, '세로 ' + py);
    });
    assert.ok(lay.Y(20) < lay.Y(0), '위로 갈수록 큰 값');
    assert.ok(lay.y0 <= 0, 'zero: 0 을 포함');
    const t = texts(cv);
    assert.ok(t.includes('시간 (s)') && t.includes('거리 (mm)'), '축 이름: ' + t.join('|'));
    assert.ok(lay.tools, '오른쪽 위 ⤢ 그래프 펼치기 단추 자리');
});

test('세로축 뒤집기(reverse)·오른쪽 축(y2)', () => {
    const cv = fakeCanvas(500, 260);
    const lay = L.draw(cv, {
        y: { reverse: true, label: '낙하 거리' }, y2: { label: '전류 (mA)' },
        series: [{ pts: [{ x: 0, y: 0 }, { x: 1, y: 10 }] }, { y2: true, pts: [{ x: 0, y: -1 }, { x: 1, y: 1 }] }]
    });
    assert.ok(lay.Y(10) > lay.Y(0), 'reverse: 아래로 갈수록 큰 값');
    assert.ok(lay.z0 <= -1 && lay.z1 >= 1, '오른쪽 축은 y2 계열만으로 범위');
    assert.ok(lay.R > 20, '오른쪽 눈금 글 자리');
});

test('숨은 캔버스는 그리지 않고, 점이 없으면 안내 글', () => {
    const hid = fakeCanvas(0, 0);
    assert.equal(L.draw(hid, { series: [{ pts: [{ x: 1, y: 1 }] }] }), null);
    const cv = fakeCanvas(400, 200);
    L.draw(cv, { series: [], empty: '측정이 없어요' });
    assert.ok(texts(cv).includes('측정이 없어요'));
});

test('실시간 그래프(tools: false)에는 그래프 펼치기 단추가 없음', () => {
    const cv = fakeCanvas(400, 160);
    L.mini(cv, [{ pts: [{ x: -6, y: 1 }, { x: 0, y: 2 }], color: '#c62828' }], { xmin: -6, xmax: 0, yticks: false, live: true });
    const lay = L.layout(cv);
    assert.ok(!lay.tools);
    assert.equal(lay.x0, -6); assert.equal(lay.x1, 0);
});

test('CSV: 이름 있는 계열의 점만, 맞춤선(tip: false)은 빼고', () => {
    const rows = L.rows({
        x: { label: 'L (m)' }, y: { label: 'T² (s²)' },
        series: [{ label: '측정', pts: [{ x: 0.3, y: 1.2100000000000002, e: 0.05 }] }, { label: '맞춤', tip: false, pts: [{ x: 0, y: 0 }] }]
    });
    assert.deepEqual(rows, [['그래프', 'L (m)', 'T² (s²)', '오차'], ['측정', 0.3, 1.21, 0.05]]);
    assert.equal(L.csv([['a', 'b,c'], [1, '"x"']]), 'a,"b,c"\r\n1,"""x"""\r\n');
});

// 공통 그래프로 옮긴 페이지: lab-ui.js 바로 다음에 lab-chart.js 를 불러오고, 그 그래프에는 Chart.js 를 쓰지 않음
const MOVED = {
    'ideal-gas': ['js/ideal-gas.js'], 'planck-led': ['js/planck-led.js'], 'malus-law': ['js/malus-law.js'],
    'heart-rate': ['js/heart-rate.js'], 'data-lab': ['js/data-lab.js'],
    'face-hr-lab': ['js/face-hr-lab.js'], 'em-induction': [], 'free-fall': ['js/free-fall-manual.js'],
    // 실험 틀로 옮긴 페이지는 그래프 칸 블록(js/kit/blocks.js 의 graph)이 LabChart 로 그림 — 그 파일을 불러오는지도 봄
    'pendulum-report': ['js/pendulum-report.js', 'js/kit/blocks.js'], 'pendulum-measure': ['js/pendulum-measure.js'],
    'thermal-equilibrium': ['js/thermal-equilibrium.js', 'js/kit/blocks.js'], 'quantum-dot': ['js/quantum-dot.js', 'js/kit/blocks.js']
};
test('옮긴 페이지는 공통 그래프를 불러오고 Chart.js 를 부르지 않음', () => {
    for (const [page, files] of Object.entries(MOVED)) {
        const html = fs.readFileSync(path.join(ROOT, 'projects', page + '.html'), 'utf8');
        assert.match(html, /<script src="\.\.\/js\/lab-ui\.js"><\/script>\s*<script src="\.\.\/js\/lab-chart\.js"><\/script>/, page + ': lab-ui.js 다음 줄');
        assert.doesNotMatch(html, /chart\.js@|chart\.umd/, page + ': Chart.js 를 부르지 않음');
        files.filter(f => f.startsWith('js/kit/')).forEach(f => assert.ok(html.includes('<script src="../' + f + '"'), page + ': ' + f + ' 를 불러옴'));
        const src = [html].concat(files.map(f => fs.readFileSync(path.join(ROOT, f), 'utf8'))).join('\n');
        assert.match(src, /LabChart\.(draw|mini)\(/, page + ': LabChart 로 그림');
        assert.doesNotMatch(src, /new Chart\(/, page + ': Chart.js 를 쓰지 않음');
    }
});
