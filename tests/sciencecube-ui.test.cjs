// 사이언스큐브 무선 센서 화면 시험 (Playwright, 가짜 센서 tests/fake-sciencecube.cjs)
//  1) 선생님이 만든 실험: 전압 센서(SC) 연결 → 모델 확인 → 지금 값·그래프 → 기록 → 표에 넣기 (375px·44px)
//  2) 다른 종류의 센서를 연결하면 알려 주고 끊음 (전압 실험에 온도 센서)
//  3) 거리 값이 카탈로그 범위를 크게 벗어나면 ⚠ (단위가 다를 때 알아채기)
//  4) 열평형 실험: 센서 목록에 '사이언스큐브 온도 센서 (SC)' → A·B 두 대 연결 → 온도 표시
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const M = require('../js/custom-lab-math.js');
const { loadLabStore } = require('./fake-lab-store.cjs');
const { fakeScienceCube } = require('./fake-sciencecube.cjs');

let chromium = null;
try { ({ chromium } = require('playwright')); } catch (e) { /* 없으면 건너뜀 */ }

const ROOT = path.join(__dirname, '..');
const ORIGIN = 'https://lab.test';
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml' };
const FAKE_CHART = 'window.__charts=[];window.Chart=class{constructor(c,o){this.data=o.data;this.options=o.options;window.__charts.push(this);}update(){}destroy(){}resize(){}};';
const SHOTS = process.env.SCIENCECUBE_SHOTS;

const def = mode => M.normalizeDefinition({
    title: '사이언스큐브 시험', description: '센서로 재요', published: true, layout: 'single',
    columns: [{ name: M.SENSORS[mode].fields[0][1], unit: M.SENSORS[mode].fields[0][2] }, { name: '조건', unit: '' }],
    xCol: 1, yCol: 0, fit: 'none', questions: [], stepTexts: {}, sensor: { mode, fields: [M.SENSORS[mode].fields[0][0]] }
});

async function newPage(browser, app, opts) {
    const ctx = await browser.newContext({ viewport: { width: opts.width || 375, height: 800 }, acceptDownloads: true });
    await ctx.route('**/*', async route => {
        const u = new URL(route.request().url());
        if (u.hostname === 'script.google.com') {
            const req = route.request();
            const body = req.method() === 'POST' ? await app.post(req.postData() || '{}') : await app.get(Object.fromEntries(u.searchParams));
            return route.fulfill({ contentType: 'application/json', body: JSON.stringify(body), headers: { 'access-control-allow-origin': '*' } });
        }
        if (u.hostname === 'cdn.jsdelivr.net' && /chart/i.test(u.pathname)) return route.fulfill({ contentType: 'application/javascript', body: FAKE_CHART });
        if (u.origin !== ORIGIN) return route.abort();
        const file = path.join(ROOT, decodeURIComponent(u.pathname));
        if (!file.startsWith(ROOT) || !fs.existsSync(file)) return route.fulfill({ status: 404, body: '' });
        return route.fulfill({ contentType: TYPES[path.extname(file)] || 'application/octet-stream', body: fs.readFileSync(file) });
    });
    await ctx.addInitScript(() => { window.LAB_STORE_FAKE_URL = 'https://script.google.com/macros/s/FAKE_LAB_STORE/exec'; });
    await ctx.addInitScript(fakeScienceCube, opts.fake || {});
    if (opts.def) await ctx.addInitScript(d => { try { localStorage.setItem('customLabDef:v1:sc01', d); } catch (e) { /* */ } }, JSON.stringify(opts.def));
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('dialog', d => d.accept());
    return { page, errors };
}
const noSideScroll = page => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
const smallButtons = page => page.evaluate(() => Array.from(document.querySelectorAll('button, .cs-btn, select, label.btn'))
    .filter(b => b.offsetParent !== null && !b.closest('table') && !b.closest('td'))
    .filter(b => b.getBoundingClientRect().height < 43.5).map(b => (b.id || b.textContent.trim()).slice(0, 30)));
const wait = ms => new Promise(r => setTimeout(r, ms));

