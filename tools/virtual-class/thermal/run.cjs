// 열평형 가상 수업 (새 설명 장 24장) — 교사(4K 전자칠판 150 %, 손가락) + 조 노트북·태블릿을 시나리오(docs/virtual-class/scenario/thermal-slides.md)대로 끝까지.
//   node tools/virtual-class/thermal/run.cjs A /tmp/vc-th-A     (A = 중3 7단계 5조, B = 고2 가설연역 4조)
// 결과: <폴더>/report.json (지표), <폴더>/shots/*.png, <폴더>/student-view/*.txt (학생 역할에게 줄 '보이는 글')
// 제품 코드는 고치지 않는다. 측정은 짠 CSV(data/, make-data.cjs)를 '📂 CSV 회차 불러오기'로 넣음 = 센서로 잰 회차 대신.
'use strict';
const fs = require('node:fs'), path = require('node:path');
const VC = require('./lib.cjs');
const CTX = (process.argv[2] || 'A').toUpperCase();
const DIR = path.resolve(process.argv[3] || '/tmp/vc-th-' + CTX);
fs.mkdirSync(path.join(DIR, 'student-view'), { recursive: true });
const RUNS = JSON.parse(fs.readFileSync(path.join(__dirname, 'data', 'runs.json'), 'utf8'));
const HD = CTX === 'B';
const STEP_HD = { purpose: 'problem', theory: 'hypothesis', materials: 'design', procedure: 'design', data: 'perform', result: 'interpret', conclusion: 'conclude' };
const step = k => HD ? STEP_HD[k] : k;
const PANEL_OF = { problem: 'purpose', hypothesis: 'theory', design: 'procedure', perform: 'data', interpret: 'result', conclude: 'conclusion' };   // 가설연역 수업 문서의 lesson.stage → 패널

// 조 설정: 기기 · 변인 카드 · 수준 · 응답
const GROUPS = HD ? [
    { g: 'A조', jo: 1, dev: 'tab', change: 'vessel', v1: '유리 컵', v2: '스테인리스 컵', pred: 'faster' },
    { g: 'B조', jo: 2, dev: 1366, change: 'liquid', v1: '물', v2: '식용유', pred: 'down' },
    { g: 'C조', jo: 3, dev: 1280, change: 'vessel', v1: '뚜껑 없음', v2: '큰 비커 뚜껑', pred: 'up', low: true },
    { g: 'D조', jo: 4, dev: 'tab', change: 'vessel', v1: '유리 컵', v2: '스테인리스 컵', pred: 'faster' }
] : [
    { g: '1조', jo: 1, dev: 1366, change: 'mass', v1: '100 g : 100 g', v2: '100 g : 300 g', pred: 'down' },
    { g: '2조', jo: 2, dev: 'tab', change: 'tempDiff', v1: '35 °C ↔ 20 °C', v2: '35 °C ↔ 4 °C', pred: 'down' },
    { g: '3조', jo: 3, dev: 1280, change: 'pos', v1: '뜨거운 물 안', v2: '뜨거운 물 밖', pred: 'same', low: true },
    { g: '4조', jo: 4, dev: 1366, change: 'mass', v1: '100 g : 100 g', v2: '100 g : 200 g', pred: 'down' },
    { g: '5조', jo: 5, dev: 'tab', change: 'mass', v1: '', v2: '', pred: 'same', low: true, hard: true }   // 어려운 조: 빈 ①②로 넘어가 보려 함
];
// 응답: 조 순서대로 고를 칸 (my-th-probe 정답 1, my-th-fast 정답 0)
const ANS = HD ? { 'my-th-probe': [1, 1, 0, 1], 'my-th-fast': [0, 0, 3, 0] } : { 'my-th-probe': [1, 0, 0, 1, 2], 'my-th-fast': [0, 0, 1, 0, 3] };
const FIX = ['뚜껑을 덮는다', '스티로폼 컵으로 감싼다', '빨리 잰다', '뚜껑 + 스티로폼', '모르겠음'];

