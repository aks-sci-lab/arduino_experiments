// 학생 노트북이 전자칠판을 따라가는지 (2026-12-24 실제 화면 점검) — Playwright, 가짜 저장소
//  ① 변인 카드를 안 채운 조도 선생님이 5 데이터를 열면 따라감 + 한 줄 알림 → 팝업에서 채우면 사라짐, 새로 고쳐도 그 단계
//  ② 설명 장이 말하는 자리: 작은 탭을 열고 첫 화면에 보이게, 답 칸은 위에 붙어 함께 보임. 그 뒤 학생이 옮긴 탭은 그대로 둠
//  ③ 발표용(옆 학생 화면): 학생과 같은 QR 카드 모양
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), http = require('node:http');
const CC = require('../js/class-cloud.js');
const { loadLabStore, labServer, configJs } = require('./fake-lab-store.cjs');
let chromium = null; try { ({ chromium } = require('playwright')); } catch (e) { /* 없으면 건너뜀 */ }
const REPO = path.join(__dirname, '..');
const QR = 'window.qrcode=function(){return{addData(){},make(){},createSvgTag(){return "<svg viewBox=\\"0 0 10 10\\"></svg>"}}};';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };

test('학생 노트북이 전자칠판을 따라감: 안 채운 변인 카드 · 말하는 자리 · 옆 학생 화면', { skip: !chromium && 'playwright 없음', timeout: 180000 }, async t => {
    const app = loadLabStore(), api = labServer(app);
    const stat = http.createServer((req, res) => {
        const p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
        fs.readFile(path.join(REPO, p), (e, d) => { if (e) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'Content-Type': (TYPES[path.extname(p)] || 'text/plain') + '; charset=utf-8' }); res.end(d); });
    });
    await new Promise(r => api.listen(0, r)); await new Promise(r => stat.listen(0, r));
    const API = 'http://127.0.0.1:' + api.address().port + '/exec', ROOT = 'http://127.0.0.1:' + stat.address().port + '/';
    const browser = await chromium.launch(), errors = [];
    const open = async () => {
        const c = await browser.newContext({ viewport: { width: 1366, height: 768 } });
        await c.route('**/js/pendulum-config.js', r => r.fulfill({ contentType: 'text/javascript', body: configJs(API, { pollSeconds: 1 }) }));
        await c.route(/cdn\.jsdelivr|cdnjs/, r => r.fulfill({ contentType: 'text/javascript', body: /qrcode/.test(r.request().url()) ? QR : '' }));
        await c.route(/gstatic/, r => r.abort());
        const pg = await c.newPage(); pg.on('pageerror', e => errors.push(e.message)); return pg;
    };
    const make = async (exp, stage) => {
        const c = await app.post({ action: 'createClass', ban: 1, nStudents: 2, groupSize: 2, exp, stage });
        assert.equal(c.ok, true, c.error);
        return Object.assign(c, { doc: app.db.docs.get('labClasses/' + c.space), url: ROOT + 'projects/' + CC.expInfo(exp).page.replace(/^projects\//, '') + '?c=' + c.classCode + '&s=' + c.space });
    };
    const join = async (pg, c) => { await pg.goto(c.url); await pg.waitForSelector('#cs-cpick:not([hidden])'); await pg.selectOption('#cs-cjo', '1'); await pg.selectOption('#cs-cnum', '1'); await pg.click('#cs-cjoin'); await pg.waitForSelector('#cs-cjoined:not([hidden])', { state: 'attached' }); };
    const at = pg => pg.evaluate(() => document.querySelector('nav.steps button[aria-selected="true"]').dataset.step);
    const until = (pg, fn, arg, why) => pg.waitForFunction(fn, arg, { timeout: 25000 }).catch(() => assert.fail(why));
    const onStep = k => { const b = document.querySelector('nav.steps button[aria-selected="true"]'); return !!b && b.dataset.step === k; };
    // 자리의 윗부분이 붙어 있는 것들 아래, 화면 안에 보이는지
    const placed = key => {
        const el = [...document.querySelectorAll('[data-lesson-at~="' + key + '"]')].filter(e => e.getClientRects().length).pop(); if (!el) return false;
        const r = el.getBoundingClientRect(), cover = Math.max(...[...document.querySelectorAll('.cs-look-band, .cs-resp, nav.steps')].filter(e => e.getClientRects().length).map(e => e.getBoundingClientRect().bottom));
        return r.top >= cover - 1 && r.top < innerHeight - 100;
    };
    try {
        for (const exp of ['planck', 'thermal']) await t.test('① 변인 카드를 안 채운 조도 따라감: ' + exp, async () => {
            const c = await make(exp, 4), pg = await open();
            await join(pg, c); await until(pg, onStep, 'procedure', '4. 과정');
            // 선생님이 열기 전에는 스스로 못 감 (예전 그대로)
            assert.equal(await pg.locator('.rai-led:not([hidden])').count(), 0);
            c.doc.stage = 5;
            await until(pg, onStep, 'data', '5. 데이터로 따라감');
            assert.match(await pg.textContent('.rai-led:not([hidden])'), /변인 카드를 아직 안 채웠어요/);
            await pg.reload(); await pg.waitForSelector('#cs-cjoined:not([hidden])', { state: 'attached' });
            await until(pg, onStep, 'data', '새로 고쳐도 5. 데이터');
            await pg.click('.rai-led button');
            const pop = pg.locator('.rai-led-pop');
            await pop.locator('label:has([data-vc="change"])').first().click();
            await pop.locator('[data-vc="val1"]').fill('10'); await pop.locator('[data-vc="val2"]').fill('20');
            await pop.locator('label:has([data-vc="predict"])').first().click();
            await pg.click('button:has-text("다 했어요")');
            await until(pg, () => !document.querySelector('.rai-led:not([hidden])') && !!document.querySelector('.step-panel[data-step="procedure"] .rai-vc'), null, '알림이 사라지고 카드는 4. 과정으로 돌아감');
            assert.equal(await at(pg), 'data', '보던 단계 그대로');
            await pg.context().close();
        });
        await t.test('② 말하는 자리: 작은 탭 · 첫 화면 · 답 칸과 함께', async () => {
            const c = await make('malus', 6), pg = await open();
            await join(pg, c); await until(pg, onStep, 'result', '6. 결과');
            const q = { text: '가장 잘 맞는 모델은?', type: 'pick', choices: ['직선', 'cos'] };
            c.doc.lesson = { on: true, stage: 'result', i: 0, key: 'my-ml-model', reveal: false, mode: 'phone', at: 1, q };
            await until(pg, placed, 'my-ml-model', '② 모델 비교 탭이 첫 화면에');
            assert.equal(await pg.textContent('.step-panel[data-step="result"] nav.subtabs [aria-selected="true"]'), '② 모델 비교');
            const box = await pg.locator('.cs-resp').boundingBox(); assert.ok(box.y >= 0 && box.y + box.height < 400, '답 칸도 함께 보임');
            await pg.click('.step-panel[data-step="result"] nav.subtabs button:has-text("① 점검")');
            c.doc.lesson = Object.assign({}, c.doc.lesson, { at: 2 }); await pg.waitForTimeout(2500);
            assert.equal(await pg.textContent('.step-panel[data-step="result"] nav.subtabs [aria-selected="true"]'), '① 점검', '같은 장이면 학생이 옮긴 탭 그대로');
            c.doc.lesson = { on: true, stage: 'result', i: 3, key: 'ml-norm', reveal: false, mode: 'phone', at: 3 };
            await until(pg, placed, 'ml-norm', '③ 정규화 탭');
            await pg.context().close();
        });
        await t.test('③ 옆 학생 화면에도 QR 카드 모양', async () => {
            for (const exp of ['qdot', 'pendulum']) {
                const c = await make(exp, 5), pg = await open();
                await pg.goto(c.url + '&present=1'); await pg.click('nav.steps button[data-step="data"]');
                await until(pg, () => [...document.querySelectorAll('.cs-phonecard .cs-qr svg, .pd-qr svg')].some(e => e.getClientRects().length), null, exp + ' QR 자리');
                if (exp === 'pendulum') assert.equal(await pg.isVisible('#groupCard'), false, "'① 조 코드 만들기'는 수업 학생에게 안 보임");
                await pg.context().close();
            }
        });
        assert.deepEqual(errors, []);
    } finally { await browser.close(); api.close(); stat.close(); }
});