test('선생님이 만든 실험: 사이언스큐브 전압 센서 연결 → 값·그래프 → 기록 → 표에 넣기', { skip: !chromium && 'playwright 없음', timeout: 90000 }, async () => {
    const browser = await chromium.launch();
    try {
        const { page, errors } = await newPage(browser, loadLabStore(), { def: def('sc-volt'), fake: { model: 'WL101V', value: 1.234 } });
        await page.goto(ORIGIN + '/projects/custom-lab.html?id=sc01');
        await page.waitForSelector('#sensorCard:not([hidden])');
        assert.match(await page.textContent('#sensorName'), /사이언스큐브 전압 센서/);
        assert.match(await page.textContent('#sensorStatus'), /SC 로 시작하는 이름/);
        await page.click('#btnSensorConnect');
        await page.waitForFunction(() => /1\.234/.test(document.getElementById('sensorReadouts').textContent), null, { timeout: 10000 });
        const opts = await page.evaluate(() => window.__sc.requestOpts);
        assert.deepEqual(opts.filters, [{ namePrefix: 'SC' }, { namePrefix: 'sc' }]);
        assert.deepEqual(opts.optionalServices, ['49535343-fe7d-4ae5-8fa9-9fafd205e455']);
        const cmds = await page.evaluate(() => window.__sc.commands);
        assert.equal(cmds[0], 'N', '먼저 모델을 묻는다');
        assert.ok(cmds.includes('S'), '그다음 값을 묻는다');
        assert.match(await page.textContent('#sensorReadouts'), /전압[\s\S]*V/);
        assert.equal(await page.isVisible('#btnSensorDisconnect'), true);
        // 측정 주기: 1초마다(기본) → 0.1초마다로 바꾸면 값을 더 자주 묻는다
        assert.deepEqual(await page.$$eval('#selRate option', os => os.map(o => o.value)), ['1000', '500', '200', '100', '20', '10']);
        assert.equal(await page.isDisabled('#selRate'), false);
        const before = await page.evaluate(() => window.__sc.commands.filter(c => c === 'S').length);
        await wait(1000);
        const slow = await page.evaluate(() => window.__sc.commands.filter(c => c === 'S').length) - before;
        await page.selectOption('#selRate', '100');
        const mid = await page.evaluate(() => window.__sc.commands.filter(c => c === 'S').length);
        await wait(1000);
        const fast = await page.evaluate(() => window.__sc.commands.filter(c => c === 'S').length) - mid;
        assert.ok(slow <= 2 && fast >= 6, '1초에 묻는 횟수: 1초마다 ' + slow + '번, 0.1초마다 ' + fast + '번');
        // 1초에 100번: 보내기가 끝나면 바로 다음을 묻고, 상태 글에 실제 빠르기
        await page.selectOption('#selRate', '10');
        const m2 = await page.evaluate(() => window.__sc.commands.filter(c => c === 'S').length);
        await wait(1000);
        const fastest = await page.evaluate(() => window.__sc.commands.filter(c => c === 'S').length) - m2;
        assert.ok(fastest >= 50, '1초에 100번으로 고르면 1초에 ' + fastest + '번 물음');
        await page.waitForFunction(() => /실제 1초에 약 \d+번/.test(document.getElementById('sensorStatus').textContent), null, { timeout: 5000 });
        await page.selectOption('#selRate', '1000');
        // 기록 → 값이 바뀌면 따라감 → 표에 넣기
        await page.click('#btnRec');
        await page.evaluate(() => { window.__sc.value = 2.5; });
        await page.waitForFunction(() => /2\.500/.test(document.getElementById('sensorReadouts').textContent), null, { timeout: 5000 });
        await page.click('#btnRec');
        await page.click('#btnToTable');
        assert.equal(await page.inputValue('#dataTable input[data-r="0"][data-c="0"]'), '2.500');
        assert.ok(await noSideScroll(page), '가로 스크롤');
        assert.deepEqual(await smallButtons(page), []);
        if (SHOTS) await page.screenshot({ path: path.join(SHOTS, 'sciencecube-1-volt.png'), fullPage: true });
        // 연결 해제
        await page.click('#btnSensorDisconnect');
        assert.match(await page.textContent('#sensorStatus'), /연결 해제됨/);
        assert.deepEqual(errors, []);
    } finally { await browser.close(); }
});

