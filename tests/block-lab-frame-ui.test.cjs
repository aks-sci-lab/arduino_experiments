// 블록 실험의 뼈대는 실험 틀(LabKit.frame)이 그린다 (js/lab-shell.js → js/kit/frame.js)
// 머리 한 줄 · 이전/다음 단추 줄 한 곳 · 넓은 가로 화면 두 칸 · 이론 작은 탭 · 메뉴를 줄인 설계도 · 한 화면 설계도 · 예전에 내보낸 HTML
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), http = require('node:http');
const pickVars = require('./vars-pick.cjs');
let chromium = null; try { ({ chromium } = require('playwright')); } catch (e) { /* 없으면 건너뜀 */ }
const REPO = path.join(__dirname, '..');
const SPEC = JSON.parse(fs.readFileSync(path.join(REPO, 'data/experiments/vrocket-blocks.json'), 'utf8'));

// 저장소 파일을 그대로 내주는 작은 서버. extra = { '/주소': 내용(글) 또는 () => 내용 }
async function serve(extra) {
    const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json' };
    const srv = http.createServer((req, res) => {
        const u = decodeURIComponent(new URL(req.url, 'http://x').pathname);
        if (extra && extra[u] != null) {
            res.writeHead(200, { 'Content-Type': (types[path.extname(u)] || 'text/html') + '; charset=utf-8' });
            return res.end(typeof extra[u] === 'function' ? extra[u]() : extra[u]);
        }
        fs.readFile(path.join(REPO, u), (e, d) => {
            if (e) { res.writeHead(404); return res.end(); }
            res.writeHead(200, { 'Content-Type': (types[path.extname(u)] || 'text/plain') + '; charset=utf-8' });
            res.end(d);
        });
    });
    await new Promise(r => srv.listen(0, r));
    return { srv, ROOT: 'http://127.0.0.1:' + srv.address().port + '/' };
}
async function openPage(browser, url, viewport, errors) {
    const ctx = await browser.newContext({ viewport });
    await ctx.route('**/js/pendulum-config.js', r => r.fulfill({ contentType: 'text/javascript', body: 'window.PENDULUM_CONFIG={};' }));
    await ctx.route(/gstatic|accounts\.google|cdn\.jsdelivr|cdnjs/, r => r.abort());
    const pg = await ctx.newPage();
    pg.on('pageerror', e => errors.push(e.message));
    pg.on('console', m => { if (m.type() === 'error' && /실험 틀 약속/.test(m.text())) errors.push(m.text()); });
    await pg.goto(url);
    await pg.waitForSelector('.kit-head h1');
    return pg;
}
const hOver = pg => pg.evaluate(() => document.documentElement.scrollWidth - innerWidth);
// 변인 카드('골라야 다음')를 채워야 5. 데이터부터 열림
async function fillVars(pg) {
    await pg.waitForSelector('.rai-inline.rai-vc', { state: 'attached' });
    assert.equal(await pickVars(pg), true, '변인 카드가 나타나야 함');
}

