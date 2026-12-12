// 교사 화면: 큰 QR 화면(수업 첫 화면)과 '🔍 QR 화면 가득' 에 들어온 학생(팀) 수가 뜨고, 학생이 들어오면 저절로 늘어남
// (2026-12-12 선생님 "처음 qr코드 화면에 접속자 수 뜨게")
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), http = require('node:http');
const { loadLabStore, labServer, configJs } = require('./fake-lab-store.cjs');
let chromium = null; try { ({ chromium } = require('playwright')); } catch (e) { /* 없으면 건너뜀 */ }
const REPO = path.join(__dirname, '..');
const QR = 'window.qrcode=function(){return{addData(){},make(){},createSvgTag(){return "<svg viewBox=\\"0 0 10 10\\"><rect width=10 height=10 /></svg>"}}};';

test('큰 QR 화면에 들어온 학생·팀 수', { skip: !chromium && 'playwright 없음', timeout: 120000 }, async () => {
    const app = loadLabStore(), api = labServer(app);
    const stat = http.createServer((req, res) => {
        const p = path.join(REPO, decodeURIComponent(new URL(req.url, 'http://x').pathname));
        fs.readFile(p, (e, d) => { if (e) { res.writeHead(404); return res.end(); }
            res.writeHead(200, { 'Content-Type': ({ '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' }[path.extname(p)] || 'text/plain') + '; charset=utf-8' }); res.end(d); });
    });
    await new Promise(r => api.listen(0, r)); await new Promise(r => stat.listen(0, r));
    const API = 'http://127.0.0.1:' + api.address().port + '/exec', ROOT = 'http://127.0.0.1:' + stat.address().port + '/';
    const browser = await chromium.launch(), errors = [];
    const shots = process.env.QR_JOINED_SHOTS;
    try {
        const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
        await ctx.route('**/js/pendulum-config.js', r => r.fulfill({ contentType: 'text/javascript', body: configJs(API) }));
        await ctx.route(/cdn\.jsdelivr|cdnjs/, r => r.fulfill({ contentType: 'text/javascript', body: /qrcode/.test(r.request().url()) ? QR : '' }));
        await ctx.route(/gstatic/, r => r.abort());
        await ctx.addInitScript(() => { localStorage.setItem('lab-store:fake-user', JSON.stringify({ uid: 'teacher-1', google: true, teacher: true })); });
        const T = await ctx.newPage();
        T.on('pageerror', e => errors.push(e.message)); T.on('dialog', d => d.accept());
        const joinedText = () => T.evaluate(() => { const e = document.getElementById('outJoined'); return e && !e.hidden ? e.textContent.replace(/\s+/g, ' ').trim() : ''; });

        // ---------- 조 수업: 4명(2명씩 2조) ----------
        const c = await app.post({ action: 'createClass', ban: 2, nStudents: 4, groupSize: 2, exp: 'qdot', stage: 1 });
        await T.goto(ROOT + 'projects/class-teacher.html#class=' + c.space);
        await T.waitForSelector('#classOut:not([hidden])');
        await T.waitForFunction(() => /들어온 학생 0 \/ 4명/.test(document.getElementById('outJoined').textContent.replace(/\s+/g, ' ')), null, { timeout: 15000 });
        // 학생 둘이 들어옴 → 저절로 2 / 4 (다시 읽기 단추 없이)
        for (const [jo, num] of [[1, 1], [2, 1]]) await app.post({ action: 'heartbeat', class: c.classCode, space: c.space, jo, num, step: 'intro', points: 0, device: 'n' + jo + num }, { uid: 's' + jo + num });
        await T.waitForFunction(() => /들어온 학생 2 \/ 4명/.test(document.getElementById('outJoined').textContent.replace(/\s+/g, ' ')), null, { timeout: 15000 });
        // 숫자가 QR 화면 안에 보이고(아래로 밀리지 않음) 다른 칸을 덮지 않음
        const box = await T.evaluate(() => { const r = document.getElementById('outJoined').getBoundingClientRect(); return { top: r.top, bottom: r.bottom, h: innerHeight, sx: document.documentElement.scrollWidth - innerWidth }; });
        assert.ok(box.bottom <= box.h, 'QR 화면 안: ' + JSON.stringify(box));
        assert.ok(box.sx <= 0, '가로 스크롤 없음');
        if (shots) await T.screenshot({ path: path.join(shots, '1-QR화면-조수업.png') });
        // 🔍 QR 화면 가득에도
        await T.click('#btnBig');
        await T.waitForSelector('#bigQr:not([hidden])');
        assert.match((await T.textContent('#bigQrJoined')).replace(/\s+/g, ' '), /들어온 학생 2 \/ 4명/);
        if (shots) await T.screenshot({ path: path.join(shots, '2-QR가득-조수업.png') });
        await T.click('#btnBigClose');

        // ---------- 팀 수업(가족 로켓): 최대 5팀, 2팀 입장 ----------
        const t = await app.post({ action: 'createClass', ban: 5, mode: 'team', nTeams: 5, exp: 'rocket', stage: 1 });
        await T.goto(ROOT + 'projects/class-teacher.html#class=' + t.space); await T.reload();
        await T.waitForSelector('#classOut:not([hidden])');
        await T.waitForFunction(() => /들어온 팀 0 \/ 5팀/.test(document.getElementById('outJoined').textContent.replace(/\s+/g, ' ')), null, { timeout: 15000 });
        for (const [i, n] of ['별빛가족', '달님팀'].entries()) await app.post({ action: 'teamJoin', 'class': t.classCode, name: n, device: 'd' + i }, { uid: 'fam' + i });
        await T.waitForFunction(() => /들어온 팀 2 \/ 5팀/.test(document.getElementById('outJoined').textContent.replace(/\s+/g, ' ')), null, { timeout: 15000 });
        if (shots) await T.screenshot({ path: path.join(shots, '3-QR화면-팀수업.png') });
        assert.match(await joinedText(), /들어온 팀 2/);

        // ---------- 폰(세로) 화면에서도 보임, 가로 스크롤 없음 ----------
        await T.setViewportSize({ width: 375, height: 812 });
        await T.waitForTimeout(300);
        const ph = await T.evaluate(() => ({ vis: !document.getElementById('outJoined').hidden, sx: document.documentElement.scrollWidth - innerWidth }));
        assert.ok(ph.vis && ph.sx <= 0, '폰: ' + JSON.stringify(ph));
        if (shots) await T.screenshot({ path: path.join(shots, '4-폰-QR화면-팀수업.png'), fullPage: true });
        assert.deepEqual(errors, []);
    } finally { await browser.close(); api.close(); stat.close(); }
});
