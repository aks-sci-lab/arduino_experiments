// 필름통 로켓 '값 그림 · ① 평균 ② 평균 · 물의 온도 빼기' (2026-11-29 선생님:
//  "1의 평균과 2의 평균을 각각 잰다는 것을 명시 / 휴대폰에서 발포비타민의 양 조절 하는 것을 좀 더 직관적으로 표현하도록
//   (물의 양 그림이나 조각의 그림을 첨부 하는 것 처럼, 그리고 물의 온도는 변인에서 제외)")
//  ① 설명 장 '📱 이제 폰으로 재요'·'쏘아요' 에 ① 평균 · ② 평균 ② 폰 ① → ② 고르기·조건 화면·계획 칩을 그림으로 (발포비타민 4조각 원·필름통 물 높이·점토 공·날개)
//  ③ 물의 온도는 고르기·교사 설정에서 빠짐, 예전에 온도로 잰 기록은 그대로 보임
//  ROCKET_PICS_SHOTS=docs/screens/rocket-pics 이면 사진 (폰 iPhone 13, 교사 4K 150 % = 2560×1440 ×1.5)
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), http = require('node:http'), vm = require('node:vm');
const { loadLabStore, labServer, configJs } = require('./fake-lab-store.cjs');
let chromium = null, devices = null; try { ({ chromium, devices } = require('playwright')); } catch (e) { /* 없으면 건너뜀 */ }
const REPO = path.join(__dirname, '..');
const QR = 'window.qrcode=function(){return{addData(){},make(){},createSvgTag(){return "<svg data-fake=1 viewBox=\\"0 0 10 10\\"><rect width=10 height=10 /></svg>"}}};';
const SHOTS = process.env.ROCKET_PICS_SHOTS ? path.resolve(process.env.ROCKET_PICS_SHOTS) : '';

function rocketDef() {
    const { LessonContent } = require('../js/lesson-slides.js');
    const box = { LessonContent }; box.window = box;
    vm.runInNewContext(fs.readFileSync(path.join(REPO, 'js', 'lesson-content', 'rocket.js'), 'utf8'), box);
    return LessonContent.get('rocket');
}

