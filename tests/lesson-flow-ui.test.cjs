// 🔍 수업 흐름 점검 (2026-12-21 선생님 "웹페이지에 봇을 만들어서 확인"): 📖 수업 자료 편집 → 🔍 단추 → 팝업 안에서
// 📺 개발자 모드 전자칠판 · 💻 학생 노트북 · 📱 학생 폰을 나란히 넘기며 규칙 점검 → 걸린 장 목록 → ✏ 이 장 고치기 = 편집 화면의 그 장.
// 저장하지 않은 고친 글도 점검에 쓰임, 폰에서는 단추 없음, 진짜 저장소에는 아무것도 쓰지 않음. 가짜 저장소. SHOTS=폴더 면 화면 사진
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), http = require('node:http');
const { loadLabStore, labServer, configJs } = require('./fake-lab-store.cjs');
let chromium = null, devices = {}; try { ({ chromium, devices } = require('playwright')); } catch (e) { /* 없으면 건너뜀 */ }
const REPO = path.join(__dirname, '..');
const SHOTS = process.env.LESSON_FLOW_SHOTS || '';
const VIEW = (process.env.LESSON_FLOW_VIEW || '1366x768').split('x').map(Number);   // 화면 사진을 24인치(1920x1080)로 찍을 때
const T1 = { uid: 'teacher-1', google: true, teacher: true };

