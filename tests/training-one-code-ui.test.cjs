// 교사 연수: 코드 하나로 한 번만 입장 (2026-12-24 사용자 '그냥 하나로 하는게 좋지 않을까')
// 연수 수업을 만들면 로켓 · 플랑크 수업도 함께 만들어지고, 강사가 체험 장을 띄우면 참여 화면 위에 그 수업이 저절로 열림. 🔍 수업 흐름 점검에서도 같음
// 로켓은 고등 발포 비타민 로켓(vrocket) — 2026-12-24 사용자 '불러 올 로켓 실험은 고등 버전으로 바꾸고' (예전에는 가족 체험 필름통 로켓: 팀 수업 · 폰에만 열림)
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const { loadLabStore } = require('./fake-lab-store.cjs');
const LM = require('../tools/lesson-match.cjs');
let chromium = null; try { ({ chromium } = require('playwright')); } catch (e) { /* 없으면 건너뜀 */ }
const REPO = path.join(__dirname, '..'), ORIGIN = 'https://lab.test';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml' };
const make = (app, o) => app.post(Object.assign({ action: 'createClass', ban: 1, nStudents: 8, groupSize: 4, exp: 'training', stage: 1, aiLimit: 5 }, o));

test('연수 수업을 만들면 발포 비타민 로켓(고등) · 플랑크 수업도 같은 인원 · 조로 만들고 코드를 연수 수업에 적음', async () => {
    const app = loadLabStore(), r = await make(app);
    assert.equal(r.ok, true, r.error);
    assert.deepEqual(r.also.map(x => [x.exp, x.mode, x.groups.length, x.stage, x.aiLimit]), [['vrocket', '', 2, 1, 5], ['planck', '', 2, 1, 5]]);
    assert.deepEqual(r.setup.visits, { vrocket: { c: r.also[0].classCode, s: r.also[0].space }, planck: { c: r.also[1].classCode, s: r.also[1].space } });
    // 학생이 받는 수업 정보에도 있고, 다른 실험은 예전 그대로 하나만
    assert.deepEqual((await app.post({ action: 'joinInfo', 'class': r.classCode })).setup.visits, r.setup.visits);
    const p = await make(app, { exp: 'planck' });
    assert.equal(p.also, undefined); assert.equal(p.setup, null);
    assert.equal([...app.db.docs.keys()].filter(k => /^labClasses\/[^/]+$/.test(k)).length, 4);
});

test('중간에 실패하면 먼저 만든 수업을 지움', async () => {
    const app = loadLabStore(), set = app.db.set;
    let n = 0;
    app.db.set = function (p) { if (/^labClasses\/[^/]+$/.test(p) && ++n === 3) return Promise.reject(new Error('끊김')); return set.apply(this, arguments); };
    const r = await make(app).catch(e => ({ ok: false, error: e.message }));
    assert.equal(r.ok, false);
    assert.equal(n, 3);
    assert.deepEqual([...app.db.docs.keys()].filter(k => /^labClass/.test(k)), []);
});

