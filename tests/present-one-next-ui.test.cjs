// 🎬 발표 보기: ▶ 하나로 넘기기와 단계 열기 (2026-12-11 선생님 "수업 진행과 차시 열기가 이원화 되어서 불편해", "다음을 누르면 그냥 화면이 넘어가")
//  · 띠에 따로 있던 초록 '▶ 다음 단계' 단추와 '열까요?' 확인 줄이 없음
//  · 다음 단계가 잠긴 끝(설명 마지막 장)에서 ▶ → '다음 단계를 열까요?' 팝업 → 0.7초 안에 누른 것은 무시, 그 뒤 '▶ 열기'(또는 → · Enter)에 열고 그 단계 첫 장
//  · 띠의 ▶ 는 글·자리·폭이 늘 그대로 (2026-12-23 선생님 "열기는 팝업으로 띄워서 배치 일관성 유지")
//  · 연 뒤 알림의 '↩ 되돌리기' → 다시 잠그고 앞 단계 마지막 장
//  · 로켓 처음 생각은 장 하나에 물음 하나 ("질문 하나에 답 하나로 진행해"): 옆 폰 화면·막대도 그 물음만
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), http = require('node:http');
const { loadLabStore, labServer, configJs } = require('./fake-lab-store.cjs');
let chromium = null; try { ({ chromium } = require('playwright')); } catch (e) { /* 없으면 건너뜀 */ }
const REPO = path.join(__dirname, '..');
const QR = 'window.qrcode=function(){return{addData(){},make(){},createSvgTag(){return "<svg data-fake=1 viewBox=\\"0 0 10 10\\"><rect width=10 height=10 /></svg>"}}};';

