// 필름통 로켓 '시간에 맞춰 분량 줄이기' (2026-12-06 선생님 "시간에 맞춰서 분량을 줄여 / 평균내는 과정은 생략하고 목표만 성취하도록 해", 고른 범위 '①→② 한 번씩 보고 도전')
//  ① 1·2차시 모두 ① 한 번 → ② 한 번 → 견주기(예측과 같았나) → 🎯 도전 — 같은 조건 반복·평균·흔들림·'아직 말할 수 없어요' 없음
//  ② 설명 장: '① 한 번 → ② 한 번 → 견줘요', 장마다 분(min) — 1차시·2차시 각 45분 안, 합 85분 안(90분 − 5분 여유)
//  ③ 시간에 잘린 팀: 2차시 남은 발사·도전도 '마저 하기' (다음 단추가 보임) ④ 정리 문장 '비슷했어요' 제안 ⑤ 예전 자료(반복 있음)도 그대로 읽힘
//  ROCKET_SHORT_SHOTS=docs/screens/rocket-short 이면 사진 (폰 iPhone 13, 교사 4K 150 % = 2560×1440 ×1.5)
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), http = require('node:http'), vm = require('node:vm');
const { loadLabStore, labServer, configJs } = require('./fake-lab-store.cjs');
const M = require('../js/film-rocket-math.js');
let chromium = null, devices = null; try { ({ chromium, devices } = require('playwright')); } catch (e) { /* 없으면 건너뜀 */ }
const REPO = path.join(__dirname, '..');
const QR = 'window.qrcode=function(){return{addData(){},make(){},createSvgTag(){return "<svg data-fake=1 viewBox=\\"0 0 10 10\\"><rect width=10 height=10 /></svg>"}}};';
const SHOTS = process.env.ROCKET_SHORT_SHOTS ? path.resolve(process.env.ROCKET_SHORT_SHOTS) : '';

function rocketDef() {
    const { LessonContent } = require('../js/lesson-slides.js');
    const box = { LessonContent }; box.window = box;
    vm.runInNewContext(fs.readFileSync(path.join(REPO, 'js', 'lesson-content', 'rocket.js'), 'utf8'), box);
    return LessonContent.get('rocket');
}

test('줄인 수업: 장마다 분 · 차시 45분 안 · 합 85분 안 · 평균·반복 글 없음', () => {
    const st = rocketDef().stages;
    const sum = k => st[k].reduce((a, s) => { assert.ok(s.min > 0, s.title + ' 분'); return a + s.min; }, 0);
    const c1 = sum('think') + sum('t1'), c2 = sum('t2') + sum('end');
    assert.ok(c1 <= 45, '1차시 ' + c1 + '분'); assert.ok(c2 <= 45, '2차시 ' + c2 + '분');
    assert.ok(c1 + c2 <= 85, '두 차시 합 ' + (c1 + c2) + '분 (90분 − 5분 여유)');
    const all = Object.values(st).flat();
    const txt = s => [s.title, s.body, s.ask, s.reveal, (s.flow || []).map(f => f.t + f.img).join(' ')].join(' ');
    assert.deepEqual(all.filter(s => /평균|3번|흔들림|오차 범위|표준편차|같은 조건으로 한 번 더/.test(txt(s))).map(s => s.title), [], '평균·반복 장 없음');   // (2026-12-11 선생님 '어느정도 오차를 허용하는게 좀 더 현실적' → 계획 장 풀이에 '오차' 한 줄은 됨)
    assert.ok(!all.some(s => /같은 조건인데 시간이 달라요/.test(s.title)), '흔들림 장 뺌');
    assert.match(fs.readFileSync(path.join(REPO, 'js', 'lesson-content', 'rocket.js'), 'utf8'), /시간표/, '내용 파일에 차시별 시간표');
    for (const k of ['ch-t1', 'ch-t2']) assert.match(all.find(x => x.key === k).body, /맞출 때까지 여러 번/, k + ' 도전은 여러 번');
    // 최종 2회 판정 뒤: 🎨 꾸미기는 집에서(만들기 10분) · 도전 2 는 7분
    const bd = all.find(x => x.key === 'build');
    assert.equal(bd.min, 10); assert.match(bd.body, /꾸미기는 집에 가서 해요/); assert.match(bd.note, /위 필름통에 넣는 물이 로켓의 질량/);
    assert.equal(all.find(x => x.key === 'ch-t2').min, 9);   // 2026-12-11 날개·앞코·안전 장을 빼고 도전 2 에 더함
    assert.match(all.find(x => x.key === 'card').body, /집에서 해 볼 것: 로켓 꾸미기/);
});