(async () => {
    const S = await VC.start({ dir: DIR, role: 'teacher' });
    const rep = { ctx: CTX, flow: HD ? 'hd' : 'report', slides: [], resp: {}, gate: {}, groups: {}, vcGate: {}, end: null };
    const tdump = (name, txt) => fs.writeFileSync(path.join(DIR, 'student-view', name + '.txt'), txt);
    try {
        const NG = GROUPS.length;
        const body = { action: 'createClass', ban: HD ? 7 : 3, nStudents: NG * 4, groupSize: 4, exp: 'thermal', stage: 1 };
        if (HD) body.flow = 'hd';
        const cls = await S.app.post(body);
        if (!cls.ok) throw new Error(cls.error);
        const url = S.ROOT + 'projects/thermal-equilibrium.html?c=' + cls.classCode + '&s=' + cls.space;
        const G = {};
        for (const gr of GROUPS) {
            const pg = gr.dev === 'tab' ? await S.phone(gr.g, 'Galaxy Tab S4') : await S.laptop(gr.g, gr.dev);
            await pg.goto(url);
            await pg.waitForSelector('#cs-cpick:not([hidden])', { timeout: 20000 });
            await pg.selectOption('#cs-cjo', String(gr.jo)); await pg.selectOption('#cs-cnum', '1'); await pg.click('#cs-cjoin');
            await pg.waitForSelector('.cs-chip:visible, #cs-cjoined:visible', { timeout: 15000 });
            G[gr.jo] = Object.assign({ pg, devName: gr.dev === 'tab' ? 'Galaxy Tab S4' : '노트북 ' + gr.dev, runs: RUNS.filter(r => r.cls === (HD ? 'g11' : 'g9') && r.g === gr.g), imported: 0 }, gr);
        }
        const TAB = GROUPS.find(g => g.dev === 'tab').jo;
        await S.shot(G[1].pg, '입장-' + G[1].devName); await S.shot(G[TAB].pg, '입장-태블릿');
        tdump('01-입장-' + G[1].devName, await S.seen(G[1].pg)); tdump('01-입장-태블릿', await S.seen(G[TAB].pg));

        // 교사: 4K 전자칠판 150 % (2560×1440 CSS), 손가락
        const tctx = await S.browser.newContext({ viewport: { width: 2560, height: 1440 }, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
        await tctx.route('**/js/pendulum-config.js', r => r.fulfill({ contentType: 'text/javascript', body: require(path.join(VC.REPO, 'tests', 'fake-lab-store.cjs')).configJs(S.API, { pollSeconds: 3 }) }));
        await tctx.route(/cdn\.jsdelivr|cdnjs/, r => r.fulfill({ contentType: 'text/javascript', body: '' }));
        await tctx.route(/gstatic|accounts\.google|firestore\.googleapis|identitytoolkit|securetoken/, r => r.abort());
        await tctx.addInitScript(u => { localStorage.setItem('lab-store:fake-user', u); }, JSON.stringify(VC.TEACHER));
        const TP = await tctx.newPage(); TP.vcName = 'T';
        TP.on('pageerror', e => S.log.push({ who: 'T', kind: 'pageerror', text: e.message }));
        TP.on('dialog', d => { S.log.push({ who: 'T', kind: 'dialog', text: d.message() }); d.accept().catch(() => {}); });
        await TP.goto(S.ROOT + 'projects/class-teacher.html#class=' + cls.space + '&view=present');
        await TP.waitForSelector('#presentPane.ls-on #pSlides .ls-slide', { timeout: 20000 });

        const swipe = dx => TP.evaluate(dx => { const d = document.getElementById('pSlides'), r = d.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 3;
            const ev = (t, cx) => d.dispatchEvent(new PointerEvent(t, { pointerId: 9, pointerType: 'touch', clientX: cx, clientY: y, bubbles: true })); ev('pointerdown', x); ev('pointerup', x + dx); }, dx);
        const tapT = async sel => { const b = await TP.$(sel); if (!b || !(await b.isVisible())) return false; const bb = await b.boundingBox(); await TP.touchscreen.tap(bb.x + bb.width / 2, bb.y + bb.height / 2); await TP.waitForTimeout(500); return true; };
        const slideInfo = () => TP.evaluate(() => {
            const s = document.querySelector('#pSlides .ls-slide'); if (!s) return null;
            const box = document.getElementById('pSlides');
            let min = 999, at = '';
            const w = document.createTreeWalker(s, NodeFilter.SHOW_TEXT); let t;
            while ((t = w.nextNode())) { const p = t.parentElement, v = t.nodeValue.trim(); if (!v || !p.offsetParent || p.closest('details:not([open]), .ls-teach, svg')) continue; const f = parseFloat(getComputedStyle(p).fontSize); if (f < min) { min = f; at = v.slice(0, 24); } }
            const clone = s.cloneNode(true); clone.querySelectorAll('svg, details, .ls-teach, .ls-note').forEach(e => e.remove());
            return { title: (s.querySelector('.ls-title') || {}).textContent, chars: clone.textContent.replace(/\s+/g, '').length, text: clone.textContent.replace(/\s+/g, ' ').trim().slice(0, 300),
                over: Math.max(s.scrollHeight - s.clientHeight, box.scrollHeight - box.clientHeight), minPx: min, minAt: at, ratio: +(min / innerHeight * 100).toFixed(2) };
        });
        const lessonDoc = () => S.app.db.docs.get('labClasses/' + cls.space) || {};
        const KEYS = ['th-purpose', 'th-eq', 'th-q', 'th-loss', 'th-adv'];
        const hiddenOn = pg => pg.evaluate(K => K.reduce((o, k) => { const e = document.querySelector('[data-lesson-answer="' + k + '"]'); o[k] = e ? e.classList.contains('cs-ans-hide') : null; return o; }, {}), KEYS);
        const go = (pg, panel) => pg.click('nav.steps button[data-step="' + step(panel) + '"]').catch(() => {}).then(() => pg.waitForTimeout(400));
        const itemsOf = jo => [...S.app.db.docs.keys()].filter(p => /\/items\//.test(p) && (S.app.db.docs.get(p) || {}).group && String(S.app.db.docs.get(p).group).split('-')[1] === String(jo)).length;

        async function importNext(jo, upto) {
            const g = G[jo];
            await go(g.pg, 'data');
            while (g.imported < Math.min(upto, g.runs.length)) {
                const r = g.runs[g.imported];
                const msg = await S.importRun(g.pg, r.file).catch(e => 'ERR ' + e.message);
                g.imported++; (g.msgs = g.msgs || []).push((msg || '').trim().slice(0, 120));
                await g.pg.waitForTimeout(800);
            }
            g.sentLine = await g.pg.$$eval('.th-sent', es => es.map(e => e.textContent.trim())).catch(() => []);
        }

        await TP.waitForTimeout(4000);
        for (const jo of [1, TAB]) rep.gate[jo + '-첫장'] = await hiddenOn(G[jo].pg);
        const seen = new Set();
        let guard = 0, lastTitle = '';
        while (guard++ < 90) {
            const info = await slideInfo(); if (!info) break;
            const d = lessonDoc(), L = d.lesson || {};
            const key = L.key || '';
            if (info.title !== lastTitle) {
                lastTitle = info.title;
                const row = Object.assign({ key, stageNo: d.stage, stage: L.stage || '', mode: L.mode || '' }, info);
                rep.slides.push(row);
                row.shot = path.basename(await S.shot(TP, 'slide-' + String(rep.slides.length).padStart(2, '0')));
                // 단계 처음 장: 학생 화면이 그 단계로 왔는지·가림
                const sk = PANEL_OF[L.stage] || L.stage || '';
                if (sk && !seen.has('stage:' + sk) && (L.mode !== 'look' || /purpose|theory|materials/.test(sk))) {
                    seen.add('stage:' + sk);
                    await TP.waitForTimeout(1500);
                    if (sk === 'theory') { await go(G[1].pg, 'theory'); rep.gate['1-이론-풀이전'] = await hiddenOn(G[1].pg); await S.shot(G[1].pg, '이론-풀이전'); tdump('02-이론-풀이전-' + G[1].devName, await S.seen(G[1].pg)); }
                    if (sk === 'purpose') { await S.shot(G[1].pg, '목적'); tdump('02-목적-' + G[1].devName, await S.seen(G[1].pg)); }
                    if (sk === 'procedure') {
                        for (const gr of GROUPS) {
                            const g = G[gr.jo], pg = g.pg;
                            await go(pg, 'procedure');
                            const vc = pg.locator('.rai-inline.rai-vc:not([hidden])').first();
                            if (!(await vc.isVisible().catch(() => false))) { g.vc = 'none'; continue; }
                            await vc.locator('input[data-vc="change"][value="' + gr.change + '"]').check().catch(async () => { await vc.locator('input[data-vc="change"]').first().check().catch(() => {}); });
                            if (gr.v1) await vc.locator('input[data-vc="val1"]').fill(gr.v1).catch(() => {});
                            if (gr.v2) await vc.locator('input[data-vc="val2"]').fill(gr.v2).catch(() => {});
                            await vc.locator('input[data-vc="predict"][value="' + gr.pred + '"]').check().catch(() => {});
                            if (gr.hard) {   // 빈 ①② 로 5 데이터에 가 보기 → 막히는지 + 까닭이 보이는지
                                await go(pg, 'data');
                                const cur = await pg.evaluate(() => { const v = [...document.querySelectorAll('.step-panel')].filter(p => !p.hidden).map(p => p.dataset.step); return v; });
                                const msg = await pg.evaluate(() => [...document.querySelectorAll('.rai-vc-msg, .rai-gate, .lab-toast, [role=alert], .rai-vc-warn')].filter(e => e.offsetParent).map(e => e.textContent.trim()).join(' | '));
                                rep.vcGate[gr.g] = { shownPanels: cur, msg };
                                await S.shot(pg, '변인카드-빈값-막힘'); tdump('04-변인카드-빈값-' + g.devName, await S.seen(pg));
                                await go(pg, 'procedure');
                                await vc.locator('input[data-vc="val1"]').fill('100 g : 100 g').catch(() => {});
                                await vc.locator('input[data-vc="val2"]').fill('100 g : 100 g').catch(() => {});   // 같은 값(모순)
                                await go(pg, 'data');
                                rep.vcGate[gr.g].sameVals = await pg.evaluate(() => [...document.querySelectorAll('.step-panel')].filter(p => !p.hidden).map(p => p.dataset.step));
                                rep.vcGate[gr.g].sameMsg = await pg.evaluate(() => [...document.querySelectorAll('.rai-vc-msg, .rai-gate, .lab-toast, [role=alert], .rai-vc-warn')].filter(e => e.offsetParent).map(e => e.textContent.trim()).join(' | '));
                                await go(pg, 'procedure');
                                await vc.locator('input[data-vc="val2"]').fill('스티로폼 + 뚜껑').catch(() => {});
                            }
                            g.vc = 'ok';
                            if (gr.jo === 1 || gr.jo === TAB) { await S.shot(pg, '변인카드'); tdump('04-변인카드-' + g.devName, await S.seen(pg)); }
                        }
                    }
                    if (sk === 'data' && !seen.has('m1')) { seen.add('m1'); for (const gr of GROUPS) await importNext(gr.jo, 1); await S.shot(G[1].pg, '데이터-첫회차'); tdump('05-데이터-' + G[1].devName, await S.seen(G[1].pg)); await S.shot(G[TAB].pg, '데이터-첫회차-태블릿'); tdump('05-데이터-태블릿', await S.seen(G[TAB].pg)); }
                    if (sk === 'result' && !seen.has('m2')) {
                        seen.add('m2');
                        for (const gr of GROUPS) await importNext(gr.jo, 9);
                        await TP.waitForTimeout(2500);
                        for (const gr of GROUPS) {
                            const pg = G[gr.jo].pg; await go(pg, 'result'); await pg.waitForTimeout(600);
                            G[gr.jo].res = (await pg.textContent('#resTbody').catch(() => '')).replace(/\s+/g, ' ').slice(0, 600);
                            G[gr.jo].rep = (await pg.textContent('#repBox').catch(() => '')).replace(/\s+/g, ' ').slice(0, 600);
                            G[gr.jo].repTau = (await pg.textContent('#repTauBox').catch(() => '')).replace(/\s+/g, ' ').slice(0, 400);
                            G[gr.jo].summary = (await pg.textContent('#resSummary').catch(() => '')).replace(/\s+/g, ' ').slice(0, 300);
                            await S.shot(pg, '결과'); tdump('06-결과-' + gr.g + '-' + G[gr.jo].devName, await S.seen(pg));
                        }
                    }
                    if (sk === 'conclusion') { for (const jo of [1, TAB]) rep.gate[jo + '-결론때'] = await hiddenOn(G[jo].pg); await go(G[1].pg, 'conclusion'); await S.shot(G[1].pg, '결론'); tdump('07-결론-' + G[1].devName, await S.seen(G[1].pg)); }
                }
                // 응답 장
                if (/^my-th-/.test(key)) {
                    await TP.waitForTimeout(400);
                    const qs = [];
                    for (const gr of GROUPS) {
                        const pg = G[gr.jo].pg;
                        const card = await pg.waitForSelector('.cs-resp:not([hidden]) .cs-resp-q', { timeout: 12000 }).then(() => true).catch(() => false);
                        if (!card) { qs.push({ g: gr.g, card: false }); continue; }
                        if (gr.jo === 1 || gr.jo === TAB) { await S.shot(pg, 'resp-' + key); tdump('03-응답-' + key + '-' + G[gr.jo].devName, await S.seen(pg)); }
                        if (ANS[key]) await pg.click('.cs-resp-choices button[data-ch="' + ANS[key][gr.jo - 1] + '"]');
                        else { await pg.fill('.cs-resp textarea', FIX[gr.jo - 1]); await pg.click('.cs-resp [data-send]'); }
                        qs.push({ g: gr.g, card: true });
                    }
                    await TP.waitForTimeout(4500);
                    const cnt = await TP.$$eval('#pSlides .ls-cnt', es => es.map(e => +e.textContent || 0)).catch(() => []);
                    const all = (await TP.textContent('#pSlides .ls-slide').catch(() => '')).replace(/\s+/g, ' ');
                    rep.resp[key] = { cards: qs.filter(q => q.card).length, of: NG, counted: cnt.reduce((a, b) => a + b, 0), text: all.slice(0, 400) };
                    await S.shot(TP, 'resp-' + key + '-모음');
                }
                // 변인 통제 장(phone, key 없음): 학생 화면은 어디를 보나
                if (!key && L.mode === 'phone' && /변인 통제/.test(info.title)) { tdump('04-변인장때-' + G[TAB].devName, await S.seen(G[TAB].pg)); await S.shot(G[TAB].pg, '변인장때'); }
            }
            const before = JSON.stringify([lessonDoc().lesson, info.title]);
            await swipe(-260); await TP.waitForTimeout(900);
            if (await tapT('#pOpenPop .kit-btn.primary')) await TP.waitForTimeout(1500);
            const after = JSON.stringify([lessonDoc().lesson, (await slideInfo() || {}).title]);
            if (after === before) { rep.end = { title: info.title, toast: ((await TP.textContent('#pToast').catch(() => '')) || '').trim() }; break; }
        }
        // 장 분 (내용 파일)
        const content = require('../../../js/lesson-content/thermal.js').lesson;
        const mins = {}, ph = { purpose: 1, theory: 1, materials: 2, procedure: 2, data: 3, result: 3, conclusion: 4 };
        Object.keys(content.stages).forEach(k => content.stages[k].forEach(s => { mins[s.title] = { min: s.min, ch: ph[k] }; }));
        rep.slides.forEach(s => { const m = mins[s.title] || {}; s.min = m.min || 0; s.chasi = m.ch; });
        rep.chasiMin = [1, 2, 3, 4].map(c => rep.slides.filter(s => s.chasi === c).reduce((a, s) => a + s.min, 0));
        rep.chasiN = [1, 2, 3, 4].map(c => rep.slides.filter(s => s.chasi === c).length);
        // 교사 📋 진행 상황 · 🧩 모아 보기
        if (await tapT('#btnPExit')) {
            await TP.waitForTimeout(2000); await S.shot(TP, '진행상황');
            rep.runPop = (await TP.textContent('#runPop').catch(() => '')).replace(/\s+/g, ' ').slice(0, 1200);
        }
        for (const gr of GROUPS) {
            const g = G[gr.jo];
            rep.groups[gr.g] = { dev: g.devName, vc: g.vc, imported: g.imported, msgs: g.msgs, sent: g.sentLine, itemsAtTeacher: itemsOf(gr.jo), res: g.res, rep: g.rep, repTau: g.repTau, summary: g.summary, hscroll: await S.hscroll(g.pg) };
        }
        rep.errors = S.log.filter(l => /pageerror/.test(l.kind));
        rep.dialogs = S.log.filter(l => /dialog/.test(l.kind));
    } catch (e) { rep.crash = String(e && e.stack || e); }
    finally {
        fs.writeFileSync(path.join(DIR, 'report.json'), JSON.stringify(rep, null, 1));
        await S.close();
        console.log(JSON.stringify({ ctx: rep.ctx, slides: rep.slides.length, crash: rep.crash, end: rep.end, chasiMin: rep.chasiMin, errors: (rep.errors || []).length }, null, 1));
    }
})();
