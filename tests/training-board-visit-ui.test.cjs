// 🎬 연수 전자칠판 안에서 로켓 · 플랑크 수업의 교사 화면 (2026-12-24 선생님 '교사용 전자칠판 화면은 안가져온거같아') — Playwright, 가짜 저장소
//  로그인한 전자칠판과 로그인 없이 연결한 전자칠판 둘 다: 장의 ▶ → 플랑크 발표 보기가 안에 뜸 → 안에서 넘기면 플랑크 수업 문서(학생 화면)가 따라옴
//  → ✕ 면 설명이 꺼지고 연수 장으로 → ▶ 다음 장
//  2026-12-28 '실험이 70퍼센트 분량': 같은 수업을 다음 교시에 다시 여는 장(key 끝 -2)은 멈춘 장에서 이어서 · 보고서 AI 시험 장: 도착하면 단계가 모두 열림
//  · 같은 단계를 여는 또 다른 장(🎓 AI 디펜스, key 끝 -2)도 7. 결론을 다시 엶
//  2026-12-28 교사 연수 가상 수업: 단계가 적힌 장(보고서 쓰기 · AI 시험 · 디펜스)에서 ▶ 는 바로 다음 장 — 예전에는 ▶ 가 학생 화면을 크게 열고 그 안의 ▶ 는 화면만 내려
//    강사가 안내에 없던 '✕ → ▶' 를 찾아야 했음. 학생 화면(설명 장 없이 7. 결론만) 크게 보기는 장의 '🔍 학생 화면 크게 보기' 단추로
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const { loadLabStore } = require('./fake-lab-store.cjs');
let chromium = null; try { ({ chromium } = require('playwright')); } catch (e) { /* 없으면 건너뜀 */ }
const ROOT = path.join(__dirname, '..'), ORIGIN = 'https://lab.test', SHOTS = process.env.VISIT_SHOTS || '';
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml' };
const QR = 'window.qrcode=function(){return{addData(){},make(){},createSvgTag(){return "<svg viewBox=\\"0 0 10 10\\"></svg>"}}};';