test('설명 장: ① 한 번 → ② 한 번 → 견줘요 (2026-12-06 평균 뺌), 계획 장 보기에서 물의 온도 빠짐', () => {
    const all = Object.values(rocketDef().stages).flat();
    const d1 = all.find(s => s.key === 'do-t1'), d2 = all.find(s => s.key === 'do-t2');
    assert.match(d1.flow[0].t, /넣고 닫자마자[\s\S]*‘펑’까지 재요/);
    assert.match(d1.flow[1].t, /발포비타민 양만[\s\S]*다시 재요/);
    assert.match(d1.flow[2].t, /어느 쪽이[\s\S]*먼저 ‘펑’/);
    assert.match(d1.flow[0].img, /½ 알/); assert.match(d1.flow[1].img, /1 알/);   // 2026-12-11 ① ② 번호는 흐름 칸 머리에
    assert.match(d1.flow[2].img, /①[\s\S]*②/, '막대 그림 위에도');
    for (const s of [d1, d2]) assert.doesNotMatch(JSON.stringify(s), /평균|3번/, s.key + ' 평균·3번 없음');
    assert.match(d2.note, /① 로 한 발[\s\S]*② 로 한 발[\s\S]*도전/);   // 2026-12-23 글 넘침 고침: 쏘는 순서는 선생님용으로
    const plan = all.find(s => s.key === 'plan-t1');
    assert.doesNotMatch(plan.body.replace(/<p class="ls-aside">🔒 같게 둘 것[^<]*<\/p>/, ''), /온도/, '바꿀 것 보기에 물의 온도 없음 (같게 둘 것 줄에는 있음)');
    // 교사 예비 실험 값 칸에서도 물의 온도 범위를 뺌
    assert.doesNotMatch(fs.readFileSync(path.join(REPO, 'js', 'class-teacher.js'), 'utf8'), /\['tempMin'/);
});

test('폰 값 그림 (iPhone 13) · 설명 장 (교사 4K 150 %)', { skip: !chromium && 'playwright 없음', timeout: 240000 }, async () => {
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
    const go = (pg, id) => pg.waitForSelector('#ev-app[data-screen="' + id + '"]', { timeout: 15000 });
    const shot = (pg, name) => SHOTS ? pg.screenshot({ path: path.join(SHOTS, name) }) : null;
    const filled = (P, slot) => P.$$eval('[data-plan-slot="' + slot + '"] .ev-pic path[fill="#ff9800"]', e => e.length);
    const waterH = (P, sel) => P.$eval(sel + ' .ev-pic rect[fill="#42a5f5"]', e => Number(e.getAttribute('height')));
    const small = P => P.evaluate(() => [...document.querySelectorAll('.ev-screen .ev-pm, .ev-screen .ev-choice')].filter(b => b.offsetParent && b.getBoundingClientRect().height < 55.5).length);
    const noScroll = P => P.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    try {
        // ===== 폰 (수업 없이): 1차시 바꿀 것 고르기 — 물의 온도 없음 =====
        const P = await ctx(devices['iPhone 13'], 'P');
        await P.goto(ROOT + 'projects/film-rocket.html'); await go(P, 'enter');
        await P.fill('#ev-name', '그림가족'); await P.click('#ev-start'); await go(P, 'think-intro');
        await P.evaluate(() => window.__filmRocket.show('t1-var')); await go(P, 't1-var');
        // 바꿀 것이 하나뿐이라 고르는 단추 없이 바로 ① → ② (2026-12-11 선생님 '이 창은 필요 없어진거 같은데')
        assert.deepEqual(await P.$$eval('.ev-screen > .ev-choices [data-k]', e => e.map(b => b.dataset.k)), []);
        assert.match(await P.textContent('.ev-screen h2'), /바꿀 것: 발포비타민/);
        // 발포비타민: ① ½ 알(4조각 원에 2칸) → ② 를 + 하면 칸이 늘어남
        await P.waitForSelector('[data-plan-slot="1"]'); await P.waitForSelector('.ev-pics [data-plan-slot="1"] svg');
        assert.equal(await filled(P, 0), 2, '① ½ 알 = 4조각 중 2칸');
        const b1 = await filled(P, 1);
        assert.equal(b1, 4, '② 1 알 = 4조각 다 칠함 (칠판 물음과 같은 ½ 알 → 1 알)');
        await P.click('[data-plan-slot="1"] [data-pm="-1"]');
        assert.equal(await filled(P, 1), b1 - 1, '- 를 누르면 한 조각 덜 칠함');
        assert.match(await P.textContent('[data-plan-slot="1"] .ev-sval'), /알/);
        assert.equal(await small(P), 0, '단추 56px 이상'); assert.equal(await noScroll(P), 0, '375px');
        await P.locator('.ev-pics').scrollIntoViewIfNeeded();
        await shot(P, 'phone-plan-tablet.png');
        // 🔒 같게 할 조건: 물 온도는 '같은 물' 로
        assert.match(await P.textContent('.ev-stepper.locked[data-var="temp"]'), /같은 물/);
        // 물의 양 그림 (1차시 바꿀 것에서는 빠졌지만 예전 기록은 그대로 그림): 필름통 물 높이가 ① < ②
        await P.evaluate(() => { const s = window.__filmRocket.state(); s.t1.changed = 'water'; s.t1.plan = null; window.__filmRocket.show('t1-var'); }); await P.waitForSelector('.ev-pics [data-plan-slot="1"] svg');
        const h0 = await waterH(P, '[data-plan-slot="0"]'), h1 = await waterH(P, '[data-plan-slot="1"]');
        assert.ok(h1 > h0, '② 물이 더 높게: ' + h0 + ' → ' + h1);
        await P.click('[data-plan-slot="0"] [data-pm="-1"]');
        const h0Low = await waterH(P, '[data-plan-slot="0"]');
        assert.ok(h0Low < h0, '− 하면 물이 줄어듦');
        await P.click('[data-plan-slot="0"] [data-pm="1"]');
        assert.ok(await waterH(P, '[data-plan-slot="0"]') > h0Low, '+ 하면 물이 더 차오름');
        await P.locator('.ev-pics').scrollIntoViewIfNeeded();
        await shot(P, 'phone-plan-water.png');
        // 조건 화면 (2026-11-29 '①·② 고르기'): 계획한 ① · ② 큰 그림 카드 둘 중 하나만 — +/− 없음, 덜 잰 쪽이 골라져 있음
        await P.click('[data-guess] [data-dir="down"]');
        const plan = await P.evaluate(() => window.__filmRocket.state().t1.plan);
        await P.evaluate(() => window.__filmRocket.show('t1-cond')); await P.waitForSelector('#ev-app[data-screen="t1-cond"]');
        assert.equal(await P.locator('.ev-pick2-card').count(), 2, '① · ② 카드 둘');
        assert.equal(await P.locator('.ev-pick2-card .ev-pic svg').count(), 2, '카드마다 그림');
        assert.equal(await P.locator('.ev-screen .ev-pm').count(), 0, '+/− 로 다른 값을 고를 수 없음');
        assert.equal(await P.getAttribute('[data-pick-plan="0"]', 'aria-pressed'), 'true', '처음은 ①');
        await P.click('[data-pick-plan="1"]');
        assert.equal(await P.evaluate(() => window.__filmRocket.state().t1.value), plan[1]);
        assert.equal(await P.getAttribute('[data-pick-plan="1"]', 'aria-pressed'), 'true');
        const ch = await P.$$eval('.ev-pick2-card', e => e.map(x => x.getBoundingClientRect().height));
        assert.ok(ch.every(h => h >= 56), '카드 56px 이상: ' + ch);
        assert.equal(await small(P), 0); assert.equal(await noScroll(P), 0);
        await shot(P, 'phone-cond-water.png');
        // ① 을 한 번 재면 ② 가 골라져 있음 (2026-12-06 한 번씩)
        await P.evaluate(pl => { const s = window.__filmRocket.state(); s.t1.value = pl[0]; s.t1.trials = [{ value: pl[0], y: 11 }]; window.__filmRocket.show('t1-cond'); }, plan);
        await P.waitForSelector('[data-pick-plan="1"][aria-pressed="true"]');
        assert.match(await P.textContent('[data-pick-plan="0"]'), /✅ 쟀어요/);
        assert.match(await P.textContent('[data-pick-plan="1"]'), /아직/);
        await shot(P, 'phone-cond-water-2.png');
        // ✏️ 계획 바꾸기 → ① → ② 정하는 화면, 예측은 다시
        await P.click('#ev-replan'); await P.waitForSelector('#ev-app[data-screen="t1-var"]');
        assert.equal(await P.evaluate(() => window.__filmRocket.state().t1.guess), null, '예측을 다시 물음');
        assert.equal(await P.isDisabled('.ev-screen .ev-next[data-go]'), true);
        await P.click('[data-plan-slot="1"] [data-pm="1"]'); await P.click('[data-guess] [data-dir="up"]');
        const plan2 = await P.evaluate(() => window.__filmRocket.state().t1.plan);
        await P.evaluate(() => window.__filmRocket.show('t1-cond')); await P.waitForSelector('#ev-app[data-screen="t1-cond"]');
        assert.match(await P.textContent('[data-pick-plan="1"]'), new RegExp(plan2[1] + ' mL'), '바꾼 계획의 ②');
        await P.evaluate(() => { const s = window.__filmRocket.state(); s.t1.trials = []; });
        // 2차시: 몸체 질량 = 컵 위 필름통의 물 (2026-12-11 점토 대신)
        await P.evaluate(() => window.__filmRocket.show('t2-var')); await go(P, 't2-var');
        await P.waitForSelector('[data-plan-slot="1"]'); await P.waitForSelector('.ev-pics [data-plan-slot="1"] svg');
        const topW = slot => P.$$eval('[data-plan-slot="' + slot + '"] .ev-pic rect[fill="#42a5f5"]', e => e.length);
        assert.equal(await topW(0), 0, '① 위 필름통 빈 통'); assert.ok(await topW(1) >= 1, '② 위 필름통에 물');
        await P.locator('.ev-pics').scrollIntoViewIfNeeded();
        await shot(P, 'phone-plan-mass.png');
        await P.waitForSelector('[data-plan-slot="1"]'); await P.waitForSelector('.ev-pics [data-plan-slot="1"] svg');
        assert.equal(await noScroll(P), 0);
        // ===== 예전 기록: 물의 온도로 잰 1차시도 그대로 보임 =====
        await P.evaluate(() => { const s = window.__filmRocket.state(); Object.assign(s.t1, { changed: 'temp', plan: [20, 30], value: 30, guess: { dir: 'down', why: '' }, trials: [{ value: 20, y: 14 }, { value: 20, y: 13 }, { value: 30, y: 11 }, { value: 30, y: 10.5 }] }); window.__filmRocket.show('t1-graph'); });
        await go(P, 't1-graph');
        assert.match(await P.textContent('#ev-mini'), /20 °C[\s\S]*30 °C/);
        await P.evaluate(() => window.__filmRocket.show('t1-var')); await go(P, 't1-var');
        assert.equal(await P.locator('.ev-screen > .ev-choices [data-k="temp"].on').count(), 1, '예전에 고른 온도는 보여 줌');
        // 계획(①·②)이 없는 예전 기록도 조건 화면이 깨지지 않음 — 잰 값으로 ①·② 를 채워 카드로
        await P.evaluate(() => { const s = window.__filmRocket.state(); s.t1.plan = null; s.t1.trials = [{ value: 40, y: 8 }, { value: 40, y: 9 }, { value: 10, y: 15 }]; window.__filmRocket.show('t1-cond'); });
        await go(P, 't1-cond');
        assert.equal(await P.locator('.ev-pick2-card').count(), 2);
        assert.equal(await P.locator('.ev-pick2-card .ev-pic svg').count(), 2, '온도 그림(온도계)');
        assert.match(await P.textContent('[data-pick-plan="0"]'), /40 °C[\s\S]*✅ 쟀어요/); assert.match(await P.textContent('[data-pick-plan="1"]'), /10 °C[\s\S]*✅ 쟀어요/);   // (예전 자료: 여러 번 잰 값도 '쟀어요')

        // ===== 교사 4K 150 %: 설명 장 '이제 폰으로 재요' · '쏘아요' =====
        const c = await app.post({ action: 'createClass', ban: 6, mode: 'team', nTeams: 3, exp: 'rocket', stage: 4 });
        const T = await ctx({ viewport: { width: 2560, height: 1440 }, deviceScaleFactor: 1.5 }, 'T', true);
        for (const [stage, key, file, re] of [['t1', 'do-t1', 'slide-do-t1-4k150.png', /①[\s\S]*‘펑’까지 재요[\s\S]*②[\s\S]*다시 재요/], ['t2', 'do-t2', 'slide-do-t2-4k150.png', /① 로 한 발[\s\S]*② 로 한 발/]]) {
            await app.post({ action: 'classLesson', space: c.space, lesson: { on: true, stage, i: stage === 't1' ? 3 : 5, key, reveal: false, mode: 'phone' }, open: [] });
            await T.goto(ROOT + 'projects/class-teacher.html#class=' + c.space + '&view=present'); await T.reload();
            await T.waitForSelector('#pSlides .ls-title');
            assert.match(await T.textContent('#pSlides .ls-slide'), re);
            const over = await T.evaluate(() => { const s = document.querySelector('#pSlides .ls-slide'); return s.scrollHeight - s.clientHeight; });
            assert.ok(over <= 1, key + ' 넘침 없음 ' + over);
            await T.waitForTimeout(400);
            await shot(T, file);
        }
        assert.deepEqual(errors, []);
    } finally {
        await browser.close(); api.close(); stat.close();
    }
});
