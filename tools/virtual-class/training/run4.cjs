// 교사 연수 4교시판(43장 · 200분) 가상 수업: 연수 강사(노트북 준비 → 4K 전자칠판 150 %, 손가락) + 참여 교사 노트북 8대(24명 중 대표: 초보 4 · 중급 4)
// ⚠ 2026-12-24: 연수는 '입장 한 번'(연수 수업을 만들면 체험 수업도 함께 만들어짐)과 '1교시 = 고등 발포 비타민 로켓(vrocket)'으로 바뀌었다.
//   이 대본은 그 전 흐름(가족 필름통 로켓 · 수업 코드 칸 #tr-join-rocket)이라 그대로는 끝까지 돌지 않는다 — 다시 쓸 때는 1교시 부분부터 고친다.
//   지금 흐름을 진짜 키 · 단추로 넘겨 보는 것은 tests/training-one-code-ui.test.cjs, 기록은 docs/history/2026-12-24-training-vrocket.md
// ⚠ 2026-12-28: 연수 짜임도 바뀌었다(32장 — 1~3교시 실험 · 4교시 돌아보기, docs/history/2026-12-28-training-70-30.md). 이 대본의 장 제목 · 4교시 탭(#tr-p3tabs)은 예전 것이다.
//   지금 짜임을 세 화면(전자칠판 · 노트북 · 폰)으로 처음부터 끝까지 넘겨 사진으로 남기는 것은 node tools/lesson-match.cjs --only training --shots <폴더>
//   node tools/virtual-class/training/run4.cjs /tmp/vf-tr4
//   (run.cjs = 12-09 의 2시간판. 4교시판은 로켓 체험 · 플랑크 보고서 AI 미션 · 4교시 탭 네 개 · 칠판↔노트북 단계 맞춤을 더 봄)
'use strict';
const fs = require('node:fs'), path = require('node:path');
const VC = require('../thermal/lib.cjs');
const P = require('../prep.cjs');
const DIR = path.resolve(process.argv[2] || '/tmp/vf-tr4');
// QR 그림용 모듈(없으면 QR 자리는 비어 보임): tools/virtual-class/thermal/lib.cjs 와 같은 폴더
const QR_JS = path.join(process.env.VC_MODULES || '/home/user/vc-modules', 'node_modules', 'qrcode-generator', 'qrcode.js');
fs.mkdirSync(path.join(DIR, 'view'), { recursive: true });
const PEOPLE = [
    { n: 1, who: '초보 · AI 처음', jo: 1, num: 1 }, { n: 2, who: '초보 · 질문만 해 봄', jo: 1, num: 2 },
    { n: 3, who: '초보 · 화면을 잘 안 읽음', jo: 2, num: 1 }, { n: 4, who: '초보 · 끌어 놓기 서툼(누르기로)', jo: 2, num: 2 },
    { n: 5, who: '중급 · 자료 만들어 봄', jo: 4, num: 1 }, { n: 6, who: '중급 · 앱까지 만들어 봄', jo: 4, num: 2 },
    { n: 7, who: '중급 · 규칙을 다 넣고 싶어 함', jo: 5, num: 1 }, { n: 8, who: '중급 · 빨리 끝내고 기다림', jo: 6, num: 1 }];
const ANS = { 'my-tr-start': [0, 1, 1, 0, 2, 3, 2, 3], 'my-tr-saw': [0, 1, 0, 2, 3, 0, 1, 2], 'my-tr-rule': [0, 1, 0, 3, 0, 0, 2, 0], 'my-tr-ai': [1, 1, 3, 1, 0, 1, 1, 1] };
const TXT = { 'my-tr-goal': ['학생 8조 모두 측정값을 선생님 화면에 보낸다', '모든 학생이 답을 낸다', '재미있게', '45분 안에 끝난다', '조마다 반복 3번 이상, 오차 범위를 숫자로 말한다', '가설 판정 근거에 차이와 오차 두 숫자가 있다', '전 조가 그래프 기울기를 구하고 오차 10 % 안', '375px 에서 가로 스크롤 없음'],
    'my-tr-next': ['다음 주 과학 수업에 설명 장 한 장 만들어 보기', '동아리에서 부탁 글 세 칸 써 보기', '잘 모르겠음', '학생 응답 장 하나 써 보기', '우리 학교 AGENTS.md 10줄 만들기', '가상 수업으로 내 수업 한 번 돌려 보기', '규칙 카드 동료와 함께 나누기', '평가 기준표를 웹앱에 붙이기'] };