for (const board of [false, true]) test((board ? '로그인 없이 연결한 전자칠판' : '로그인한 전자칠판') + ': 연수 장에서 플랑크 교사 화면을 열고 돌아옴 · 다음 교시에 멈춘 장에서 이어서 · 결론을 여는 두 장', { skip: !chromium && 'playwright 없음', timeout: 240000 }, async () => {
    const app = loadLabStore(), browser = await chromium.launch(), errors = [];
    const teacher = { uid: 'teacher-1', google: true, teacher: true };
    try {
        const cls = await app.post({ action: 'createClass', ban: 1, nStudents: 4, groupSize: 2, exp: 'training', stage: 1 });
        const pk = cls.also.filter(x => x.exp === 'planck')[0];
        await app.post({ action: 'classStage', space: cls.space, stage: 99 });

        await app.post({ action: 'classLesson', space: cls.space, lesson: { on: true, stage: 'p1', i: 5, key: 'tr-go-planck', mode: 'phone' }, open: [] });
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

        // ── 2교시 끝의 플랑크 실험 장: ▶ 한 번 더 → 플랑크 수업의 교사 화면이 전자칠판 안에
        await title('플랑크 실험 ① 예상과 설계');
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
        assert.ok(t0); await title('플랑크 실험 ① 예상과 설계');
        // 안쪽에서 두 장을 더 넘겨 둠(첫 장의 풀이 → 둘째 장 → 셋째 장) — 3교시에 '멈춘 장'에서 이어지는지 보려고
        for (let n = 0; n < 2; n++) { const b = JSON.stringify((await planck()).lesson); await p.keyboard.press('ArrowRight'); await until(async () => JSON.stringify((await planck()).lesson) !== b, '안쪽 장 넘김 ' + n); }
        const stop = (await planck()).lesson;
        assert.ok(stop.on && stop.stage === 'purpose' && stop.i >= 1, '안쪽 장이 넘어가 있음 ' + JSON.stringify(stop));
        await p.click('#btnVisitClose');
        await until(async () => !(await planck()).lesson.on, '닫으면 플랑크 설명도 꺼짐');
        await until(async () => (await train()).lesson.reveal === false, '닫으면 참가자 화면도 연수 화면으로');
        assert.equal(Number((await planck()).stage), 1, '실험 장에서는 단계를 미리 열지 않음(강사가 안쪽에서 하나씩 엶)');
        // ── 3교시 첫 장(같은 수업을 다시 여는 장, key 끝 -2): 닫은 뒤 ▶ 는 다음 장으로 → 쉬는 시간에 전자칠판을 새로 고쳐도 그 장 → ▶ 한 번 더 → 2교시에 멈춘 장에서 이어서
        await p.waitForTimeout(300); await p.keyboard.press('ArrowRight'); await title('플랑크 실험 ② 측정과 h 구하기');
        await until(async () => (await train()).lesson.key === 'tr-go-planck-2', '3교시 첫 장이 수업 문서에 적힘');
        assert.equal((await train()).lesson.stage, 'p2', '다음 교시(단계)로 넘어감');
        await p.reload(); await title('플랑크 실험 ② 측정과 h 구하기');
        if (board) await p.waitForSelector('.ct-visit-open');
        assert.match(await p.getAttribute('#btnPNext', 'title'), /플랑크.*교사 화면 열기/);
        await p.keyboard.press('ArrowRight');
        await F.locator('#pSlides .ls-title').first().waitFor({ timeout: 20000 });
        await until(async () => { const r = await planck(); return r.lesson && r.lesson.on; }, '플랑크 설명이 다시 켜짐');
        const again = (await planck()).lesson;
        assert.deepEqual([again.stage, again.i, again.key || ''], [stop.stage, stop.i, stop.key || ''], '멈춘 장에서 이어짐');
        await until(async () => (await train()).lesson.reveal === true, '참가자 화면에도 다시 함께 열라고 알림');
        await p.click('#btnVisitClose');
        await until(async () => !(await planck()).lesson.on, '닫으면 플랑크 설명도 꺼짐');
        await p.waitForTimeout(300); await p.keyboard.press('ArrowRight');
        // ── 보고서 AI 시험 장(그 수업의 7. 결론을 여는 장): 도착하면 단계가 모두 열리고 옆 학생 화면도 7. 결론. ▶ 는 그대로 '다음'(교사 화면을 열지 않음)
        //   (2026-12-29 사용자 '일상생활에서 잘 쓰지 않는 말투가 많아': 제목의 'AI 시험' → 'AI 테스트', '교사 자리' → '교사 역할')
        await title('보고서 AI 테스트: “계산해 줘”');
        await until(async () => Number((await planck()).stage) >= 7, '보고서 AI 테스트 장에서 단계가 모두 열림');
        await p.frameLocator('#presentFrame').frameLocator('#tr-go iframe:not([hidden])').locator('nav.steps button[data-step="conclusion"][aria-selected="true"]').waitFor({ timeout: 20000 });
        assert.doesNotMatch(await p.getAttribute('#btnPNext', 'title'), /열기/, '단계가 적힌 장의 ▶ 는 다음 장');
        assert.equal(await p.evaluate(() => document.getElementById('btnPNext').classList.contains('good')), false, '▶ 가 초록(열기)이 아님');
        // 장의 단추: 설명 장 없이 7. 결론만 크게 (시범용) — 글자는 화면 높이의 2 % 이상, 장 안에 있음
        const peek = await p.evaluate(() => { const b = document.querySelector('#pSlides .ct-visit-open'), r = b.getBoundingClientRect(), s = document.querySelector('#pSlides .ls-slide').getBoundingClientRect();
            return { text: b.textContent, pct: parseFloat(getComputedStyle(b).fontSize) / innerHeight * 100, inside: r.top >= s.top - 1 && r.bottom <= s.bottom + 1 && r.left >= s.left - 1 && r.right <= s.right + 1 }; });
        assert.match(peek.text, /학생 화면 크게 보기.*7 결론/);
        assert.ok(peek.pct >= 2, '여는 단추 글자가 화면 높이의 2 % 이상: ' + peek.pct.toFixed(2));
        assert.ok(peek.inside, '여는 단추가 장 안에 있음');
        await p.click('#pSlides .ct-visit-open');
        const S = p.frameLocator('#ctVisit iframe').frameLocator('#presentFrame');
        await S.locator('nav.steps button[data-step="conclusion"][aria-selected="true"]').waitFor({ timeout: 20000 });
        assert.equal((await planck()).lesson.on, false, '참가자 화면을 비우지 않음');
        assert.equal(await p.evaluate(() => document.documentElement.classList.contains('ct-visiting')), true);
        // 크게 본 화면은 조를 고르지 않은 화면이라 🤖 AI에게 묻기 · 📤 최종 제출이 꺼져 있음 → 그 까닭이 화면 글로 보임
        //  (고친 판 예행연습: 까닭이 단추의 마우스 설명에만 있어, 전자칠판에서 시범을 보이려던 강사가 알 수 없었음)
        await S.locator('#rai-status').waitFor({ timeout: 20000 });
        assert.match(await S.locator('#rai-status').textContent(), /전자칠판 옆 학생 화면임.*AI에게 묻기.*최종 제출.*조·번호를 고른 학생 화면에서만 됨/);
        assert.equal(await S.locator('#rai-submit').isDisabled(), true, '크게 본 화면에서는 제출이 꺼져 있음');
        if (SHOTS) await p.screenshot({ path: SHOTS + '/' + (board ? '연결한-' : '') + '플랑크-결론.png' });
        await p.click('#btnVisitClose');
        assert.equal(await p.evaluate(() => document.documentElement.classList.contains('ct-visiting')), false);
        await title('보고서 AI 테스트: “계산해 줘”');
        await p.waitForTimeout(300); await p.keyboard.press('ArrowRight');
        // ── 🎓 AI 디펜스 장(같은 단계를 여는 또 다른 장, key 끝 -2): 옆 학생 화면이 다시 7. 결론. 크게 보지 않고 ▶ 한 번이면 다음 장
        await title('AI 디펜스: 내 보고서를 말로 설명하기');
        await until(async () => (await train()).lesson.key === 'tr-go-planck-conclusion-2', '참가자 화면에 새 장을 알림');
        await p.frameLocator('#presentFrame').frameLocator('#tr-go iframe:not([hidden])').locator('nav.steps button[data-step="conclusion"][aria-selected="true"]').waitFor({ timeout: 20000 });
        assert.match(await p.textContent('#pSlides .ct-visit-open'), /학생 화면 크게 보기/);
        await p.waitForTimeout(300); await p.keyboard.press('ArrowRight');
        await title('교사 역할 ③ 디펜스 답과 과정 기록');
        assert.equal(await p.locator('#ctVisit:not([hidden])').count(), 0, '▶ 로는 학생 화면이 크게 열리지 않음');
        await until(async () => (await train()).lesson.key === 'tr-desk-defense', '다음 장이 수업 문서에 적힘');
        assert.deepEqual(errors, []);
    } finally { await browser.close(); }
});

