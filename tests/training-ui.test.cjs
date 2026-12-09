// 교사 연수 — 전자칠판 설명 장(js/lesson-content/training.js) + 참여 교사 노트북(projects/training.html) (2026-12-09 '연수용 웹페이지')
const test = require('node:test');
const assert = require('node:assert/strict');
const { resize } = require('./ui-settle.cjs');
const fs = require('node:fs');
const path = require('node:path');
const { loadLabStore } = require('./fake-lab-store.cjs');
let chromium = null; try { ({ chromium } = require('playwright')); } catch (e) { /* 없으면 건너뜀 */ }

const ROOT = path.join(__dirname, '..');
const ORIGIN = 'https://lab.test';
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml' };
const QR = 'window.qrcode=function(){return{addData(){},make(){},createSvgTag(){return "<svg viewBox=\\"0 0 10 10\\"></svg>"}}};';
const SHOTS = process.env.TR_SHOTS;

async function newPage(browser, app, opt, teacher) {
    const ctx = await browser.newContext(Object.assign({ viewport: { width: 1366, height: 768 } }, opt || {}));
    await ctx.route('**/*', async route => {
        const u = new URL(route.request().url());
        if (u.hostname === 'script.google.com') {
            const req = route.request();
            const body = req.method() === 'POST' ? await app.post(req.postData() || '{}') : await app.get(Object.fromEntries(u.searchParams));
            return route.fulfill({ contentType: 'application/json', body: JSON.stringify(body), headers: { 'access-control-allow-origin': '*' } });
        }
        if (/cdn\.jsdelivr|cdnjs/.test(u.hostname)) return route.fulfill({ contentType: 'application/javascript', body: /qrcode/.test(u.pathname) ? QR : '' });
        if (u.origin !== ORIGIN) return route.abort();
        const file = path.join(ROOT, decodeURIComponent(u.pathname));
        if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return route.fulfill({ status: 404, body: '' });
        return route.fulfill({ contentType: TYPES[path.extname(file)] || 'application/octet-stream', body: fs.readFileSync(file) });
    });
    await ctx.addInitScript(t => {
        window.LAB_STORE_FAKE_URL = 'https://script.google.com/macros/s/FAKE_LAB_STORE/exec';
        try { if (t) localStorage.setItem('lab-store:fake-user', JSON.stringify({ uid: 'teacher-1', google: true, teacher: true })); } catch (e) { /* 무시 */ }
    }, !!teacher);
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('dialog', d => d.accept());
    return { page, errors };
}

test('연수 설명 장: 약속(80자·장마다 분·약 2시간) · 응답 물음 · 노트북 답 가리기 짝', () => {
    const { key, lesson } = require('../js/lesson-content/training.js');
    assert.equal(key, 'training');
    const LS = require('../js/lesson-slides.js').LessonSlides;
    assert.deepEqual(LS.check('training', lesson), []);
    const CC = require('../js/class-cloud.js');
    assert.deepEqual(Object.keys(lesson.stages), CC.gateSteps('training'), '단계 = 교사가 여는 단계');
    const text = h => String(h || '').replace(/<svg[\s\S]*?<\/svg>/g, '').replace(/<[^>]+>/g, '').replace(/&[a-z]+;/g, ' ').length;
    const all = Object.values(lesson.stages).flat();
    assert.deepEqual(all.map(s => [s.title, text(s.body) + text(s.ask), text(s.reveal)]).filter(x => x[1] > 80 || x[2] > 80), [], '80자 넘는 장');
    all.forEach(s => assert.ok(s.min > 0, s.title + ' 분'));
    const min = all.reduce((a, s) => a + s.min, 0);
    assert.ok(min >= 100 && min <= 130, '약 2시간: ' + min + '분');
    const resp = all.filter(s => s.resp);
    assert.ok(resp.length >= 4);
    resp.forEach(s => { assert.match(s.key, /^my-tr-/); const q = LS.respQ(s); assert.ok(q && !('answer' in q), s.title); assert.equal(s.mode, 'phone'); });
    const page = fs.readFileSync(path.join(ROOT, 'projects', 'training.html'), 'utf8');
    for (const k of ['tr-three', 'tr-criteria', 'tr-shortcut']) {
        assert.ok(all.some(s => s.key === k && s.reveal), k + ' 물음 장');
        assert.match(page, new RegExp('data-lesson-answer="' + k + '"'));
    }
    // 세 원칙 문장이 칠판(시작·마무리)과 노트북에 같게
    for (const t of ['꼭 지킬 규칙은', '이룰 결과는', '확인은']) assert.ok(page.includes(t) && JSON.stringify(lesson).includes(t), t);
});

