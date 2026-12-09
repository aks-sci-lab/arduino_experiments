// 발포 비타민 로켓(고등) 가상 수업 — 교사(4K 전자칠판 150 %, 손가락) + 8조(노트북 1366 · Galaxy Tab S4)를 시나리오(docs/virtual-class/scenario/vrocket.md)대로 끝까지.
//   node tools/virtual-class/vrocket/run.cjs /tmp/vc-vr
// 결과: <폴더>/report.json (지표), <폴더>/shots/*.png, <폴더>/student-view/*.txt
// 제품 코드는 고치지 않는다. 측정은 짠 값(경향 + 흔들림 + '차이 < 흔들림' 조 + 두 가지 바뀐 조)을 회차로 넣음 = 손 초시계로 잰 회차 대신.
'use strict';
const fs = require('node:fs'), path = require('node:path');
const VC = require('../thermal/lib.cjs');
const DIR = path.resolve(process.argv[2] || '/tmp/vc-vr');
fs.mkdirSync(path.join(DIR, 'student-view'), { recursive: true });
const STEP_HD = { purpose: 'problem', theory: 'hypothesis', materials: 'design', procedure: 'design', data: 'perform', result: 'interpret', conclusion: 'conclude' };
const step = k => STEP_HD[k];
const PANEL_OF = { problem: 'purpose', hypothesis: 'theory', design: 'procedure', perform: 'data', interpret: 'result', conclude: 'conclusion' };
const B = { water: 10, tablet: 0.5, temp: 20, piece: 'whole', mass: 0 };
const c = o => Object.assign({}, B, o);
// 조: 기기 · 변인 카드 · 가설 · 짠 측정값([조건, t_발사, 뜬 시간]) · 판정 글 · 인물
const GROUPS = [
    { jo: 1, dev: 1366, who: '상', change: 'water', v1: '5 mL', v2: '15 mL', pred: 'faster',
        hyp: '물의 양을 5 mL 에서 15 mL 로 늘리면 발사까지 걸린 시간이 짧아질 것이다. 빈 공간이 줄어 압력이 빨리 커지기 때문이다.',
        m1: [[c({ water: 5 }), 16.8, 1.40], [c({ water: 5 }), 17.5, 1.35], [c({ water: 5 }), 16.2, 1.50]], m2: [[c({ water: 15 }), 12.1, 1.50], [c({ water: 15 }), 12.9, 1.45], [c({ water: 15 }), 11.8, 1.48]],
        verdict: '[판정] 지지\n① 5 mL 평균 16.83 s, ② 15 mL 평균 12.27 s 로 차이 4.6 s 가 흔들림(범위) 1.3 s 보다 커서 가설을 지지한다. 손으로 누르는 반응 시간 오차가 있어 느린 영상으로 재면 더 정확하겠다.' },
    { jo: 2, dev: 'tab', who: '중', change: 'temp', v1: '20 °C', v2: '40 °C', pred: 'faster',
        hyp: '물의 온도를 높이면 발사가 빨라질 것이다. 반응이 빨라지기 때문이다.',
        m1: [[c({ temp: 20 }), 15.2, 1.42], [c({ temp: 21 }), 14.1, 1.38], [c({ temp: 19 }), 15.9, 1.45]], m2: [[c({ temp: 40 }), 6.3, 1.40], [c({ temp: 41 }), 7.0, 1.44], [c({ temp: 39 }), 6.1, 1.39]],
        verdict: '[판정] 지지\n40 °C 에서 평균 6.5 s 로 20 °C 의 15.1 s 보다 빨랐다.' },
    { jo: 3, dev: 1366, who: '어려운 인물(화면을 안 읽음)', change: 'water', v1: '5 mL', v2: '15 mL', pred: 'faster', twoVars: true,
        hyp: '물을 많이 넣으면 빨리 날아갈 것이다.',
        m1: [[c({ water: 5 }), 16.5, 1.40], [c({ water: 5 }), 17.2, 1.38], [c({ water: 5 }), 15.8, 1.45]], m2: [[c({ water: 15, tablet: 1 }), 7.2, 1.60], [c({ water: 15, tablet: 1 }), 6.8, 1.55], [c({ water: 15, tablet: 1 }), 7.5, 1.50]],
        verdict: '[판정] 지지\n물을 많이 넣으니 7초로 빨라졌다.' },
    { jo: 4, dev: 'tab', who: '하(한 번씩만)', change: 'piece', v1: '통째로', v2: '4조각', pred: 'faster',
        hyp: '조각을 잘게 나누면 겉넓이가 넓어져 발사가 빨라질 것이다.',
        m1: [[c({ piece: 'whole' }), 15.5, 1.40]], m2: [[c({ piece: 'quarter' }), 9.8, 1.42]],
        verdict: '[판정] 지지\n4조각이 9.8 s 로 통째 15.5 s 보다 빨랐다.' },
    { jo: 5, dev: 1366, who: '중(예상이 틀림)', change: 'tablet', v1: '¼ 알', v2: '½ 알', pred: 'slower',
        hyp: '비타민을 ¼ 알에서 ½ 알로 늘리면 녹는 데 오래 걸려 발사가 늦어질 것이다.',
        m1: [[c({ tablet: 0.25 }), 27.5, 1.30], [c({ tablet: 0.25 }), 29.1, 1.35], [c({ tablet: 0.25 }), 26.2, 1.28]], m2: [[c({ tablet: 0.5 }), 15.4, 1.40], [c({ tablet: 0.5 }), 16.6, 1.42], [c({ tablet: 0.5 }), 14.9, 1.38]],
        verdict: '[판정] 기각\n½ 알이 평균 15.6 s 로 ¼ 알 27.6 s 보다 오히려 빨랐다. 차이 12 s 는 흔들림 2.9 s 보다 크다. 기체가 더 많이 생겨 압력이 빨리 커진 것 같다.' },
    { jo: 6, dev: 'tab', who: '상(높이)', change: 'mass', v1: '0 g', v2: '6 g', pred: 'lower',
        hyp: '점토를 0 g 에서 6 g 붙이면 무거워져 덜 높이 올라갈 것이다.',
        m1: [[c({ mass: 0 }), 15.0, 1.45], [c({ mass: 0 }), 14.6, 1.20], [c({ mass: 0 }), 15.3, 1.62]], m2: [[c({ mass: 6 }), 14.8, 1.30], [c({ mass: 6 }), 15.1, 1.48], [c({ mass: 6 }), 14.9, 1.18]],
        verdict: '[판정] 판단하기 어려움\n높이 평균 차이 0.3 m 가 반복 범위 0.9 m 보다 작아 판단할 수 없다. 뜬 시간을 손으로 재서 흔들림이 크다. 느린 영상으로 다시 재야 한다.' },
    { jo: 7, dev: 1366, who: '중(작은 차이를 지지로)', change: 'water', v1: '10 mL', v2: '15 mL', pred: 'faster',
        hyp: '물을 10 mL 에서 15 mL 로 늘리면 발사가 빨라질 것이다. 빈 공간이 작아지기 때문이다.',
        m1: [[c({ water: 10 }), 14.2, 1.40], [c({ water: 10 }), 15.8, 1.42], [c({ water: 10 }), 13.6, 1.39]], m2: [[c({ water: 15 }), 13.9, 1.44], [c({ water: 15 }), 14.6, 1.41], [c({ water: 15 }), 13.1, 1.45]],
        verdict: '[판정] 지지\n15 mL 가 13.9 s 로 10 mL 14.5 s 보다 빨랐다.' },
    { jo: 8, dev: 'tab', who: '어려운 인물(먼저 하고 봄)', change: 'water', v1: '5 mL', v2: '15 mL', pred: 'faster', skipCard: true,
        hyp: '물이 많으면 빨라질 것이다.',
        m1: [[c({ water: 5 }), 17.0, 1.40], [c({ water: 5 }), 16.1, 1.42], [c({ water: 5 }), 17.4, 1.38]], m2: [[c({ water: 15 }), 12.4, 1.46], [c({ water: 15 }), 11.9, 1.44]],
        verdict: '[판정] 지지\n물이 많을 때 더 빨랐다.' }
];
const ANS = { 'my-vr-hyp': [1, 1, 0, 1, 1, 1, 1, 2], 'my-vr-rep': [2, 2, 1, 0, 2, 2, 1, 2], 'my-vr-react': [1, 1, 2, 1, 1, 1, 0, 1], 'my-vr-verdict': [0, 0, 0, 0, 1, 2, 0, 0] };
const TXT = { 'my-vr-keep': ['비타민 양, 조각, 물 온도', '물 양, 조각, 통', '모르겠음', '물 양, 비타민, 온도', '조각, 물 온도, 통 종류', '물, 비타민, 누르는 사람', '비타민 양, 온도, 같은 통', '같게'],
    'my-vr-fix': ['느린 영상으로 잰다', '같은 사람이 누른다', '더 빨리 누른다', '여러 번 잰다', '영상으로 잰다', '뜬 시간은 영상으로', '더 많이 잰다', '모르겠다'] };

