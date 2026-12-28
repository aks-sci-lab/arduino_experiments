// 자유낙하 가상 수업(2026-12-09) 뒤 고침: 회차 ① / ② · 값마다 평균·↕ 범위·차이 ↔ 오차, 수업 태블릿은 ✓ 합성 실행마다 저절로 선생님께,
// 기준 길이를 안 재고 점 찍기 → 안내, g 가 크게 다르면 결과 맨 위 경고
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
    // 한 번 떨어지는 동안의 사진 전체에서 k 장을 고르게 고름. 예전에는 처음 이어진 10장(약 0.15초)만 눌러서, 사진과 시각이 한 장만 어긋나도
    //  g 가 몇 m/s² 씩 달라지고 바쁜 기계에서는 음수(평균 −2.50)까지 나와 가끔 실패했다 (2026-12-23 PR 자동 시험, 까닭은 docs/history/2026-12-16-freefall-camera-test.md)
    let run = [], cur = [];
    cs.forEach((c, i) => {
        if (!c || c.y > 560) { cur = []; return; }
        if (cur.length && !(c.y > cs[cur[cur.length - 1]].y + 0.5)) cur = [];
        cur.push(i); if (cur.length > run.length) run = cur.slice();
    });
    assert.ok(run.length >= k, '한 번 떨어지는 동안의 사진 ' + run.length + '장');
    const pick = Array.from({ length: k }, (_, n) => run[Math.round(n * (run.length - 1) / (k - 1))]), st = pick[0];
    const size = await P.evaluate(() => [canvas.width, canvas.height]);
    await P.evaluate(i => displayFrame(i), st);
    await P.click('#btn-manual-track');
    await P.evaluate(i => displayFrame(i), st);
    for (const j of pick) {
        await P.evaluate(i => displayFrame(i), j);
        await P.locator('#canvas').scrollIntoViewIfNeeded();
        const box = await P.locator('#canvas').boundingBox();
        await P.touchscreen.tap(box.x + cs[j].x * box.width / size[0], box.y + cs[j].y * box.height / size[1]);
        await P.waitForTimeout(250);
    }
}