test('블록 실험 뼈대: 머리 한 줄 · 단추 줄 한 곳 · 이론 작은 탭 (375px), 결과 단계 두 칸 (노트북)', { skip: !chromium && 'playwright 없음', timeout: 120000 }, async () => {
    const { srv, ROOT } = await serve();
    const browser = await chromium.launch();
    const errors = [];
    try {
        const pg = await openPage(browser, ROOT + 'projects/block-lab.html?exp=vrocket-blocks&flow=report', { width: 375, height: 800 }, errors);
        // 틀이 약속을 어긴 곳 없이 그림. 예전 뼈대(.ls-head · .ls-panels)는 없음
        assert.deepEqual(await pg.evaluate(() => window.LabShellCurrent.lab.problems), []);
        assert.equal(await pg.$('.ls-head, .ls-panels'), null);
        assert.match(await pg.textContent('.kit-head h1'), /발포 비타민 로켓/);
        // 머리(맨 위 ~ 단계 내용 앞)는 화면 계약의 64px 안
        const headH = await pg.evaluate(() => Math.round(document.querySelector('nav.steps').getBoundingClientRect().top));
        assert.ok(headH <= 64, '머리 높이 ' + headH + 'px');
        assert.equal(await pg.$$eval('nav.steps button[data-step]', a => a.length), 7);
        // 설계도의 한 줄 소개 · 꼬리표는 첫 단계 맨 위 블록으로
        assert.match(await pg.textContent('[data-step="purpose"] [data-key="ls-summary"]'), /고등학교.*필름통/s);
        // 이전 · 다음 단추 줄은 보이는 것이 늘 하나, 화면 아래에 붙음
        const rows = () => pg.$$eval('.step-next', a => a.filter(e => e.offsetParent).map(e => ({ n: e.querySelectorAll('button').length, sticky: getComputedStyle(e).position, text: e.textContent })));
        let r = await rows();
        assert.equal(r.length, 1);
        assert.equal(r[0].sticky, 'sticky');
        assert.match(r[0].text, /다음: 2\. 이론/);
        await pg.click('.step-next [data-go="theory"]');
        r = await rows();
        assert.equal(r.length, 1);
        assert.match(r[0].text, /이전: 1\. 목적.*다음: 3\. 준비물/s);
        // 이론 카드 두 장은 작은 탭으로 나눠 봄 (한 번에 한 장)
        const tabs = await pg.$$eval('[data-step="theory"] nav.subtabs button', a => a.map(b => b.textContent.trim()));
        assert.deepEqual(tabs, ['기체가 생겨요', '높이 구하기']);
        const shown = () => pg.$$eval('[data-step="theory"] .card h2', a => a.filter(e => e.offsetParent).map(e => e.textContent.trim()));
        assert.deepEqual(await shown(), ['2-1. 발포 비타민 속 반응']);
        await pg.click('[data-step="theory"] nav.subtabs button:nth-child(2)');
        assert.deepEqual(await shown(), ['2-2. 뜬 시간으로 높이 구하기']);
        // 블록마다 틀의 블록 표시(종류 · 이름표)와 설계도의 블록 번호 · 종류가 함께 붙음
        const marks = await pg.$$eval('[data-step="data"] > .ls-block, [data-step="data"] .lab-split .ls-block', a => a.map(e => [e.dataset.blockType, e.dataset.block, e.dataset.key].join(' ')));
        assert.deepEqual(marks, ['stopwatch tool vr-sw', 'tableInput tool vr-ti', 'runs runs vr-runs', ' text ls-share']);
        assert.equal(await hOver(pg), 0, '375px 가로 스크롤');
        await pg.context().close();

        // 노트북: 결과 단계는 왼쪽에 판정 · 오른쪽에 그래프
        const lap = await openPage(browser, ROOT + 'projects/block-lab.html?exp=vrocket-blocks&flow=report', { width: 1366, height: 768 }, errors);
        await fillVars(lap);
        await lap.click('nav.steps button[data-step="result"]');
        await lap.waitForSelector('[data-step="result"] .lab-split', { state: 'visible' });
        const where = await lap.evaluate(() => {
            const side = document.querySelector('[data-step="result"] .lab-side'), main = document.querySelector('[data-step="result"] .lab-main');
            const g = side.querySelector('[data-key="vr-chart"]'), s = main.querySelector('[data-key="vr-stats"]');
            const cv = g && g.querySelector('.kit-graph canvas');
            return { graph: !!g, stats: !!s, left: s && Math.round(s.getBoundingClientRect().right), right: g && Math.round(g.getBoundingClientRect().left), h: cv && Math.round(cv.getBoundingClientRect().height) };
        });
        assert.ok(where.graph && where.stats, '그래프는 오른쪽 칸, 판정은 왼쪽 칸');
        assert.ok(where.left <= where.right, '두 칸이 나란히: ' + JSON.stringify(where));
        assert.ok(where.h >= 240, '그래프 높이 ' + where.h + 'px');
        assert.equal(await hOver(lap), 0, '노트북 가로 스크롤');
        assert.deepEqual(errors, []);
    } finally {
        await browser.close();
        srv.close();
    }
});

