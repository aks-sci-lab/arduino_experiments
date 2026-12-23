// 자유낙하·2차원 운동 '웹앱에서 바로 찍기' 화면 시험 (Playwright)
// - 가짜 카메라 ①: canvas.captureStream 으로 떨어지며 옆으로 가는 공 (getUserMedia 를 바꿔 끼움, 노출 고정 기능도 흉내)
// - 가짜 카메라 ②: 크롬 --use-fake-device-for-media-stream (진짜 getUserMedia 길)
// 찍기 → 프레임마다 실제 시각 → 손가락으로 점 찍기 → g (자유낙하), g·vₓ (2차원 운동), 파일 올리기 칸 없음, 아이폰 13·갤럭시 탭·노트북, 375px
// 화면 사진: FF_SHOTS=1 node --test tests/free-fall-camera-ui.test.cjs → docs/screens/freefall-camera/
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const { loadLabStore, chromium, devices, servers, open, overflow, smallButtons, setMm, reopenPick, pickFit } = require('./accelerometer-ui-helpers.cjs');
const { resize } = require('./ui-settle.cjs');

const SHOTS = process.env.FF_SHOTS ? path.join(__dirname, '..', 'docs', 'screens', 'freefall-camera') : null;
// 공: 0.8초마다 다시 떨어짐. y = 40 + ½·980·τ² px, x = 60 + 300·τ px → 10 mm/px 이면 g = 9.8 m/s², vₓ = 3 m/s
const FAKE_CAM = () => {
    const W = 480, H = 640;
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const g = cv.getContext('2d');
    const t0 = performance.now();
    window.__applied = [];
    function draw() {
        const tau = ((performance.now() - t0) / 1000) % 0.8;
        g.fillStyle = '#fff'; g.fillRect(0, 0, W, H);
        g.fillStyle = '#c8a000'; g.fillRect(20, 40, 8, 500);   // 자
        g.fillStyle = '#111'; g.beginPath(); g.arc(60 + 300 * tau, 40 + 490 * tau * tau, 9, 0, Math.PI * 2); g.fill();
        requestAnimationFrame(draw);
    }
    draw();
    navigator.mediaDevices.getUserMedia = async (c) => {
        if (window.__camDeny) { const e = new Error('denied'); e.name = 'NotAllowedError'; throw e; }
        const s = cv.captureStream(60);
        const tr = s.getVideoTracks()[0];
        (window.__camTracks = window.__camTracks || []).push(tr);
        let set = { width: W, height: H, frameRate: 60, exposureMode: 'continuous', exposureTime: 160, iso: 100 };
        tr.getCapabilities = () => ({ exposureMode: ['continuous', 'manual'], exposureTime: { min: 1, max: 1250, step: 1 }, iso: { min: 50, max: 3200, step: 1 }, whiteBalanceMode: ['continuous'] });
        tr.getSettings = () => Object.assign({}, set);
        tr.applyConstraints = async (k) => { window.__applied.push(k); (k.advanced || []).forEach(a => Object.assign(set, a)); };
        window.__camReq = c;
        return s;
    };
};

// 찍힌 프레임마다 어두운 공의 중심 (시험 쪽 그림 읽기)
const ballCenters = () => frames.map(f => {
    const d = f.img.data, w = f.img.width; let sx = 0, sy = 0, n = 0;
    for (let i = 0; i < d.length; i += 4) if (d[i] < 60 && d[i + 1] < 60 && d[i + 2] < 60) { const p = i / 4; sx += p % w; sy += Math.floor(p / w); n++; }
    return n > 20 ? { x: sx / n, y: sy / n, t: f.time } : null;
});