test('자유낙하 수업 태블릿: 회차 ①·② · 값마다 평균·범위·판정 · 저절로 보내기 · 기준 길이 안내 · 큰 오차 경고', { skip: !chromium && 'playwright 없음', timeout: 240000 }, async () => {
    const app = loadLabStore(), S = await servers(app), browser = await chromium.launch(), errors = [];
    try {
        const cls = await app.post({ action: 'createClass', ban: 1, nStudents: 3, groupSize: 3, exp: 'freefall', stage: 99 });
        const { ctx, page: P } = await open(browser, S, devices['Galaxy Tab S4'], 'T', errors);
        await ctx.addInitScript(FAKE_CAM);
        P.on('dialog', d => d.accept());
        await P.goto(S.BASE + '/projects/free-fall.html?c=' + cls.classCode + '&s=' + cls.space);
        await P.waitForSelector('#cs-cpick:not([hidden])');
        await P.selectOption('#cs-cjo', '1'); await P.selectOption('#cs-cnum', '1'); await P.click('#cs-cjoin');
        await P.waitForSelector('.cs-chip:visible, #cs-cjoined:visible');
        // 변인 카드: 공의 무게 골프공 → 탁구공
        await P.click('.steps button[data-step=procedure]');
        const vc = P.locator('.rai-inline.rai-vc:not([hidden])').first();
        await vc.locator('input[data-vc="change"]').first().check();
        await vc.locator('input[data-vc="val1"]').fill('골프공'); await vc.locator('input[data-vc="val2"]').fill('탁구공');
        await vc.locator('input[data-vc="predict"]').nth(2).check();

        // ① 기준 길이 안 재고 → 안내 · 결과 맨 위 경고
        await shootOnce(P, null, 10);
        assert.match(await P.textContent('#status-msg'), /기준 길이를 안 잼/);
        assert.match(await P.$eval('#ff-val option:checked', o => o.textContent), /① 골프공 \(0번 잼\)/);
        await P.click('#btn-strobo');
        await P.click('.steps button[data-step=result]');
        assert.match(await P.textContent('#ff-warn'), /기준 길이를 재지 않아/);
        await P.waitForFunction(() => /선생님께 보냄/.test(document.getElementById('ff-sent').textContent), null, { timeout: 15000 });
        // 그 회차는 지우고 다시 (지워도 저절로 보냄)
        await P.click('#group-table-body button[data-del]');
        await P.waitForFunction(() => document.querySelectorAll('#group-table-body tr').length === 0);

        // ① ② ① ② — 기본 고르기는 덜 잰 쪽
        const want = [1, 2, 1, 2];
        for (let i = 0; i < want.length; i++) {
            // 마지막은 자를 잘못 재 g 가 크게 다름 (1 px = 5 mm → g ≈ 4.9, 9.8 과 50 % 차이).
            //  가짜 카메라는 실제 시간에 맞춰 공을 그리므로 g 가 회차마다 5~10 % 달라진다(조용할 때 8.96~9.92). 예전 값 7(g ≈ 6.9, 30 % 차이)은
            //  경고 기준 15 % 와 가까워, 기계가 바쁘면 g 가 8.3 을 넘어 경고가 안 뜨고 시간 초과로 가끔 실패했다 (2026-12-10 PR 자동 시험)
            await shootOnce(P, i === 3 ? 5 : 10, 10);
            assert.equal(await P.$eval('#ff-val', s => s.value), String(want[i]), (i + 1) + '번째 기본값');
            await P.click('#btn-strobo');
            await P.click('.steps button[data-step=result]');
            await P.waitForFunction(n => document.querySelectorAll('#group-table-body tr').length === n, i + 1);
        }
        await P.waitForFunction(() => /9\.8 m\/s² 와 \d+ % 다름.*자를 공이 지나는 면/.test(document.getElementById('ff-warn').textContent), null, { timeout: 8000 });
        const tags = await P.$$eval('#group-table-body .ff-val-tag', es => es.map(e => e.textContent));
        assert.deepEqual(tags, ['① 골프공', '② 탁구공', '① 골프공', '② 탁구공']);
        const pair = await P.textContent('#group-pair');
        assert.match(pair, /① 골프공 g 평균 [\d.]+ m\/s² · ↕ 범위 [\d.]+ · 2번/);
        assert.match(pair, /② 탁구공 g 평균 [\d.]+ m\/s² · ↕ 범위 [\d.]+ · 2번/);
        assert.match(pair, /오차/);
        assert.equal(await P.textContent('#group-mean'), '', '①·② 섞은 평균 없음');
        await P.waitForFunction(() => /✅ 선생님께 보냄.*내 회차 4개/.test(document.getElementById('ff-sent').textContent), null, { timeout: 15000 });
        const rows = (await app.get({ action: 'list', exp: 'freefall', group: '1-1-' + cls.classCode.split('-')[1] })).items.filter(r => Number(r.n) > 0);   // 지운 회차는 빈 줄로 비움
        assert.equal(rows.length, 4, '저절로 보낸 회차');
        assert.deepEqual(rows.map(r => (typeof r.summary === 'string' ? JSON.parse(r.summary) : r.summary)['조건']).sort(), ['① 골프공', '① 골프공', '② 탁구공', '② 탁구공']);
        assert.equal(await overflow(P), 0);
        // 판정 함수
        const pf = await P.evaluate(() => [FreeFallPair.pairStats([9.7, 9.8], [9.4, 9.5]).verdict, FreeFallPair.pairStats([9.0, 10.2], [9.5, 9.6]).verdict, FreeFallPair.pairStats([9.7], [9.4]).verdict]);
        assert.deepEqual(pf, ['big', 'small', 'more']);
        assert.deepEqual(errors, []);
    } finally {
        await browser.close(); S.api.close(); S.site.close();
    }
});