test('블록 실험 뼈대: 메뉴를 줄이거나 이름을 바꾼 설계도 · 메뉴가 하나뿐인 설계도', { skip: !chromium && 'playwright 없음', timeout: 120000 }, async () => {
    // 메뉴 넷만 켜고, 키가 약속과 다른 메뉴(한글 · 빈칸)와 블록 번호(대문자 · 겹침)를 섞음
    const some = JSON.parse(JSON.stringify(SPEC));
    some.id = 'some-menus';
    some.menus.forEach(m => { m.enabled = ['purpose', 'data', 'result'].indexOf(m.key) >= 0; });
    some.menus.push({ key: '우리 반 정리!', no: '끝', label: '우리 반 정리', enabled: true, blocks: [
        { k: 'VR Note_1', type: 'list', heading: '정리할 것', items: ['한 줄 정리'] },
        { k: 'vr-sw', type: 'list', heading: '번호가 겹친 블록', items: ['겹쳐도 그려져요'] }
    ] });
    const one = JSON.parse(JSON.stringify(SPEC));
    one.id = 'one-menu'; one.layout = 'dash';
    one.menus = [{ key: 'data', no: '1', label: '측정', enabled: true, blocks: SPEC.menus.find(m => m.key === 'data').blocks.concat(SPEC.menus.find(m => m.key === 'result').blocks.filter(b => b.type === 'chart')) }];
    const { srv, ROOT } = await serve({ '/data/experiments/some-menus.json': JSON.stringify(some), '/data/experiments/one-menu.json': JSON.stringify(one) });
    const browser = await chromium.launch();
    const errors = [];
    try {
        const pg = await openPage(browser, ROOT + 'projects/block-lab.html?exp=some-menus', { width: 375, height: 800 }, errors);
        assert.deepEqual(await pg.evaluate(() => window.LabShellCurrent.lab.problems), []);
        assert.deepEqual(await pg.$$eval('nav.steps button[data-step]', a => a.map(b => b.dataset.step + '=' + b.querySelector('b').textContent + ' ' + b.querySelector('span').textContent)),
            ['purpose=1 목적', 'data=5 데이터', 'result=6 결과', 'step4=끝 우리 반 정리']);
        assert.equal(await pg.$('.flow-pick'), null, '일곱 단계가 아니면 진행 방법 고르기 없음');
        await pg.click('nav.steps button[data-step="step4"]');
        assert.deepEqual(await pg.$$eval('[data-step="step4"] .ls-block', a => a.map(e => e.dataset.key)), ['vr-note-1', 'vr-sw-2']);
        assert.match(await pg.textContent('[data-step="step4"] .step-next'), /이전: 6\. 결과/);
        assert.equal(await pg.$('[data-step="step4"] .step-next button:not(.secondary)'), null, '마지막 단계에는 다음 단추 없음');
        assert.equal(await hOver(pg), 0);
        await pg.context().close();

        // 한 화면: 단계 탭 · 이전/다음 단추 없이 그 화면만. 넓은 가로 화면에서는 측정 왼쪽 · 그래프 오른쪽
        const dash = await openPage(browser, ROOT + 'projects/block-lab.html?exp=one-menu', { width: 1366, height: 768 }, errors);
        assert.deepEqual(await dash.evaluate(() => window.LabShellCurrent.lab.problems), []);
        assert.equal(await dash.$('nav.steps'), null);
        assert.equal(await dash.$('.step-next'), null);
        assert.equal(await dash.isVisible('[data-ti-save]'), true);
        assert.equal(await dash.$$eval('[data-step="data"] .lab-side [data-key="vr-chart"]', a => a.length), 1);
        assert.equal(await dash.evaluate(() => window.app.classLab.getStage()), 'data');
        await dash.fill('[data-block-type="tableInput"] [data-val="t_launch"]', '12.5');
        await dash.click('[data-ti-save]');
        await dash.waitForFunction(() => document.querySelectorAll('.kit-run').length === 1);
        assert.deepEqual(errors, []);
    } finally {
        await browser.close();
        srv.close();
    }
});

test('블록 실험 뼈대: 내보낸 HTML — 새로 내보낸 것, 그리고 틀 파일 없이 예전에 내보낸 것도 열림', { skip: !chromium && 'playwright 없음', timeout: 120000 }, async () => {
    const LabShell = require('../js/lab-shell.js');
    let ROOT = '';
    const fresh = () => LabShell.exportHtml(SPEC, { assetBase: ROOT });
    // 예전에 내보낸 파일: 틀 파일 두 줄이 없음 (그 파일은 선생님 주소에 그대로 남아 있고, js/lab-shell.js 만 새것을 받음)
    const old = () => fresh().split('\n').filter(l => !/js\/kit\/(frame|blocks)\.js/.test(l)).join('\n');
    const s = await serve({ '/exported/new.html': fresh, '/exported/old.html': old });
    ROOT = s.ROOT;
    const browser = await chromium.launch();
    const errors = [];
    try {
        assert.match(fresh(), /js\/kit\/frame\.js"><\/script>\n<script src="[^"]*js\/kit\/blocks\.js/);
        assert.doesNotMatch(old(), /kit\/frame\.js/);
        for (const name of ['new', 'old']) {
            const pg = await openPage(browser, ROOT + 'exported/' + name + '.html', { width: 375, height: 800 }, errors);
            await pg.waitForSelector('nav.steps button[data-step]');
            assert.deepEqual(await pg.evaluate(() => window.LabKit.frame({ root: '#lab-shell-root' }).problems), [], name);
            assert.match(await pg.textContent('.kit-head h1'), /발포 비타민 로켓/);
            assert.equal(await pg.$$eval('.step-next', a => a.filter(e => e.offsetParent).length), 1, name);
            await fillVars(pg);
            await pg.click('nav.steps button[data-step="data"], nav.steps button[data-step="perform"]');
            await pg.fill('[data-block-type="tableInput"] [data-val="t_launch"]', '9.5');
            await pg.click('[data-ti-save]');
            await pg.waitForFunction(() => document.querySelectorAll('.kit-run').length === 1);
            assert.equal(await hOver(pg), 0, name);
            await pg.context().close();
        }
        assert.deepEqual(errors, []);
    } finally {
        await browser.close();
        s.srv.close();
    }
});
