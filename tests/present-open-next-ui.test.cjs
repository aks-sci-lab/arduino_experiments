// 🎬 발표 보기: 다음 단계를 연 직후(저장이 끝나기 전)에 장을 넘겨도 첫 장으로 되돌아가지 않는다 — Playwright, 가짜 저장소
//  2026-12-10 PR 자동 시험이 찾음: Enter 로 단계를 열면 그 단계 첫 장이 바로 뜨는데, 저장이 끝난 뒤 한 번 더 첫 장을 띄워서
//  그 사이에 연 풀이가 닫히고 넘긴 장이 되돌아갔다 (tests/lesson-slides-ui.test.cjs 가 가끔 실패하던 까닭).
//  여기서는 단계 저장 응답을 일부러 0.6초 늦춰 '저장이 끝나기 전' 을 만든다 (학교 와이파이에서 저장이 느릴 때와 같음).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), http = require('node:http');
const { loadLabStore, labServer, configJs } = require('./fake-lab-store.cjs');
let chromium = null; try { ({ chromium } = require('playwright')); } catch (e) { /* 없으면 건너뜀 */ }
const REPO = path.join(__dirname, '..');
const QR = 'window.qrcode=function(){return{addData(){},make(){},createSvgTag(){return "<svg data-fake=1 viewBox=\\"0 0 10 10\\"><rect width=10 height=10 /></svg>"}}};';
const SAVE_DELAY_MS = 600;

test('발표 보기: 단계를 연 직후 연 풀이·넘긴 장은 저장이 끝난 뒤에도 그대로', { skip: !chromium && 'playwright 없음', timeout: 120000 }, async () => {
    const app = loadLabStore(), api = labServer(app);
    const stat = http.createServer((req, res) => {
        const p = path.join(REPO, decodeURIComponent(new URL(req.url, 'http://x').pathname));
        fs.readFile(p, (e, d) => { if (e) { res.writeHead(404); return res.end(); }
            res.writeHead(200, { 'Content-Type': ({ '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' }[path.extname(p)] || 'text/plain') + '; charset=utf-8' }); res.end(d); });
    });
    await new Promise(r => api.listen(0, r)); await new Promise(r => stat.listen(0, r));
    const API = 'http://127.0.0.1:' + api.address().port + '/exec', ROOT = 'http://127.0.0.1:' + stat.address().port + '/';
    const browser = await chromium.launch(), errors = [];
    try {
        const c = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
        await c.route('**/js/pendulum-config.js', r => r.fulfill({ contentType: 'text/javascript', body: configJs(API, { pollSeconds: 3 }) }));
        await c.route(/cdn\.jsdelivr|cdnjs/, r => r.fulfill({ contentType: 'text/javascript', body: /qrcode/.test(r.request().url()) ? QR : '' }));
        await c.route(/gstatic/, r => r.abort());
        // 단계 저장(classStage)만 늦게 답함
        let slow = false;
        await c.route(API, async r => {
            if (slow && /"action":"classStage"/.test(r.request().postData() || '')) await new Promise(ok => setTimeout(ok, SAVE_DELAY_MS));
            await r.continue();
        });
        await c.addInitScript(() => localStorage.setItem('lab-store:fake-user', JSON.stringify({ uid: 'teacher-1', google: true, teacher: true })));
        const T = await c.newPage();
        T.on('pageerror', e => errors.push(e.message)); T.on('dialog', d => d.accept());
        const slide = () => T.evaluate(() => { const s = document.querySelector('#presentPane.ls-on #pSlides .ls-slide'); if (!s || !s.getClientRects().length) return null;
            return { title: s.querySelector('.ls-title').textContent, rev: s.dataset.revealed == null ? null : s.dataset.revealed === '1' }; });
        const stage = space => app.db.docs.get('labClasses/' + space).stage;
        const saved = () => T.waitForFunction(() => /까지 열었어요|모든 단계를 열었어요/.test(document.getElementById('stageMsg').textContent), null, { timeout: 10000 });
        const toAsk = async () => { for (let i = 0; i < 40 && !(await T.isVisible('#btnPNext.ct-pnext-open')); i++) await T.keyboard.press('ArrowRight'); assert.equal(await T.isVisible('#btnPNext.ct-pnext-open'), true, '마지막 장 다음은 열기 확인'); };

        const r = await app.post({ action: 'createClass', ban: 5, mode: 'team', nTeams: 3, exp: 'rocket', stage: 1 });
        await T.goto(ROOT + 'projects/class-teacher.html#class=' + r.space + '&view=present');
        await T.waitForFunction(() => document.querySelector('#presentPane.ls-on .ls-slide'), null, { timeout: 15000 });
        await toAsk();
        const before = (await slide()).title;

        // ① 열자마자 풀이를 엶 → 저장이 끝난 뒤에도 풀이가 열린 채
        slow = true;
        await T.keyboard.press('Enter');
        await T.waitForFunction(t => { const s = document.querySelector('#presentPane.ls-on #pSlides .ls-title'); return s && s.textContent !== t; }, before, { timeout: 5000 });
        const first = await slide();
        assert.match(first.title, /펑/, '새 단계 첫 장은 저장을 기다리지 않고 바로');
        assert.equal(first.rev, false);
        assert.equal(stage(r.space), 1, '아직 저장이 끝나지 않음 (늦춘 응답)');
        await T.keyboard.press('ArrowRight');
        assert.equal((await slide()).rev, true, '풀이 열림');
        assert.match(await T.getAttribute('#pSlides .ls-fig svg', 'aria-label'), /펑 열릴 때/);
        await saved();
        assert.equal(stage(r.space), 2, '단계 저장 끝');
        let s = await slide();
        assert.equal(s.title, first.title, '저장이 끝나도 같은 장');
        assert.equal(s.rev, true, '저장이 끝나도 연 풀이가 닫히지 않음');
        assert.match(await T.getAttribute('#pSlides .ls-fig svg', 'aria-label'), /펑 열릴 때/);

        // ② 다음 단계도: 열자마자 두 장을 넘김 → 저장이 끝난 뒤에도 넘긴 장 그대로 (첫 장으로 되돌아가지 않음)
        slow = false;
        await toAsk();
        const before2 = (await slide()).title;
        await T.evaluate(() => { document.getElementById('stageMsg').textContent = ''; });
        slow = true;
        await T.keyboard.press('Enter');
        await T.waitForFunction(t => { const x = document.querySelector('#presentPane.ls-on #pSlides .ls-title'); return x && x.textContent !== t; }, before2, { timeout: 5000 });
        const first2 = await slide();
        assert.equal(stage(r.space), 2, '아직 저장이 끝나지 않음');
        let moved = first2;
        for (let i = 0; i < 4 && moved.title === first2.title; i++) { await T.keyboard.press('ArrowRight'); moved = await slide(); }
        assert.notEqual(moved.title, first2.title, '다음 장으로 넘김');
        assert.equal(stage(r.space), 2, '장을 넘길 때까지도 저장이 끝나지 않음');
        await saved();
        assert.equal(stage(r.space), 3, '단계 저장 끝');
        assert.equal((await slide()).title, moved.title, '저장이 끝나도 넘긴 장 그대로');
        assert.deepEqual(errors, []);
    } finally {
        await browser.close(); api.close(); stat.close();
    }
});
