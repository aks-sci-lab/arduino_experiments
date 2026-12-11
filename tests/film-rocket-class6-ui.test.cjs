// 필름통 로켓 합동 가상 수업 6차 뒤 고침 (판정 docs/virtual-class/scenario/film-rocket6-verdict.md, 선생님이 고른 상 1~3 · 중 1·2·3·6)
//  상 1 같은 이름으로 막힌 팀: 폰에 '선생님께 팀 이름을 말해요' · 교사 📋 '🔁 새 폰에 넘기기' → 같은 이름으로 들어온 새 폰이 그 자리·점수·측정을 이어 받음
//  상 2 만들기를 안 끝낸 팀도 응답 장이 오면 답 칸 먼저 → 답하면 만들기로 · 상 3 한 번 잰 값으로 '말할 수 있어요' 안 나옴
//  중 1 끊긴 채 답하면 '📶 연결되면 보낼게요' · 중 2 풀이 전 '✏️ 방금 고른 답 바꾸기' · 중 3 '⏱ 남은 측정 마저 하기' · 중 6 '📏 한 번만 잰 값'
//  판정 못 한 정리·결과 카드·마친 수업은 화면으로 (ROCKET6_SHOTS=docs/screens/rocket-6fix 이면 사진: 폰 iPhone 13, 교사 4K 150 % = 2560×1440 ×1.5)
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), http = require('node:http');
const { loadLabStore, labServer, configJs } = require('./fake-lab-store.cjs');
const M = require('../js/film-rocket-math.js');
let chromium = null, devices = null; try { ({ chromium, devices } = require('playwright')); } catch (e) { /* 없으면 건너뜀 */ }
const REPO = path.join(__dirname, '..');
const QR = 'window.qrcode=function(){return{addData(){},make(){},createSvgTag(){return "<svg data-fake=1 viewBox=\\"0 0 10 10\\"><rect width=10 height=10 /></svg>"}}};';
const SHOTS = process.env.ROCKET6_SHOTS ? path.resolve(process.env.ROCKET6_SHOTS) : '';

test('6차 계산: 오차은 두 값 모두 2번 이상 · 요약에 한 번만 잰 표시 없음 (2026-12-06)', () => {
    const d = M.vars1().temp;
    const rows = M.byValue([{ value: 30, y: 9 }, { value: 30, y: 9.4 }, { value: 30, y: 9.1 }, { value: 10, y: 4.2 }], d, [30, 10]);
    const sp = M.spread(rows, [30, 10]);
    assert.deepEqual([sp.verdict, sp.need], ['more', [10]], '한 번 잰 ② 로는 말할 수 없음');
    const sm = M.summary({ quiz: {}, think: {}, t1: { changed: 'temp', plan: [30, 10], trials: [{ value: 30, y: 9 }, { value: 30, y: 9.4 }, { value: 10, y: 4.2 }] }, t2: { trials: [] } }, {});
    assert.equal(sm['값 가짓수'], '2·0', '한 번씩 재는 흐름이라 * 표시 없음');
    const ok = M.summary({ quiz: {}, think: {}, t1: { changed: 'temp', plan: [30, 10], trials: [{ value: 30, y: 9 }, { value: 30, y: 9.4 }, { value: 10, y: 4.2 }, { value: 10, y: 4.4 }] }, t2: { trials: [] } }, {});
    assert.equal(ok['값 가짓수'], '2·0');
});

