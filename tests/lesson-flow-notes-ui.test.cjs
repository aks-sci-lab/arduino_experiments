// 💬 수업 흐름 점검 코멘트 (2026-12-24 선생님 '학생 화면 노트북 화면도 모두 코멘트 달아서 수정할 거야'): 세 화면의 자리를 눌러 달기 · 고치기 · 지우기(되돌리기) ·
// 쓰던 글 지키기 · 목록에서 그 자리로 · '고침' 보이기 · PC 연결 번호. 가짜 저장소. LESSON_NOTES_SHOTS=폴더 면 화면 사진
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), http = require('node:http');
const { loadLabStore, labServer, configJs } = require('./fake-lab-store.cjs');
let chromium = null; try { ({ chromium } = require('playwright')); } catch (e) { /* 없으면 건너뜀 */ }
const REPO = path.join(__dirname, '..'), SHOTS = process.env.LESSON_NOTES_SHOTS || '';
const VIEW = (process.env.LESSON_FLOW_VIEW || '1366x768').split('x').map(Number);
const T1 = { uid: 'teacher-1', google: true, teacher: true };

test('코멘트가 달린 장 찾기: key → 단계 + 제목, 없어진 장은 -1', () => {
    const { slideOf } = require('../js/lesson-flow-notes.js'), id = x => String(x || '');
    const s = [{ gate: 'a', slide: { title: '하나' } }, { gate: 'a', slide: { title: '둘', key: 'k2' } }, { gate: 'b', slide: { title: '하나' } }, { gate: 'b', slide: { title: '하나' } }];
    assert.equal(slideOf({ gate: 'a', key: 'k2', title: '옛 제목', k: 0 }, s, id), 1, '제목이 바뀌어도 key 로');
    assert.equal(slideOf({ gate: 'b', title: '하나', k: 3 }, s, id), 3, '제목이 같은 장이 둘이면 그 번호');
    assert.equal(slideOf({ gate: 'b', title: '하나', k: 0 }, s, id), 2);
    assert.equal(slideOf({ gate: 'a', title: '없는 장', k: 0 }, s, id), -1);
});