test('줄인 수업 계산: ①·② 한 번씩 견주기 · 평균 없음 · 반복 칸 1 · 예전 자료', () => {
    assert.equal(M.mergeSetup({ repeats: 3 }).repeats, 1, '예전 수업 설정의 반복 3 도 1 로');
    const p1 = { changed: 'water', plan: [10, 15], trials: [{ value: 10, y: 12 }, { value: 15, y: 9 }] };
    assert.deepEqual(M.pairOutcome('t1', p1), { a: 10, b: 15, ya: 12, yb: 9, dir: 'down', done: true, small: false });
    assert.equal(M.pairOutcome('t1', { changed: 'water', plan: [10, 15], trials: [{ value: 10, y: 12 }, { value: 15, y: 12.2 }] }).dir, 'same', '0.3초 안이면 거의 같음');
    assert.equal(M.pairOutcome('t1', { changed: 'water', plan: [10, 15], trials: [{ value: 10, y: 12 }] }).done, false);
    // 🤏 차이가 작음: 1차시 2초 이하 · 2차시 10 %p 이하
    assert.equal(M.pairOutcome('t1', p1).small, false, '3초 차이');
    assert.equal(M.pairOutcome('t1', { changed: 'water', plan: [10, 15], trials: [{ value: 10, y: 12 }, { value: 15, y: 10.5 }] }).small, true);
    assert.equal(M.pairOutcome('t2', { changed: 'mass', plan: [0, 10], trials: [{ value: 0, pct: 80 }, { value: 10, pct: 70 }] }).small, true);
    assert.equal(M.pairOutcome('t2', { changed: 'mass', plan: [0, 10], trials: [{ value: 0, pct: 80 }, { value: 10, pct: 60 }] }).small, false);
    assert.equal(M.pairOutcome('t2', { changed: 'mass', plan: [0, 10], trials: [{ value: 0, pct: 80 }, { value: 10, pct: 82 }] }).dir, 'same', '3%p 안이면 거의 같음');
    const ev = M.evidence('t1', p1);
    assert.equal(ev.norep, false); assert.doesNotMatch(ev.text, /평균/);
    const sm = M.summary({ quiz: {}, think: {}, t1: Object.assign({ guess: { dir: 'up' } }, p1), t2: { trials: [] }, concl: { t1: { dir: 'down', why: '물이 많아서' } } }, {});
    assert.equal(sm['1차시 결과'], '짧아짐'); assert.equal(sm['값 가짓수'], '2·0');
    // 예전 자료(같은 조건 반복): 평균으로 그대로 읽힘
    const old = M.evidence('t1', { changed: 'water', plan: [10, 15], trials: [{ value: 10, y: 12 }, { value: 10, y: 13 }, { value: 15, y: 9 }, { value: 15, y: 10 }] });
    assert.match(old.text, /평균 12\.5초 → 9\.5초/);
    assert.equal(M.pairOutcome('t1', { changed: 'water', plan: [10, 15], trials: [{ value: 10, y: 12 }, { value: 10, y: 13 }, { value: 15, y: 9 }] }).ya, 13, '예전 자료는 그 값의 마지막 측정');
    // 🔁 도전을 여러 번: 요약·결과판은 가장 가까웠던 도전
    const sc = M.summary({ quiz: {}, think: {}, t1: Object.assign({ challenge: [{ value: 15, y: 11, diff: -4 }, { value: 10, y: 14.5, diff: -0.5 }, { value: 15, y: 13, diff: -2 }] }, p1), t2: { trials: [] } }, { targetTime: 15, tolTime: 1 });
    assert.equal(sc['시간 도전 차이(초)'], -0.5); assert.equal(sc['시간 도전 성공'], 1);
});