// 시험 쪽 2차 함수 맞춤 y = a + bt + ct² 의 c (페이지 계산과 따로 — t 를 가운데로 옮긴 정규 방정식)
function quadC(ts, ys) {
    const n = ts.length, tm = ts.reduce((a, b) => a + b, 0) / n;
    let s2 = 0, s3 = 0, s4 = 0, sy = 0, suy = 0, su2y = 0;
    for (let i = 0; i < n; i++) { const u = ts[i] - tm, u2 = u * u; s2 += u2; s3 += u2 * u; s4 += u2 * u2; sy += ys[i]; suy += u * ys[i]; su2y += u2 * ys[i]; }
    return (n * (s2 * su2y - s3 * suy) - sy * s2 * s2) / (n * (s2 * s4 - s3 * s3) - s2 * s2 * s2);
}
const median = a => { const b = a.slice().sort((p, q) => p - q), m = b.length >> 1; return b.length % 2 ? b[m] : (b[m - 1] + b[m]) / 2; };
// 찍힌 모든 장에서 '한 번 떨어지는 구간'(y 가 계속 커짐)마다 g (m/s², 10 mm/px). 0.4초 · 10장이 안 되는 토막은 뺌
function fallGs(cs) {
    const out = []; let seg = [];
    const flush = () => { if (seg.length >= 10 && seg[seg.length - 1].t - seg[0].t >= 0.4) out.push(2 * quadC(seg.map(c => c.t), seg.map(c => c.y * 10)) / 1000); seg = []; };
    for (const c of cs) {
        if (c && c.y <= 560 && (!seg.length || c.y > seg[seg.length - 1].y + 0.5)) { seg.push(c); continue; }
        flush(); if (c && c.y <= 560) seg.push(c);
    }
    flush();
    return out;
}

// 5. 데이터의 작은 탭 열기 (2026-12-23 틀로 옮김): 1 = ① 찍기, 2 = ② 점 찍기, 3 = ③ 표 · 사진 (QR 로 연 폰은 ③ 사진 · 보내기)
const tab = (P, n) => P.click('.ff-measure > nav.subtabs button:nth-of-type(' + n + ')');
const tabOn = (P, n) => P.getAttribute('.ff-measure > nav.subtabs button:nth-of-type(' + n + ')', 'aria-selected');
// 📷 카메라는 화면 가득 팝업 안에서 (2026-12-23 선생님 '자유낙하에서는 카메라 팝업 띄워서 하는걸로'): 팝업과 그 안의 카메라 부품 자리
const camFit = () => {
    const d = document.documentElement, r = id => document.getElementById(id).getBoundingClientRect();
    const box = document.querySelector('.kit-layer.kit-full .kit-popup'), b = box ? box.getBoundingClientRect() : null;
    return { vw: d.clientWidth, vh: innerHeight, hOver: d.scrollWidth - d.clientWidth, scrollY,
        inPop: !!box && ['cam-msg', 'cam-live', 'cam-info'].every(id => box.contains(document.getElementById(id))),
        cover: !!b && Math.abs(b.left) < 1 && Math.abs(b.top) < 1 && Math.abs(b.width - d.clientWidth) < 1 && Math.abs(b.height - innerHeight) < 1,
        title: box ? box.querySelector('.kit-title').textContent : '', x: box && box.querySelector('.kit-x') ? Math.round(box.querySelector('.kit-x').getBoundingClientRect().height) : 0,
        msg: r('cam-msg').top, msgL: r('cam-msg').left, video: r('cam-video').top, videoR: r('cam-video').right, videoH: Math.round(r('cam-video').height), videoW: Math.round(r('cam-video').width),
        lockL: r('cam-lock').left, lockB: r('cam-lock').bottom, recT: r('cam-rec').top, rec: r('cam-rec').bottom, recR: r('cam-rec').right,
        btnH: Math.round(Math.min(r('cam-lock').height, r('cam-rec').height)), info: r('cam-info').bottom };
};
// 팝업이 닫힌 뒤: 팝업 없음 · 카메라 부품이 카드 안 제자리(순서 그대로) · 카메라 꺼짐
const camHome = () => ({ layers: document.querySelectorAll('.kit-layer').length, locked: document.documentElement.classList.contains('kit-open'),
    order: Array.from(document.getElementById('cam-box').children).map(e => e.id).join(' '), live: !document.getElementById('cam-live').hidden,
    src: !!document.getElementById('cam-video').srcObject, tracks: (window.__camTracks || []).map(t => t.readyState).join(' ') });
