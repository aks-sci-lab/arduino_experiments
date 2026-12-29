// 🎬 발표 보기를 닫았다가 같은 수업을 다시 열면: 멈췄던 장에서, 풀이를 이미 연 물음이면 풀이가 열린 채로
//  (2026-12-28 연수 가상 수업: 풀이가 닫힌 채 떠서 ▶ 를 한 번 더 눌러야 했고, 그때 학생 답은 이미 잠겨 있었음)
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), http = require('node:http');
const { loadLabStore, labServer, configJs } = require('./fake-lab-store.cjs');
let chromium = null; try { ({ chromium } = require('playwright')); } catch (e) { /* 없으면 건너뜀 */ }
const REPO = path.join(__dirname, '..');

test('다시 연 발표 보기: 풀이를 연 응답 물음은 열린 채, 아직 안 연 물음은 닫힌 채', { skip: !chromium && 'playwright 없음', timeout: 120000 }, async () => {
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
        await c.route(/cdn\.jsdelivr|cdnjs/, r => r.fulfill({ contentType: 'text/javascript', body: '' }));
        await c.route(/gstatic/, r => r.abort());
        await c.addInitScript(() => localStorage.setItem('lab-store:fake-user', JSON.stringify({ uid: 'teacher-1', google: true, teacher: true })));
        const T = await c.newPage();
        T.on('pageerror', e => errors.push(e.message));
        const cls = await app.post({ action: 'createClass', ban: 5, nStudents: 4, groupSize: 2, exp: 'malus', stage: 7 });
        const doc = () => app.db.docs.get('labClasses/' + cls.space);
        const until = async (f, what) => { for (let i = 0; i < 100; i++) { if (f()) return; await T.waitForTimeout(100); } assert.fail(what + ' ' + JSON.stringify(doc().lesson)); };
        const now = () => T.evaluate(() => { const s = document.querySelector('#presentPane.ls-on #pSlides .ls-slide'); return s ? { title: s.querySelector('.ls-title').textContent, rev: s.getAttribute('data-revealed') } : null; });
        const show = async () => { await T.waitForFunction(() => document.querySelector('#presentPane.ls-on #pSlides .ls-slide'), null, { timeout: 15000 }); return now(); };
        const leave = async () => { await T.evaluate(() => { location.hash = ''; }); await until(() => doc().lesson && doc().lesson.on === false, '닫으면 설명이 내려감'); };
        const url = ROOT + 'projects/class-teacher.html#class=' + cls.space + '&view=present';

        await T.goto(url); await show();
        // key 가 있는 물음 장까지 (풀이 닫힘)
        for (let i = 0; i < 20; i++) { const L = doc().lesson || {}; if ((await now()).rev === '0' && /^my-/.test(L.key || '')) break; await T.click('#btnPNext'); await T.waitForTimeout(400); }
        const at = await now(); assert.equal(at.rev, '0');

        // ① 풀이를 열기 전에 닫음 → 다시 열어도 닫힌 채 (답이 먼저 보이면 안 됨)
        await leave(); await T.goto(ROOT + 'css/kit.css'); await T.goto(url);
        assert.deepEqual(await show(), at);
        // ② 풀이를 연 뒤 닫음 → 새 화면으로 열어도, 같은 화면에서 다시 열어도 풀이가 열린 채
        await T.click('#btnPNext');
        const key = doc().lesson.key; await until(() => (doc().lessonOpen || []).includes(key), '풀이를 연 기록');
        await leave(); await T.goto(ROOT + 'css/kit.css'); await T.goto(url);
        assert.deepEqual(await show(), { title: at.title, rev: '1' });
        await until(() => doc().lesson.on && doc().lesson.reveal === true, '학생 화면에도 풀이를 연 장으로');
        await leave(); await T.evaluate(h => { location.hash = h; }, new URL(url).hash);
        assert.deepEqual(await show(), { title: at.title, rev: '1' });
        // ▶ 한 번이면 다음 장
        await T.click('#btnPNext');
        assert.notEqual((await now()).title, at.title);
        assert.deepEqual(errors, []);
    } finally { await browser.close(); for (const s of [api, stat]) { s.closeAllConnections(); s.close(); } }
});