test('줄인 수업 화면: 폰(iPhone 13) ① → ② → 견주기 → 도전 · 마저 하기 · 비슷 · 교사 4K 150 %', { skip: !chromium && 'playwright 없음', timeout: 300000 }, async () => {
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
    const next = pg => pg.locator('.ev-screen .ev-next:not([disabled])[data-go]').last().click();
    const shot = (pg, name) => SHOTS ? pg.screenshot({ path: path.join(SHOTS, name) }) : null;
    const noScroll = pg => pg.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    const noRepeat = async (pg, where) => assert.doesNotMatch(await pg.textContent('.ev-screen'), /평균|같은 조건으로 한 번 더|아직 말할 수 없어요|흔들림|오차보다/, where + ': 평균·반복 글 없음');
    const sw = async pg => { await pg.click('#ev-m-sw'); await pg.click('#ev-sw1'); await pg.waitForTimeout(300); await pg.click('#ev-sw2'); await pg.click('#ev-sw3'); };
    try {
        // ===== 수업 없이 이 폰만: 1차시 ① 한 번 → ② 한 번 → 견주기 → 🎯 도전 =====
        const P = await ctx(devices['iPhone 13'], 'P');
        await P.goto(ROOT + 'projects/film-rocket.html');
        await go(P, 'enter');
        assert.match(await P.textContent('.ev-screen .ev-kid'), /폰은 아이가 눌러요 — 어른은 옆에서 도와요/);
        await shot(P, 'phone-0-enter.png');
        await P.fill('#ev-name', '혼자 가족'); await P.click('#ev-start'); await go(P, 'think-intro');
        await P.evaluate(() => { const s = window.__filmRocket.state(); s.t1.safe = { goggle: true, face: true, away: true, wait: true }; Object.assign(s.t1, { changed: 'water', plan: [10, 15], value: 10, guess: { dir: 'up', why: '' } }); window.__filmRocket.show('t1-cond'); });
        await go(P, 't1-cond');
        assert.match(await P.textContent('.ev-screen'), /① 한 번, ② 한 번 재서 견줘요/);
        await shot(P, 'phone-1-cond.png');
        await next(P); await go(P, 't1-measure'); await sw(P); await go(P, 't1-result');
        assert.match(await P.textContent('.ev-screen'), /다음은 ②/);
        assert.equal(await P.locator('#ev-again').count(), 0);
        assert.match(await P.textContent('#ev-change'), /이제 ② 15 mL 로 재러 가기/);
        await noRepeat(P, '① 결과'); assert.equal(await noScroll(P), 0);
        await shot(P, 'phone-2-first.png');
        await P.click('#ev-change'); await go(P, 't1-cond');
        assert.match(await P.textContent('.ev-pick2-card.on b'), /15 mL/);
        assert.match(await P.textContent('[data-pick-plan="0"]'), /✅ 쟀어요/);
        await next(P); await go(P, 't1-measure'); await sw(P); await go(P, 't1-result');
        // 값을 정해 넣어 견주기 (① 12초 → ② 9초, 예측은 '길어질 것')
        await P.evaluate(() => { const s = window.__filmRocket.state(); s.t1.trials[0].y = 12; s.t1.trials[1].y = 9; s.last = s.t1.trials[1]; window.__filmRocket.show('t1-result'); });
        await go(P, 't1-result');
        assert.equal(await P.getAttribute('.ev-pair', 'data-dir'), 'down');
        assert.match(await P.textContent('.ev-pair'), /① 10 mL[\s\S]*12[\s\S]*② 15 mL[\s\S]*9[\s\S]*② 가 더 빨리 열렸어요[\s\S]*🤔 예측과 달랐어요/);
        await noRepeat(P, '② 결과'); assert.equal(await noScroll(P), 0);
        await shot(P, 'phone-3-pair.png');
        assert.equal(await P.locator('.ev-small-diff').count(), 0, '3초 차이는 작지 않음');
        await P.evaluate(() => { const s = window.__filmRocket.state(); s.t1.trials[1].y = 10.5; window.__filmRocket.show('t1-result'); });
        await go(P, 't1-result');
        assert.match(await P.textContent('.ev-pair .ev-small-diff'), /차이가 작아요 — 한 번만 쟀으니 다시 재면 달라질 수도 있어요/);
        assert.equal(await P.locator('#ev-again').count(), 0, '반복을 되살리지 않음');
        assert.equal(await P.isVisible('[data-go="t1-challenge"]'), true, '막지 않음');
        await shot(P, 'phone-3b-small.png');
        await P.evaluate(() => { const s = window.__filmRocket.state(); s.t1.trials[1].y = 9; window.__filmRocket.show('t1-result'); });
        await go(P, 't1-result');
        await P.click('[data-go="t1-challenge"]'); await go(P, 't1-challenge');
        assert.match(await P.textContent('#ev-mini-ch, .ev-screen'), /10 mL[\s\S]*15 mL/);
        await noRepeat(P, '도전');
        assert.match(await P.textContent('.ev-retry'), /맞출 때까지 다시 해도 돼요/);
        assert.equal(await P.isVisible('.ev-kid-ans'), false, '수업 없이 연 화면에는 아이 손 한 줄 없음(응답 장만)');
        await shot(P, 'phone-4-challenge.png');
        // 예측과 같았으면 ✅
        await P.evaluate(() => { const s = window.__filmRocket.state(); s.t1.guess = { dir: 'down', why: '' }; window.__filmRocket.show('t1-result'); });
        await go(P, 't1-result'); assert.match(await P.textContent('.ev-pair'), /✅ 예측과 같았어요/);
        // 2차시도 ① 한 발 → ② 한 발 → 도전
        await P.evaluate(() => { const s = window.__filmRocket.state(); s.gate = { open: null }; Object.assign(s.t2, { changed: 'mass', plan: [0, 10], value: 0, guess: { dir: 'down', why: '' }, ch: false, safe: { goggle: true, face: true, away: true, wait: true } }); window.__filmRocket.show('t2-hand'); });
        await go(P, 't2-hand'); await P.click('.ev-choice[data-k="high"]'); await go(P, 't2-result');
        assert.match(await P.textContent('.ev-screen'), /다음은 ②/); await noRepeat(P, '2차시 ①');
        await P.evaluate(() => { const s = window.__filmRocket.state(); s.t2.value = 10; window.__filmRocket.show('t2-hand'); });
        await go(P, 't2-hand'); await P.click('.ev-choice[data-k="low"]'); await go(P, 't2-result');
        assert.match(await P.textContent('.ev-pair'), /① 이 더 높이 올랐어요[\s\S]*✅ 예측과 같았어요/);
        assert.equal(await P.isVisible('[data-go="t2-challenge"]'), true);
        await shot(P, 'phone-5-t2-pair.png');
        // 🛠 만들기 화면에 '꾸미기는 집에서', 결과 카드 화면에 '집에서 해 볼 것'
        await P.evaluate(() => window.__filmRocket.show('t2-build')); await go(P, 't2-build');
        assert.match(await P.textContent('.ev-decor'), /꾸미기는 집에 가서 해요/);
        await shot(P, 'phone-9-build.png');
        await P.evaluate(() => window.__filmRocket.show('end-card')); await go(P, 'end-card');
        assert.match(await P.textContent('.ev-homework'), /집에서 해 볼 것: 로켓 꾸미기/);
        // ④ 정리 문장: 1차시 두 값이 거의 같은데 '짧아졌어요' 고르면 '비슷했어요' 제안
        await P.evaluate(() => { const s = window.__filmRocket.state(); s.t1.trials = [{ value: 10, y: 12, method: 'stopwatch' }, { value: 15, y: 12.2, method: 'stopwatch' }]; s.concl = {}; window.__filmRocket.show('end-sentence'); });
        await go(P, 'end-sentence');
        await noRepeat(P, '정리 문장');
        assert.match(await P.textContent('.ev-concl[data-concl="t1"] .ev-small-diff'), /차이가 작아요/);
        await P.click('.ev-concl[data-concl="t1"] [data-dir="down"]');
        const nc = P.locator('.ev-concl[data-concl="t1"] .ev-numcheck');
        assert.equal(await nc.isVisible(), true); assert.match(await nc.textContent(), /거의 같아요[\s\S]*비슷했어요/);
        await nc.scrollIntoViewIfNeeded(); await shot(P, 'phone-6-same.png');
        await P.click('.ev-concl[data-concl="t1"] [data-dir="same"]');
        assert.equal(await nc.isVisible(), false, '비슷을 고르면 안내 사라짐');
        // ⑤ 예전 자료(같은 조건 반복): 결과 비교 표에 평균·범위 그대로, 깨지지 않음
        await P.evaluate(() => { const s = window.__filmRocket.state(); s.t1.trials = [{ value: 10, y: 12 }, { value: 10, y: 13 }, { value: 15, y: 9 }, { value: 15, y: 10 }]; window.__filmRocket.show('t1-graph'); });
        await go(P, 't1-graph');
        assert.match(await P.textContent('#ev-mini'), /평균[\s\S]*↕ 범위[\s\S]*10 mL[\s\S]*12\.5/);
        assert.equal(await P.getAttribute('.ev-spread', 'data-spread'), 'clear');

        // ===== 수업: 시간에 잘린 팀 — 2차시 남은 발사 · 도전 마저 하기 =====
        const c = await app.post({ action: 'createClass', ban: 7, mode: 'team', nTeams: 3, exp: 'rocket', stage: 4 });
        const lesson = (stage, i, key, mode) => app.post({ action: 'classLesson', space: c.space, lesson: { on: true, stage, i, key, reveal: false, mode: mode || 'phone' }, open: [] });
        const A = await ctx(devices['iPhone 13'], 'A');
        await A.goto(ROOT + 'projects/film-rocket.html?c=' + c.classCode + '&s=' + c.space);
        await go(A, 'enter'); await A.fill('#ev-name', '별빛가족'); await A.click('#ev-start');
        await A.waitForFunction(() => !/^(enter)?$/.test(document.getElementById('ev-app').dataset.screen || ''));
        await lesson('think', 1, 'force');
        await go(A, 'think-all');
        await A.waitForSelector('.ev-kid-ans', { state: 'visible' });
        assert.match(await A.textContent('.ev-kid-ans'), /폰은 아이가 눌러요/);
        assert.equal(await A.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0);
        await shot(A, 'phone-0-answer-kid.png');
        await lesson('think', 0, '', 'look'); await go(A, 'wait');
        assert.equal(await A.isVisible('.ev-kid-ans'), false, '대기 화면에는 없음');
        await A.evaluate(() => { const s = window.__filmRocket.state(); s.build = { done: true }; s.t2.safe = { goggle: true, face: true, away: true, wait: true }; Object.assign(s.t2, { changed: 'mass', plan: [5, 10], value: 5, guess: { dir: 'up', why: '' }, trials: [{ value: 5, pct: 70, method: 'hand' }] }); });
        await lesson('t2', 3, 'do-t2');
        await A.waitForFunction(() => /^t2-/.test(document.getElementById('ev-app').dataset.screen), null, { timeout: 10000 });
        await lesson('t2', 3, '', 'look');   // 측정 장이 지나감 (② 를 못 쏜 채)
        await go(A, 'wait');
        assert.match(await A.textContent('#ev-measure-back'), /2차시 남은 발사 마저 하기/);
        await shot(A, 'phone-7-left-shot.png');
        await A.click('#ev-measure-back');
        await A.waitForFunction(() => /^t2-/.test(document.getElementById('ev-app').dataset.screen), null, { timeout: 8000 });
        assert.ok(await A.locator('.ev-screen .ev-next:visible').count() > 0, '마저 하기 화면에 다음 단추');
        await A.evaluate(() => { const s = window.__filmRocket.state(); s.t2.trials.push({ value: 10, pct: 85, method: 'hand' }); s.dirty = true; });
        // 🎯 도전 장이 지나갔는데 도전 안 함 → '2차시 도전 마저 하기'
        await lesson('t2', 4, 'ch-t2');
        await go(A, 't2-challenge');   // 도전 장 = 폰 도전 화면 (도전하지 않고 넘어감)
        await lesson('end', 0, '', 'look');
        await go(A, 'wait');
        assert.match(await A.textContent('#ev-measure-back'), /2차시 도전 마저 하기/);
        await shot(A, 'phone-8-left-ch.png');
        await A.click('#ev-measure-back'); await go(A, 't2-challenge');
        assert.equal(await A.isVisible('#ev-ch2'), true, '도전하기 단추가 보임');
        assert.equal(await A.isVisible('.ev-retry'), true, '맞출 때까지 다시 한 줄');
        // 첫 도전이 ❌ 인 팀도 '🎯 도전 다시 하기' (최종 2회 판정 상 2), 성공하면 없어짐
        await A.evaluate(() => { const s = window.__filmRocket.state(); s.t2.challenge.push({ value: 10, pct: 70, diff: -30, ok: false, method: 'hand' }); s.dirty = true; });
        await lesson('end', 0, 'end-think'); await A.waitForFunction(() => document.getElementById('ev-app').dataset.screen !== 't2-challenge');   // 선생님이 다음 응답 장으로 (마저 하기 끝)
        await lesson('end', 1, '', 'look'); await go(A, 'wait');
        await A.waitForFunction(() => /2차시 도전 다시 하기/.test((document.getElementById('ev-measure-back') || {}).textContent || ''));
        await shot(A, 'phone-10-retry-ch.png');
        await A.evaluate(() => { const s = window.__filmRocket.state(); s.t2.challenge.push({ value: 5, pct: 98, diff: -2, ok: true, method: 'hand' }); s.dirty = true; });
        await lesson('end', 0, 'end-think'); await A.waitForFunction(() => document.getElementById('ev-app').dataset.screen !== 'wait');
        await lesson('end', 1, '', 'look'); await go(A, 'wait');
        await A.waitForTimeout(800);
        assert.equal(await A.locator('#ev-measure-back').count(), 0, '성공하면 마저 하기 없음');
        assert.equal(await noScroll(A), 0);

        // ===== 교사 4K 150 %: 측정 장 '① 한 번 → ② 한 번 → 견줘요' =====
        const T = await ctx({ viewport: { width: 2560, height: 1440 }, deviceScaleFactor: 1.5 }, 'T', true);
        for (const [stage, i, key, file, re] of [['t1', 3, 'do-t1', 'teacher-do-t1-4k150.png', /①[\s\S]*‘펑’까지 재요[\s\S]*②[\s\S]*다시 재요[\s\S]*먼저 ‘펑’/], ['t2', 5, 'do-t2', 'teacher-do-t2-4k150.png', /① 로 한 발[\s\S]*② 로 한 발[\s\S]*도전/]]) {
            await lesson(stage, i, key);
            await T.goto(ROOT + 'projects/class-teacher.html#class=' + c.space + '&view=present'); await T.reload();
            await T.waitForSelector('#pSlides .ls-title');
            const t = await T.textContent('#pSlides .ls-slide');
            assert.match(t, re); assert.doesNotMatch(t, /평균|3번/);
            const over = await T.evaluate(() => { const s = document.querySelector('#pSlides .ls-slide'); return s.scrollHeight - s.clientHeight; });
            assert.ok(over <= 1, key + ' 넘침 없음 ' + over);
            await T.waitForTimeout(400); await shot(T, file);
        }
        // 교사 📋: 한 번만 잰 값 표시 없음, 예비 실험 값에 반복 횟수 칸 없음
        await T.click('#btnPExit'); await T.waitForSelector('#runPop:not([hidden])');
        assert.doesNotMatch(await T.evaluate(() => (document.getElementById('rpCare') || {}).textContent || ''), /📏/);
        await T.click('#rpTabs [data-rptab="teach"]');
        await T.waitForSelector('#te-tabletMin', { state: 'attached' });
        assert.equal(await T.locator('#te-repeats').count(), 0, '반복 횟수 칸 없음');
        assert.deepEqual(errors, []);
    } finally { await browser.close(); api.close(); stat.close(); }
});
