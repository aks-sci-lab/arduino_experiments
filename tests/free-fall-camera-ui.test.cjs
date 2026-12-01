// 자유낙하·2차원 운동 '웹앱에서 바로 찍기' 화면 시험 (Playwright)
// - 가짜 카메라 ①: canvas.captureStream 으로 떨어지며 옆으로 가는 공 (getUserMedia 를 바꿔 끼움, 노출 고정 기능도 흉내)
// - 가짜 카메라 ②: 크롬 --use-fake-device-for-media-stream (진짜 getUserMedia 길)
// 찍기 → 프레임마다 실제 시각 → 손가락으로 점 찍기 → g (자유낙하), g·vₓ (2차원 운동), 파일 올리기 칸 없음, 아이폰 13·갤럭시 탭·노트북, 375px
// 화면 사진: FF_SHOTS=1 node --test tests/free-fall-camera-ui.test.cjs → docs/screens/freefall-camera/
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const { loadLabStore, chromium, devices, servers, open, overflow, smallButtons } = require('./accelerometer-ui-helpers.cjs');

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

async function record(P, ms) {
    await P.click('#cam-on');
    await P.waitForSelector('#cam-live:not([hidden])');
    await P.waitForFunction(() => document.getElementById('cam-video').videoWidth > 0);
    await P.click('#cam-lock');
    await P.waitForFunction(() => /고정/.test(document.getElementById('cam-msg').textContent));
    if (SHOTS) await P.screenshot({ path: path.join(SHOTS, '1-phone-camera.png') });
    await P.click('#cam-rec');
    await P.waitForFunction(() => /녹화 중/.test(document.getElementById('cam-left').textContent));
    if (SHOTS) await P.screenshot({ path: path.join(SHOTS, '2-recording.png') });
    await P.waitForTimeout(ms);
    await P.click('#cam-rec');
    await P.waitForFunction(() => frames.length > 0);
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
        await P.waitForSelector('.cs-phone');
        assert.equal(await P.isVisible('#cam-on'), true);
        assert.equal(await P.locator('input[type=file][accept*=video], #fps-input').count(), 0);
        assert.match(await P.textContent('#cam-start'), /고정.*자.*길 전체.*밝은 곳/s, '찍기 전 안내');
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
        assert.equal(await P.isVisible('#cam-retake'), true, '🔁 다시 찍기');
        assert.equal(await P.isVisible('#cam-live'), false, '찍은 뒤 카메라 끔');

        await P.fill('#pixel-to-mm', '10');
        const { start, cs } = await tapBall(P, 12);
        const pts = await P.evaluate(() => dataPoints.map(d => ({ f: d.frameIndex, t: d.time })));
        assert.equal(pts.length, 12);
        pts.forEach((p, j) => { assert.equal(p.f, start + j); assert.equal(p.t, fr.t[start + j], 't = 그 프레임의 실제 시각'); });
        if (SHOTS) { await P.evaluate(() => displayFrame(dataPoints[dataPoints.length - 1].frameIndex)); await P.locator('#canvas').scrollIntoViewIfNeeded(); await P.screenshot({ path: path.join(SHOTS, '3-points.png') }); }
        assert.equal(await overflow(P), 0, '폰 가로 스크롤');
        assert.deepEqual(await smallButtons(P), [], '폰 44px');
        await P.click('#btn-strobo');
        await P.click('.steps button[data-step=result]');
        const g = Number(/g = 2c\s*([\d.]+)/.exec(await P.textContent('#fit-result'))[1]);
        assert.ok(Math.abs(g - 9.8) < 1.0, '자유낙하 g ' + g + ' (프레임 시각으로)');

        // 2차원 운동: 같은 장면, 종류만 바꿔 g·vₓ
        await P.click('.steps button[data-step=purpose]');
        await P.click('.mode-switch [data-tab=projectile]');
        await P.click('.steps button[data-step=data]');
        await P.click('#btn-strobo');
        await P.click('.steps button[data-step=result]');
        const fit2 = await P.textContent('#fit-result');
        const g2 = Number(/g = −2c\s*([\d.]+)/.exec(fit2)[1]);
        const vx = Number(/vₓ\)\s*([\d.]+) m\/s/.exec(fit2)[1]);
        assert.ok(Math.abs(g2 - 9.8) < 1.0, '2차원 g ' + g2);
        assert.ok(Math.abs(vx - 3) < 0.3, 'vₓ ' + vx);

        // 보내기: 실제 fps·프레임 시각·촬영 정보 (그림은 안 보냄)
        await P.waitForFunction(() => document.querySelectorAll('.cs-run').length === 2);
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
        const gL = Number(/g = −?2c\s*([\d.]+)/.exec(await L.textContent('#fit-result'))[1]);
        assert.ok(Math.abs(gL - 9.8) < 1.0, '노트북 g ' + gL);

        // 🔁 다시 찍기 → 새 회차
        await P.click('.steps button[data-step=data]');
        await P.click('#cam-retake');
        await P.waitForSelector('#cam-live:not([hidden])');
        assert.equal(await P.isVisible('#track-controls'), false, '다시 찍는 동안 점 찍기 접음');
        await P.waitForFunction(() => document.getElementById('cam-video').videoWidth > 0);
        const tag = await P.evaluate(() => videoTag);
        await P.click('#cam-rec'); await P.waitForTimeout(800); await P.click('#cam-rec');
        await P.waitForFunction(t => videoTag !== t, tag);
        assert.equal(await P.evaluate(() => dataPoints.length), 0, '새 장면이면 점도 새로');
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
        assert.equal(await T.isVisible('#track-controls'), true, '바로 기준 길이·점 찍기');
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