test('수업 흐름 점검: 세 화면을 넘기며 걸린 장을 찾고 그 장 편집으로 감', { skip: !chromium && 'playwright 없음', timeout: 300000 }, async () => {
    const app = loadLabStore(), api = labServer(app);
    const stat = http.createServer((req, res) => {
        const p = path.join(REPO, decodeURIComponent(new URL(req.url, 'http://x').pathname));
        fs.readFile(p, (e, d) => { if (e) { res.writeHead(404); return res.end(); }
            res.writeHead(200, { 'Content-Type': ({ '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml' }[path.extname(p)] || 'text/plain') + '; charset=utf-8' }); res.end(d); });
    });
    await new Promise(r => api.listen(0, r)); await new Promise(r => stat.listen(0, r));
    const API = 'http://127.0.0.1:' + api.address().port + '/exec', ROOT = 'http://127.0.0.1:' + stat.address().port + '/';
    const browser = await chromium.launch(), errors = [];
    const ctx = async (opt, name) => {
        const c = await browser.newContext(Object.assign({ deviceScaleFactor: SHOTS ? 2 : 1 }, opt));
        await c.route('**/js/pendulum-config.js', r => r.fulfill({ contentType: 'text/javascript', body: configJs(API) }));
        await c.route(/cdn\.jsdelivr|cdnjs/, r => r.fulfill({ contentType: 'text/javascript', body: '' }));
        await c.route(/gstatic|accounts\.google|firebase/, r => r.abort());
        await c.addInitScript(u => { localStorage.setItem('lab-store:fake-user', JSON.stringify(u)); }, T1);
        const pg = await c.newPage();
        pg.on('pageerror', e => errors.push(name + ': ' + e.message));
        return pg;
    };
    const shot = async (pg, n) => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await pg.screenshot({ path: path.join(SHOTS, n + '.png') }); } };
    try {
        // 폰: 단추 없음 (편집은 노트북 · 모니터에서만)
        const ph = await ctx(devices['iPhone 13'], 'phone');
        await ph.goto(ROOT + 'projects/lesson-editor.html#exp=planck');
        await ph.waitForSelector('#slideList .le-item');
        assert.equal(await ph.isVisible('#btnFlow'), false, '폰에는 🔍 단추가 없음');
        await ph.context().close();

        const T = await ctx({ viewport: { width: VIEW[0], height: VIEW[1] } }, 'T');
        await T.goto(ROOT + 'projects/lesson-editor.html#exp=planck');
        await T.waitForSelector('#slideList .le-item');
        assert.equal(await T.isVisible('#btnFlow'), true);
        // 저장하지 않은 고침: 1 목적 둘째 장 본문을 길게 → 점검이 이 글로 전자칠판을 그려 '글 넘침' 을 찾아야 함
        await T.click('#slideList .le-pickslide[data-i="1"]');
        await T.evaluate(() => { const ed = document.querySelector('#slideForm .le-rich[data-f="body"]'); ed.innerHTML = '<p>' + '길게 쓴 설명 글임 '.repeat(9) + '</p>'; ed.dispatchEvent(new Event('input', { bubbles: true })); });
        await T.waitForFunction(() => /저장하지 않은/.test(document.getElementById('dirtyMsg').textContent));
        // 4 과정 첫 장이 아직 잠긴 5. 데이터를 말하게 고침 → 점검이 '잠긴 단계' 를 찾아야 함 (2026-12-23 수업 자료의 걸린 장을 모두 고쳐, 시험이 직접 만듦)
        await T.click('#stageTabs button:has-text("과정")');
        await T.click('#slideList .le-pickslide[data-i="0"]');
        await T.evaluate(() => { const ed = document.querySelector('#slideForm .le-rich[data-f="body"]'); ed.innerHTML = '<p>5. 데이터 에서 재기</p>'; ed.dispatchEvent(new Event('input', { bubbles: true })); });
        const lockTitle = await T.inputValue('#slideForm input[data-f="title"]');
        const savedBefore = JSON.stringify([...app.db.docs.keys()].filter(k => /^lessonEdits\//.test(k)));
        await shot(T, '1-편집-단추');

        await T.click('#btnFlow');
        await T.waitForSelector('.kit-popup.le-flowpop .le-flowframe');
        const F = () => T.frames().find(f => /lesson-flow\.html/.test(f.url()));
        await T.waitForFunction(() => { const f = document.querySelector('.le-flowframe'); const d = f && f.contentDocument; return d && d.getElementById('lfRun') && !d.getElementById('lfRun').disabled; }, null, { timeout: 60000 });
        const fl = F();
        assert.equal(await fl.evaluate(() => LessonFlow.state.slides.length), 28, '플랑크 28장');   // 2026-12-28 에너지 준위 장(2 이론) · 과학사 장(6 결과)을 더해 26 → 28
        assert.equal(await fl.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0, '점검 화면 가로 스크롤 없음');
        // 세 화면: 전자칠판 = 개발자 모드 발표 보기, 학생 = 진짜 학생 페이지(같은 예시 수업)
        assert.match(await fl.evaluate(() => document.getElementById('lfBoard').src), /class-teacher\.html\?demo=1#class=cdemoplanck/);
        assert.match(await fl.evaluate(() => document.getElementById('lfLaptop').src), /planck-led\.html\?c=2-0001/);
        assert.match(await fl.evaluate(() => document.getElementById('lfPhone').src), /device=phone/);
        assert.equal(await fl.locator('#lfStale').count(), 0, '고치고 있는 글이 있어도 기본 자료가 같으면 알림 없음');
        const small = await fl.evaluate(() => [...document.querySelectorAll('button')].filter(b => b.offsetParent && b.getBoundingClientRect().height < 44).map(b => b.textContent));
        assert.deepEqual(small, [], '단추 44px');

        // 한 장씩 (2026-12-22 선생님 '화살표로 누르면서'): 편집 화면에 초점이 있어도 → 키로 다음 장, ◀ 로 앞 장
        const c0 = await fl.evaluate(() => LessonFlow.state.cur);
        for (let i = 0; i < 5; i++) {   // 물음 장은 ▶ 한 번 더 = 풀이 열기(같은 장)
            await T.keyboard.press('ArrowRight'); await T.waitForTimeout(150);
            await fl.waitForFunction(() => !LessonFlow.state.busy && !document.getElementById('lfNext').disabled, null, { timeout: 30000 });
        }
        const c1 = await fl.evaluate(() => LessonFlow.state.cur);
        assert.ok(c1 >= c0 + 2, '→ 키로 넘어감 ' + c0 + ' → ' + c1);
        const okBefore = await fl.evaluate(() => JSON.stringify(LessonFlow.state.res.map(r => r && r.every(c => c.ok))));
        await fl.click('#lfPrev');
        await fl.waitForFunction(c1 => !LessonFlow.state.busy && LessonFlow.state.cur < c1, c1, { timeout: 30000 });
        assert.equal(await fl.evaluate(() => JSON.stringify(LessonFlow.state.res.map(r => r && r.every(c => c.ok)))), okBefore, '앞 장으로 가도 본 장 결과는 그대로');
        // 학생 화면 안의 다른 페이지 링크는 막음 (수업에서 나가지 않게)
        const lapUrl = await fl.evaluate(() => document.getElementById('lfLaptop').contentWindow.location.href);
        await fl.evaluate(() => { const d = document.getElementById('lfLaptop').contentDocument, a = [...d.querySelectorAll('a[href]')].find(x => /index\.html|메인/.test(x.href + x.textContent)); if (a) a.click(); });
        await T.waitForTimeout(500);
        assert.equal(await fl.evaluate(() => document.getElementById('lfLaptop').contentWindow.location.href), lapUrl, '학생 화면은 그 페이지 그대로');
        // 학생 폰 화면에 초점이 있어도 → 키로 넘김
        const c2 = await fl.evaluate(() => LessonFlow.state.cur);
        await fl.evaluate(() => document.getElementById('lfPhone').contentWindow.focus());
        await fl.evaluate(() => document.getElementById('lfPhone').contentDocument.body.dispatchEvent(new (document.getElementById('lfPhone').contentWindow.KeyboardEvent)('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true })));
        await T.waitForTimeout(150);
        await fl.waitForFunction(() => !LessonFlow.state.busy, null, { timeout: 30000 });
        assert.ok(await fl.evaluate(c2 => LessonFlow.state.cur > c2 || LessonFlow.state.reveal, c2), '폰 화면 초점에서 → 키');
        assert.match(await fl.textContent('#lfBottom'), /폰 스크롤/);
        // 학생 폰 화면은 휠로 스크롤해 볼 수 있음 (전자칠판은 누를 수 없음) — 앞을 보는 장은 화면이 비므로(2026-12-23) ✍️ 내 화면 장까지 넘긴 뒤
        for (let i = 0; i < 20 && await fl.evaluate(() => document.getElementById('lfPhone').contentDocument.documentElement.classList.contains('cs-blank')); i++) {
            await T.keyboard.press('ArrowRight'); await T.waitForTimeout(150);
            await fl.waitForFunction(() => !LessonFlow.state.busy && !document.getElementById('lfNext').disabled, null, { timeout: 30000 });
        }
        const pb = await fl.locator('#lfPhone').boundingBox();
        await T.mouse.move(pb.x + pb.width / 2, pb.y + pb.height / 2); await T.mouse.wheel(0, 500);
        await fl.waitForFunction(() => document.getElementById('lfPhone').contentWindow.scrollY > 50, null, { timeout: 5000 });
        assert.equal(await fl.evaluate(() => getComputedStyle(document.getElementById('lfBoard')).pointerEvents), 'none');

        await fl.click('#lfRun');
        await fl.waitForFunction(() => LessonFlow.state.running && LessonFlow.state.res.filter(Boolean).length >= 6, null, { timeout: 60000 });
        await shot(T, '2-점검-넘기는-중');
        await fl.waitForFunction(() => !document.getElementById('lfSumBox').hidden, null, { timeout: 240000 });
        const seen = await fl.evaluate(() => LessonFlow.state.res.filter(Boolean).length);
        assert.equal(seen, 28, '모든 장을 봄');
        assert.match(await fl.textContent('#lfSumBox'), /폰 스크롤: \d+장에서/, '폰 스크롤은 끝 화면에 한 줄로');
        const rows = await fl.$$eval('#lfSumBox .lf-row', els => els.map(e => e.textContent));
        // ① 저장 전 고친 글 → 글 넘침  ② 고친 4 과정 첫 장이 잠긴 5. 데이터를 말함
        assert.ok(rows.some(r => /오늘 알아낼 것/.test(r) && /글 넘침/.test(r) && /프로젝터 글이 \d+자/.test(r)), '고친 글 넘침: ' + rows.join(' / '));
        assert.ok(rows.some(r => r.includes(lockTitle) && /잠긴 단계/.test(r) && /5\. 데이터/.test(r)), '잠긴 단계: ' + rows.join(' / '));
        // 같은 단계는 모두 통과 (전자칠판을 학생 화면이 따라감)
        assert.deepEqual(await fl.evaluate(() => LessonFlow.state.res.map((r, k) => r && r.find(c => c.id === 'same' && !c.ok) ? k + 1 : 0).filter(Boolean)), [], '전자칠판과 다른 단계인 장');
        await shot(T, '3-걸린-장-목록');

        // 칩 누르기 → 그 장으로 가서 결과를 보임
        const k = await fl.evaluate(() => LessonFlow.state.slides.findIndex(x => /5\. 데이터 에서 재기/.test(x.slide.body)));
        await fl.click('#lfStrip .lf-chip[data-k="' + k + '"]');
        await fl.waitForFunction(k => LessonFlow.state.cur === k && !LessonFlow.state.busy, k, { timeout: 60000 });
        assert.match(await fl.textContent('#lfBottom'), /잠긴 단계[\s\S]*5\. 데이터/);
        assert.match(await fl.textContent('#lfBottom'), /5 데이터’ 단계 첫 장/);
        await shot(T, '4-걸린-장');

        // ✏ 이 장 고치기 → 팝업이 닫히고 편집 화면의 4 과정 그 장
        await fl.click('#lfBottom [data-edit]');
        await T.waitForSelector('.le-flowpop', { state: 'detached' });
        assert.match(await T.textContent('#stageTabs [aria-selected="true"]'), /과정/);
        assert.equal(await T.inputValue('#slideForm input[data-f="title"]'), lockTitle);
        assert.match(await T.textContent('#dirtyMsg'), /저장하지 않은/, '고치던 글은 그대로');
        // 진짜 저장소에는 아무것도 쓰지 않음 · 학생 자리 기억은 되돌림
        assert.equal(JSON.stringify([...app.db.docs.keys()].filter(k => /^lessonEdits\//.test(k))), savedBefore);
        assert.equal([...app.db.docs.keys()].filter(k => /^labClasses\//.test(k)).length, 0, '진짜(가짜 서버) 수업은 만들지 않음');
        assert.equal(await T.evaluate(() => localStorage.getItem('class-share:me:2-0001')), null, '점검 학생 자리 기억은 지움');
        // 편집 화면을 연 뒤에 사이트의 수업 자료가 바뀌었으면(배포) 새로 고침 알림 (2026-12-24 선생님 '변경내용이 반영 안되어있어')
        await T.evaluate(() => { const d = LessonContent.get('planck'); d.stages[Object.keys(d.stages)[0]][0].title = '배포 전 옛 제목'; });
        await T.click('#btnFlow');
        await T.frameLocator('.le-flowframe').locator('#lfStale button').waitFor({ timeout: 20000 });
        await shot(T, '5-예전-자료');
        await T.evaluate(() => LessonFlowHost.close ? LessonFlowHost.close() : 0).catch(() => {});
        assert.deepEqual(errors, []);

        // 점검을 한 번 연 뒤에도 이 브라우저는 노트북 그대로 (폰 틀의 ?device=phone 을 기억하지 않음)
        assert.equal(await T.evaluate(() => localStorage.getItem('lab-ui:device')), null, '폰 틀이 기기 기억을 남기지 않음');
        assert.equal(await T.evaluate(() => LabUI.device().kind), 'laptop');

        // 메인 화면 맨 위 줄의 '🔍 수업 흐름 점검'(로그인한 선생님) → 실험 고르기 → 바로 점검 팝업 (2026-12-22 선생님 '입장 과정이 너무 번거로워')
        const H = await ctx({ viewport: { width: 1366, height: 768 } }, 'H');
        await H.context().addInitScript(() => localStorage.setItem('home-role:v1', 'teacher'));
        await H.context().route(/gstatic/, r => /firebase-app-compat/.test(r.request().url()) ? r.fulfill({ contentType: 'text/javascript', body: fakeFirebase({ uid: 't1', email: 't@example.com', displayName: '선생님', isAnonymous: false }) }) : r.fulfill({ contentType: 'text/javascript', body: '' }));
        await H.goto(ROOT + 'index.html');
        await H.waitForSelector('#flowCard', { state: 'visible' });
        assert.equal(await H.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0, '메인 가로 스크롤 없음');
        const fr = await H.evaluate(() => document.getElementById('flowCard').getBoundingClientRect().toJSON());
        assert.ok(fr.bottom < 768 && fr.height >= 44, '노트북 첫 화면 맨 위 줄: ' + JSON.stringify(fr));
        await shot(H, '5-메인-점검-카드');
        await Promise.all([H.waitForURL(/lesson-editor\.html#flow=1/), H.click('#flowCard')]);
        await H.waitForSelector('#viewPick:not([hidden]) .le-pick[data-exp="planck"]');
        assert.match(await H.textContent('#pickTitle'), /수업 흐름을 점검/);
        await H.click('.le-pick[data-exp="planck"]');
        await H.waitForSelector('.kit-popup.le-flowpop .le-flowframe', { timeout: 30000 });
        await H.waitForFunction(() => { const f = document.querySelector('.le-flowframe'); const d = f && f.contentDocument; return d && d.getElementById('lfNext') && !d.getElementById('lfNext').disabled; }, null, { timeout: 60000 });
        await shot(H, '6-고르자마자-점검');
        assert.deepEqual(errors.filter(e => !/^H: .*(firebase|google|ClassShare|LabStore)/i.test(e)), []);

        // 화면 편집 · 수업 흐름 점검 카드는 로그인하지 않으면 없음
        const G = await ctx({ viewport: { width: 1366, height: 768 } }, 'G');
        await G.context().addInitScript(() => localStorage.setItem('home-role:v1', 'teacher'));
        await G.goto(ROOT + 'index.html'); await G.waitForSelector('#homeTeacher:not([hidden])'); await G.waitForTimeout(500);
        assert.equal(await G.isVisible('#flowCard'), false);
    } finally {
        await browser.close(); api.close(); stat.close();
    }
});

// 메인 화면은 사이트 관리용 Firebase(gstatic compat)를 직접 씀 → 그 자리에 가짜 firebase (tests/training-edit-ui.test.cjs 와 같음)
const fakeFirebase = user => `window.firebase = {
  initializeApp() {},
  auth() { return { onAuthStateChanged(cb) { setTimeout(() => cb(${JSON.stringify(user)}), 0); return () => {}; }, signOut() { return Promise.resolve(); } }; },
  firestore() { return { collection() { return { doc() { return { get: async () => ({ exists: true, data: () => ({ isTeacher: true }) }) }; }, where() { return this; }, orderBy() { return this; }, limit() { return this; }, get: async () => ({ docs: [], forEach() {}, empty: true, size: 0 }) }; } }; }
};`;
