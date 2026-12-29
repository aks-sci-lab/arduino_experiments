// 📝 평가 계획서 화면 (projects/assess.html): 로그인 → 실험·방법 고르기 → 기본 정보 → 채점 기준표(끌어 순서·창에서 고치기·더하기·빼기)
// → 💾 저장(내 계정, 다른 교사는 못 읽음) → 다시 열면 그대로 → 가설연역은 따로 → ↩ 되돌리기, 375px 가로 스크롤 없음·단추 44px
const test = require('node:test');
const { yes } = require('./kit-yes.cjs');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), http = require('node:http');
const { loadLabStore, labServer, configJs } = require('./fake-lab-store.cjs');
let chromium = null; try { ({ chromium } = require('playwright')); } catch (e) { /* 없으면 건너뜀 */ }
const REPO = path.join(__dirname, '..');

test('평가 계획서 만들기·저장·되돌리기', { skip: !chromium && 'playwright 없음', timeout: 180000 }, async () => {
    const app = loadLabStore(), api = labServer(app);
    const stat = http.createServer((req, res) => {
        const p = path.join(REPO, decodeURIComponent(new URL(req.url, 'http://x').pathname));
        fs.readFile(p, (e, d) => { if (e) { res.writeHead(404); return res.end(); }
            res.writeHead(200, { 'Content-Type': ({ '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' }[path.extname(p)] || 'text/plain') + '; charset=utf-8' }); res.end(d); });
    });
    await new Promise(r => api.listen(0, r)); await new Promise(r => stat.listen(0, r));
    const API = 'http://127.0.0.1:' + api.address().port + '/exec', ROOT = 'http://127.0.0.1:' + stat.address().port + '/';
    const browser = await chromium.launch(), errors = [];
    const ctx = async (opt, name, user) => {
        const c = await browser.newContext(opt);
        await c.route('**/js/pendulum-config.js', r => r.fulfill({ contentType: 'text/javascript', body: configJs(API) }));
        await c.route(/gstatic|jsdelivr/, r => r.abort());
        if (user) await c.addInitScript(u => { localStorage.setItem('lab-store:fake-user', JSON.stringify(u)); }, user);
        const pg = await c.newPage();
        pg.on('pageerror', e => errors.push(name + ': ' + e.message)); pg.on('dialog', d => d.accept());
        return pg;
    };
    const layout = async (pg, n) => {
        assert.equal(await pg.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0, n + ' 가로 스크롤');
        const small = await pg.evaluate(() => [...document.querySelectorAll('button, select, input:not([type=checkbox])')].filter(e => e.offsetParent && !e.closest('.subtabs') && e.getBoundingClientRect().height < 43.5).map(e => e.id || e.getAttribute('aria-label') || e.textContent.trim().slice(0, 20)));
        assert.deepEqual(small, [], n + ' 작은 단추');
    };
    const keys = pg => pg.$$eval('#itemList .as-item b', els => els.map(e => e.textContent));
    try {
        const anon = await ctx({ viewport: { width: 1280, height: 900 } }, 'anon', null);
        await anon.goto(ROOT + 'projects/assess.html');
        await anon.waitForSelector('#btnLogin:not([hidden])');
        assert.equal(await anon.isVisible('#viewPick'), false);
        await anon.close();

        const T = await ctx({ viewport: { width: 1280, height: 900 } }, 'T', { uid: 'teacher-1', google: true, teacher: true });
        await T.goto(ROOT + 'projects/assess.html');
        await T.waitForSelector('#viewPick:not([hidden]) .pick-card[data-exp="planck"]');
        const picks = await T.$$eval('#pickGrid .pick-card', els => els.map(e => e.dataset.exp));
        assert.ok(picks.includes('qdot') && picks.includes('thermal') && !picks.includes('rocket') && !picks.includes('env'), '보고서 실험만: ' + picks);
        await layout(T, '고르기 1280');

        await T.click('.pick-card[data-exp="planck"]');
        await T.waitForFunction(() => document.querySelectorAll('#itemList .as-item').length === 5);
        assert.match(T.url(), /#plan=planck$/);
        assert.equal(await T.textContent('#totalPts'), '18');
        // 새 계획서(기본 틀): 플랑크는 성취기준 두 줄이 미리 채워져 있고 '학교 교육과정에 맞게 고치기' 한 줄이 보임 (2026-12-28)
        assert.deepEqual((await T.inputValue('#fStandards')).split('\n').map(s => s.slice(0, 11)), ['[12물리03-04]', '[12물리03-05]']);
        assert.equal(await T.isVisible('#stdNote'), true);
        assert.equal(await T.getAttribute('#fSubject', 'placeholder'), '예: 물리학');
        await T.fill('#fGrade', '2학년'); await T.fill('#fStandards', '[12물리03-05] 광전 효과\n\n[12물리03-06] 에너지 준위');
        assert.match(await T.textContent('#dirtyMsg'), /저장 안 함/);

        await T.click('#asTabs [data-tab="rubric"]');
        const before = await keys(T);
        // 끌어서 맨 아래 'AI 활용' 을 맨 위로
        await T.dragAndDrop('#itemList .as-item[data-i="4"]', '#itemList .as-item[data-i="0"]');
        assert.deepEqual(await keys(T), [before[4], ...before.slice(0, 4)]);
        await T.click('#itemList [data-down="0"]');
        assert.equal((await keys(T))[1], before[4]);

        // 창에서 고치기: 이론 배점 3 → 6, 점수 다시, 칸 이어 두기
        await T.click('#itemList [data-open="0"]');
        await T.waitForSelector('#itemDlg[open]');
        await T.fill('#dMax', '6'); await T.click('#dAuto');
        assert.deepEqual(await T.$$eval('.lvScore', e => e.map(x => x.value)), ['6', '3', '0']);
        await T.click('#dOk');
        await T.waitForSelector('#itemDlg', { state: 'hidden' });
        assert.equal(await T.textContent('#totalPts'), '21');
        // 더하기 → 창이 바로 → 빼기
        await T.click('#btnAdd'); await T.waitForSelector('#itemDlg[open]');
        await T.fill('#dName', '실험 태도'); await T.click('#dOk');
        assert.equal((await keys(T)).at(-1), '실험 태도');
        assert.equal(await T.textContent('#totalPts'), '23');
        await T.click('#itemList [data-open="1"]'); await T.click('#dDel'); await yes(T, /뺄까/);
        assert.equal((await keys(T)).length, 5);
        assert.equal(await T.textContent('#totalPts'), '19');

        await T.click('#asTabs [data-tab="rule"]');
        if (process.env.ASSESS_SHOTS) await T.screenshot({ path: path.join(process.env.ASSESS_SHOTS, 'assess-rule.png'), fullPage: true });
        await T.fill('#fMax', '5'); await T.uncheck('#fBig');
        await T.click('#asTabs [data-tab="preview"]');
        const prev = await T.frameLocator('#preview').locator('body').textContent();
        assert.match(prev, /광전 효과/); assert.match(prev, /최대 5점/); assert.match(prev, /총 19점/);
        await layout(T, '편집 1280');

        await T.click('#btnSave');
        await T.waitForFunction(() => /저장함/.test(document.getElementById('saveMsg').textContent));
        assert.equal(await T.textContent('#dirtyMsg'), '');

        // 다른 교사는 못 읽음 (자기 계정만)
        const other = await app.handle({ action: 'assessPlanGet', id: 'planck' }, { uid: 'teacher-2', google: true });
        assert.equal(other.plan, null);
        const mine = await app.handle({ action: 'assessPlanGet', id: 'planck' }, { uid: 'teacher-1', google: true });
        assert.equal(mine.plan.grade, '2학년'); assert.equal(mine.plan.deduct.big, false);
        assert.deepEqual(mine.plan.standards, ['[12물리03-05] 광전 효과', '[12물리03-06] 에너지 준위']);
        assert.equal((await app.handle({ action: 'assessPlanSave', id: 'planck', plan: {} }, { uid: 'anon-1', google: false, anonymous: true })).ok, false, '익명은 못 씀');
        assert.equal((await app.handle({ action: 'assessPlanSave', id: '../x', plan: {} }, { uid: 'teacher-1', google: true })).ok, false, '이상한 이름');

        // 다시 열면 그대로, 고르기 카드에 ✏️
        await T.reload();
        await T.waitForFunction(() => document.querySelectorAll('#itemList .as-item').length === 5);
        assert.equal(await T.inputValue('#fGrade'), '2학년');
        await T.click('#btnBack');
        await T.waitForFunction(() => /저장한 계획서/.test(document.querySelector('.pick-card[data-exp="planck"]').textContent));
        // 가설연역은 따로
        await T.click('#flowSeg [data-flow="hd"]');
        assert.match(await T.textContent('.pick-card[data-exp="planck"]'), /기본 틀/);
        await T.click('.pick-card[data-exp="planck"]');
        await T.waitForFunction(() => document.querySelectorAll('#itemList .as-item').length === 6);
        assert.match(T.url(), /#plan=planck-hd$/);
        await T.click('#btnBack');
        await T.click('#flowSeg [data-flow="report"]');
        await T.click('.pick-card[data-exp="planck"]');
        await T.waitForFunction(() => document.getElementById('fGrade').value === '2학년');
        await T.click('#btnReset'); await yes(T, /기본 틀로 되돌릴까/);
        await T.waitForFunction(() => /기본 틀로 되돌림/.test(document.getElementById('saveMsg').textContent));
        assert.equal(await T.inputValue('#fGrade'), '');
        assert.equal((await app.handle({ action: 'assessPlanGet', id: 'planck' }, { uid: 'teacher-1', google: true })).plan, null);

        // 저장하지 않고 나가기: 묻는 팝업, 그만두면 그대로 · 버리면 고르기 화면, 주소의 #plan 도 사라짐 (팝업이 더해 둔 방문 기록과 엇갈리지 않게)
        await T.fill('#fGrade', '3학년');
        await T.click('#btnBack'); await T.locator('.kit-popup .kit-btn', { hasText: '그만두기' }).click();
        assert.equal(await T.inputValue('#fGrade'), '3학년'); assert.equal(await T.isVisible('#viewEdit'), true);
        await T.click('#btnBack'); await yes(T, /버리고 나갈까/);
        await T.waitForSelector('#viewPick:not([hidden])'); await T.waitForTimeout(200);
        assert.doesNotMatch(T.url(), /#plan/);
        await T.click('.pick-card[data-exp="planck"]');
        await T.waitForFunction(() => document.querySelectorAll('#itemList .as-item').length > 0);

        // 비타민 로켓: 학생 결론 화면의 평가 기준(가설 설정 20 %·변인 통제 25 % …)과 같은 요소
        await T.click('#btnBack');
        await T.click('.pick-card[data-exp="vrocket"]');
        await T.waitForFunction(() => document.querySelectorAll('#itemList .as-item').length === 6);
        assert.deepEqual(await keys(T), ['가설 설정', '변인 통제', '반복 측정', '가설 검증 (판정)', '한계와 개선', 'AI 활용 (프롬프트)']);
        assert.equal(await T.textContent('#totalPts'), '24');

        // 휴대폰 폭
        const P = await ctx({ viewport: { width: 375, height: 800 } }, 'P', { uid: 'teacher-1', google: true, teacher: true });
        await P.goto(ROOT + 'projects/assess.html#plan=qdot');
        await P.waitForFunction(() => document.querySelectorAll('#itemList .as-item').length === 5);
        await layout(P, '375 정보');
        await P.click('#asTabs [data-tab="rubric"]'); await layout(P, '375 기준표');
        await P.click('#itemList [data-open="0"]'); await P.waitForSelector('#itemDlg[open]');
        await layout(P, '375 창');
        assert.deepEqual(errors, []);
    } finally { await browser.close(); api.close(); stat.close(); }
});