const HOME = 'cam-start cam-live cam-retake cam-msg cam-info';
async function camOn(P) {
    await P.click('#cam-on');
    await P.waitForSelector('#cam-live:not([hidden])');
    await P.waitForFunction(() => document.getElementById('cam-video').videoWidth > 0);
}
async function record(P, ms) {
    await camOn(P);
    // 세로 폰: 팝업이 화면을 다 덮고, 안내 한 줄 · 카메라 화면(화면 높이의 반 넘게) · 🔒 · ● 단추가 스크롤 없이 한 화면에
    const fit = await P.evaluate(camFit);
    assert.ok(fit.inPop && fit.cover && fit.scrollY === 0 && fit.hOver === 0, '카메라는 화면 가득 팝업 안에: ' + JSON.stringify(fit));
    assert.match(fit.title, /찍기/);
    assert.ok(fit.msg < fit.video && fit.rec <= fit.vh + 1 && fit.info <= fit.vh + 1 && fit.videoH >= fit.vh * 0.5 && fit.btnH >= 56 && fit.x >= 44, '카메라 화면과 녹화 단추가 한 화면에: ' + JSON.stringify(fit));
    await P.click('#cam-lock');
    await P.waitForFunction(() => /고정/.test(document.getElementById('cam-msg').textContent));
    if (SHOTS) await P.screenshot({ path: path.join(SHOTS, '1-phone-camera.png') });
    await P.click('#cam-rec');
    await P.waitForFunction(() => /녹화 중/.test(document.getElementById('cam-left').textContent));
    if (SHOTS) await P.screenshot({ path: path.join(SHOTS, '2-recording.png') });
    await P.waitForTimeout(ms);
    await P.click('#cam-rec');
    await P.waitForFunction(() => frames.length > 0);
    // 찍기가 끝나면 카메라 팝업이 닫히고 카메라 부품은 카드로 돌아옴. 그 자리에 점 찍기 팝업 하나가 열림 (2026-12-23)
    await P.waitForSelector('.kit-layer.kit-full .pick-pop');
    const home = await P.evaluate(camHome);
    assert.deepEqual([home.layers, home.order, home.live, home.src], [1, HOME, false, false], '찍은 뒤: ' + JSON.stringify(home));
    assert.equal(await P.evaluate(() => !!document.querySelector('.kit-layer .cam-pop')), false, '카메라 팝업은 닫힘');
}
// 한 번 떨어지는 동안(y 가 계속 커지는) 이어진 프레임 k 개를 골라 손가락으로 누름
async function tapBall(P, k) {
    const cs = await P.evaluate(ballCenters);
    let start = -1;
    for (let i = 0; i + k <= cs.length && start < 0; i++) {
        let ok = true;
        for (let j = i; j < i + k; j++) if (!cs[j] || (j > i && !(cs[j].y > cs[j - 1].y + 0.5)) || cs[j].y > 560) { ok = false; break; }
        if (ok) start = i;
    }
    assert.ok(start >= 0, '한 번 떨어지는 구간 ' + k + '장');
    const size = await P.evaluate(() => [canvas.width, canvas.height]);
    await P.evaluate(i => { displayFrame(i); }, start);
    await P.click('#btn-manual-track');
    await P.evaluate(i => { displayFrame(i); }, start);
    for (let j = start; j < start + k; j++) {
        await P.locator('#canvas').scrollIntoViewIfNeeded();
        const box = await P.locator('#canvas').boundingBox();
        await P.touchscreen.tap(box.x + cs[j].x * box.width / size[0], box.y + cs[j].y * box.height / size[1]);
        await P.waitForTimeout(400);
    }
    return { start, cs };
}