test('참가자: 연수에 한 번 입장 → 실험 장에서 로켓 · 플랑크가 조 · 번호 그대로 저절로 열리고 다음 장에서 접힘 · 다음 교시에 다시 열림', { skip: !chromium && 'playwright 없음', timeout: 300000 }, async () => {
    const app = loadLabStore(), cls = await make(app), browser = await chromium.launch(), errors = [];
    try {
        const join = async (view, num, extra) => {
            const c = await browser.newContext({ viewport: view });
            await c.route('**/*', async route => {
                const u = new URL(route.request().url());
                if (u.hostname === 'script.google.com') {
                    const req = route.request(), r = req.method() === 'POST' ? await app.post(req.postData() || '{}') : await app.get(Object.fromEntries(u.searchParams));
                    return route.fulfill({ contentType: 'application/json', body: JSON.stringify(r), headers: { 'access-control-allow-origin': '*' } });
                }
                const f = path.join(REPO, decodeURIComponent(u.pathname));
                if (u.origin !== ORIGIN || !fs.existsSync(f)) return route.fulfill({ status: 200, contentType: 'text/javascript', body: '' });
                return route.fulfill({ contentType: (TYPES[path.extname(f)] || 'text/plain') + '; charset=utf-8', body: fs.readFileSync(f) });
            });
            await c.addInitScript(() => { window.LAB_STORE_FAKE_URL = 'https://script.google.com/macros/s/FAKE_LAB_STORE/exec'; });
            const p = await c.newPage(); p.on('pageerror', e => errors.push(e.message));
            await p.goto(ORIGIN + '/projects/training.html?c=' + cls.classCode + '&s=' + cls.space + (extra || ''));
            await p.waitForSelector('#cs-cpick:not([hidden])');
            await p.selectOption('#cs-cjo', '2'); await p.selectOption('#cs-cnum', String(num)); await p.click('#cs-cjoin');
            await p.waitForSelector('.cs-chip:visible, #cs-cjoined:visible');
            return p;
        };
        const slide = (stage, n, key, reveal) => app.post({ action: 'classStage', space: cls.space, stage: n }).then(() => app.post({ action: 'classLesson', space: cls.space, lesson: { on: true, stage, i: 1, key, mode: 'phone', reveal: !!reveal }, open: [] }));
        const L = await join({ width: 1366, height: 768 }, 1), P = await join({ width: 390, height: 844 }, 2, '&device=phone');
        // 1교시: 발포 비타민 로켓(고등)은 노트북 · 폰 모두에 조 · 번호 그대로 열림 (팀 수업이 아니라서 팀 이름 칸 · 수업 코드 칸 없음)
        // 장에 도착하기만 했을 때는 그대로, 강사가 ▶ 로 전자칠판에 교사 화면을 열면(reveal) 함께 열림 (2026-12-24)
        await slide('rocket', 2, 'tr-go-vrocket');
        for (const p of [L, P]) await p.waitForSelector('.step-panel[data-step="rocket"]:visible', { timeout: 40000 });
        await P.waitForTimeout(1000);
        for (const p of [L, P]) assert.equal(await p.isVisible('#tr-go'), false, '전자칠판보다 먼저 열리지 않음');
        for (const p of [L, P]) assert.equal(await p.locator('.tr-enter:visible').count(), 0, '강사가 열기 전에는 여는 단추도 없음');
        assert.equal(await L.isVisible('#tr-join-vrocket'), false, '수업 코드 칸 없음');
        await slide('rocket', 2, 'tr-go-vrocket', true);
        for (const [p, seat] of [[L, /2조 1번/], [P, /2조 2번/]]) {
            await p.waitForSelector('#tr-go:not([hidden]) iframe', { timeout: 40000 });
            const V = p.frameLocator('#tr-go iframe:not([hidden])');
            await V.locator('.cs-chip:visible, #cs-cjoined:visible').waitFor({ timeout: 20000 });
            assert.match(await V.locator('#cs-cjoined').textContent(), seat);
            assert.match(await V.locator('h1').first().textContent(), /발포 비타민 로켓/);
        }
        assert.equal(await P.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0);
        // 2교시 첫 장(로켓 수업의 7. 결론을 여는 장): 연수 단계가 넘어가면서 노트북 · 폰이 바로 그 수업의 7. 결론으로 열림.
        //  이어지는 장(보고서 AI 시험, 같은 단계를 여는 또 다른 장 — key 끝 -2)도 도착하면 다시 7. 결론 (2026-12-28 '인사이트는 4교시에 모음': 로켓 평가가 2교시 앞에)
        await app.post({ action: 'classStage', space: cls.also.filter(x => x.exp === 'vrocket')[0].space, stage: 99 });   // 전자칠판이 그 장에 오면 여는 것(js/class-teacher.js visitStage)을 대신함
        for (const key of ['tr-go-vrocket-conclusion', 'tr-go-vrocket-conclusion-2']) {
            await slide('p1', 3, key);
            for (const p of [L, P]) {
                await p.waitForSelector('#tr-go:not([hidden]) iframe[src*="vitamin-rocket"]:not([hidden])', { timeout: 40000 });
                const V = p.frameLocator('#tr-go iframe:not([hidden])');
                await V.locator('nav.steps button[data-step="conclusion"][aria-selected="true"]').waitFor({ timeout: 40000 });
                await V.locator('nav.steps button[data-step="purpose"]').click();   // 다른 단계를 보다가도 다음 장이 오면 다시 7. 결론
                await V.locator('nav.steps button[data-step="purpose"][aria-selected="true"]').waitFor({ timeout: 10000 });
            }
        }
        assert.equal(await L.locator('#tr-go iframe[src*="vitamin-rocket"]').count(), 1, '1교시에 연 그 화면을 다시 씀');
        // 뒤이은 응답 질문 장: 화면은 접혀도 쓰던 보고서로 돌아가는 버튼이 남음 (2026-12-30 연수 가상 검증: 7명이 제출을 못 마치고 멈춤)
        await slide('p1', 3, 'my-tr-ai');
        for (const p of [L, P]) {
            await p.waitForSelector('#tr-go', { state: 'hidden', timeout: 40000 });
            await p.waitForSelector('.tr-enter[data-exp="vrocket"]:visible', { timeout: 10000 });
        }
        await L.click('.tr-enter[data-exp="vrocket"]:visible');
        await L.waitForSelector('#tr-go:not([hidden]) iframe[src*="vitamin-rocket"]:not([hidden])', { timeout: 10000 });
        await L.click('#tr-go-close');
        // 2교시 끝: 노트북에 플랑크가 조 · 번호 그대로 열림
        await slide('p1', 3, 'tr-go-planck', true);
        await L.waitForSelector('#tr-go:not([hidden]) iframe[src*="planck-led"]:not([hidden])', { timeout: 40000 });   // 로켓 화면이 플랑크로 바뀔 때까지
        const F = L.frameLocator('#tr-go iframe:not([hidden])');
        await F.locator('.cs-chip:visible, #cs-cjoined:visible').waitFor({ timeout: 20000 });
        assert.match(await F.locator('#cs-cjoined').textContent(), /2조 1번/);
        // ✕ 로 접으면 연수 화면, 같은 장에서는 다시 저절로 열리지 않고 단추로 다시 엶. 그 화면의 '← 메인 페이지' 도 연수 화면으로
        await L.click('#tr-go-close'); await L.waitForTimeout(1500);
        assert.equal(await L.isVisible('#tr-go'), false);
        await L.click('.tr-enter[data-exp="planck"]:visible');   // 여는 단추는 2 · 3교시 화면에 하나씩 — 지금 단계의 것
        await F.locator('a.back').first().click();
        assert.equal(await L.isVisible('#tr-go'), false);
        assert.match(L.url(), /training\.html/);
        await L.click('.tr-enter[data-exp="planck"]:visible');
        // 강사가 교사 화면을 닫으면 함께 접히고, 할 일 단계가 적힌 장은 도착하면 바로 열림
        await slide('p1', 3, 'tr-go-planck');
        await L.waitForSelector('#tr-go', { state: 'hidden', timeout: 40000 });
        await slide('p1', 3, 'tr-go-planck-purpose');
        await L.waitForSelector('#tr-go:not([hidden])', { timeout: 40000 });
        // 다음 장(설명)으로 가면 접힘
        await slide('p1', 3, '');
        await L.waitForSelector('#tr-go', { state: 'hidden', timeout: 40000 });
        // 3교시 (2026-12-28 같은 수업을 두 교시에 이어서): 참여 화면이 3교시 단계로 넘어가 있고, 같은 수업을 다시 여는 장(key 끝 -2)도 강사가 열면 함께 열림
        await slide('p2', 4, 'tr-go-planck-2');
        await L.waitForSelector('.step-panel[data-step="p2"]:visible', { timeout: 40000 });
        await L.waitForTimeout(800);
        assert.equal(await L.locator('.tr-enter:visible').count(), 0, '강사가 열기 전에는 여는 단추 없음');
        assert.equal(await L.isVisible('#tr-go'), false, '강사가 열기 전에는 그대로');
        await slide('p2', 4, 'tr-go-planck-2', true);
        await L.waitForSelector('#tr-go:not([hidden]) iframe[src*="planck-led"]:not([hidden])', { timeout: 40000 });
        assert.equal(await L.locator('#tr-go iframe[src*="planck-led"]').count(), 1, '2교시에 연 그 화면을 다시 씀(새로 열지 않음 — 쓰던 글 · 보던 자리 그대로)');
        // 7. 결론을 여는 장 → 같은 단계를 여는 또 다른 장(🎓 AI 디펜스, key 끝 -2): 둘 다 도착하면 그 수업의 7. 결론으로 열림
        await app.post({ action: 'classStage', space: cls.also.filter(x => x.exp === 'planck')[0].space, stage: 99 });   // 전자칠판이 그 장에 오면 여는 것(js/class-teacher.js visitStage)을 대신함
        for (const key of ['tr-go-planck-conclusion', 'tr-go-planck-conclusion-2']) {
            await slide('p2', 4, key);
            await L.waitForSelector('#tr-go:not([hidden])', { timeout: 40000 });
            await F.locator('nav.steps button[data-step="conclusion"][aria-selected="true"]').waitFor({ timeout: 40000 });
            await F.locator('nav.steps button[data-step="purpose"]').click();   // 다른 단계를 보다가도 다음 장이 오면 다시 7. 결론
            await F.locator('nav.steps button[data-step="purpose"][aria-selected="true"]').waitFor({ timeout: 10000 });
        }
        await slide('p2', 4, '');
        await L.waitForSelector('#tr-go', { state: 'hidden', timeout: 40000 });
        assert.deepEqual(errors, []);
    } finally { await browser.close(); }
});