test('점검 화면에서 코멘트 달기 · 고치기 · 지우기 · 목록 · PC 연결', { skip: !chromium && 'playwright 없음', timeout: 180000 }, async () => {
    const app = loadLabStore(), api = labServer(app);
    const stat = http.createServer((req, res) => {
        const p = path.join(REPO, decodeURIComponent(new URL(req.url, 'http://x').pathname));
        fs.readFile(p, (e, d) => { if (e) { res.writeHead(404); return res.end(); }
            res.writeHead(200, { 'Content-Type': ({ '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml' }[path.extname(p)] || 'text/plain') + '; charset=utf-8' }); res.end(d); });
    });
    await new Promise(r => api.listen(0, r)); await new Promise(r => stat.listen(0, r));
    const ROOT = 'http://127.0.0.1:' + stat.address().port + '/';
    const browser = await chromium.launch(), errors = [];
    const notes = () => [...app.db.docs.entries()].filter(([k]) => /^flowNotes\/teacher-1\/notes\//.test(k)).map(([k, d]) => Object.assign({ path: k }, d, { note: JSON.parse(d.data) }));
    try {
        const c = await browser.newContext({ viewport: { width: VIEW[0], height: VIEW[1] }, deviceScaleFactor: SHOTS ? 2 : 1 });
        await c.route('**/js/pendulum-config.js', r => r.fulfill({ contentType: 'text/javascript', body: configJs('http://127.0.0.1:' + api.address().port + '/exec') }));
        await c.route(/cdn\.jsdelivr|cdnjs/, r => r.fulfill({ contentType: 'text/javascript', body: '' }));
        await c.route(/gstatic|accounts\.google|firebase/, r => r.abort());
        await c.addInitScript(u => { localStorage.setItem('lab-store:fake-user', JSON.stringify(u)); }, T1);
        const T = await c.newPage(); T.on('pageerror', e => errors.push(e.message));
        const shot = async n => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await T.screenshot({ path: path.join(SHOTS, n + '.png') }); } };
        const open = async () => {
            await T.waitForSelector('#slideList .le-item'); await T.click('#btnFlow');
            await T.waitForFunction(() => { const f = document.querySelector('.le-flowframe'), d = f && f.contentDocument, n = d && d.getElementById('lfNext'), L = f && f.contentWindow.LessonFlow; return n && !n.disabled && L.state.cur >= 0; }, null, { timeout: 60000 });
            return T.frames().find(f => /lesson-flow\.html/.test(f.url()));
        };
        await T.goto(ROOT + 'projects/lesson-editor.html#exp=planck');
        let fl = await open();
        const step = async () => { await fl.click('#lfNext'); await fl.waitForFunction(() => !LessonFlow.state.busy && !document.getElementById('lfNext').disabled, null, { timeout: 30000 }); };
        const spot = async (id, fx, fy) => { const b = await fl.locator(id).boundingBox(); await T.mouse.click(b.x + b.width * fx, b.y + b.height * fy); };
        const saved = async n => { for (let i = 0; i < 60 && notes().length !== n; i++) await T.waitForTimeout(50); assert.equal(notes().length, n); await fl.waitForSelector('.lf-note', { state: 'detached' }); };
        assert.equal(await fl.evaluate(() => document.querySelector('.lf-head').scrollWidth <= document.querySelector('.lf-head').clientWidth), true, '머리 줄이 넘치지 않음');
        assert.ok(await fl.evaluate(() => { const h = document.querySelector('.lf-title'); return h.scrollWidth - h.clientWidth; }) <= 0, '제목이 잘리지 않음');

        // ① 전자칠판: 켜지 않아도 눌러서 달기
        await spot('#lfBoard', .3, .3);
        await fl.waitForSelector('.lf-note textarea');
        const box = await fl.evaluate(() => { const r = document.querySelector('.lf-note').getBoundingClientRect(); return r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight; });
        assert.ok(box, '팝업이 화면 안');
        await fl.fill('.lf-note textarea', '제목을 더 크게');
        // 쓰던 글이 있으면 → 로 넘어가지 않음
        const k0 = await fl.evaluate(() => LessonFlow.state.cur);
        await fl.click('#lfNext'); await T.waitForTimeout(300);
        assert.equal(await fl.evaluate(() => LessonFlow.state.cur), k0, '쓰던 코멘트가 있으면 넘기지 않음');
        assert.equal(await fl.inputValue('.lf-note textarea'), '제목을 더 크게');
        await shot('1-전자칠판-코멘트');
        await fl.click('.lf-note [type="submit"]'); await saved(1);
        let n = notes()[0];
        assert.equal(n.exp, 'planck'); assert.equal(n.state, 'open'); assert.equal(n.note.dev, 'board'); assert.equal(n.note.text, '제목을 더 크게');
        assert.ok(Math.abs(n.note.x - 300) < 5 && Math.abs(n.note.y - 300) < 5, JSON.stringify(n.note)); assert.ok(n.note.sel && n.note.page === 'class-teacher.html');
        assert.equal(await fl.locator('.lf-pins[data-dev="board"] .lf-pin').count(), 1);
        assert.equal(await fl.locator('#lfStrip .lf-chip.noted').count(), 1, '장 칩에 표시');

        // ② 학생 화면: 켜기 전에는 학생 화면이 눌리고, 켜면 코멘트
        await spot('#lfPhone', .5, .5); await T.waitForTimeout(200);
        assert.equal(await fl.locator('.lf-note').count(), 0);
        for (let i = 0; i < 3; i++) await step();
        for (let i = 0; i < 20 && await fl.evaluate(() => document.getElementById('lfPhone').contentDocument.documentElement.classList.contains('cs-blank')); i++) await step();
        await fl.click('#lfNote');
        const pb = await fl.locator('#lfPhone').boundingBox();
        await T.mouse.move(pb.x + pb.width / 2, pb.y + pb.height / 2); await T.mouse.wheel(0, 300);
        await fl.waitForFunction(() => document.getElementById('lfPhone').contentWindow.scrollY > 50, null, { timeout: 5000 });
        await spot('#lfPhone', .5, .6); await fl.waitForSelector('.lf-note'); await fl.fill('.lf-note textarea', '글자가 작아요');
        await shot('2-학생-폰-코멘트');
        await T.keyboard.press('Control+Enter'); await saved(2);
        await spot('#lfLaptop', .3, .4); await fl.waitForSelector('.lf-note'); await fl.fill('.lf-note textarea', '이 칸을 위로'); await fl.click('.lf-note [type="submit"]'); await saved(3);
        const ph = notes().find(x => x.note.dev === 'phone');
        assert.ok(ph.note.scroll > 50, '내린 자리도 적음'); assert.match(ph.note.page, /planck-led\.html/); assert.ok(ph.note.k > 0);
        // 학생 화면을 내리면 표시도 따라 움직임
        const top = () => fl.evaluate(() => { const p = document.querySelector('.lf-pins[data-dev="phone"] .lf-pin'); return p ? p.getBoundingClientRect().top : null; });
        const t0 = await top(); await fl.evaluate(() => document.getElementById('lfPhone').contentWindow.scrollBy(0, -40)); await T.waitForTimeout(500);
        assert.ok(await top() > t0, '표시가 따라 움직임');

        // ③ 닫기: 쓰던 글은 되돌릴 수 있음 → 그대로 닫기
        await spot('#lfLaptop', .6, .6); await fl.waitForSelector('.lf-note'); await fl.fill('.lf-note textarea', '쓰다 만 글'); await T.keyboard.press('Escape');
        await fl.click('.kit-notice button:has-text("되돌리기")'); assert.equal(await fl.inputValue('.lf-note textarea'), '쓰다 만 글');
        await fl.click('.lf-note [data-do="shut"]'); assert.equal(notes().length, 3);

        // ④ PC 가 고침 표시 → 목록에서 보이고, 그 자리로 가서 다시 고치기로 바꿈
        const bd = notes().find(x => x.note.dev === 'board'), d = app.db.docs.get(bd.path); d.state = 'fixed'; d.reply = 'PR 350: 제목 글자를 키움';
        await fl.click('#lfNotes'); await fl.waitForSelector('#lfNoteBox .lf-nrow.fixed');
        assert.match(await fl.textContent('#lfNoteBox .lf-nrow.fixed'), /PR 350: 제목 글자를 키움/);
        assert.match(await fl.textContent('#lfNotes'), /코멘트 2/, '고칠 것만 셈');
        const small = await fl.evaluate(() => [...document.querySelectorAll('button')].filter(b => b.offsetParent && !b.classList.contains('lf-pin') && b.getBoundingClientRect().height < 44).map(b => b.textContent));
        assert.deepEqual(small, [], '단추 44px');
        await shot('3-코멘트-목록');
        await fl.click('#lfNoteBox .lf-nrow.fixed [data-ngo]');
        await fl.waitForSelector('.lf-note .lf-nfix', { timeout: 60000 });
        assert.equal(await fl.evaluate(() => LessonFlow.state.cur), bd.note.k);
        await shot('4-고침-표시');
        await fl.click('.lf-note [type="submit"]');
        for (let i = 0; i < 40 && app.db.docs.get(bd.path).state !== 'open'; i++) await T.waitForTimeout(50);
        assert.equal(app.db.docs.get(bd.path).state, 'open'); assert.equal(app.db.docs.get(bd.path).reply, '');

        // ⑤ 지우기 → 되돌리기
        await fl.waitForSelector('.lf-note', { state: 'detached' });
        await fl.click('.lf-pins[data-dev="board"] .lf-pin'); await fl.click('.lf-note [data-do="del"]'); await saved(2);
        await fl.click('.kit-notice button:has-text("되돌리기")'); await saved(3);

        // ⑥ PC 연결: 틀린 번호는 알리고, 맞는 번호면 이 선생님에게 연결
        const pair = await app.post({ action: 'boardStart' }, { uid: 'pc-1' });
        await fl.click('#lfNotes'); await fl.click('#lfNoteBox [data-n="pc"]'); await fl.waitForSelector('.kit-popup input');
        await fl.fill('.kit-popup input', pair.code); await shot('5-PC-연결'); await T.keyboard.press('Enter');
        for (let i = 0; i < 60 && !app.db.docs.get('flowLinks/pc-1'); i++) await T.waitForTimeout(50);
        assert.equal(app.db.docs.get('flowLinks/pc-1').owner, 'teacher-1');

        // ⑦ 다시 열어도 남아 있음, 진짜 수업 자료에는 쓰지 않음
        await fl.click('#lfClose'); await T.waitForSelector('.le-flowpop', { state: 'detached' });
        fl = await open(); await fl.waitForFunction(() => LessonFlow.notes.state.list.length === 3);
        assert.equal([...app.db.docs.keys()].filter(k => /^(lessonEdits|labClasses)\//.test(k)).length, 0);
        // 편집 화면 없이 연 점검(자동 시험 · 도구)에는 코멘트 단추가 없음
        const D = await c.newPage(); await D.goto(ROOT + 'projects/lesson-flow.html#exp=planck'); await D.waitForSelector('#lfStrip .lf-chip');
        assert.equal(await D.isVisible('#lfNote'), false);
        assert.deepEqual(errors, []);
    } finally { await browser.close(); api.close(); stat.close(); }
});