// 실험 등록의 visits 가 바뀌기 전에 만든 연수 수업(2026-12-24 전: 가족 필름통 로켓 + 플랑크)으로 진행하면
//  '로켓 실험 ① 설계 · 측정 · 가설 검증' 장이 여는 수업이 그 수업 문서에 없음 → 말없이 넘어가지 않고 그 장에 알림, ▶ 는 다음 장으로
test('예전에 만든 연수 수업: 체험 장에 \'함께 만들어지지 않음\' 알림 (2026-12-24)', { skip: !chromium && 'playwright 없음', timeout: 90000 }, async () => {
    const app = loadLabStore(), browser = await chromium.launch(), errors = [];
    const teacher = { uid: 'teacher-1', google: true, teacher: true };
    try {
        const cls = await app.post({ action: 'createClass', ban: 1, nStudents: 4, groupSize: 2, exp: 'training', stage: 1 });
        const doc = app.db.docs.get('labClasses/' + cls.space);
        assert.ok(doc.setup.visits.vrocket && doc.setup.visits.planck, '새로 만든 수업에는 고등 로켓 · 플랑크가 함께');
        doc.setup.visits = { rocket: doc.setup.visits.vrocket, planck: doc.setup.visits.planck };   // 예전 수업 모양
        await app.post({ action: 'classStage', space: cls.space, stage: 99 });
        await app.post({ action: 'classLesson', space: cls.space, lesson: { on: true, stage: 'rocket', i: 0, key: 'tr-go-vrocket', mode: 'phone' }, open: [] });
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
        await title('로켓 실험 ① 설계 · 측정 · 가설 검증');
        await p.waitForSelector('#pSlides .ct-visit-miss');
        assert.match(await p.textContent('#pSlides .ct-visit-miss'), /발포 비타민 로켓.*함께 만들어지지 않음.*새로 만들면/);
        assert.equal(await p.locator('.ct-visit-open').count(), 0, '여는 단추는 없음');
        assert.doesNotMatch(await p.getAttribute('#btnPNext', 'title'), /교사 화면 열기/);
        // 알림이 들어가도 장이 넘치지 않고 아래 줄과 겹치지 않음
        const fit = await p.evaluate(() => { const m = document.querySelector('#pSlides .ls-main'), s = document.querySelector('#pSlides .ls-slide'), n = document.querySelector('#pSlides .ct-visit-miss').getBoundingClientRect(), f = document.querySelector('#pSlides .ls-foot').getBoundingClientRect(); return { over: m.scrollHeight > m.clientHeight + 1 || s.scrollHeight > s.clientHeight + 1, gap: Math.round(f.top - n.bottom), h: Math.round(n.height) }; });
        assert.equal(fit.over, false, JSON.stringify(fit)); assert.ok(fit.h > 20 && fit.gap >= 0, JSON.stringify(fit));
        if (SHOTS) await p.screenshot({ path: SHOTS + '/예전-연수-수업-알림.png' });
        await p.keyboard.press('ArrowRight'); await title('로켓 실험 ② 보고서 쓰기');   // 다음 장(2교시 첫 장)도 같은 수업의 7. 결론을 여는 장 → 같은 알림
        assert.equal(await p.locator('#ctVisit').count(), 0, '교사 화면은 열리지 않음');
        await p.waitForSelector('#pSlides .ct-visit-miss');
        // 플랑크는 예전 수업에도 함께 있음 → 그 장에는 알림이 없고 여는 단추가 있음
        await app.post({ action: 'classLesson', space: cls.space, lesson: { on: true, stage: 'p1', i: 5, key: 'tr-go-planck', mode: 'phone' }, open: [] });
        await p.reload(); await title('플랑크 실험 ① 예상과 설계');
        await p.waitForSelector('.ct-visit-open');
        assert.equal(await p.locator('#pSlides .ct-visit-miss').count(), 0);
        assert.deepEqual(errors, []);
    } finally { await browser.close(); }
});