test('📱 아이폰: 카메라 켜기 → 🔒 노출 고정(짧은 노출) → ● 녹화 → ■ → 프레임 시각 → 점 찍기 → g, 2차원 운동 g·vₓ, 보내기에 실제 fps·프레임 시각', { skip: !chromium && 'playwright 없음', timeout: 180000 }, async () => {
    if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
    const app = loadLabStore(), S = await servers(app), browser = await chromium.launch(), errors = [];
    try {
        const { page: L } = await open(browser, S, { viewport: { width: 1280, height: 800 } }, 'L', errors);
        await L.goto(S.BASE + '/projects/free-fall.html#step-5');
        assert.equal(await L.isVisible('#cam-box'), false, '노트북: 찍기 없음');
        assert.equal(await L.locator('input[type=file][accept*=video], #fps-input, #video-upload').count(), 0, '영상 파일·FPS 칸 없음');
        await L.waitForSelector('#phone-card a[href*="role=phone"]');
        const link = await L.getAttribute('#phone-card a[href*="role=phone"]', 'href');

        const { ctx, page: P } = await open(browser, S, devices['iPhone 13'], 'P', errors);
        await ctx.addInitScript(FAKE_CAM);
        await P.goto(link);
        await P.waitForSelector('.ff-out > .cs-phone', { state: 'attached' });   // '고른 회차 보내기' 띠는 ③ 사진 · 보내기 안에
        assert.equal(await P.isVisible('.cs-phone'), false, '찍기 전에는 보내기 띠가 카메라를 밀어내지 않음');
        assert.equal(await P.isVisible('#cam-on'), true);
        assert.equal(await P.locator('input[type=file][accept*=video], #fps-input').count(), 0);
        assert.match(await P.textContent('#cam-start'), /고정.*자.*길 전체.*밝은 곳/s, '찍기 전 안내');

        // 팝업을 닫으면(✕ 닫기 · Esc · 뒤로 가기 · 단계가 바뀌어 모두 닫힘) 카메라를 끄고 처음(📷 카메라 켜기)으로
        const closes = [
            ['✕ 닫기', () => P.click('.kit-x')],
            ['Esc', () => P.keyboard.press('Escape')],
            ['뒤로 가기', () => P.goBack()],
            ['모두 닫기(LabKit.closeAll)', () => P.evaluate(() => LabKit.closeAll())],
            ['녹화 중에 ✕ 닫기', async () => { await P.click('#cam-rec'); await P.waitForFunction(() => /녹화 중/.test(document.getElementById('cam-left').textContent)); await P.click('.kit-x'); }],
        ];
        for (const [name, close] of closes) {
            await camOn(P);
            assert.equal((await P.evaluate(camFit)).inPop, true, name + ': 팝업 안에서 켜짐');
            await close();
            await P.waitForFunction(() => !document.querySelector('.kit-layer'));
            const h = await P.evaluate(camHome);
            assert.deepEqual([h.layers, h.locked, h.order, h.live, h.src], [0, false, HOME, false, false], name + ': ' + JSON.stringify(h));
            assert.ok(/^(ended ?)+$/.test(h.tracks), name + ': 카메라 꺼짐 ' + h.tracks);
            assert.equal(await P.isVisible('#cam-on'), true, name + ': 📷 카메라 켜기로 돌아옴');
            assert.equal(await P.textContent('#cam-msg'), '', name + ': 안내 글 비움');
            assert.equal(await P.evaluate(() => document.documentElement.classList.contains('ff-recording')), false);
            assert.match(await P.url(), /free-fall\.html/, name + ': 페이지는 그대로');
            assert.equal(await P.evaluate(() => frames.length), 0, name + ': 찍힌 장면 없음');
        }
        assert.equal(await P.textContent('#cam-rec'), '● 녹화', '녹화 중에 닫아도 단추는 처음 글로');
        await record(P, 2500);

        // 요청: 뒤 카메라·높은 fps
        const req = await P.evaluate(() => window.__camReq);
        assert.equal(req.video.facingMode.ideal, 'environment');
        assert.equal(req.video.frameRate.ideal, 120);
        // 노출 고정: manual + 1/250초(40) + ISO 4배
        const ap = await P.evaluate(() => window.__applied);
        assert.deepEqual(ap[0], { advanced: [{ exposureMode: 'manual', exposureTime: 40, iso: 400 }] });
        // 프레임: 실제 시각이 늘어나고, fps 가 화면에
        const fr = await P.evaluate(() => ({ n: frames.length, t: frames.map(f => f.time), fps, w: canvas.width, h: canvas.height, cam: camInfo }));
        assert.ok(fr.n > 30, '찍힌 장 수 ' + fr.n);
        assert.equal(fr.t[0], 0);
        for (let i = 1; i < fr.t.length; i++) assert.ok(fr.t[i] > fr.t[i - 1], '시각이 늘어남');
        assert.ok(fr.fps > 20 && fr.fps < 130, 'fps ' + fr.fps);
        assert.deepEqual([fr.w, fr.h], [480, 640], '세로 그림 그대로(긴 변 640)');
        assert.equal(fr.cam.locked, true);
        assert.match(await P.textContent('#cam-msg'), /실제 [\d.]+ fps/);
        assert.match(await P.textContent('#status-msg'), /실제 [\d.]+ fps/);
        assert.equal(await tabOn(P, 2), 'true', '찍으면 ② 점 찍기가 저절로 열림');
        // 2026-12-23 점 찍기도 화면 가득 팝업으로: 찍으면 저절로 열림. '✕ 닫기'로 닫으면 ② 점 찍기 카드에 안내와 다시 여는 단추
        await P.waitForSelector('.kit-layer.kit-full .pick-pop');
        assert.equal(await P.isVisible('#cam-live'), false, '찍은 뒤 카메라 끔');
        assert.equal(await P.isVisible('#btn-calibrate'), true, '팝업에 📏 기준 길이 재기');
        await P.click('.kit-layer.kit-full .kit-x');
        await P.waitForFunction(() => !document.querySelector('.kit-layer'));
        assert.equal(await P.isVisible('#btn-pick-open'), true, '닫으면 ✏️ 점 찍기 열기');
        assert.equal(await P.isVisible('#canvas'), false, '닫혀 있을 때 장면은 카드에 보이지 않음');
        await tab(P, 1);
        assert.equal(await P.isVisible('#cam-retake'), true, '🔁 다시 찍기 (① 찍기에)');
        await reopenPick(P);

        await setMm(P, 10);
        const { start, cs } = await tapBall(P, 12);
        const pts = await P.evaluate(() => dataPoints.map(d => ({ f: d.frameIndex, t: d.time, y: d.y })));
        assert.equal(pts.length, 12);
        // 세로로 긴 장면(폰을 세워 찍음): 프레임 줄이 장면 오른쪽에 세로로 서서 장면이 크게. 장면 · 프레임 줄 · ✓ 합성 실행이 스크롤 없이 한 화면
        const pf = await pickFit(P);
        assert.ok(pf.pop.w >= pf.vw - 1 && pf.pop.h >= pf.vh - 1, '점 찍기 팝업이 화면을 다 덮음');
        assert.ok(pf.nav.x >= pf.cv.r - 1 && pf.nav.w <= 64 && pf.cv.h >= pf.vh * 0.55 && pf.go.b <= pf.vh + 1 && pf.scroll <= 0 && pf.side === 0, '세로 장면이 한 화면에: ' + JSON.stringify(pf));
        assert.ok(Math.abs(pf.cv.w / pf.cv.h - 480 / 640) < 0.02, '장면의 가로세로 비 그대로');
        assert.deepEqual(pf.small, [], '점 찍기 팝업 단추 44px');
        pts.forEach((p, j) => { assert.equal(p.f, start + j); assert.equal(p.t, fr.t[start + j], 't = 그 프레임의 실제 시각'); });
        if (SHOTS) { await P.evaluate(() => displayFrame(dataPoints[dataPoints.length - 1].frameIndex)); await P.locator('#canvas').scrollIntoViewIfNeeded(); await P.screenshot({ path: path.join(SHOTS, '3-points.png') }); }
        assert.equal(await overflow(P), 0, '폰 가로 스크롤');
        assert.deepEqual(await smallButtons(P), [], '폰 44px');
        await P.click('#btn-strobo');
        assert.equal(await tabOn(P, 3), 'true', '합성하면 ③ 사진 · 보내기가 저절로 열림');
        assert.equal(await P.isVisible('#cs-rsend'), true, '📤 고른 회차 보내기');
        assert.equal(await overflow(P), 0, '폰 가로 스크롤 (③)');
        await P.click('.steps button[data-step=result]');
        const g = Number(/g = 2c\s*(-?[\d.]+)/.exec(await P.textContent('#fit-result'))[1]);
        // g 를 9.8 과 바로 견주지 않는 까닭 (2026-12-16, 자동 시험에서 g 2.5 로 실패): 누른 12장은 0.2초쯤의 짧은 구간이라
        //  한 장의 그림과 그 장의 시각이 몇 ms 만 어긋나도 g 가 1 넘게, 한 장(16 ms)만큼 어긋나면 7쯤 움직임 (컴퓨터가 바쁠수록 잦음)
        //  ① 페이지의 g = 같은 점(프레임 시각 · 누른 자리)으로 시험이 따로 맞춘 g → 계산과 '프레임의 실제 시각을 씀'을 확인
        //  ② 프레임 시각이 정말 실제 시각인지는 긴 구간으로: 찍힌 모든 장에서 낙하 한 번(0.4초 넘게)마다 g, 그 가운데값이 9.8
        const own = 2 * quadC(pts.map(p => p.t), pts.map(p => p.y * 10)) / 1000;
        assert.ok(Math.abs(g - own) < 0.02, '자유낙하 g ' + g + ' = 같은 점으로 따로 맞춘 ' + own.toFixed(3));
        const falls = fallGs(cs);
        assert.ok(falls.length >= 2, '낙하 구간 ' + falls.length + '번');
        assert.ok(Math.abs(median(falls) - 9.8) < 0.3, '프레임 시각으로 구한 g (낙하마다 ' + falls.map(v => v.toFixed(2)).join(' · ') + ')');

        // 2차원 운동: 같은 장면, 종류만 바꿔 g·vₓ
        await P.click('.steps button[data-step=purpose]');
        await P.click('.mode-switch [data-tab=projectile]');
        await P.click('.steps button[data-step=data]');
        await reopenPick(P);   // 합성하면 팝업이 닫힘 → 다시 열어 같은 점으로 한 번 더
        await P.click('#btn-strobo');
        await P.click('.steps button[data-step=result]');
        const fit2 = await P.textContent('#fit-result');
        const g2 = Number(/g = −2c\s*(-?[\d.]+)/.exec(fit2)[1]);
        const vx = Number(/vₓ\)\s*([\d.]+) m\/s/.exec(fit2)[1]);
        assert.ok(Math.abs(g2 - own) < 0.02, '2차원 g ' + g2 + ' = 같은 점으로 따로 맞춘 ' + own.toFixed(3));
        assert.ok(Math.abs(vx - 3) < 0.3, 'vₓ ' + vx);

        // 보내기: 실제 fps·프레임 시각·촬영 정보 (그림은 안 보냄)
        await P.waitForFunction(() => document.querySelectorAll('.cs-run').length === 2);
        await P.click('.steps button[data-step=data]');   // 보내기는 5. 데이터의 ③ 에서
        await P.click('#cs-rsend');
        await P.waitForFunction(() => /보냈/.test(document.getElementById('cs-pmsg').textContent), null, { timeout: 15000 });
        const group = /group=([\d-]+)/.exec(link)[1];
        const rows = (await app.get({ action: 'list', exp: 'freefall', group })).items;
        assert.equal(rows.length, 2);
        const data = JSON.parse(rows[0].data);
        assert.ok(Math.abs(data.fps - fr.fps) < 0.01);
        assert.equal(data.ft.length, fr.n);
        assert.equal(data.cam.locked, true);
        assert.ok(rows[0].data.length < 20000, '그림은 보내지 않음 (' + rows[0].data.length + '자)');

        // 노트북: 받은 회차로 g
        await L.waitForFunction(() => /📱 폰/.test(document.getElementById('view-who').textContent), null, { timeout: 15000 });
        const gL = Number(/g = −?2c\s*(-?[\d.]+)/.exec(await L.textContent('#fit-result'))[1]);
        // 보낼 때 t 는 0.1 ms, 자리는 0.01 mm 로 반올림 → 노트북 g 는 '받은 점'으로 따로 맞춘 값과 견줌 (폰의 g 와는 반올림만큼 다름)
        const sent = rows.map(r => { const d = JSON.parse(r.data), it = d.cols.indexOf('t'), iy = d.cols.indexOf('y'); return { t: d.rows.map(v => v[it]), y: d.rows.map(v => v[iy]) }; });
        sent.forEach(s => { assert.equal(s.t.length, 12); s.t.forEach((t, j) => assert.ok(Math.abs(t - pts[j].t) <= 0.00005 + 1e-9, '받은 시각 = 폰의 프레임 시각(반올림)')); });
        const sentG = sent.map(s => Math.abs(2 * quadC(s.t, s.y) / 1000));
        assert.ok(sentG.some(v => Math.abs(gL - v) < 0.02), '노트북 g ' + gL + ' = 받은 점으로 따로 맞춘 ' + sentG.map(v => v.toFixed(3)).join(' · '));

        // 🔁 다시 찍기 → 새 회차
        await P.click('.steps button[data-step=data]');
        await tab(P, 1);
        await P.click('#cam-retake');
        await P.waitForSelector('#cam-live:not([hidden])');
        assert.equal((await P.evaluate(camFit)).inPop, true, '다시 찍기도 화면 가득 팝업에서');
        assert.equal(await P.isVisible('#track-controls'), false, '다시 찍는 동안 점 찍기 접음');
        assert.equal(await P.evaluate(() => document.getElementById('pick-body').dataset.phase), 'none', '다시 찍으면 점 찍기는 처음으로');
        await P.waitForFunction(() => document.getElementById('cam-video').videoWidth > 0);
        const tag = await P.evaluate(() => videoTag);
        await P.click('#cam-rec'); await P.waitForTimeout(800); await P.click('#cam-rec');
        await P.waitForFunction(t => videoTag !== t, tag);
        assert.equal(await P.evaluate(() => dataPoints.length), 0, '새 장면이면 점도 새로');
        await P.waitForSelector('.kit-layer.kit-full .pick-pop');
        assert.equal(await P.isVisible('#btn-manual-track'), true, '새 장면: 점 찍기 팝업이 처음(재기 · 시작)부터');
        assert.deepEqual(errors, []);
    } finally { await browser.close(); S.api.close(); S.site.close(); }
});