test('발표 보기: ▶ 하나로 다음 장 → 다음 단계 열기, 되돌리기, 장 하나에 물음 하나', { skip: !chromium && 'playwright 없음', timeout: 120000 }, async () => {
    const app = loadLabStore(), api = labServer(app);
    const stat = http.createServer((req, res) => {
        const p = path.join(REPO, decodeURIComponent(new URL(req.url, 'http://x').pathname));
        fs.readFile(p, (e, d) => { if (e) { res.writeHead(404); return res.end(); }
            res.writeHead(200, { 'Content-Type': ({ '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' }[path.extname(p)] || 'text/plain') + '; charset=utf-8' }); res.end(d); });
    });
    await new Promise(r => api.listen(0, r)); await new Promise(r => stat.listen(0, r));
    const API = 'http://127.0.0.1:' + api.address().port + '/exec', ROOT = 'http://127.0.0.1:' + stat.address().port + '/';
    const browser = await chromium.launch(), errors = [];
    const SHOTS = process.env.PRESENT_SHOTS;
    try {
        const c = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
        await c.route('**/js/pendulum-config.js', r => r.fulfill({ contentType: 'text/javascript', body: configJs(API, { pollSeconds: 3 }) }));
        await c.route(/cdn\.jsdelivr|cdnjs/, r => r.fulfill({ contentType: 'text/javascript', body: /qrcode/.test(r.request().url()) ? QR : '' }));
        await c.route(/gstatic/, r => r.abort());
        await c.addInitScript(() => localStorage.setItem('lab-store:fake-user', JSON.stringify({ uid: 'teacher-1', google: true, teacher: true })));
        const T = await c.newPage();
        T.on('pageerror', e => errors.push(e.message)); T.on('dialog', d => { errors.push('dialog: ' + d.message()); d.dismiss(); });
        const title = () => T.evaluate(() => { const s = document.querySelector('#presentPane.ls-on #pSlides .ls-title'); return s ? s.textContent : ''; });
        const stage = space => app.db.docs.get('labClasses/' + space).stage;
        const F = () => T.frames().find(f => /present=1/.test(f.url()));

        const r = await app.post({ action: 'createClass', ban: 5, mode: 'team', nTeams: 3, exp: 'rocket', stage: 1 });
        await T.goto(ROOT + 'projects/class-teacher.html#class=' + r.space + '&view=present');
        await T.waitForFunction(() => document.querySelector('#presentPane.ls-on .ls-slide'), null, { timeout: 15000 });
        assert.equal(await T.locator('#btnPOpen, #pAsk').count(), 0, '따로 있던 단계 열기 단추·확인 줄 없음');
        assert.equal(await T.textContent('#btnPNext'), '▶');

        // 장 하나에 물음 하나 ("질문 하나에 답 하나로 진행해"): 힘 → 가속도 → 압력 장마다 옆 폰 화면도 그 물음 하나, 막대도 그 물음만
        const q = async () => { const f = F(); if (!f) return ''; const h = f.locator('.ev-think1 h2'); return (await h.count()) ? (await h.first().textContent()) : ''; };
        for (const [word, key] of [['축구공', 'force'], ['거품', 'bubble'], ['풍선', 'pressure']]) {   // 2026-12-11 힘·기체 발생·압력
            for (let i = 0; i < 12 && !new RegExp(word).test(await title()); i++) await T.click('#btnPNext');
            assert.match(await title(), new RegExp(word), word + ' 장');
            for (let i = 0; i < 40 && !new RegExp(word).test(await q()); i++) await T.waitForTimeout(250);
            assert.match(await q(), new RegExp(word), '옆 폰 화면도 ' + word + ' 물음');
            assert.equal(await F().locator('.ev-think1 .ev-choices').count(), 1, '물음 하나');
            assert.equal(await T.locator('#pSlides .ls-answers .ls-bar').count(), 3, '막대도 그 물음 보기 셋만');
            if (SHOTS && key === 'bubble') await T.screenshot({ path: SHOTS + '/1-기체발생-장-하나에-물음-하나.png' });
        }
        assert.equal([...app.db.docs.keys()].filter(k => k.startsWith('labClasses/' + r.space + '/teams/')).length, 0, '발표용은 팀 자리를 잡지 않음');

        // 들어가기 마지막 장까지 → ▶ 를 누르면 팝업 '다음 단계를 열까요? 1차시 …'. 띠의 단추 자리는 그대로
        const bar = () => T.evaluate(() => ['btnPPrev', 'btnPNext', 'btnPBack', 'btnPQr', 'btnPExit'].map(id => { const b = document.getElementById(id).getBoundingClientRect(); return [id, Math.round(b.x), Math.round(b.width)].join(' '); }));
        const pop = T.locator('#pOpenPop'), bar0 = await bar();
        for (let i = 0; i < 30 && !(await pop.count()); i++) await T.keyboard.press('ArrowRight');
        assert.match(await pop.textContent(), /다음 단계를 열까\?.*1차시.*열기/);
        assert.equal(await T.textContent('#btnPNext'), '▶', '띠의 ▶ 는 글이 바뀌지 않음');
        assert.deepEqual(await bar(), bar0, '띠 단추의 자리와 폭이 그대로');
        assert.equal(stage(r.space), 1, '묻기만 하고 아직 열지 않음');
        const last = await title();
        await T.keyboard.press('ArrowRight'); await T.mouse.click(20, 1060);   // 뜬 지 0.7초 안: 무시 (빨리 두 번 눌러 열리거나 닫히지 않게)
        assert.equal(await title(), last); assert.equal(stage(r.space), 1, '빨리 두 번 누르면 열리지 않음');
        assert.equal(await pop.count(), 1, '빨리 두 번 눌러도 팝업은 그대로');
        await T.waitForTimeout(750);
        if (SHOTS) await T.screenshot({ path: SHOTS + '/2-단계끝-열기팝업.png' });
        // 그만두는 길: ← · Esc · 바깥 · 그만두기 → 하던 장 그대로
        for (const quit of [() => T.keyboard.press('ArrowLeft'), () => T.keyboard.press('Escape'), () => T.mouse.click(20, 20), () => T.click('#pOpenPop .kit-btn:not(.primary)')]) {
            await quit(); await pop.waitFor({ state: 'detached' });
            assert.equal(await title(), last); assert.equal(stage(r.space), 1, '그만두면 열리지 않음');
            await T.click('#btnPNext'); await pop.waitFor(); await T.waitForTimeout(750);
        }
        await T.click('#pOpenPop .kit-btn.primary');
        await T.waitForFunction(() => /2/.test(document.getElementById('pStage').textContent) && !document.getElementById('pOpenPop'), null, { timeout: 10000 });
        assert.equal(stage(r.space), 2, '▶ 열기 → 1차시 열림');
        assert.match(await title(), /펑/, '그 단계 첫 장');
        await T.waitForSelector('#pToast:not([hidden]) #btnPUndo');
        assert.match(await T.textContent('#pToast'), /엶/);
        if (SHOTS) await T.screenshot({ path: SHOTS + '/3-열고-되돌리기알림.png' });
        // ↩ 되돌리기 → 다시 잠그고 들어가기 마지막 장
        await T.click('#btnPUndo');
        await T.waitForFunction(() => /되돌림/.test(document.getElementById('pToast').textContent), null, { timeout: 10000 });
        assert.equal(stage(r.space), 1, '되돌리면 다시 잠김');
        assert.equal(await title(), last, '앞 단계 마지막 장으로');
        // 키(→)로도 같게: → 팝업, 한 번 더 → 열기
        await T.keyboard.press('ArrowRight'); await pop.waitFor(); await T.waitForTimeout(750);
        await T.keyboard.press('ArrowRight');
        await T.waitForFunction(() => /펑/.test((document.querySelector('#pSlides .ls-title') || {}).textContent || ''), null, { timeout: 10000 });
        for (let i = 0; i < 40 && stage(r.space) !== 2; i++) await T.waitForTimeout(100);
        assert.equal(stage(r.space), 2, '→ 로도 열림');
        assert.deepEqual(errors, []);
    } finally {
        await browser.close(); api.close(); stat.close();
    }
});

