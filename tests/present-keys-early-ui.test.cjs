// 🎬 발표 보기: 옆 학생 화면이 아직 다 열리지 않았어도 → ← 키로 설명 장이 넘어감
//  (2026-12-16 PR 304 자동 시험 '수업 자료 편집' 이 한 번 실패해서 찾음 — 학생 화면은 다 열리기(load) 전에도 제목으로 초점을 가져가는데,
//   교사 화면은 load 뒤에야 그 안에 키를 붙여서, 그 사이에 누른 키가 사라졌음. 느린 와이파이에서는 그 사이가 몇 초)
//  · 학생 화면의 그림 하나를 시험이 붙잡아 load 를 늦춤 → 그동안 → 한 번에 한 장, ← 로 되돌아옴
//  · 그림을 놓아 다 열린 뒤에도 → 한 번에 한 장(키가 두 번 붙어 두 장씩 넘어가지 않음)
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), http = require('node:http');
const { loadLabStore, labServer, configJs } = require('./fake-lab-store.cjs');
let chromium = null; try { ({ chromium } = require('playwright')); } catch (e) { /* 없으면 건너뜀 */ }
const REPO = path.join(__dirname, '..');
const QR = 'window.qrcode=function(){return{addData(){},make(){},createSvgTag(){return "<svg data-fake=1 viewBox=\\"0 0 10 10\\"><rect width=10 height=10 /></svg>"}}};';
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');

test('발표 보기: 옆 학생 화면이 다 열리기 전에도 키로 장을 넘김', { skip: !chromium && 'playwright 없음', timeout: 120000 }, async () => {
    const app = loadLabStore(), api = labServer(app);
    const stat = http.createServer((req, res) => {
        const p = path.join(REPO, decodeURIComponent(new URL(req.url, 'http://x').pathname));
        fs.readFile(p, (e, d) => { if (e) { res.writeHead(404); return res.end(); }
            res.writeHead(200, { 'Content-Type': ({ '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' }[path.extname(p)] || 'text/plain') + '; charset=utf-8' }); res.end(d); });
    });
    await new Promise(r => api.listen(0, r)); await new Promise(r => stat.listen(0, r));
    const API = 'http://127.0.0.1:' + api.address().port + '/exec', ROOT = 'http://127.0.0.1:' + stat.address().port + '/';
    const browser = await chromium.launch(), errors = [];
    let release = () => {};
    try {
        const c = await browser.newContext({ viewport: { width: 1280, height: 800 } });
        await c.route('**/js/pendulum-config.js', r => r.fulfill({ contentType: 'text/javascript', body: configJs(API, { pollSeconds: 3 }) }));
        await c.route(/cdn\.jsdelivr|cdnjs/, r => r.fulfill({ contentType: 'text/javascript', body: /qrcode/.test(r.request().url()) ? QR : '' }));
        await c.route(/gstatic/, r => r.abort());
        // 느린 와이파이 흉내: 학생 화면(발표용 틀)에만 그림 하나를 넣고, 시험이 놓아 줄 때까지 답하지 않음 → 그 화면의 load 가 늦어짐
        const held = new Promise(r => { release = r; });
        await c.route('**/__hold.png', async r => { await held; await r.fulfill({ contentType: 'image/png', body: PNG }).catch(() => { /* 닫힌 뒤면 무시 */ }); });
        await c.addInitScript(() => {
            localStorage.setItem('lab-store:fake-user', JSON.stringify({ uid: 'teacher-1', google: true, teacher: true }));
            if (/[?&]present=1/.test(location.search)) document.addEventListener('DOMContentLoaded', () => { const i = new Image(); i.src = '/__hold.png'; i.hidden = true; document.body.appendChild(i); });
        });
        const T = await c.newPage();
        T.on('pageerror', e => errors.push(e.message)); T.on('dialog', d => { errors.push('dialog: ' + d.message()); d.dismiss(); });
        // 지금 장: 제목 + 풀이를 아직 안 연 물음 장이면 '?'
        const slide = () => T.evaluate(() => { const el = document.querySelector('#presentPane.ls-on #pSlides .ls-slide'); return el ? el.querySelector('.ls-title').textContent + (el.dataset.revealed === '0' ? '?' : '') : ''; });
        const moved = from => T.waitForFunction(f => { const el = document.querySelector('#presentPane.ls-on #pSlides .ls-slide'); return !!el && el.querySelector('.ls-title').textContent + (el.dataset.revealed === '0' ? '?' : '') !== f; }, from, { timeout: 5000 });
        const F = () => T.frames().find(f => /present=1/.test(f.url()));
        const ready = () => F().evaluate(() => document.readyState);

        const r = await app.post({ action: 'createClass', ban: 5, mode: 'team', nTeams: 3, exp: 'rocket', stage: 1 });
        // 바깥 페이지의 load 는 안쪽 학생 화면의 load 까지 기다림 → 그림을 붙잡은 동안에는 오지 않을 수 있으므로 load 를 기다리지 않고 엶
        await T.goto(ROOT + 'projects/class-teacher.html#class=' + r.space + '&view=present', { waitUntil: 'domcontentloaded' });
        await T.waitForFunction(() => document.querySelector('#presentPane.ls-on .ls-slide'), null, { timeout: 15000 });
        const first = await slide();
        assert.ok(first, '설명 첫 장');

        // 학생 화면: 스크립트는 다 돌았지만(interactive) 그림을 기다리느라 아직 load 전. 초점은 그 화면 안으로
        for (let i = 0; i < 100 && !(F() && await ready().catch(() => '') === 'interactive'); i++) await T.waitForTimeout(100);
        assert.equal(await ready(), 'interactive', '학생 화면은 아직 다 열리지 않음');
        await F().evaluate(() => { const h = document.querySelector('h2') || document.body; h.setAttribute('tabindex', '-1'); h.focus({ preventScroll: true }); });
        assert.equal(await T.evaluate(() => document.activeElement && document.activeElement.id), 'presentFrame', '초점이 학생 화면 안에 있음');

        // → 한 번 = 한 걸음(다음 장, 또는 물음 장의 풀이), ← 로 제자리
        await T.keyboard.press('ArrowRight');
        await moved(first);
        const second = await slide();
        await T.keyboard.press('ArrowRight');
        await moved(second);
        const third = await slide();
        assert.equal(new Set([first, second, third]).size, 3, '→ 두 번에 두 걸음: ' + [first, second, third]);
        await T.keyboard.press('ArrowLeft');
        await moved(third);
        assert.equal(await slide(), second, '← 한 번에 한 걸음 뒤로');
        assert.equal(await ready(), 'interactive', '여기까지 학생 화면은 다 열리지 않은 채였음');

        // 그림을 놓아 다 열림 → 그 뒤에도 → 한 번에 한 걸음 (load 때 키를 한 번 더 붙여도 두 걸음씩 가지 않음)
        release();
        await T.waitForFunction(() => { try { return document.getElementById('presentFrame').contentDocument.readyState === 'complete'; } catch (e) { return false; } }, null, { timeout: 15000 });
        await T.waitForTimeout(300);   // load 뒤 교사 화면이 학생 화면을 지금 장에 맞추는 것까지
        assert.equal(await slide(), second, '다 열린 뒤에도 보던 장 그대로');
        await T.keyboard.press('ArrowRight');
        await moved(second);
        assert.equal(await slide(), third, '다 열린 뒤 → 한 번에 한 걸음');
        assert.deepEqual(errors, []);
    } finally {
        release();
        await browser.close(); api.close(); stat.close();
    }
});