(async () => {
    const S = await VC.start({ dir: DIR, role: 'teacher' });
    const rep = { slides: [], resp: {}, act: {}, prep: null, flow: [], lesson: {} };
    const dump = (n, t) => fs.writeFileSync(path.join(DIR, 'view', n + '.txt'), t);
    try {
        // ── 연수 전: 강사 노트북 ──
        const TL = await S.teacher({ width: 1366, height: 900 }, 1, 'TL'); await P.route(TL.context());
        rep.prep = await P.prep(S, TL, { exp: 'training', page: 'training.html', slide: 1, req: '이 장을 처음 온 선생님도 알아듣게 더 쉬운 말로',
            lesson: t => ({ summary: '첫 장을 쉬운 말로 고침.', slides: [{ from: 1, title: t[0], body: '<p>오늘은 <b>웹앱 하나</b>로 실험 수업을 설계하고 평가하는 법을 직접 해 보기.</p>' }] }),
            peClick: 'section[data-step="intro"] h2', peText: '👋 반가워요! 오늘 할 일' }, (pg, l) => S.shot(pg, l));
        rep.mk = await P.makeClass(S, TL, { exp: 'training', ban: 1, n: 24, size: 4 });
        await S.shot(TL, '연수-수업-만듦');
        // 1부 체험용 플랑크 수업도 하나 (강사가 미리)
        const pk = await P.makeClass(S, TL, { exp: 'planck', ban: 2, n: 24, size: 4 });
        rep.planckCode = pk.code; rep.planckSpace = pk.space;
        const rk = await P.makeClass(S, TL, { exp: 'rocket', ban: 3, teams: 6 }).catch(e => ({ err: String(e).slice(0, 200) }));
        rep.rocketMk = rk;
        // ── 참여 교사 노트북 8대 입장 ──
        const L = {};
        for (const p of PEOPLE) {
            const pg = await S.laptop('교사' + p.n, p.n % 2 ? 1366 : 1280);
            await pg.goto(rep.mk.link);
            await pg.waitForSelector('#cs-cpick:not([hidden])', { timeout: 20000 });
            await pg.selectOption('#cs-cjo', String(p.jo)); await pg.selectOption('#cs-cnum', String(p.num)); await pg.click('#cs-cjoin');
            await pg.waitForSelector('#cs-cjoined:not([hidden])', { timeout: 15000 });
            L[p.n] = pg;
        }
        await S.shot(L[1], '입장-노트북'); dump('01-입장', await S.seen(L[1]));
        rep.peApplied = await L[1].evaluate(() => document.documentElement.classList.contains('pe-applied'));
        // ── 강사 전자칠판 4K 150 % ──
        const tctx = await S.browser.newContext({ viewport: { width: 2560, height: 1440 }, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
        await tctx.route('**/js/pendulum-config.js', r => r.fulfill({ contentType: 'text/javascript', body: require(path.join(VC.REPO, 'tests', 'fake-lab-store.cjs')).configJs(S.API, { pollSeconds: 3 }) }));
        await tctx.route(/cdn\.jsdelivr|cdnjs/, r => { const u = r.request().url(); r.fulfill({ contentType: 'text/javascript', body: /qrcode/.test(u) ? (fs.existsSync(QR_JS) ? fs.readFileSync(QR_JS, 'utf8') : '') : '' }); });
        await tctx.route(/gstatic|accounts\.google|firestore\.googleapis|identitytoolkit|securetoken/, r => r.abort());
        await tctx.addInitScript(u => { localStorage.setItem('lab-store:fake-user', u); }, JSON.stringify(VC.TEACHER));
        const TP = await tctx.newPage(); TP.vcName = 'T';
        TP.on('pageerror', e => S.log.push({ who: 'T', kind: 'pageerror', text: e.message }));
        TP.on('dialog', d => { S.log.push({ who: 'T', kind: 'dialog', text: d.message() }); d.accept().catch(() => {}); });
        await TP.goto(S.ROOT + 'projects/class-teacher.html#class=' + rep.mk.space + '&view=present');
        await TP.waitForSelector('#presentPane.ls-on #pSlides .ls-slide', { timeout: 20000 });
        const swipe = dx => TP.evaluate(dx => { const d = document.getElementById('pSlides'), r = d.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 3;
            const ev = (t, cx) => d.dispatchEvent(new PointerEvent(t, { pointerId: 9, pointerType: 'touch', clientX: cx, clientY: y, bubbles: true })); ev('pointerdown', x); ev('pointerup', x + dx); }, dx);
        const tapT = async sel => { const b = await TP.$(sel); if (!b || !(await b.isVisible())) return false; const bb = await b.boundingBox(); await TP.touchscreen.tap(bb.x + bb.width / 2, bb.y + bb.height / 2); await TP.waitForTimeout(500); return true; };
        const lessonDoc = () => S.app.db.docs.get('labClasses/' + rep.mk.space) || {};
        const slideInfo = () => TP.evaluate(() => {
            const s = document.querySelector('#pSlides .ls-slide'); if (!s) return null;
            const box = document.getElementById('pSlides'); let min = 999;
            const w = document.createTreeWalker(s, NodeFilter.SHOW_TEXT); let t;
            while ((t = w.nextNode())) { const p = t.parentElement, v = t.nodeValue.trim(); if (!v || !p.offsetParent || p.closest('details:not([open]), .ls-teach, svg')) continue; const f = parseFloat(getComputedStyle(p).fontSize); if (f < min) min = f; }
            return { title: (s.querySelector('.ls-title') || {}).textContent, over: Math.max(s.scrollHeight - s.clientHeight, box.scrollHeight - box.clientHeight), ratio: +(min / innerHeight * 100).toFixed(2) };
        });
        const drag = async (pg, sel, zone) => {
            const a = await pg.locator(sel).boundingBox(), b = await pg.locator(zone).boundingBox();
            if (!a || !b) return false;
            await pg.mouse.move(a.x + a.width / 2, a.y + a.height / 2); await pg.mouse.down();
            await pg.mouse.move(a.x + 40, a.y + 20, { steps: 4 }); await pg.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 8 }); await pg.mouse.up(); await pg.waitForTimeout(250); return true;
        };
        const tapPut = async (pg, chip, zone) => { await pg.click(chip); await pg.click(zone); await pg.waitForTimeout(200); };
        const seen = new Set(); let last = '', guard = 0;
        await TP.waitForTimeout(2500);
        while (guard++ < 60) {
            const info = await slideInfo(); if (!info) break;
            const Ld = lessonDoc().lesson || {}, key = Ld.key || '';
            if (info.title !== last) {
                last = info.title;
                const row = Object.assign({ key, stage: Ld.stage || '', mode: Ld.mode || '', open: lessonDoc().stage, t: Date.now() }, info); rep.slides.push(row);
                row.shot = path.basename(await S.shot(TP, 'slide-' + String(rep.slides.length).padStart(2, '0')));
                // 칠판 단계 ↔ 참여 노트북 단계가 같은가 (교사2 · 교사7 기준)
                for (const n of [2, 7]) {
                    await L[n].waitForTimeout(n === 2 ? 1200 : 0);
                    row['tab' + n] = await L[n].evaluate(() => { const b = document.querySelector('#tr-p3tabs button[aria-selected="true"]'); return b ? b.dataset.tab : ''; });
                    row['lap' + n] = await L[n].evaluate(() => { const s = [...document.querySelectorAll('section.step-panel')].find(x => !x.hidden && x.offsetParent); const b = document.querySelector('nav.steps button[aria-selected="true"], nav.steps button.on, nav.steps button.active'); const locked = [...document.querySelectorAll('nav.steps button')].filter(x => x.disabled || x.classList.contains('locked') || x.getAttribute('aria-disabled') === 'true').map(x => x.dataset.step); return { step: s ? s.dataset.step : '', locked: locked.join(',') }; });
                }
                if (/로켓 수업 체험/.test(info.title) && !seen.has('rk')) {   // 1교시: 노트북에서 로켓 수업 들어가기 (폰 대신)
                    seen.add('rk');
                    const pg = L[1];
                    await pg.click('nav.steps button[data-step="rocket"]').catch(() => {}); await pg.waitForTimeout(400);
                    rep.rocketChecks = await pg.$$eval('.tr-checks[data-list="rocket"] button, .tr-checks[data-list="rocket"] label', b => b.map(x => x.textContent.trim()));
                    if (rep.rocketMk && rep.rocketMk.code) {
                        await pg.fill('#tr-join-rocket .tr-code', rep.rocketMk.code);
                        const [np] = await Promise.all([pg.context().waitForEvent('page', { timeout: 8000 }).catch(() => null), pg.click('#tr-join-rocket button[type=submit]')]);
                        if (np) { await np.waitForLoadState().catch(() => {}); await np.waitForTimeout(2500); np.vcName = '교사1-로켓'; rep.rocketJoin = { url: np.url().replace(S.ROOT, ''), seen: (await S.seen(np)).slice(0, 600) }; await S.shot(np, '1교시-로켓-학생화면'); await np.close(); }
                        else rep.rocketJoin = { url: pg.url().replace(S.ROOT, ''), note: '새 탭 안 열림' };
                    }
                    await S.shot(pg, '1교시-노트북');
                }
                if (/보고서 AI 깨보기/.test(info.title) && !seen.has('mission')) {   // 2교시 미션: 플랑크 수업 7. 결론에 닿는가
                    seen.add('mission');
                    // 강사: 🔧 안내대로 플랑크 수업 📋 진행 상황 → 모두 열기
                    rep.noteSaysOpenAll = /모두 열기/.test(info.title + JSON.stringify(Ld)) || null;
                    await TL.goto(S.ROOT + 'projects/class-teacher.html#class=' + rep.planckSpace + '&view=run'); await TL.waitForTimeout(2500);
                    rep.openAllBtn = await TL.isVisible('#btnStageAll');
                    if (rep.openAllBtn) { await TL.click('#btnStageAll'); await TL.waitForTimeout(800); if (await TL.isVisible('#btnStageAll')) { /* 확인 팝업이 있으면 */ } }
                    await S.shot(TL, '2교시-플랑크-모두열기');
                    const pg = L[6];
                    await pg.click('nav.steps button[data-step="p1"]').catch(() => {}); await pg.waitForTimeout(400);
                    await pg.fill('#tr-code', rep.planckCode);
                    const [np] = await Promise.all([pg.context().waitForEvent('page', { timeout: 8000 }).catch(() => null), pg.click('#tr-join button[type=submit]')]);
                    const m = rep.mission = {};
                    if (np) {
                        np.vcName = '교사6-플랑크'; await np.waitForLoadState().catch(() => {}); await np.waitForTimeout(2500);
                        if (await np.isVisible('#cs-cpick').catch(() => false)) { await np.selectOption('#cs-cjo', '4').catch(() => {}); await np.selectOption('#cs-cnum', '2').catch(() => {}); await np.click('#cs-cjoin').catch(() => {}); await np.waitForTimeout(2000); }
                        m.tabs = await np.$$eval('nav.steps button', bs => bs.map(b => b.dataset.step + (b.disabled || b.classList.contains('locked') || b.getAttribute('aria-disabled') === 'true' ? '🔒' : '')).join(' ')).catch(() => '');
                        const last = await np.$('nav.steps button:last-child');
                        if (last) { await last.click().catch(() => {}); await np.waitForTimeout(800); }
                        m.afterClick = (await S.seen(np)).slice(0, 700);
                        m.aiBox = await np.evaluate(() => [...document.querySelectorAll('section[data-step="conclusion"] textarea, .step-panel:not([hidden]) textarea')].filter(t => t.offsetParent).length).catch(() => 0);
                        m.step = await np.evaluate(() => { const s = [...document.querySelectorAll('section.step-panel')].find(x => !x.hidden); return s ? s.dataset.step : ''; }).catch(() => '');
                        await S.shot(np, '2교시-미션-7결론');
                        await np.close();
                    } else m.note = '새 탭 안 열림';
                    m.lessonStage = ((S.app.db.docs.get('labClasses/' + rep.planckSpace) || {}).stage);
                }
                if (/실습 A/.test(info.title) && !seen.has('mine')) {
                    seen.add('mine'); const pg = L[1];
                    await pg.click('nav.steps button[data-step="p3"]').catch(() => {}); await pg.waitForTimeout(400);
                    await pg.click('#tr-p3tabs button[data-tab="mine"]').catch(() => {}); await pg.waitForTimeout(300);
                    rep.mine = { links: await pg.$$eval('section[data-step="p3"] .tab-panel[data-tab="mine"] .tr-links a', as => as.map(a => a.textContent.trim() + ' → ' + a.getAttribute('href'))), checks: await pg.$$eval('.tr-checks[data-list="p3"] button, .tr-checks[data-list="p3"] label', b => b.map(x => x.textContent.trim())) };
                    await S.shot(pg, '4교시-A-내수업');
                }
                if (/실습 B-2/.test(info.title) && !seen.has('sheet')) {
                    seen.add('sheet');
                    const fill = { q: '진자의 길이를 바꾸면 주기는 어떻게 바뀔까?', mis: '무거운 추가 더 빨리 움직인다고 생각함', lock: '조작 변인 하나 고르기 전에는 측정 단계가 안 열림', ai: '주기를 계산해 주지 않기 / 근거 값을 되묻기', rec: '예상 ↔ 결과, AI 질문과 검증 메모' };
                    for (const n of [1, 5]) {
                        const pg = L[n];
                        await pg.click('nav.steps button[data-step="p3"]').catch(() => {}); await pg.waitForTimeout(300);
                        await pg.click('#tr-p3tabs button[data-tab="sheet"]').catch(() => {}); await pg.waitForTimeout(300);
                        const keys = n === 1 ? ['q', 'mis'] : Object.keys(fill);
                        for (const k of keys) await pg.fill('.tr-sheet[data-k="' + k + '"]', fill[k]).catch(() => {});
                        await pg.click('#tr-sheet-show').catch(() => {}); await pg.waitForTimeout(500);
                        rep.act['sheet' + n] = { msg: (await pg.textContent('#tr-sheet-msg').catch(() => '')).trim(), pop: (await pg.textContent('#tr-pop').catch(() => '')).replace(/\s+/g, ' ').slice(0, 500), popOpen: await pg.isVisible('#tr-pop') };
                        await S.shot(pg, '4교시-B2-설계서-' + n);
                        await pg.keyboard.press('Escape'); await pg.waitForTimeout(200);
                    }
                }
                if (/플랑크 수업 체험/.test(info.title) && !seen.has('pk')) {   // 1부: 노트북에서 플랑크 수업 들어가기
                    seen.add('pk');
                    const pg = L[3];
                    await pg.click('nav.steps button[data-step="p1"]').catch(() => {}); await pg.waitForTimeout(400);
                    await pg.fill('#tr-code', rep.planckCode);
                    const [np] = await Promise.all([pg.context().waitForEvent('page', { timeout: 8000 }).catch(() => null), pg.click('#tr-join button[type=submit]')]);
                    if (np) { await np.waitForLoadState().catch(() => {}); await np.waitForTimeout(2500); np.vcName = '교사3-플랑크'; rep.planckJoin = { url: np.url().replace(S.ROOT, ''), pick: await np.isVisible('#cs-cpick').catch(() => false) }; await S.shot(np, '1부-플랑크-학생화면'); dump('02-플랑크', (await S.seen(np)).slice(0, 1500)); await np.close(); }
                    else rep.planckJoin = { url: pg.url().replace(S.ROOT, ''), note: '새 탭 안 열림' };
                    // 체크 목록 몇 개 누르기
                    rep.p1checks = await pg.$$eval('.tr-checks[data-list="p1"] button, .tr-checks[data-list="p1"] label', b => b.length);
                    await S.shot(pg, '1부-노트북');
                }
                if (/실습 B-1/.test(info.title) && !seen.has('act')) {
                    seen.add('act');
                    for (const p of PEOPLE) {
                        const pg = L[p.n]; const a = rep.act['교사' + p.n] = { who: p.who };
                        await pg.click('nav.steps button[data-step="p3"]').catch(() => {}); await pg.waitForTimeout(500);
                        a.p3open = await pg.isVisible('section[data-step="p3"]');
                        if (p.n <= 4) {   // 초보: 🌱 부탁 글 세 칸
                            await pg.click('#tr-p3tabs button[data-tab="seed"]').catch(() => {});
                            const chips = await pg.$$eval('#tr-tray .tr-chip', cs => cs.map(c => [c.dataset.id, c.textContent.trim()]));
                            a.chips = chips.length;
                            const plan = { 1: [['c1', 'rule'], ['c4', 'goal'], ['c8', 'check'], ['c2', 'rule'], ['c5', 'goal']], 2: [['c1', 'rule'], ['c11', 'goal'], ['c8', 'check']],
                                3: [['c4', 'rule'], ['c8', 'goal']], 4: [['c1', 'rule'], ['c4', 'goal'], ['c8', 'check'], ['c6', 'goal']] }[p.n];
                            for (const [c, z] of plan) {
                                const sel = '#tr-tray .tr-chip[data-id="' + c + '"]', zs = '#tr-zones .tr-zone[data-zone="' + z + '"]';
                                if (!(await pg.$(sel))) continue;
                                if (p.n === 4) await tapPut(pg, sel, zs + ' h3'); else await drag(pg, sel, zs);
                            }
                            a.zones = await pg.$$eval('#tr-zones .tr-zone', zs => zs.map(z => z.dataset.zone + ':' + [...z.querySelectorAll('.tr-chip')].map(c => c.dataset.id).join(',')));
                            a.hint = (await pg.textContent('section[data-step="p3"] .tab-panel[data-tab="seed"]').catch(() => '')).replace(/\s+/g, ' ').match(/(⚠|💡|모호한|흐린)[^.!?]{0,80}/g);
                            await pg.click('#tr-make'); await pg.waitForTimeout(500);
                            a.request = (await pg.textContent('#tr-pop .tr-pre').catch(() => '')).trim().slice(0, 600);
                            if (p.n === 1 || p.n === 3) await S.shot(pg, '3부-초보-부탁글-' + p.n);
                            await pg.keyboard.press('Escape');
                        } else {   // 중급: 🌳 규칙 카드 나누기
                            await pg.click('#tr-p3tabs button[data-tab="tree"]').catch(() => {});
                            const ok = { r1: 'rule', r2: 'rule', r3: 'rule', r4: 'drop', r5: 'goal', r6: 'goal', r7: 'check', r8: 'check', r9: 'drop', r10: 'drop', r11: 'check', r12: 'goal' };
                            const mine = Object.assign({}, ok, { 6: {}, 5: { r4: 'rule', r9: 'goal' }, 7: { r4: 'rule', r9: 'rule', r10: 'rule', r5: 'rule' }, 8: { r11: 'goal' } }[p.n]);
                            for (const [id, z] of Object.entries(mine)) {
                                const sel = '#tr-cards .tr-chip[data-id="' + id + '"]', zs = '#tr-bins .tr-zone[data-zone="' + z + '"]';
                                if (!(await pg.$(sel))) continue;
                                if (p.n === 6) await drag(pg, sel, zs); else await tapPut(pg, sel, zs + ' h3');
                            }
                            await pg.click('#tr-compare'); await pg.waitForTimeout(600);
                            a.score = (await pg.textContent('section[data-step="p3"] .tab-panel[data-tab="tree"]').catch(() => '')).replace(/\s+/g, ' ').match(/\d+\s*\/\s*12[^.]{0,60}/);
                            a.score = a.score ? a.score[0] : '';
                            if (p.n === 7) { const w = pg.locator('#tr-bins .tr-chip.bad, #tr-bins .tr-chip[data-wrong], #tr-bins .tr-chip').first(); await pg.click('#tr-bins .tr-zone[data-zone="rule"] .tr-chip[data-id="r10"]').catch(() => {}); await pg.waitForTimeout(500); a.why = (await pg.textContent('#tr-pop').catch(() => '')).replace(/\s+/g, ' ').slice(0, 400); await S.shot(pg, '3부-중급-까닭-7'); await pg.keyboard.press('Escape'); }
                            if (p.n === 6) await S.shot(pg, '3부-중급-맞춰보기-6');
                        }
                        a.hscroll = await S.hscroll(pg);
                    }
                    // 강사: 진행 상황
                    if (await tapT('#btnPExit')) { await TP.waitForTimeout(2500); await S.shot(TP, '진행상황-활동중'); rep.popAct = (await TP.textContent('#runPop, dialog[open]').catch(() => '')).replace(/\s+/g, ' ').slice(0, 900); await TP.keyboard.press('Escape'); await TP.waitForTimeout(500); }
                }
                if (/^my-tr-/.test(key)) {
                    await TP.waitForTimeout(400); let cards = 0;
                    for (const p of PEOPLE) {
                        const pg = L[p.n];
                        const ok = await pg.waitForSelector('.cs-resp:not([hidden]) .cs-resp-q', { timeout: 12000 }).then(() => true).catch(() => false);
                        if (!ok) continue; cards++;
                        if (p.n === 3 && !seen.has('r' + key)) { seen.add('r' + key); await S.shot(pg, 'resp-' + key); }
                        if (ANS[key]) await pg.click('.cs-resp-choices button[data-ch="' + ANS[key][p.n - 1] + '"]').catch(() => {});
                        else { await pg.fill('.cs-resp textarea', TXT[key][p.n - 1]); await pg.click('.cs-resp [data-send]').catch(() => {}); }
                    }
                    await TP.waitForTimeout(4500);
                    const cnt = await TP.$$eval('#pSlides .ls-cnt', es => es.map(e => +e.textContent || 0)).catch(() => []);
                    rep.resp[key] = { cards, counted: cnt.reduce((a, b) => a + b, 0), text: (await TP.textContent('#pSlides .ls-slide').catch(() => '')).replace(/\s+/g, ' ').slice(0, 400) };
                    await S.shot(TP, 'resp-' + key + '-모음');
                    // 풀이 열기(한 번 더 넘기기)도 찍기 위해 다음 장에서 처리
                }
                if (/^tr-/.test(key) || /맡기려면|판정할까|결과만 정하면/.test(info.title)) {
                    const pg = L[2]; await pg.waitForTimeout(1500);
                    rep['hide-' + info.title.slice(0, 12)] = await pg.evaluate(() => [...document.querySelectorAll('[data-lesson-answer]')].map(e => e.dataset.lessonAnswer + ':' + (e.classList.contains('cs-ans-hide') ? '가림' : '보임')).join(' '));
                }
            }
            const before = JSON.stringify([lessonDoc().lesson, info.title]);
            await swipe(-260); await TP.waitForTimeout(900);
            if (await tapT('#pOpenPop .kit-btn.primary')) await TP.waitForTimeout(1500);
            const after = JSON.stringify([lessonDoc().lesson, (await slideInfo() || {}).title]);
            if (after === before) { rep.end = info.title; break; }
        }
        // 마무리: 노트북 '내 것' 모음 · 수업 마치기
        await L[5].click('nav.steps button[data-step="wrap"]').catch(() => {}); await L[5].waitForTimeout(600);
        rep.wrapMine = (await L[5].textContent('#tr-mine').catch(() => '')).replace(/\s+/g, ' ').slice(0, 500);
        await S.shot(L[5], '마무리-내것');
        if (await tapT('#btnPExit')) { await TP.waitForTimeout(2000); await S.shot(TP, '끝-진행상황'); if (await tapT('#btnRunPopDone')) { await TP.waitForTimeout(3000); rep.done = true; } }
        await TP.waitForTimeout(5000);
        rep.doneDoc = (S.app.db.docs.get('labClasses/' + rep.mk.space) || {}).done;
        rep.doneSeen = await L[1].evaluate(() => (document.body.innerText.match(/.{0,30}(끝남|마침).{0,40}/) || [''])[0]);
        await S.shot(L[1], '수업끝-노트북');
        for (const p of PEOPLE) rep.act['교사' + p.n] = Object.assign(rep.act['교사' + p.n] || {}, { hscrollEnd: await S.hscroll(L[p.n]) });
        rep.errors = S.log.filter(l => /pageerror/.test(l.kind)); rep.log = S.log.slice(0, 40);
    } catch (e) { rep.crash = String(e && e.stack || e).slice(0, 1500); }
    finally {
        fs.writeFileSync(path.join(DIR, 'report.json'), JSON.stringify(rep, null, 1));
        await S.close();
        console.log(JSON.stringify({ slides: rep.slides.length, crash: rep.crash, end: rep.end, errors: (rep.errors || []).length }));
        if (rep.crash) process.exitCode = 1;   // 끝까지 못 갔으면 끝 코드 1 (report.json 의 crash 에 까닭)
    }
})();