test('연수 수업: 전자칠판 발표 보기 → 노트북 답 칸·막대 → 풀이를 열면 노트북 세 원칙이 열림 · 4K 넘침 없음', { skip: !chromium && 'playwright 없음', timeout: 240000 }, async () => {
    const app = loadLabStore();
    const browser = await chromium.launch();
    try {
        const cls = await app.post({ action: 'createClass', ban: 1, nStudents: 8, groupSize: 4, exp: 'training', stage: 1 });
        assert.equal(cls.ok, true, cls.error);
        const L = await newPage(browser, app);
        await L.page.goto(ORIGIN + '/projects/training.html?c=' + cls.classCode + '&s=' + cls.space);
        await L.page.waitForSelector('#cs-cpick:not([hidden])');
        await L.page.selectOption('#cs-cjo', '1'); await L.page.selectOption('#cs-cnum', '2'); await L.page.click('#cs-cjoin');
        await L.page.waitForSelector('#cs-cjoined:not([hidden])');
        // 열린 단계는 '시작' 하나 — 1부는 🔒
        assert.equal(await L.page.locator('nav.steps button[data-step="p1"].locked, nav.steps button[data-step="p1"][aria-disabled="true"]').count() > 0 || await L.page.evaluate(() => /🔒/.test(document.querySelector('nav.steps button[data-step="p1"]').textContent)), true, '1부 잠김');

        const T = await newPage(browser, app, { viewport: { width: 3840, height: 2160 } }, true);
        await T.page.goto(ORIGIN + '/projects/class-teacher.html#class=' + cls.space + '&view=present');
        await T.page.waitForSelector('#presentPane.ls-on #pSlides .ls-slide', { timeout: 20000 });
        assert.match(await T.page.textContent('#pSlides .ls-title'), /웹앱 하나로/);
        if (SHOTS) await T.page.screenshot({ path: SHOTS + '/1-전자칠판-첫장-4K.png' });
        // → 응답 물음 (AI 에게 맡겨 본 적)
        await T.page.keyboard.press('ArrowRight');
        await T.page.waitForFunction(() => document.querySelector('#pSlides .ls-choices'));
        await L.page.waitForSelector('.cs-resp:not([hidden]) .cs-resp-choices button', { timeout: 15000 });
        assert.match(await L.page.textContent('.cs-resp-q'), /AI 를 얼마나/);
        await L.page.click('.cs-resp-choices button[data-ch="1"]');
        await T.page.waitForFunction(() => [...document.querySelectorAll('#pSlides .ls-choices .ls-cnt')].map(e => e.textContent).join() === '0,1,0,0', null, { timeout: 15000 });
        if (SHOTS) { await T.page.screenshot({ path: SHOTS + '/2-전자칠판-응답모음-4K.png' }); await L.page.screenshot({ path: SHOTS + '/3-노트북-답칸-1366.png' }); }
        // 세 원칙 물음: 풀이 전에는 노트북에서도 가림 → 풀이를 열면 열림
        await T.page.keyboard.press('ArrowRight');   // 풀이(먼저 맡겨 본 적)
        await T.page.keyboard.press('ArrowRight');   // AI 는 이런 아이
        await T.page.waitForFunction(() => /이런 아이예요/.test(document.querySelector('#pSlides .ls-title').textContent));
        await T.page.keyboard.press('ArrowRight');
        await T.page.waitForFunction(() => /맡기려면/.test(document.querySelector('#pSlides .ls-title').textContent));
        await L.page.waitForFunction(() => document.querySelector('[data-lesson-answer="tr-three"]').classList.contains('cs-ans-hide'), null, { timeout: 15000 });
        if (SHOTS) await L.page.screenshot({ path: SHOTS + '/4-노트북-풀이전-가림-1366.png' });
        await T.page.keyboard.press('ArrowRight');
        await T.page.waitForSelector('#pSlides .ls-reveal');
        await L.page.waitForFunction(() => !document.querySelector('[data-lesson-answer="tr-three"]').classList.contains('cs-ans-hide'), null, { timeout: 15000 });
        if (SHOTS) await T.page.screenshot({ path: SHOTS + '/5-전자칠판-세원칙-4K.png' });
        // 모든 장을 풀이까지 4K 배율 100·150·200% 에 그려 넘침 없음
        for (const [w, h] of [[3840, 2160], [2560, 1440], [1920, 1080]]) {
            await resize(T.page, w, h);
            const r = await T.page.evaluate(() => {
                const d = LessonContent.get('training'), box = document.getElementById('pSlides'), bad = [];
                let n = 0, min = 1;
                const saved = box.innerHTML;
                Object.keys(d.stages).forEach(k => d.stages[k].forEach((sl, i) => [false, true].forEach(rev => {
                    if (rev && !sl.reveal) return;
                    n++;
                    box.innerHTML = LessonSlides.render(sl, rev, { i, n: d.stages[k].length, stageName: k });
                    const s = LessonSlides.fit(box), el = box.querySelector('.ls-slide');
                    min = Math.min(min, s);
                    if (el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1) bad.push(k + (i + 1) + (rev ? '풀이' : '') + ' 넘침');
                    if (s < 0.85) bad.push(k + (i + 1) + (rev ? '풀이' : '') + ' 글자 ' + s + '배');
                })));
                box.innerHTML = saved;
                return { n, min, bad };
            });
            assert.ok(r.n >= 35, '장 + 풀이 ' + r.n);
            assert.deepEqual(r.bad, [], w + '×' + h + ' (가장 작은 배율 ' + r.min + ')');
        }
        assert.deepEqual(L.errors, []); assert.deepEqual(T.errors, []);
    } finally {
        await browser.close();
    }
});