test('다른 종류의 사이언스큐브 센서를 연결하면 알려 주고 끊음', { skip: !chromium && 'playwright 없음', timeout: 60000 }, async () => {
    const browser = await chromium.launch();
    try {
        const { page, errors } = await newPage(browser, loadLabStore(), { def: def('sc-volt'), fake: { model: 'WL100T', value: 24 } });
        await page.goto(ORIGIN + '/projects/custom-lab.html?id=sc01');
        await page.waitForSelector('#sensorCard:not([hidden])');
        await page.click('#btnSensorConnect');
        await page.waitForFunction(() => /온도 센서\(WL100T\)/.test(document.getElementById('sensorStatus').textContent), null, { timeout: 10000 });
        assert.match(await page.textContent('#sensorStatus'), /전압 센서\(WL101V\)/);
        assert.equal(await page.isVisible('#btnSensorConnect'), true, '다시 연결할 수 있게');
        assert.equal(await page.evaluate(() => window.__sc.commands.includes('S')), false, '값은 묻지 않음');
        assert.deepEqual(errors, []);
    } finally { await browser.close(); }
});

test('거리 센서: 값이 카탈로그 범위를 크게 벗어나면 ⚠, 모델 답이 없으면 고른 센서로 봄', { skip: !chromium && 'playwright 없음', timeout: 60000 }, async () => {
    const browser = await chromium.launch();
    try {
        const { page, errors } = await newPage(browser, loadLabStore(), { def: def('sc-distance'), fake: { model: 'WL106M', value: 85, noModel: true } });
        await page.goto(ORIGIN + '/projects/custom-lab.html?id=sc01');
        await page.waitForSelector('#sensorCard:not([hidden])');
        await page.click('#btnSensorConnect');
        await page.waitForFunction(() => /85\.000/.test(document.getElementById('sensorReadouts').textContent), null, { timeout: 10000 });
        assert.match(await page.textContent('#sensorStatus'), /범위\(0\.15~6\.5 m\)를 벗어났어요/);
        await page.evaluate(() => { window.__sc.value = 0.85; });
        await page.waitForFunction(() => /0\.850/.test(document.getElementById('sensorReadouts').textContent), null, { timeout: 5000 });
        assert.doesNotMatch(await page.textContent('#sensorStatus'), /벗어났어요/);
        assert.deepEqual(errors, []);
    } finally { await browser.close(); }
});

test('열평형 실험: 사이언스큐브 온도 센서 두 대(A·B) 연결', { skip: !chromium && 'playwright 없음', timeout: 90000 }, async () => {
    const browser = await chromium.launch();
    try {
        const { page, errors } = await newPage(browser, loadLabStore(), { width: 1280, fake: { model: 'WL100T', value: 61.5, auto: true } });
        await page.goto(ORIGIN + '/projects/thermal-equilibrium.html');
        await page.waitForFunction(() => Array.from(document.querySelectorAll('#selSensorA option')).some(o => /사이언스큐브 온도 센서/.test(o.textContent)), null, { timeout: 15000 });
        // 센서 카드가 있는 단계로
        await page.evaluate(() => { const o = Array.from(document.querySelectorAll('#selSensorA option')).find(x => /사이언스큐브/.test(x.textContent)); document.getElementById('selSensorA').value = o.value; document.getElementById('selSensorB').value = o.value; });
        await page.evaluate(() => document.getElementById('btnConnA').click());
        await page.waitForFunction(() => /61\.50/.test(document.getElementById('tempA').textContent), null, { timeout: 10000 });
        assert.match(await page.textContent('#statusA'), /연결됨: 사이언스큐브 WL100T \(온도 \(°C\)\)/);
        await page.evaluate(() => { window.__sc.value = 21.25; });
        await page.evaluate(() => document.getElementById('btnConnB').click());
        await page.waitForFunction(() => /21\.25/.test(document.getElementById('tempB').textContent), null, { timeout: 10000 });
        assert.equal(await page.evaluate(() => window.__sc.connects), 2);
        // 해제하면 끊김 경고 없이 '연결 해제됨'
        await page.evaluate(() => document.getElementById('btnDiscA').click());
        assert.match(await page.textContent('#statusA'), /연결 해제됨/);
        await wait(300);
        assert.match(await page.textContent('#statusA'), /연결 해제됨/);
        assert.deepEqual(errors, []);
    } finally { await browser.close(); }
});