test('6차 폰(iPhone 13) · 교사 4K 150 %', { skip: !chromium && 'playwright 없음', timeout: 300000 }, async () => {
    if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
    const app = loadLabStore(), api = labServer(app);
    const stat = http.createServer((req, res) => {
        const p = path.join(REPO, decodeURIComponent(new URL(req.url, 'http://x').pathname));
        fs.readFile(p, (e, d) => { if (e) { res.writeHead(404); return res.end(); }
            res.writeHead(200, { 'Content-Type': ({ '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml' }[path.extname(p)] || 'text/plain') + '; charset=utf-8' }); res.end(d); });
    });
    await new Promise(r => api.listen(0, r)); await new Promise(r => stat.listen(0, r));
    const API = 'http://127.0.0.1:' + api.address().port + '/exec', ROOT = 'http://127.0.0.1:' + stat.address().port + '/';
    const browser = await chromium.launch(), errors = [];
    const ctx = async (opt, name, teacher) => {
        const c = await browser.newContext(opt);
        await c.route('**/js/pendulum-config.js', r => r.fulfill({ contentType: 'text/javascript', body: configJs(API, { pollSeconds: 2 }) }));
        await c.route(/cdn\.jsdelivr|cdnjs/, r => r.fulfill({ contentType: 'text/javascript', body: /qrcode/.test(r.request().url()) ? QR : '' }));
        await c.route(/gstatic/, r => r.abort());
        await c.addInitScript(t => { if (t) localStorage.setItem('lab-store:fake-user', JSON.stringify({ uid: 'teacher-1', google: true, teacher: true })); }, !!teacher);
        const pg = await c.newPage();
        pg.on('pageerror', e => errors.push(name + ': ' + e.message)); pg.on('dialog', d => d.accept());
        return pg;
    };
    const go = (pg, id, t) => pg.waitForSelector('#ev-app[data-screen="' + id + '"]', { timeout: t || 15000 }).catch(async () => { throw new Error(id + ' 기다림, 지금 ' + await pg.getAttribute('#ev-app', 'data-screen') + ' · ' + errors.join(' / ')); });
    const screen = P => P.getAttribute('#ev-app', 'data-screen');
    const shot = (pg, name) => SHOTS ? pg.screenshot({ path: path.join(SHOTS, name) }) : null;
    const state = P => P.evaluate(() => window.__filmRocket.state());
    try {
        const c = await app.post({ action: 'createClass', ban: 6, mode: 'team', nTeams: 4, exp: 'rocket', stage: 4 });
        const url = ROOT + 'projects/film-rocket.html?c=' + c.classCode + '&s=' + c.space;
        const lesson = (stage, i, key, open, extra) => app.post({ action: 'classLesson', space: c.space, lesson: Object.assign({ on: true, stage, i, key, reveal: false, mode: 'phone' }, extra || {}), open: open || [] });
        const enter = async (P, name) => { await P.goto(url); await go(P, 'enter'); await P.fill('#ev-name', name); await P.click('#ev-start'); };
        const joined = P => P.waitForFunction(() => !/^(enter)?$/.test(document.getElementById('ev-app').dataset.screen || ''));

        // ===== 상 1: 같은 이름으로 막힘 → 선생님이 자리를 넘김 → 새 폰이 이어 받음 =====
        const A = await ctx(devices['iPhone 13'], 'A'); await enter(A, '별빛가족'); await joined(A);
        await A.evaluate(() => { const s = window.__filmRocket.state(); s.quiz.gas = { tries: 1, correct: true, picks: ['ok'] }; Object.assign(s.t1, { changed: 'temp', plan: [30, 10], value: 10, trials: [{ value: 30, y: 9 }, { value: 30, y: 9.4 }, { value: 30, y: 9.1 }, { value: 10, y: 4.2 }] }); s.dirty = true; });
        await A.evaluate(() => window.__filmRocket.sendNow());
        await A.waitForFunction(() => !window.__filmRocket.state().dirty, null, { timeout: 10000 });
        const A2 = await ctx(devices['iPhone 13'], 'A2');   // 폰 기억을 잃음 (다른 브라우저·사생활 보호 창)
        await enter(A2, '별빛가족');
        await A2.waitForFunction(() => /선생님께 팀 이름을 말해요/.test(document.getElementById('ev-enter-msg').textContent), null, { timeout: 10000 });
        assert.equal(await screen(A2), 'enter');
        await shot(A2, 'phone-same-name.png');
        const T = await ctx({ viewport: { width: 2560, height: 1440 }, deviceScaleFactor: 1.5 }, 'T', true);
        await lesson('t1', 4, '', []);   // 오차 물음 장 (look)
        await T.goto(ROOT + 'projects/class-teacher.html#class=' + c.space + '&view=present');
        await T.waitForSelector('#presentPane:not([hidden])');
        await T.click('#btnPExit'); await T.waitForSelector('#runPop:not([hidden]) #rpSum:not([hidden])');
        await T.waitForSelector('#rpCells [data-handjo="1"]', { timeout: 20000 });
        await T.click('#rpCells [data-handjo="1"]');
        await T.waitForFunction(() => /새 폰을 기다려요/.test(document.getElementById('rpCells').textContent), null, { timeout: 10000 });
        assert.match(await T.textContent('#rpCare'), /별빛가족[\s\S]*🔁 새 폰 기다림/);
        assert.doesNotMatch(await T.textContent('#rpCare'), /📏/, '측정 시간이 끝나기 전에는 한 번만 잰 값을 띄우지 않음');
        await shot(T, 'teacher-handover-4k150.png');
        await T.keyboard.press('Escape');
        await A2.click('#ev-start'); await joined(A2);
        // 교사 📋: 다시 잡힌 자리는 '🔁 새 폰으로 이어 함'
        await T.click('#btnPExit'); await T.waitForSelector('#runPop:not([hidden]) #rpSum:not([hidden])');
        await T.waitForFunction(() => /새 폰으로 이어 함/.test(document.getElementById('rpCells').textContent), null, { timeout: 20000 });
        assert.doesNotMatch(await T.textContent('#rpCare'), /새 폰 기다림/);
        await T.keyboard.press('Escape');
        const s2 = await state(A2);
        assert.deepEqual([s2.team.name, s2.team.jo, s2.quiz.gas && s2.quiz.gas.correct, s2.t1.trials.length, s2.t1.changed], ['별빛가족', 1, true, 4, 'temp'], '자리·점수·측정을 이어 받음');
        // (예전 폰이 더 쓰지 못하는 것은 규칙 시험 tests/firestore-rules-team-handover.test.cjs)
        await A.close();

        // ===== 중 3: ① → ② 결과 비교 (오차 '한 번만 쟀어요' 없음, 2026-12-06) · 측정 장이 지나간 뒤 '⏱ 남은 측정 마저 하기' =====
        await lesson('t1', 2, 'do-t1', []);
        await A2.waitForFunction(() => /^t1-/.test(document.getElementById('ev-app').dataset.screen), null, { timeout: 10000 });
        await A2.evaluate(() => window.__filmRocket.show('t1-graph')); await go(A2, 't1-graph');
        assert.equal(await A2.locator('.ev-spread').count(), 0, '한 번 더 재라는 오차 안내 없음');
        assert.match(await A2.textContent('.ev-pair'), /② 가 더 빨리 열렸어요/);
        await shot(A2, 'phone-pair-graph.png');
        await A2.evaluate(() => { const s = window.__filmRocket.state(); s.t1.trials = s.t1.trials.filter(t => t.value === 30); });   // ② 를 아직 못 잰 팀
        await lesson('t1', 4, '', []);   // 측정 장이 닫힘
        await go(A2, 'wait');
        assert.match(await A2.textContent('#ev-measure-back'), /1차시 남은 측정 마저 하기/);
        await shot(A2, 'phone-measure-left.png');
        await A2.click('#ev-measure-back');
        await A2.waitForFunction(() => /^t1-/.test(document.getElementById('ev-app').dataset.screen), null, { timeout: 8000 });
        await A2.evaluate(() => { const s = window.__filmRocket.state(); s.t1.trials.push({ value: 10, y: 4.4 }); s.dirty = true; });
        await A2.evaluate(() => window.__filmRocket.sendNow());
        // 중 6: 교사 📋 — 2026-12-06 부터 한 번씩 재는 흐름이라 '📏 한 번만 잰 값' 은 띄우지 않음
        const B = await ctx(devices['iPhone 13'], 'B'); await enter(B, '달님가족'); await joined(B);
        await B.evaluate(() => { const s = window.__filmRocket.state(); Object.assign(s.t1, { changed: 'water', plan: [10, 15], value: 15, trials: [{ value: 10, y: 12 }, { value: 10, y: 12.5 }, { value: 15, y: 15 }] }); s.dirty = true; });
        await B.evaluate(() => window.__filmRocket.sendNow());
        await lesson('t1', 3, 'ch-t1', []);
        await T.reload(); await T.waitForSelector('#presentPane:not([hidden])');
        await T.click('#btnPExit'); await T.waitForSelector('#runPop:not([hidden]) #rpSum:not([hidden])');
        await T.waitForFunction(() => /달님가족/.test(document.getElementById('rpCells').textContent), null, { timeout: 20000 });
        assert.doesNotMatch(await T.textContent('#rpCare'), /📏/);
        assert.doesNotMatch(await T.textContent('#rpCare'), /값 안 바꿈/);
        await shot(T, 'teacher-care-4k150.png');
        await T.keyboard.press('Escape');

        // ===== 중 2: 풀이 전 답 바꾸기 · 중 1: 끊긴 채 답하면 '연결되면 보낼게요' =====
        await lesson('t2', 1, 'action', []);
        await B.waitForFunction(() => /^q-(gas|control|action)$/.test(document.getElementById('ev-app').dataset.screen));
        if (await screen(B) !== 'q-action') { await B.click('.ev-choice[data-k="ok"]'); }   // 지나간 퀴즈 하나 먼저 (5b 중 1)
        await go(B, 'q-action');
        await B.click('.ev-choice[data-k="push"]').catch(async () => { await B.locator('.ev-choice').first().click(); });
        await B.waitForFunction(() => /^(q-mass|sent)$/.test(document.getElementById('ev-app').dataset.screen));
        if (await screen(B) === 'q-mass') {
            await B.context().setOffline(true);
            await B.click('.ev-choice[data-k="ok"]');
            await go(B, 'sent');
            await B.waitForFunction(() => /연결되면 보낼게요/.test(document.querySelector('.ev-wait').textContent), null, { timeout: 15000 });
            await shot(B, 'phone-offline-sent.png');
            assert.match(await B.textContent('#ev-change-ans'), /방금 고른 답 바꾸기/);
            await B.context().setOffline(false);
            await B.evaluate(() => window.dispatchEvent(new Event('online')));
            await B.evaluate(() => window.__filmRocket.sendNow());
            await B.waitForFunction(() => /보냈어요/.test(document.querySelector('.ev-wait h2').textContent), null, { timeout: 15000 });
        }
        // 바꾸기: 마지막에 고른 퀴즈(질량)를 다시 고름 — 점수는 한 번 고른 것으로
        await B.click('#ev-change-ans');
        await B.waitForFunction(() => /^q-(mass|action)$/.test(document.getElementById('ev-app').dataset.screen));
        const ck = (await screen(B)).slice(2);
        assert.match(await B.textContent('.ev-late'), /다시 골라요/);
        await shot(B, 'phone-change-answer.png');
        await B.click('.ev-choice[data-k="ok"]');
        await go(B, 'sent');
        const q = (await state(B)).quiz[ck];
        assert.deepEqual([q.tries, q.picks, q.correct], [1, ['ok'], true]);
        // 풀이가 열리면 바꾸기 단추 없음
        await lesson('t2', 1, 'action', ['action', 'mass'], { reveal: true });
        await B.waitForFunction(() => !document.getElementById('ev-change-ans'), null, { timeout: 10000 });

        // ===== 상 2: 만들기를 시작한 팀도 응답 장이 오면 답 칸 먼저 → 답하면 만들기 =====
        const C = await ctx(devices['iPhone 13'], 'C'); await enter(C, '할머니와나'); await joined(C);
        await lesson('t2', 0, 'build', []);
        // 늦게 온 팀: 만들기 장에서는 지나간 퀴즈를 띄우지 않음 (2026-12-11), 응답 장에서 먼저
        for (let k = 0; k < 4; k++) {
            await C.waitForFunction(() => /^(q-|t2-build)/.test(document.getElementById('ev-app').dataset.screen));
            if (!/^q-/.test(await screen(C))) break;
            await C.click('.ev-choice[data-k="ok"]'); await C.waitForTimeout(600);
        }
        await go(C, 't2-build');
        await C.click('[data-build="body"]');
        await lesson('t2', 2, 'plan-t2', []);
        // 지나간 퀴즈는 만들기 장에서는 띄우지 않고 (2026-12-11 처음 하는 선생님 점검: 만들다 끊김) 다음 응답 장에서 먼저
        for (let k = 0; k < 6; k++) {
            await C.waitForFunction(() => /^(q-|t2-var)/.test(document.getElementById('ev-app').dataset.screen));
            if (!/^q-/.test(await screen(C))) break;
            await C.click('.ev-choice[data-k="ok"]'); await C.waitForTimeout(600);
        }
        await go(C, 't2-var');
        await shot(C, 'phone-build-answer-first.png');
        await C.waitForSelector('[data-plan-slot="1"]'); await C.waitForSelector('[data-guess]');
        await C.click('[data-guess] [data-dir="down"]'); await C.click('#ev-plan-send');
        await go(C, 't2-build');
        assert.equal(await C.getAttribute('[data-build="body"]', 'aria-pressed'), 'true', '만들던 칸은 그대로');
        await lesson('t2', 1, '', []);   // 물음이 없는 장: 만들기 그대로
        await C.waitForTimeout(3000);
        assert.equal(await screen(C), 't2-build');

        // ===== 정리 · 결과 카드 · 마친 수업 (6차에서 못 본 장면) =====
        await A2.evaluate(() => { const s = window.__filmRocket.state(); Object.assign(s.t2, { changed: 'fins', plan: [3, 0], value: 0, trials: [{ value: 3, pct: 90 }, { value: 3, pct: 95 }, { value: 0, pct: 70 }, { value: 0, pct: 72 }] }); s.build = { steps: { body: true, fins: true, nose: true, clay: true }, done: true }; s.dirty = true; });
        await lesson('end', 0, 'end-force', []);
        await A2.waitForFunction(() => /^(end-|q-)/.test(document.getElementById('ev-app').dataset.screen), null, { timeout: 10000 });
        // 2026-12-12: 정리 문장은 차시마다 한 장 — 폰도 그 차시 문장 하나
        await lesson('end', 3, 'end-cause-t1', []);
        for (let k = 0; k < 4 && (await screen(A2)) !== 'end-sentence'; k++) {
            if (/^q-/.test(await screen(A2))) await A2.click('.ev-choice[data-k="ok"]');
            await A2.waitForTimeout(1200);
        }
        await go(A2, 'end-sentence');
        assert.equal(await A2.locator('[data-concl]').count(), 1, '1차시 장 = 1차시 문장 하나');
        await A2.locator('[data-concl="t1"] [data-dir="up"]').click();   // 숫자(9.2초 → 4.3초 짧아짐)와 반대
        assert.equal(await A2.locator('[data-concl="t1"] .ev-numcheck').isVisible(), true);
        await shot(A2, 'phone-end-sentence-clash.png');
        await A2.locator('[data-concl="t1"] [data-dir="down"]').click();
        await A2.click('#ev-concl-send'); await go(A2, 'sent');
        await lesson('end', 4, 'end-cause-t2', []);
        await go(A2, 'end-sentence');
        assert.equal(await A2.locator('[data-concl]').count(), 1, '2차시 장 = 2차시 문장 하나');
        await A2.locator('[data-concl="t2"] [data-dir="down"]').click();
        await A2.click('#ev-concl-send'); await go(A2, 'sent');
        await A2.evaluate(() => window.__filmRocket.sendNow());
        await T.reload(); await T.waitForSelector('#pSlides .ls-title');   // 띄운 장(정리 문장)에서 이어서
        await T.waitForFunction(() => /별빛가족/.test((document.querySelector('#pSlides .ls-answers') || {}).textContent || ''), null, { timeout: 25000 });
        await shot(T, 'teacher-end-cause-4k150.png');
        await lesson('end', 5, 'card', []);
        await go(A2, 'end-card');
        await T.reload(); await T.waitForSelector('#pSlides .ls-title');
        assert.match(await A2.evaluate(() => window.__filmRocket.foundLine('t1')), /물의 온도 30 °C→10 °C → 짧아짐/);
        await shot(A2, 'phone-result-card.png');
        await app.post({ action: 'classDone', space: c.space, done: true });
        await A2.reload(); await go(A2, 'end-card');
        await A2.waitForSelector('.ev-done-band', { timeout: 10000 });
        await shot(A2, 'phone-class-done.png');
        await T.click('#btnPBoard').catch(() => {});
        await T.waitForTimeout(800);
        await shot(T, 'teacher-board-4k150.png');
        for (const P of [A2, B, C]) assert.equal(await P.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0, '375px');
        assert.deepEqual(errors, []);
    } finally {
        await browser.close(); api.close(); stat.close();
    }
});