// 발표 보기를 띄운 채 주소로 다른 수업에 감(즐겨찾기 · 붙여 넣은 링크 · 뒤로 가기) — 2026-12-28 연수 가상 수업에서 찾음
//  · 앞 수업: 발표 보기가 닫히며 학생 화면의 👀 띠가 내려감(lesson.on = false). 고치기 전에는 그대로 남았음
//  · 새 수업: 앞 수업의 단계 · 장이 적히지 않음. 고치기 전에는 닫을 때의 기록이 새 수업 문서에 적혔고, 새 수업의 발표 보기도 앞 수업의 장 번호에서 열렸음
test('발표 보기를 띄운 채 다른 수업으로 가면 장 기록은 발표하던 수업에만 적힘', { skip: !chromium && 'playwright 없음', timeout: 120000 }, async () => {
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
        const doc = space => app.db.docs.get('labClasses/' + space);
        const until = async (f, say) => { for (let i = 0; i < 80; i++) { if (f()) return; await new Promise(r => setTimeout(r, 100)); } assert.fail(say); };
        for (const to of ['qr', 'present']) {
            const c = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
            await c.route('**/js/pendulum-config.js', r => r.fulfill({ contentType: 'text/javascript', body: configJs(API, { pollSeconds: 3 }) }));
            await c.route(/cdn\.jsdelivr|cdnjs/, r => r.fulfill({ contentType: 'text/javascript', body: /qrcode/.test(r.request().url()) ? QR : '' }));
            await c.route(/gstatic/, r => r.abort());
            await c.addInitScript(() => localStorage.setItem('lab-store:fake-user', JSON.stringify({ uid: 'teacher-1', google: true, teacher: true })));
            const T = await c.newPage();
            T.on('pageerror', e => errors.push(e.message)); T.on('dialog', d => { errors.push('dialog: ' + d.message()); d.dismiss(); });
            const A = await app.post({ action: 'createClass', ban: 1, nStudents: 8, groupSize: 4, exp: 'vrocket', stage: 99 });
            const B = await app.post({ action: 'createClass', ban: 2, nStudents: 8, groupSize: 4, exp: 'planck', stage: 99 });
            await T.goto(ROOT + 'projects/class-teacher.html#class=' + A.space + '&view=present');
            await T.waitForFunction(() => document.querySelector('#presentPane.ls-on .ls-slide'), null, { timeout: 15000 });
            await T.keyboard.press('ArrowRight');
            await until(() => { const l = doc(A.space).lesson; return !!(l && l.on && l.i >= 1); }, '앞 수업의 장을 넘긴 것이 수업 문서에 적힘');
            const was = doc(A.space).lesson;
            assert.equal(doc(B.space).lesson == null, true, '새 수업은 아직 발표한 적 없음');
            await T.evaluate(h => { location.hash = h; }, '#class=' + B.space + (to === 'present' ? '&view=present' : ''));
            await until(() => doc(A.space).lesson.on === false, to + ': 앞 수업의 👀 띠가 내려감 ' + JSON.stringify(doc(A.space).lesson));
            assert.equal(doc(A.space).lesson.stage, was.stage, '앞 수업은 멈춘 단계를 그대로 남김(다시 열면 그 자리에서)');
            if (to === 'qr') {
                await T.waitForTimeout(600);
                assert.equal(doc(B.space).lesson == null, true, 'QR 화면으로 간 새 수업 문서에는 아무것도 적히지 않음 ' + JSON.stringify(doc(B.space).lesson));
            } else {
                await T.waitForFunction(() => document.querySelector('#presentPane.ls-on .ls-slide'), null, { timeout: 15000 });
                await until(() => { const l = doc(B.space).lesson; return !!(l && l.on); }, '새 수업의 발표 보기가 열려 그 수업 문서에 적힘');
                const l = doc(B.space).lesson;
                assert.equal(l.i, 0, '새 수업은 제 첫 장에서 열림(앞 수업의 장 번호 ' + was.i + ' 를 물려받지 않음) ' + JSON.stringify(l));
                assert.doesNotMatch(String(l.key || ''), /^(my-)?vr-/, '새 수업 문서에 앞 수업(로켓)의 장 이름이 적히지 않음');
            }
            await c.close();
        }
        assert.deepEqual(errors, []);
    } finally {
        await browser.close(); api.close(); stat.close();
    }
});