test('🔍 수업 흐름 점검: 연수의 로켓 · 플랑크 장에서 학생 화면이 멈춰 있지 않고 그 수업에 들어가 있음', { skip: !chromium && 'playwright 없음', timeout: 420000 }, async () => {
    const browser = await chromium.launch();
    try {
        const { page, errors } = await LM.open(browser, 'training', { cap: 700 });
        const go = async t => {
            await page.evaluate(t => LessonFlow.goTo(LessonFlow.state.slides.findIndex(x => x.slide.title.includes(t))), t);
            await page.waitForFunction(t => { const s = LessonFlow.state, x = s.slides[s.cur]; return !s.busy && x && x.slide.title.includes(t); }, t, { timeout: 90000 });
        };
        const open = (id, fn, arg) => page.waitForFunction(([id, fn, arg]) => { const f = document.getElementById(id).contentDocument.querySelector('#tr-go:not([hidden]) iframe:not([hidden])'); return f && f.contentDocument && new Function('d', 'arg', 'return ' + fn)(f.contentDocument, arg); }, [id, fn, arg], { timeout: 30000 });
        const STEP = '((d.querySelector("nav.steps [aria-selected=true]") || {}).dataset || {}).step === arg';
        const next = async () => { await page.evaluate(() => LessonFlow.stepOne(1)); await page.waitForFunction(() => !LessonFlow.state.busy, null, { timeout: 60000 }); };
        await go('로켓 실험 ① 설계 · 측정 · 가설 검증');
        // 단계 이름은 '1교시 로켓 실험' 그대로 (순번을 앞에 붙여 1교시가 '2 교시 로켓 체험'으로 보였음, 2026-12-24)
        assert.match(await page.textContent('#lfBoardCap'), /^1교시 로켓 실험 · 6장/);   // 2027-01-01 시작에 미리 보기가 들어가 6장. 처음부터 센 장 번호(시작 4장 다음 — 2026-12-29 시작에 '어려운 이유' · 'Claude 는 어떻게 도울까?' 가 들어가 3 → 4장)
        assert.deepEqual(await page.$$eval('.lf-grp > span', l => l.map(e => e.textContent)), ['시작', '1교시 로켓 실험', '2교시 로켓 평가 · 플랑크 설계', '3교시 플랑크 측정 · 평가', '4교시 돌아보기', '마무리']);
        await next();
        const ROCKET = '/발포 비타민 로켓/.test((d.querySelector("h1") || {}).textContent || "") && !!arg', PLANCK = '/플랑크 상수/.test((d.querySelector("h1") || {}).textContent || "") && !!arg';
        for (const id of ['lfLaptop', 'lfPhone']) await open(id, STEP, 'purpose');   // 노트북 · 폰 모두 발포 비타민 로켓 수업의 1 목적에
        for (const id of ['lfLaptop', 'lfPhone']) await open(id, ROCKET, 1);
        // 전자칠판 옆 학생 화면도 참가자 화면처럼 수업 코드 칸 없이 단추
        assert.deepEqual(await page.evaluate(() => { const d = document.getElementById('lfBoard').contentDocument.getElementById('presentFrame').contentDocument; return [d.getElementById('tr-join-vrocket').hidden, d.querySelector('.tr-enter[data-exp="vrocket"]').hidden]; }), [true, false]);
        // 2교시 첫 장부터 앞으로만 넘김(되돌아갔다가 다시 오면 학생 화면이 앞 단계에 남을 수 있어 점검이 그 장들을 걸림으로 봄):
        //  7. 결론을 여는 장(로켓 보고서 쓰기) → 같은 단계를 여는 또 다른 장(보고서 AI 시험) → 응답 장에서는 연수 화면
        for (const t of ['로켓 실험 ② 보고서 쓰기', '보고서 AI 테스트: “대신 써 줘”']) {   // 2026-12-29 제목의 'AI 시험' → 'AI 테스트'(평소 쓰는 말)
            await go(t);
            for (const id of ['lfLaptop', 'lfPhone']) await open(id, STEP, 'conclusion');
            for (const id of ['lfLaptop', 'lfPhone']) await open(id, ROCKET, 1);
        }
        await go('보고서 AI 의 답');   // 2026-12-29 제목을 질문과 겹치지 않게 이름만('보고서 AI 는 어떻게 답했나?' → '보고서 AI 의 답')
        assert.equal(await page.evaluate(() => ['lfLaptop', 'lfPhone'].every(id => document.getElementById(id).contentDocument.getElementById('tr-go').hidden)), true, '응답 장에서는 연수 화면');
        // 2교시 끝의 플랑크 실험 장
        await go('플랑크 실험 ① 예상과 설계'); await next();
        for (const id of ['lfLaptop', 'lfPhone']) await open(id, STEP, 'purpose');
        // 실험 화면이 초점을 가져가도 → 키가 점검을 한 장씩 넘김 (2026-12-24: 여기서 키가 멈춰 있었음). 다음 장 = 3교시 첫 장(같은 수업을 다시 여는 장, key 끝 -2)
        await page.waitForTimeout(700);
        await page.keyboard.press('ArrowRight');
        //  키가 점검에 닿으면 전자칠판 안의 교사 화면이 닫힘. 이 장은 2교시의 마지막 장이라 '다음 단계를 열까?' 가 뜨고 → 한 번 더 넘기면 3교시 첫 장
        await page.waitForFunction(() => !LessonFlow.state.busy && !document.getElementById('lfBoard').contentDocument.querySelector('#ctVisit:not([hidden])'), null, { timeout: 30000 });
        await next();
        await page.waitForFunction(() => { const s = LessonFlow.state; return !s.busy && /플랑크 실험 ② 측정과 h 구하기/.test(s.slides[s.cur].slide.title); }, null, { timeout: 30000 });
        await next();
        for (const id of ['lfLaptop', 'lfPhone']) await open(id, PLANCK, 1);   // 다시 열어도 학생 화면이 그 수업에 들어가 있음
        // 7. 결론을 여는 두 장(보고서 AI 시험 · 🎓 AI 디펜스)
        for (const t of ['보고서 AI 테스트: “계산해 줘”', 'AI 디펜스: 내 보고서를 말로 설명하기']) {
            await go(t);
            for (const id of ['lfLaptop', 'lfPhone']) await open(id, STEP, 'conclusion');
            for (const id of ['lfLaptop', 'lfPhone']) await open(id, PLANCK, 1);
        }
        // 실험 정리의 응답 장 → 4교시 돌아보기의 첫 물음 장까지 (실험 화면이 접히고 연수 화면)
        await go('이 아이에게 일을 맡기려면');
        assert.equal(await page.evaluate(() => ['lfLaptop', 'lfPhone'].every(id => document.getElementById(id).contentDocument.getElementById('tr-go').hidden)), true, '돌아보기 장에서는 연수 화면');
        assert.deepEqual(await page.evaluate(() => LessonFlow.state.res.map((r, i) => r && r.some(c => !c.ok) ? (i + 1) + JSON.stringify(r.filter(c => !c.ok)) : 0).filter(Boolean)), []);
        await page.evaluate(() => window.dispatchEvent(new Event('pagehide')));
        assert.deepEqual(await page.evaluate(() => Object.keys(localStorage).filter(k => /^class-share:me:/.test(k))), [], '점검 학생 자리 기억은 지움');
        assert.deepEqual(errors, []);
    } finally { await browser.close(); }
});
