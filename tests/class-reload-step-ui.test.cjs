// 수업 중에 새로 고치거나 늦게 들어온 학생 화면이 수업 단계에 서는지 (2026-12-23 선생님 '새로 고치면 1단계로 돌아가는 문제') — Playwright, 가짜 저장소
//  보고서 실험 9개 × 진행 방법 두 가지(7단계 · 가설연역) × 이 브라우저가 처음 여는 방법 두 가지:
//  ① 늦게 들어온 새 기기 → 수업의 지금 단계  ② 하던 단계에서 새로 고침 → 그 단계  ③ 앞 단계를 다시 보다가 새로 고침 → 보던 단계
//  ④ 꺼 둔 사이 선생님이 단계를 엶 → 새로 열린 단계  ⑤ 모두 열린 수업: 설명 장이 없으면 첫 단계 그대로, 있으면 그 단계  ⑥ 주소 #step-N 은 그대로
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), http = require('node:http');
const CC = require('../js/class-cloud.js');
const { loadLabStore, labServer, configJs } = require('./fake-lab-store.cjs');
let chromium = null; try { ({ chromium } = require('playwright')); } catch (e) { /* 없으면 건너뜀 */ }
const REPO = path.join(__dirname, '..');
const CHART_STUB = 'window.Chart = class Chart { constructor(c, cfg) { this.data = (cfg && cfg.data) || { datasets: [] }; this.options = {}; } update() {} destroy() {} resize() {} };';
const QR = 'window.qrcode=function(){return{addData(){},make(){},createSvgTag(){return "<svg data-fake=1 viewBox=\\"0 0 10 10\\"></svg>"}}};';
const EXPS = ['vrocket', 'qdot', 'planck', 'pendulum', 'thermal', 'idealgas', 'malus', 'eminduction', 'freefall'];
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };

test('새로 고침 · 늦게 들어옴: 학생 화면이 수업 단계에 섬', { skip: !chromium && 'playwright 없음', timeout: 600000 }, async t => {
    const app = loadLabStore(), api = labServer(app);
    const stat = http.createServer((req, res) => {
        fs.readFile(path.join(REPO, decodeURIComponent(new URL(req.url, 'http://x').pathname)), (e, d) => {
            if (e) { res.writeHead(404); return res.end(); }
            res.writeHead(200, { 'Content-Type': (TYPES[path.extname(new URL(req.url, 'http://x').pathname)] || 'text/plain') + '; charset=utf-8' }); res.end(d);
        });
    });
    await new Promise(r => api.listen(0, r)); await new Promise(r => stat.listen(0, r));
    const API = 'http://127.0.0.1:' + api.address().port + '/exec', ROOT = 'http://127.0.0.1:' + stat.address().port + '/';
    const browser = await chromium.launch();
    const errors = [];
    const device = async pref => {   // pref: 이 브라우저에서 예전에 고른 진행 방법 (없으면 페이지가 정한 방법)
        const c = await browser.newContext({ viewport: { width: 900, height: 1100 } });
        await c.route('**/js/pendulum-config.js', r => r.fulfill({ contentType: 'text/javascript', body: configJs(API, {}) }));
        await c.route(/cdn\.jsdelivr|cdnjs/, r => { const u = r.request().url(); r.fulfill({ contentType: 'text/javascript', body: /qrcode/.test(u) ? QR : /chart/i.test(u) ? CHART_STUB : '' }); });
        await c.route(/gstatic/, r => r.abort());
        if (pref) await c.addInitScript(p => { try { localStorage.setItem('lab-flow', p); } catch (e) { /* 무시 */ } }, pref);
        const pg = await c.newPage();
        pg.on('pageerror', e => errors.push(e.message)); pg.on('dialog', d => d.accept());
        return pg;
    };
    const ready = pg => pg.waitForSelector('#cs-cpick:not([hidden]), .cs-chip:visible, #cs-cjoined:visible');   // 수업 정보가 온 뒤 (자리를 고른 기기는 참여 줄)
    // 조·번호를 고르기 전에는 고르는 화면만 보임(2026-12-24) → 단계 단추를 누르려면 먼저 자리를 고름
    const join = async pg => { await pg.selectOption('#cs-cjo', '1'); await pg.click('#cs-cjoin'); await pg.waitForSelector('.cs-chip:visible, #cs-cjoined:visible'); };
    const at = pg => pg.evaluate(() => { const b = document.querySelector('nav.steps button[aria-selected="true"]'); return b ? b.dataset.step : ''; });
    const make = async (exp, flow, stage) => {
        const c = await app.post({ action: 'createClass', ban: 1, nStudents: 2, groupSize: 2, exp, flow, stage });
        assert.equal(c.ok, true, c.error);
        return Object.assign(c, { doc: app.db.docs.get('labClasses/' + c.space), url: ROOT + 'projects/' + CC.expInfo(exp).page.replace(/^projects\//, '') + '?c=' + c.classCode + '&s=' + c.space });
    };
    try {
        for (const exp of EXPS) for (const flow of ['report', 'hd']) await t.test(exp + ' · ' + (flow === 'hd' ? '가설연역' : '7단계') + ' 수업', async () => {
            const keys = CC.gateSteps(exp, flow);
            // 변인 카드('골라야 다음')와 겹치지 않게 카드가 있는 단계까지만 엶 (카드 뒤 단계로 옮길 때 카드로 보내는 것은 켜 있던 화면도 같음)
            const n = keys.indexOf(flow === 'hd' ? 'design' : 'materials') + 1;
            for (const pref of [null, flow === 'hd' ? 'report' : 'hd']) {
                const c = await make(exp, flow, n - 1), pg = await device(pref), say = (pref || '페이지가 정한 방법') + ' → ';
                await pg.goto(c.url); await ready(pg);
                assert.equal(await at(pg), keys[n - 2], say + '늦게 들어온 새 기기 = 수업의 지금 단계');
                await pg.reload(); await ready(pg);
                assert.equal(await at(pg), keys[n - 2], say + '새로 고쳐도 하던 단계');
                await join(pg);
                await pg.click('nav.steps button[data-step="' + keys[0] + '"]');
                await pg.reload(); await ready(pg);
                assert.equal(await at(pg), keys[0], say + '앞 단계를 다시 보던 학생은 새로 고쳐도 그 자리');
                await pg.goto('about:blank'); c.doc.stage = n;   // 꺼 둔 사이 선생님이 단계를 엶
                await pg.goto(c.url); await ready(pg);
                assert.equal(await at(pg), keys[n - 1], say + '꺼 둔 사이 열린 단계로');
                await pg.context().close();
            }
        });
        await t.test('모두 열린 수업 · 주소 #step-N', async () => {
            const all = await make('vrocket', 'report', 99);
            let pg = await device();
            await pg.goto(all.url); await ready(pg);
            assert.equal(await at(pg), 'purpose', '모두 열림 · 설명 장 없음: 결론으로 보내지 않음');
            await pg.context().close();
            all.doc.lesson = { on: true, stage: 'procedure', i: 0, key: '', reveal: false, mode: 'phone' };
            pg = await device();
            await pg.goto(all.url); await ready(pg);
            assert.equal(await at(pg), 'procedure', '모두 열림 · 설명 중: 그 단계로');
            await pg.context().close();
            const c = await make('vrocket', 'report', 4);
            pg = await device();
            await pg.goto(c.url + '#step-2'); await ready(pg);
            assert.equal(await at(pg), 'theory', '주소에 단계를 적으면 수업 방법의 그 단계');
            await pg.context().close();
        });
        assert.deepEqual(errors, []);
    } finally { await browser.close(); api.close(); stat.close(); }
});