test('연수 노트북(수업 없이): 1366 한 화면 · 끌어 놓기·누르고 놓기로 부탁 글 · 규칙 카드 맞춰 보기 · 375px 가로 스크롤 없음', { skip: !chromium && 'playwright 없음', timeout: 120000 }, async () => {
    const app = loadLabStore();
    const browser = await chromium.launch();
    try {
        const S = await newPage(browser, app);
        const pg = S.page;
        await pg.goto(ORIGIN + '/projects/training.html');
        assert.equal(await pg.locator('.cs-band, #cs-cpick:not([hidden])').count(), 0, '수업 없이 연 화면엔 조 고르기 없음');
        for (const st of ['intro', 'p1', 'p2', 'p3', 'wrap']) {
            await pg.click('nav.steps button[data-step="' + st + '"]');
            const h = await pg.evaluate(() => document.documentElement.scrollHeight);
            assert.ok(h <= 768, st + ' 높이 ' + h + ' (1366×768 한 화면)');
        }
        await pg.click('nav.steps button[data-step="p3"]');
        await pg.click('#tr-p3tabs button[data-tab="seed"]');
        // 끌어 놓기(마우스): '학생 이름·학번은 받지 않아요' → 🔒
        const drag = async (sel, zone) => {
            const a = await pg.locator(sel).boundingBox(), b = await pg.locator(zone).boundingBox();
            await pg.mouse.move(a.x + a.width / 2, a.y + a.height / 2); await pg.mouse.down();
            await pg.mouse.move(a.x + 40, a.y + 20, { steps: 4 });
            await pg.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 8 });
            if (SHOTS && zone.includes('goal')) await pg.screenshot({ path: SHOTS + '/6-노트북-끌어놓기-1366.png' });
            await pg.mouse.up();
        };
        await drag('#tr-tray .tr-chip[data-id="c1"]', '#tr-zones .tr-zone[data-zone="rule"]');
        assert.equal(await pg.locator('#tr-zones [data-zone="rule"] .tr-chip[data-id="c1"]').count(), 1);
        await drag('#tr-tray .tr-chip[data-id="c11"]', '#tr-zones .tr-zone[data-zone="goal"]');
        assert.match(await pg.textContent('#tr-seed-tips'), /숫자가 하나도 없어요/);
        assert.match(await pg.textContent('#tr-seed-tips'), /흐린 말/);
        // 누르고 → 칸 누르기
        await pg.click('#tr-tray .tr-chip[data-id="c4"]');
        await pg.click('#tr-zones .tr-zone[data-zone="goal"] h3');
        await drag('#tr-zones .tr-zone[data-zone="goal"] .tr-chip[data-id="c11"]', '#tr-tray');   // 흐린 말은 조각 상자로 되돌림
        assert.equal(await pg.locator('#tr-tray .tr-chip[data-id="c11"]').count(), 1);
        await pg.click('#tr-tray .tr-chip[data-id="c8"]');
        await pg.click('#tr-zones .tr-zone[data-zone="check"]');
        assert.match(await pg.textContent('#tr-seed-tips'), /세 칸이 다 찼어요/);
        await pg.click('#tr-make');
        const txt = await pg.textContent('#tr-pop .tr-pre');
        assert.match(txt, /\[꼭 지킬 것\]\n- 학생 이름·학번은 받지 않아요/);
        assert.match(txt, /\[이룰 결과 — 이게 되면 끝\]\n- 전자칠판 한 장에 글 80자 안/);
        assert.match(txt, /\[확인 방법\]\n- 고치기 전·후 화면 사진을 보여 줘요/);
        if (SHOTS) await pg.screenshot({ path: SHOTS + '/7-노트북-부탁글-팝업-1366.png' });
        await pg.keyboard.press('Escape');
        // 🌳 규칙 카드: 모두 새 안내문 자리에 → 12/12
        await pg.click('#tr-p3tabs button[data-tab="tree"]');
        const ans = { r1: 'rule', r2: 'rule', r3: 'rule', r4: 'drop', r5: 'goal', r6: 'goal', r7: 'check', r8: 'check', r9: 'drop', r10: 'drop', r11: 'check', r12: 'goal' };
        await pg.click('#tr-compare');
        assert.match(await pg.textContent('#tr-tree-msg'), /12장이 남았어요/);
        for (const [id, z] of Object.entries(ans)) {
            if (id === 'r4') { await drag('#tr-cards .tr-chip[data-id="r4"]', '#tr-bins .tr-zone[data-zone="rule"]'); continue; }   // 하나는 틀리게
            await pg.click('#tr-cards .tr-chip[data-id="' + id + '"]'); await pg.click('#tr-bins .tr-zone[data-zone="' + z + '"] h3');
        }
        assert.equal(await pg.textContent('#tr-rule-n'), '4 / 7');
        await pg.click('#tr-compare');
        assert.match(await pg.textContent('#tr-tree-msg'), /11 \/ 12/);
        assert.match(await pg.textContent('#tr-tree-msg'), /🔒 에 4장/);
        await pg.click('#tr-bins .tr-chip[data-id="r4"]');
        assert.match(await pg.textContent('#tr-pop'), /빼도 됨/);
        if (SHOTS) await pg.screenshot({ path: SHOTS + '/8-노트북-규칙카드-까닭-1366.png' });
        await pg.keyboard.press('Escape');
        await pg.click('#tr-p3tabs button[data-tab="tree"]');
        await pg.locator('.tab-panel[data-tab="tree"] .tr-done').click();
        await pg.click('nav.steps button[data-step="wrap"]');
        assert.match(await pg.textContent('#tr-mine'), /11 \/ 12/);
        // 다시 열어도 남아 있음
        await pg.reload();
        await pg.click('nav.steps button[data-step="wrap"]');
        assert.match(await pg.textContent('#tr-mine'), /부탁 글 만듦/);
        // 폰 폭: 가로 스크롤 없음
        await pg.setViewportSize({ width: 375, height: 800 });
        for (const st of ['intro', 'p1', 'p2', 'p3', 'wrap']) {
            await pg.click('nav.steps button[data-step="' + st + '"]');
            assert.equal(await pg.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0, st + ' 375px 가로 스크롤');
        }
        assert.deepEqual(S.errors, []);
    } finally {
        await browser.close();
    }
});
