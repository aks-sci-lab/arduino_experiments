// 🎬 연수 전자칠판 안에서 로켓 · 플랑크 수업의 교사 화면 (2026-12-24 선생님 '교사용 전자칠판 화면은 안가져온거같아') — Playwright, 가짜 저장소
//  로그인한 전자칠판과 로그인 없이 연결한 전자칠판 둘 다: 장의 ▶ → 플랑크 발표 보기가 안에 뜸 → 안에서 넘기면 플랑크 수업 문서(학생 화면)가 따라옴
//  → ✕ 면 설명이 꺼지고 연수 장으로 → ▶ 다음 장 · 보고서 AI 미션 장: 도착하면 단계가 모두 열리고, ▶ 면 설명 장 없이 7. 결론만
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const { loadLabStore } = require('./fake-lab-store.cjs');
let chromium = null; try { ({ chromium } = require('playwright')); } catch (e) { /* 없으면 건너뜀 */ }
const ROOT = path.join(__dirname, '..'), ORIGIN = 'https://lab.test', SHOTS = process.env.VISIT_SHOTS || '';
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml' };
const QR = 'window.qrcode=function(){return{addData(){},make(){},createSvgTag(){return "<svg viewBox=\\"0 0 10 10\\"></svg>"}}};';

for (const board of [false, true]) test((board ? '로그인 없이 연결한 전자칠판' : '로그인한 전자칠판') + ': 연수 장에서 플랑크 교사 화면을 열고 돌아옴', { skip: !chromium && 'playwright 없음', timeout: 150000 }, async () => {
    const app = loadLabStore(), browser = await chromium.launch(), errors = [];
    const teacher = { uid: 'teacher-1', google: true, teacher: true };
    try {
        const cls = await app.post({ action: 'createClass', ban: 1, nStudents: 4, groupSize: 2, exp: 'training', stage: 1 });
        const pk = cls.also.filter(x => x.exp === 'planck')[0];
        await app.post({ action: 'classStage', space: cls.space, stage: 99 });

        await app.post({ action: 'classLesson', space: cls.space, lesson: { on: true, stage: 'p1', i: 0, key: 'tr-go-planck', mode: 'phone' }, open: [] });
        const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
        await ctx.route('**/*', async route => {
            const u = new URL(route.request().url());
            if (u.hostname === 'script.google.com') {
                const req = route.request(), auth = req.headers()['x-lab-auth'];
                const body = req.method() === 'POST' ? await app.post(req.postData() || '{}', auth ? JSON.parse(auth) : undefined) : await app.get(Object.fromEntries(u.searchParams));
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
            if (t) localStorage.setItem('lab-store:fake-user', JSON.stringify(t));
        }, board ? null : teacher);
        const p = await ctx.newPage(); p.on('pageerror', e => errors.push(e.message)); p.on('dialog', d => d.accept());
        if (board) {
            await p.goto(ORIGIN + '/projects/class-teacher.html');
            await p.click('#btnBoardStart');
            await p.waitForFunction(() => /^\d{3} \d{3}$/.test(document.getElementById('bpCode').textContent));
            const r = await app.post({ action: 'boardLink', space: cls.space, code: (await p.textContent('#bpCode')).replace(/\D/g, '') });
            assert.ok(r.ok, r.error);
        } else await p.goto(ORIGIN + '/projects/class-teacher.html#class=' + cls.space + '&view=present');
        const title = async re => p.waitForFunction(s => new RegExp(s).test((document.querySelector('#pSlides .ls-title') || {}).textContent || ''), re, { timeout: 20000 });
        const planck = () => app.get({ action: 'joinInfo', space: pk.space }), train = () => app.get({ action: 'joinInfo', space: cls.space });
        const until = async (f, say) => { for (let i = 0; i < 80; i++) { if (await f()) return; await p.waitForTimeout(150); } assert.fail(say + ' ' + JSON.stringify(await planck()) + errors.join(';')); };

        await title('플랑크 수업 체험');
        assert.equal(await p.isVisible('.ct-visit-open'), true, '장에 여는 단추');
        assert.match(await p.getAttribute('#btnPNext', 'title'), /플랑크.*교사 화면 열기/);
        await p.keyboard.press('ArrowRight');
        const F = p.frameLocator('#ctVisit iframe');
        await F.locator('#pSlides .ls-title').first().waitFor({ timeout: 20000 });
        await until(async () => { const r = await planck(); return r.lesson && r.lesson.on; }, '플랑크 학생 화면이 따라옴');
        await until(async () => (await train()).lesson.reveal === true, '참가자 화면에도 함께 열라고 알림');
        if (SHOTS) await p.screenshot({ path: SHOTS + '/' + (board ? '연결한-' : '') + '플랑크-교사-화면.png' });
        const i0 = (await planck()).lesson.i, t0 = await F.locator('#pSlides .ls-title').first().textContent();
        await p.evaluate(() => { document.activeElement.blur(); window.focus(); });   // 초점이 바깥에 남아 있어도 안쪽 장이 넘어감
        await p.keyboard.press('ArrowRight');
        await until(async () => { const r = await planck(); return r.lesson.i !== i0 || r.lesson.reveal; }, '안쪽에서 넘김');
        assert.ok(t0); await title('플랑크 수업 체험');
        await p.click('#btnVisitClose');
        await until(async () => !(await planck()).lesson.on, '닫으면 플랑크 설명도 꺼짐');
        await until(async () => (await train()).lesson.reveal === false, '닫으면 참가자 화면도 연수 화면으로');
        await p.keyboard.press('ArrowRight'); await title('변인을 정해야');
        // 변인 카드 장: 5. 데이터까지만 열림 (모두 열면 카드를 고르지 않아도 넘어감). 옆 학생 화면에도 그 단계가 보임
        await until(async () => Number((await planck()).stage) === 5, '과정 다음 단계까지만 열림');
        await p.frameLocator('#presentFrame').frameLocator('#tr-go iframe:not([hidden])').locator('nav.steps button[data-step="procedure"][aria-selected="true"]').waitFor({ timeout: 20000 });
        await p.keyboard.press('ArrowRight');
        await p.frameLocator('#ctVisit iframe').frameLocator('#presentFrame').locator('nav.steps button[data-step="procedure"][aria-selected="true"]').waitFor({ timeout: 20000 });
        await p.click('#btnVisitClose'); await p.waitForTimeout(300); await p.keyboard.press('ArrowRight');
        await title('보고서 AI 깨보기');
        await until(async () => Number((await planck()).stage) >= 7, '미션 장에서 단계가 모두 열림');
        await p.keyboard.press('ArrowRight');
        const S = p.frameLocator('#ctVisit iframe').frameLocator('#presentFrame');
        await S.locator('nav.steps button[data-step="conclusion"][aria-selected="true"]').waitFor({ timeout: 20000 });
        assert.equal((await planck()).lesson.on, false, '참가자 화면을 비우지 않음');
        if (SHOTS) await p.screenshot({ path: SHOTS + '/' + (board ? '연결한-' : '') + '플랑크-결론.png' });
        await p.click('#btnVisitClose');
        assert.equal(await p.evaluate(() => document.documentElement.classList.contains('ct-visiting')), false);
        assert.deepEqual(errors, []);
    } finally { await browser.close(); }
});

// 실험 등록의 visits 가 바뀌기 전에 만든 연수 수업(2026-12-24 전: 가족 필름통 로켓 + 플랑크)으로 진행하면
//  '발포 비타민 로켓 수업 체험' 장이 여는 수업이 그 수업 문서에 없음 → 말없이 넘어가지 않고 그 장에 알림, ▶ 는 다음 장으로
test('예전에 만든 연수 수업: 체험 장에 \'함께 만들어지지 않았어요\' 알림 (2026-12-24)', { skip: !chromium && 'playwright 없음', timeout: 90000 }, async () => {
    const app = loadLabStore(), browser = await chromium.launch(), errors = [];
    const teacher = { uid: 'teacher-1', google: true, teacher: true };
    try {
        const cls = await app.post({ action: 'createClass', ban: 1, nStudents: 4, groupSize: 2, exp: 'training', stage: 1 });
        const doc = app.db.docs.get('labClasses/' + cls.space);
        assert.ok(doc.setup.visits.vrocket && doc.setup.visits.planck, '새로 만든 수업에는 고등 로켓 · 플랑크가 함께');
        doc.setup.visits = { rocket: doc.setup.visits.vrocket, planck: doc.setup.visits.planck };   // 예전 수업 모양
        await app.post({ action: 'classStage', space: cls.space, stage: 99 });
        await app.post({ action: 'classLesson', space: cls.space, lesson: { on: true, stage: 'rocket', i: 2, key: 'tr-go-vrocket', mode: 'phone' }, open: [] });
        const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
        await ctx.route('**/*', async route => {
            const u = new URL(route.request().url());
            if (u.hostname === 'script.google.com') {
                const req = route.request(), auth = req.headers()['x-lab-auth'];
                const body = req.method() === 'POST' ? await app.post(req.postData() || '{}', auth ? JSON.parse(auth) : undefined) : await app.get(Object.fromEntries(u.searchParams));
                return route.fulfill({ contentType: 'application/json', body: JSON.stringify(body), headers: { 'access-control-allow-origin': '*' } });
            }
            if (/cdn\.jsdelivr|cdnjs/.test(u.hostname)) return route.fulfill({ contentType: 'application/javascript', body: /qrcode/.test(u.pathname) ? QR : '' });
            if (u.origin !== ORIGIN) return route.abort();
            const file = path.join(ROOT, decodeURIComponent(u.pathname));
            if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return route.fulfill({ status: 404, body: '' });
            return route.fulfill({ contentType: TYPES[path.extname(file)] || 'application/octet-stream', body: fs.readFileSync(file) });
        });
        await ctx.addInitScript(t => { window.LAB_STORE_FAKE_URL = 'https://script.google.com/macros/s/FAKE_LAB_STORE/exec'; localStorage.setItem('lab-store:fake-user', JSON.stringify(t)); }, teacher);
        const p = await ctx.newPage(); p.on('pageerror', e => errors.push(e.message)); p.on('dialog', d => d.accept());
        await p.goto(ORIGIN + '/projects/class-teacher.html#class=' + cls.space + '&view=present');
        const title = async re => p.waitForFunction(s => new RegExp(s).test((document.querySelector('#pSlides .ls-title') || {}).textContent || ''), re, { timeout: 20000 });
        await title('발포 비타민 로켓 수업 체험');
        await p.waitForSelector('#pSlides .ct-visit-miss');
        assert.match(await p.textContent('#pSlides .ct-visit-miss'), /발포 비타민 로켓.*함께 만들어지지 않았어요.*새로 만들면/);
        assert.equal(await p.locator('.ct-visit-open').count(), 0, '여는 단추는 없음');
        assert.doesNotMatch(await p.getAttribute('#btnPNext', 'title'), /교사 화면 열기/);
        // 알림이 들어가도 장이 넘치지 않고 아래 줄과 겹치지 않음
        const fit = await p.evaluate(() => { const m = document.querySelector('#pSlides .ls-main'), s = document.querySelector('#pSlides .ls-slide'), n = document.querySelector('#pSlides .ct-visit-miss').getBoundingClientRect(), f = document.querySelector('#pSlides .ls-foot').getBoundingClientRect(); return { over: m.scrollHeight > m.clientHeight + 1 || s.scrollHeight > s.clientHeight + 1, gap: Math.round(f.top - n.bottom), h: Math.round(n.height) }; });
        assert.equal(fit.over, false, JSON.stringify(fit)); assert.ok(fit.h > 20 && fit.gap >= 0, JSON.stringify(fit));
        if (SHOTS) await p.screenshot({ path: SHOTS + '/예전-연수-수업-알림.png' });
        await p.keyboard.press('ArrowRight'); await title('가장 인상 깊었던 장치');
        assert.equal(await p.locator('#ctVisit').count(), 0, '교사 화면은 열리지 않음');
        // 플랑크는 예전 수업에도 함께 있음 → 그 장에는 알림이 없고 여는 단추가 있음
        await app.post({ action: 'classLesson', space: cls.space, lesson: { on: true, stage: 'p1', i: 0, key: 'tr-go-planck', mode: 'phone' }, open: [] });
        await p.reload(); await title('플랑크 수업 체험');
        await p.waitForSelector('.ct-visit-open');
        assert.equal(await p.locator('#pSlides .ct-visit-miss').count(), 0);
        assert.deepEqual(errors, []);
    } finally { await browser.close(); }
});