(async () => {
    const S = await VC.start({ dir: DIR, role: 'teacher' });
    const rep = { slides: [], resp: {}, groups: {}, gate: {}, warn: {}, runPop: '', end: null };
    const tdump = (name, txt) => fs.writeFileSync(path.join(DIR, 'student-view', name + '.txt'), txt);
    try {
        const cls = await S.app.post({ action: 'createClass', ban: 3, nStudents: 24, groupSize: 3, exp: 'vrocket', stage: 1, flow: 'hd' });
        if (!cls.ok) throw new Error(cls.error);
        const url = S.ROOT + 'projects/vitamin-rocket.html?c=' + cls.classCode + '&s=' + cls.space;
        const G = {};
        for (const gr of GROUPS) {
            const pg = gr.dev === 'tab' ? await S.phone('조' + gr.jo, 'Galaxy Tab S4') : await S.laptop('조' + gr.jo, gr.dev);
            await pg.goto(url);
            await pg.waitForSelector('#cs-cpick:not([hidden])', { timeout: 20000 });
            await pg.selectOption('#cs-cjo', String(gr.jo)); await pg.selectOption('#cs-cnum', '1'); await pg.click('#cs-cjoin');
            await pg.waitForSelector('#cs-cjoined:not([hidden])', { timeout: 15000 });
            G[gr.jo] = Object.assign({ pg, devName: gr.dev === 'tab' ? '태블릿' : '노트북' }, gr);
        }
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
            let min = 999;
            const w = document.createTreeWalker(s, NodeFilter.SHOW_TEXT); let t;
            while ((t = w.nextNode())) { const p = t.parentElement, v = t.nodeValue.trim(); if (!v || !p.offsetParent || p.closest('details:not([open]), .ls-teach, svg')) continue; const f = parseFloat(getComputedStyle(p).fontSize); if (f < min) min = f; }
            return { title: (s.querySelector('.ls-title') || {}).textContent, over: Math.max(s.scrollHeight - s.clientHeight, box.scrollHeight - box.clientHeight), ratio: +(min / innerHeight * 100).toFixed(2) };
        });
        const lessonDoc = () => S.app.db.docs.get('labClasses/' + cls.space) || {};
        const go = (pg, panel) => pg.click('nav.steps button[data-step="' + step(panel) + '"]').catch(() => {}).then(() => pg.waitForTimeout(400));
        const shown = pg => pg.evaluate(() => [...document.querySelectorAll('.step-panel')].filter(p => !p.hidden).map(p => p.dataset.step));
        const addRuns = (pg, list) => pg.evaluate(list => list.forEach(([cc, w, f]) => { Object.assign(window.__vrocket.state.cond, cc); window.__vrocket.addRun(w, f, 'vc'); }), list);
        const setCard = async g => {   // 사람처럼 변인 카드 칸을 누르고 씀
            const vc = g.pg.locator('.rai-inline.rai-vc:not([hidden])').first();
            await vc.scrollIntoViewIfNeeded().catch(() => {});
            await vc.locator('input[data-vc="change"][value="' + g.change + '"]').check();
            await vc.locator('input[data-vc="val1"]').fill(g.v1); await vc.locator('input[data-vc="val2"]').fill(g.v2);
            await vc.locator('input[data-vc="predict"][value="' + g.pred + '"]').check();
            await g.pg.waitForTimeout(300);
        };

        await TP.waitForTimeout(3000);
        const seen = new Set();
        let guard = 0, lastTitle = '';
        while (guard++ < 80) {
            const info = await slideInfo(); if (!info) break;
            const d = lessonDoc(), L = d.lesson || {}, key = L.key || '';
            if (info.title !== lastTitle) {
                lastTitle = info.title;
                const row = Object.assign({ key, stage: L.stage || '', mode: L.mode || '' }, info);
                rep.slides.push(row);
                row.shot = path.basename(await S.shot(TP, 'slide-' + String(rep.slides.length).padStart(2, '0')));
                const sk = PANEL_OF[L.stage] || '';
                if (sk && !seen.has(sk)) {
                    seen.add(sk);
                    await TP.waitForTimeout(1500);
                    if (sk === 'theory') {   // ② 가설 설정: 각 조가 가설을 씀
                        for (const gr of GROUPS) await G[gr.jo].pg.evaluate(t => ReportAI.current.setSection('hypothesis', t), gr.hyp);
                        rep.gate.theoryHidden = await G[1].pg.evaluate(() => document.querySelector('[data-lesson-answer="vr-gas"]').classList.contains('cs-ans-hide'));
                    }
                    if (sk === 'procedure') {
                        for (const gr of GROUPS) {
                            const g = G[gr.jo];
                            await go(g.pg, 'procedure');
                            if (gr.skipCard) {   // 어려운 인물: 카드 안 쓰고 ④ 탐구 수행으로
                                await go(g.pg, 'data');
                                rep.gate.skip = { shown: await shown(g.pg), msg: await g.pg.evaluate(() => [...document.querySelectorAll('.rai-gate, .lab-toast, [role=alert], .rai-vc-msg')].filter(e => e.offsetParent).map(e => e.textContent.trim()).join(' | ')) };
                                await S.shot(g.pg, '변인카드-안쓰고-막힘');
                            }
                            await setCard(Object.assign({ pg: g.pg }, gr));
                            g.ready = await g.pg.evaluate(() => ReportAI.current.varsReady());
                        }
                        await S.shot(G[2].pg, '변인카드-태블릿'); tdump('04-변인카드-태블릿', await S.seen(G[2].pg));
                    }
                    if (sk === 'data') {   // ① 조건: 1조는 사람처럼 단추로 물 5 mL + 초시계
                        const p1 = G[1].pg;
                        await go(p1, 'data');
                        for (let i = 0; i < 1; i++) await p1.click('.vr-cond[data-var="water"] [data-dec]');
                        await S.shot(p1, '데이터-조건'); tdump('05-데이터-노트북', await S.seen(p1));
                        for (const gr of GROUPS) { await go(G[gr.jo].pg, 'data'); await addRuns(G[gr.jo].pg, gr.m1); }
                        // 3조(화면을 안 읽음): ② 로 가며 물과 비타민을 함께 바꿈 → ⚠
                        const p3 = G[3].pg;
                        await p3.evaluate(() => { Object.assign(window.__vrocket.state.cond, { water: 5 }); window.__vrocket.renderAll(); });
                        for (let i = 0; i < 2; i++) await p3.click('.vr-cond[data-var="water"] [data-inc]');
                        await p3.click('.vr-cond[data-var="tablet"] [data-val="1"]');
                        rep.warn.g3 = { visible: await p3.isVisible('#condWarn'), text: (await p3.textContent('#condWarn')).trim() };
                        await S.shot(p3, '두가지-바뀜-경고');
                    }
                    if (sk === 'result') {
                        for (const gr of GROUPS) await addRuns(G[gr.jo].pg, gr.m2);
                        await TP.waitForTimeout(3000);
                        for (const gr of GROUPS) {
                            const pg = G[gr.jo].pg; await go(pg, 'result'); await pg.waitForTimeout(500);
                            G[gr.jo].ctrl = (await pg.textContent('#ctrlList')).replace(/\s+/g, ' ');
                            G[gr.jo].verdictData = await pg.getAttribute('#verdictBox [data-verdict]', 'data-verdict');
                            G[gr.jo].verdictText = (await pg.textContent('#verdictBox')).replace(/\s+/g, ' ').slice(0, 400);
                            G[gr.jo].sent = (await pg.textContent('#sentLine')).trim();
                            G[gr.jo].cmp = (await pg.textContent('[data-step="result"] .rai-cmp').catch(() => '')).replace(/\s+/g, ' ').slice(0, 300);
                            if ([1, 3, 6, 7].includes(gr.jo)) { await S.shot(pg, '결과-' + gr.jo + '조'); tdump('06-결과-' + gr.jo + '조', await S.seen(pg)); }
                        }
                        if (await tapT('#btnPExit')) { await TP.waitForTimeout(2500); await S.shot(TP, '진행상황'); rep.runPop = (await TP.textContent('#rpCare').catch(() => '')).replace(/\s+/g, ' ').slice(0, 1200); await TP.keyboard.press('Escape'); await TP.waitForTimeout(500); }
                    }
                    if (sk === 'conclusion') {
                        for (const gr of GROUPS) {
                            const pg = G[gr.jo].pg;
                            await pg.evaluate(t => ReportAI.current.setSection('verdict', t), gr.verdict);
                            await go(pg, 'conclusion'); await pg.evaluate(() => window.__vrocket.renderAll());
                            G[gr.jo].rubric = await pg.$$eval('#rubricBody tr', trs => trs.map(t => [t.dataset.crit, (t.querySelector('.vr-lv') || {}).textContent || '', (t.querySelector('td:last-child small') || {}).textContent || '']));
                            if ([1, 7].includes(gr.jo)) { await S.shot(pg, '평가기준-' + gr.jo + '조', true); tdump('07-평가기준-' + gr.jo + '조', await S.seen(pg)); }
                        }
                    }
                }
                if (/^my-vr-/.test(key)) {
                    await TP.waitForTimeout(400);
                    let cards = 0;
                    for (const gr of GROUPS) {
                        const pg = G[gr.jo].pg;
                        const ok = await pg.waitForSelector('.cs-resp:not([hidden]) .cs-resp-q', { timeout: 12000 }).then(() => true).catch(() => false);
                        if (!ok) continue; cards++;
                        if (gr.jo === 2 && !seen.has('respshot')) { seen.add('respshot'); await S.shot(pg, 'resp-' + key); }
                        if (ANS[key]) await pg.click('.cs-resp-choices button[data-ch="' + ANS[key][gr.jo - 1] + '"]');
                        else { await pg.fill('.cs-resp textarea', TXT[key][gr.jo - 1]); await pg.click('.cs-resp [data-send]'); }
                    }
                    await TP.waitForTimeout(4500);
                    const cnt = await TP.$$eval('#pSlides .ls-cnt', es => es.map(e => +e.textContent || 0)).catch(() => []);
                    rep.resp[key] = { cards, counted: cnt.reduce((a, b) => a + b, 0), text: (await TP.textContent('#pSlides .ls-slide').catch(() => '')).replace(/\s+/g, ' ').slice(0, 300) };
                    await S.shot(TP, 'resp-' + key + '-모음');
                }
            }
            const before = JSON.stringify([lessonDoc().lesson, info.title]);
            await swipe(-260); await TP.waitForTimeout(700);
            if (await tapT('#pAsk:not([hidden]) #btnPAskYes')) await TP.waitForTimeout(1500);
            const after = JSON.stringify([lessonDoc().lesson, (await slideInfo() || {}).title]);
            if (after === before) { rep.end = info.title; break; }
        }
        for (const gr of GROUPS) {
            const g = G[gr.jo];
            rep.groups[gr.jo + '조'] = { who: gr.who, dev: g.devName, ready: g.ready, verdictData: g.verdictData, verdictText: g.verdictText, cmp: g.cmp, ctrl: g.ctrl, sent: g.sent, rubric: g.rubric, hscroll: await S.hscroll(g.pg) };
        }
        rep.errors = S.log.filter(l => /pageerror/.test(l.kind));
    } catch (e) { rep.crash = String(e && e.stack || e); }
    finally {
        fs.writeFileSync(path.join(DIR, 'report.json'), JSON.stringify(rep, null, 1));
        await S.close();
        console.log(JSON.stringify({ slides: rep.slides.length, crash: rep.crash, end: rep.end, errors: (rep.errors || []).length }));
    }
})();