test('📟 갤럭시 탭(크롬 가짜 카메라): 진짜 getUserMedia 길로 찍기 → 프레임 시각, 노출 고정 못 하면 안내 · 거절은 쉬운 말 · 375px', { skip: !chromium && 'playwright 없음', timeout: 120000 }, async () => {
    const app = loadLabStore(), S = await servers(app), errors = [];
    const browser = await chromium.launch({ args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
    try {
        const { ctx, page: T } = await open(browser, S, devices['Galaxy Tab S4'], 'T', errors);
        await ctx.grantPermissions(['camera']);
        await T.goto(S.BASE + '/projects/free-fall.html#step-5');
        assert.equal(await T.getAttribute('html', 'data-device'), 'tablet');
        await T.click('#cam-on');
        await T.waitForSelector('#cam-live:not([hidden])');
        await T.waitForFunction(() => document.getElementById('cam-video').videoWidth > 0);
        // 태블릿 세로: 화면 가득 팝업, 안내 · 카메라 화면 · 단추가 위에서 아래로
        const up = await T.evaluate(camFit);
        assert.ok(up.inPop && up.cover && up.hOver === 0 && up.msg < up.video && up.rec <= up.vh + 1 && up.videoH >= up.vh * 0.5, '태블릿 세로: ' + JSON.stringify(up));
        // 태블릿 가로(눕혀서 찍기): 카메라 화면은 왼쪽에 크게, 안내 · 단추는 오른쪽에 세로로 쌓임
        await resize(T, up.vh, up.vw);
        const side = await T.evaluate(camFit);
        assert.ok(side.inPop && side.cover && side.hOver === 0, '태블릿 가로: ' + JSON.stringify(side));
        assert.ok(side.videoR <= side.lockL && side.videoR <= side.msgL && side.lockB <= side.recT && side.recR <= side.vw && side.rec <= side.vh && side.videoW >= side.vw * 0.6 && side.btnH >= 56, '가로: 카메라 화면 | 안내 · 단추: ' + JSON.stringify(side));
        await resize(T, up.vw, up.vh);
        await T.click('#cam-lock');
        await T.waitForFunction(() => document.getElementById('cam-msg').textContent.length > 0 && !/켜는 중/.test(document.getElementById('cam-msg').textContent));
        await T.click('#cam-rec');
        await T.waitForTimeout(1500);
        await T.click('#cam-rec');
        await T.waitForFunction(() => frames.length > 0);
        const r = await T.evaluate(() => ({ n: frames.length, inc: frames.every((f, i) => !i || f.time > frames[i - 1].time), fps, clock: camInfo.clock, w: canvas.width }));
        assert.ok(r.n >= 10, '장 수 ' + r.n);
        assert.equal(r.inc, true);
        assert.ok(r.fps > 5, 'fps ' + r.fps);
        assert.ok(r.w <= 640);
        await T.waitForSelector('.kit-layer.kit-full .pick-pop');
        assert.equal(await T.isVisible('#btn-calibrate'), true, '바로 기준 길이 · 점 찍기 (화면 가득 팝업)');
        assert.equal(await T.isVisible('#track-controls'), true, '태블릿은 설정(자 길이 · mm/px)이 늘 보임');
        assert.equal(await overflow(T), 0);

        // 카메라 거절 → 쉬운 말 (375px 폰 폭)
        const { ctx: c2, page: P } = await open(browser, S, { viewport: { width: 375, height: 740 }, isMobile: true, hasTouch: true }, 'P', errors);
        await c2.addInitScript(() => { navigator.mediaDevices.getUserMedia = async () => { const e = new Error('x'); e.name = 'NotAllowedError'; throw e; }; });
        await P.goto(S.BASE + '/projects/free-fall.html?device=phone#step-5');
        await P.click('#cam-on');
        await P.waitForFunction(() => /허용/.test(document.getElementById('cam-msg').textContent));
        assert.equal(await overflow(P), 0, '375px 가로 스크롤');
        assert.deepEqual(await smallButtons(P), [], '44px');
        assert.deepEqual(errors, []);
    } finally { await browser.close(); S.api.close(); S.site.close(); }
});