// 연수 전자칠판 안에 띄운 수업의 마지막 장에서 ▶ (2026-12-28 고친 판 예행연습)
//  그 수업은 뒤 교시에 다시 열리므로 여기서 마치면 안 됨 → 알림이 '수업 마치기' 가 아니라 위의 '✕ 연수 전자칠판' 을 가리킴
test('연수 안에 띄운 수업의 마지막 장: ▶ 알림이 \'✕ 연수 전자칠판\' 으로 돌아가라고 알림', { skip: !chromium && 'playwright 없음', timeout: 90000 }, async () => {
    const app = loadLabStore(), browser = await chromium.launch(), errors = [];
    const teacher = { uid: 'teacher-1', google: true, teacher: true };
    try {
        const cls = await app.post({ action: 'createClass', ban: 1, nStudents: 4, groupSize: 2, exp: 'training', stage: 1 });
        const pk = cls.also.filter(x => x.exp === 'planck')[0];
        await app.post({ action: 'classStage', space: cls.space, stage: 99 });
        await app.post({ action: 'classStage', space: pk.space, stage: 99 });
        // 플랑크 수업은 3교시 끝(7 결론의 마지막 장 '보고서 쓰기')에 멈춰 있음 → 다시 열면 그 장에서 이어짐
        const LC = require(path.join(ROOT, 'js/lesson-content/planck.js')).lesson, lastI = LC.stages.conclusion.length - 1;
        await app.post({ action: 'classLesson', space: pk.space, lesson: { on: false, stage: 'conclusion', i: lastI, key: LC.stages.conclusion[lastI].key || '', mode: 'look' }, open: [] });
        await app.post({ action: 'classLesson', space: cls.space, lesson: { on: true, stage: 'p2', i: 0, key: 'tr-go-planck-2', mode: 'phone' }, open: [] });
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
        await p.waitForFunction(() => /플랑크 실험 ②/.test((document.querySelector('#pSlides .ls-title') || {}).textContent || ''), null, { timeout: 20000 });
        await p.waitForTimeout(400); await p.keyboard.press('ArrowRight');
        const F = p.frameLocator('#ctVisit iframe');
        await F.locator('#pSlides .ls-title').first().waitFor({ timeout: 20000 });
        assert.match(await F.locator('#pSlides .ls-title').first().textContent(), /보고서 쓰기/, '멈춘 장(마지막 장)에서 이어짐');
        const back = await p.textContent('#btnVisitClose');
        await p.waitForTimeout(400); await p.keyboard.press('ArrowRight');
        await F.locator('#pToast:not([hidden])').waitFor({ timeout: 10000 });
        const toast = await F.locator('#pToast').textContent();
        assert.ok(toast.includes('이 수업의 마지막 장임') && toast.includes(back), '알림이 닫는 단추의 이름(' + back + ')을 그대로 가리킴: ' + toast);
        assert.doesNotMatch(toast, /수업 마치기/, '연수 안에서는 수업 마치기를 권하지 않음');
        assert.equal(app.db.docs.get('labClasses/' + pk.space).done || false, false, '플랑크 수업은 마치지 않은 채');
        await p.click('#btnVisitClose');
        await p.waitForTimeout(300); await p.keyboard.press('ArrowRight');
        await p.waitForFunction(() => /보고서 AI 테스트/.test((document.querySelector('#pSlides .ls-title') || {}).textContent || ''), null, { timeout: 20000 });
        assert.deepEqual(errors, []);
    } finally { await browser.close(); }
});
