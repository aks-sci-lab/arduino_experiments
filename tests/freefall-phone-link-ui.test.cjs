// 자유낙하 '촬영은 폰으로, 폰 촬영한 것과 연동'(2026-12-09 선생님): 수업 태블릿에도 📱 폰 QR 카드,
// 폰(QR 로 연 화면)에서 찍고 점 찍기 → ② 로 고르고 보내기 → 같은 조 태블릿 표·6. 결과에 저절로 (② 는 태블릿 변인 카드 이름으로)
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadLabStore, chromium, devices, servers, open, overflow, setMm } = require('./accelerometer-ui-helpers.cjs');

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


const ballCenters = () => frames.map(f => {
    const d = f.img.data, w = f.img.width; let sx = 0, sy = 0, n = 0;
    for (let i = 0; i < d.length; i += 4) if (d[i] < 60 && d[i + 1] < 60 && d[i + 2] < 60) { const p = i / 4; sx += p % w; sy += Math.floor(p / w); n++; }
    return n > 20 ? { x: sx / n, y: sy / n } : null;
});
async function shootOnce(P, mmpx, k) {
    await P.click('.steps button[data-step=data]');
    await P.click('.ff-measure > nav.subtabs button:nth-of-type(1)');   // ① 찍기 (2026-12-23 틀로 옮김: 5. 데이터는 작은 탭 ① 찍기 · ② 점 찍기 · ③ 표 · 사진)
    if (await P.isVisible('#cam-retake')) await P.click('#cam-retake');
    if (await P.isVisible('#cam-on')) await P.click('#cam-on');
    await P.waitForSelector('#cam-live:not([hidden])');
    await P.waitForFunction(() => document.getElementById('cam-video').videoWidth > 0);
    await P.click('#cam-rec'); await P.waitForTimeout(2000); await P.click('#cam-rec');
    await P.waitForFunction(() => frames.length > 0);
    if (mmpx) await setMm(P, mmpx);   // 점 찍기 팝업: 폰은 ⚙️ 설정 안에
    const cs = await P.evaluate(ballCenters);
    let st = -1;
    for (let i = 0; i + k <= cs.length && st < 0; i++) { let ok = true; for (let j = i; j < i + k; j++) if (!cs[j] || (j > i && !(cs[j].y > cs[j - 1].y + 0.5)) || cs[j].y > 560) { ok = false; break; } if (ok) st = i; }
    assert.ok(st >= 0);
    const size = await P.evaluate(() => [canvas.width, canvas.height]);
    await P.evaluate(i => displayFrame(i), st);
    await P.click('#btn-manual-track');
    await P.evaluate(i => displayFrame(i), st);
    for (let j = st; j < st + k; j++) {
        await P.locator('#canvas').scrollIntoViewIfNeeded();
        const box = await P.locator('#canvas').boundingBox();
        await P.touchscreen.tap(box.x + cs[j].x * box.width / size[0], box.y + cs[j].y * box.height / size[1]);
        await P.waitForTimeout(250);
    }
}


test('자유낙하 수업: 태블릿 QR → 폰에서 찍고 보내기 → 태블릿 결과에 ① ② 로 들어옴', { skip: !chromium && 'playwright 없음', timeout: 240000 }, async () => {
    const app = loadLabStore(), S = await servers(app), browser = await chromium.launch(), errors = [];
    try {
        const cls = await app.post({ action: 'createClass', ban: 1, nStudents: 3, groupSize: 3, exp: 'freefall', stage: 99 });
        const { page: T } = await open(browser, S, devices['Galaxy Tab S4'], 'T', errors);
        await T.goto(S.BASE + '/projects/free-fall.html?c=' + cls.classCode + '&s=' + cls.space);
        await T.waitForSelector('#cs-cpick:not([hidden])');
        await T.selectOption('#cs-cjo', '1'); await T.selectOption('#cs-cnum', '1'); await T.click('#cs-cjoin');
        await T.waitForSelector('.cs-chip:visible, #cs-cjoined:visible');
        await T.click('.steps button[data-step=procedure]');
        const vc = T.locator('.rai-inline.rai-vc:not([hidden])').first();
        await vc.locator('input[data-vc="change"]').first().check();
        await vc.locator('input[data-vc="val1"]').fill('골프공'); await vc.locator('input[data-vc="val2"]').fill('탁구공');
        await vc.locator('input[data-vc="predict"]').nth(2).check();
        await T.click('.steps button[data-step=data]');
        // 태블릿에도 폰 QR 카드 + 안내, 직접 찍는 카메라도 그대로
        await T.waitForSelector('#phone-card #cs-cardqr svg', { timeout: 15000 });
        assert.ok(await T.isVisible('#tablet-note'));
        assert.ok(await T.isVisible('#cam-box'));
        const link = await T.$eval('#phone-card a[href]', a => a.href);
        assert.match(link, /role=phone/);

        const { ctx: pc, page: P } = await open(browser, S, devices['iPhone 13'], 'P', errors);
        await pc.addInitScript(FAKE_CAM);
        P.on('dialog', d => d.accept());
        await P.goto(link);
        await P.waitForFunction(() => document.body.classList.contains('is-phone'));
        // 30 cm 자 축척(2026-12-09 선생님 '30cm 자를 같이 찍어서 축척'): 기본 300 mm, 찍기 전 안내에 '같은 거리'
        await P.click('.steps button[data-step=data]');
        assert.equal(await P.inputValue('#ref-length-mm'), '300');
        assert.match(await P.textContent('#cam-start'), /30 cm 자.*같은 거리/s);
        await shootOnce(P, 10, 10);
        await P.selectOption('#ff-val', '2');
        await P.click('#btn-strobo');
        await P.waitForSelector('#cs-rsend', { state: 'visible', timeout: 15000 });
        await P.click('#cs-rsend');
        // 태블릿: 폰 회차가 표·6. 결과에 저절로, ② 탁구공 으로
        await T.waitForFunction(() => /📥/.test(document.getElementById('group-table-body').textContent), null, { timeout: 30000 });
        assert.equal(await T.$eval('.steps button[aria-selected=true], .steps button.on, .steps button.active', b => b.dataset.step).catch(() => 'result'), 'result');
        const tags = await T.$$eval('#group-table-body .ff-val-tag', es => es.map(e => e.textContent));
        assert.deepEqual(tags, ['② 탁구공']);
        // g 값이 맞는지는 이 시험이 보지 않음(자유낙하 촬영 시험 몫): 가짜 카메라가 실제 시간에 맞춰 그려서 GitHub 기계가 바쁘면
        // 프레임 간격이 어긋나 g 가 음수로도 나옴(2026-12-11 -3.65·-4.34 로 가끔 실패) → 숫자가 들어왔는지만 봄
        assert.match(await T.textContent('#group-pair'), /② 탁구공 g 평균 -?[\d.]+ m\/s²/);
        assert.match(await T.textContent('#view-who'), /📥/);
        assert.equal(await overflow(T), 0);
        assert.equal(await overflow(P), 0);
        assert.deepEqual(errors, []);
    } finally {
        await browser.close(); S.api.close(); S.site.close();
    }
});
