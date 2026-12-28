// LED 플랑크 상수 가상 수업 — 교사(4K 전자칠판, 손가락) + 조 노트북·태블릿을 시나리오(docs/virtual-class/scenario/planck.md)대로 끝까지.
//   node tools/virtual-class/planck/run.cjs B /tmp/vc-planck-B      (A = 교사 연수 6조, B = 고2 8조)
// 결과: <폴더>/report.json (지표), <폴더>/shots/*.png (교사 = T-…, 학생 = 조 이름-…), <폴더>/student-view/*.txt (학생 역할에게 줄 '보이는 글')
// 제품 코드는 고치지 않는다. 열평형 도구(../thermal/lib.cjs)의 가짜 저장소·파일 서버·기기 흉내를 그대로 씀.
'use strict';
const fs = require('node:fs'), path = require('node:path');
const VC = require('../thermal/lib.cjs');
const P = require('../../../js/planck-math.js');
const CTX = (process.argv[2] || 'B').toUpperCase();
const DIR = path.resolve(process.argv[3] || '/tmp/vc-planck-' + CTX);
fs.mkdirSync(path.join(DIR, 'student-view'), { recursive: true });

// ── 짠 측정값 ──
const R_TRUE = 327;
function rng(seed) { let s = seed; return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }
// LED 하나: V₀ 위 직선 + 무릎, 점 n 개 (V_LED, V_R mV)
function curve(lambda, seed, o) {
    o = o || {};
    const r = rng(seed), v0 = P.photonVolt(lambda) - (lambda > 560 ? 0.16 : 0.07) + (r() - 0.5) * 0.06,   // 재료별 어긋남(AlGaInP · InGaN) → h 가 참값보다 조금 큼
        rd = 60 + r() * 30, noise = o.noise || 0.002;
    const n = o.n || 8, top = o.top || 1.0, pts = [];
    for (let k = 0; k < n; k++) {
        const v = v0 - 0.25 + (top + 0.25) * k / (n - 1) * (o.knee ? 0.2 : 1);
        const knee = 0.025 * Math.log(1 + Math.exp((v - v0) / 0.025));
        let iA = knee / rd + (r() - 0.5) * noise * 1e-3 * 2;
        if (iA < 0) iA = 0;
        const vr = iA * R_TRUE * 1000;   // mV
        pts.push({ v: +v.toFixed(3), vr: +vr.toFixed(1) });
    }
    return pts;
}
const L5 = ['red', 'orange', 'yellow', 'green', 'blue'], L3 = ['red', 'green', 'blue'];
const LAM = { red: 625, orange: 605, yellow: 590, green: 525, blue: 470 };
function groupData(jo) {
    const plan = {};
    const leds = CTX === 'A' ? L3 : (jo === 4 ? ['red', 'yellow', 'blue'] : L5);
    leds.forEach((k, i) => {
        const o = { n: CTX === 'A' ? 6 : 8 };
        if (CTX === 'B' && jo === 7) o.noise = 0.25;
        if (CTX === 'B' && jo === 2 && k === 'green') { o.n = 5; o.top = 0.12; }
        if (CTX === 'B' && jo === 6 && k === 'yellow') o.knee = true;
        let pts = curve(LAM[k], jo * 100 + i + 7, o);
        if ((CTX === 'B' && jo === 3 && k === 'blue') || (CTX === 'A' && jo === 6 && k === 'blue')) pts = pts.map(p => ({ v: p.v, vr: +(p.vr / 1000).toFixed(4) }));   // V 로 적음, 칸은 mV
        plan[k] = pts;
    });
    return plan;
}
// 응답 물음 답 (조 번호 → 고를 칸)
const ANS = CTX === 'A'
    ? { 'my-pk-look': [0, 0, 0, 0, 0, 2], 'my-pk-dense': [1, 1, 0, 1, 1, 1], 'my-pk-graph': [0, 0, 0, 1, 0, 0], 'my-pk-cause': [0, 1, 2, 0, 1, 0] }
    : { 'my-pk-look': [0, 0, 3, 2, 0, 3, 0, 2], 'my-pk-dense': [1, 0, 0, 1, 1, 2, 1, 1], 'my-pk-graph': [0, 0, 1, 0, 0, 2, 0, 0], 'my-pk-cause': [0, 1, 2, 0, 1, 2, 0, 3] };
const NG = CTX === 'A' ? 6 : 8;
const TABLET = CTX === 'A' ? [1, 3, 5] : [6, 7, 8];
const LOW = CTX === 'A' ? [6] : [3, 6];

(async () => {
    const S = await VC.start({ dir: DIR, role: 'teacher' });
    const rep = { ctx: CTX, slides: [], resp: {}, gate: {}, groups: {}, touchOnly: true, keyPresses: 0, times: {} };
    const tdump = (name, txt) => fs.writeFileSync(path.join(DIR, 'student-view', name + '.txt'), txt);
    try {
        const cls = await S.app.post({ action: 'createClass', ban: CTX === 'A' ? 9 : 2, nStudents: NG * 2, groupSize: 2, exp: 'planck', stage: 1 });
        if (!cls.ok) throw new Error(cls.error);
        const url = S.ROOT + 'projects/planck-led.html?c=' + cls.classCode + '&s=' + cls.space;
        // 학생 기기
        const G = {};
        for (let jo = 1; jo <= NG; jo++) {
            const tab = TABLET.includes(jo);
            const pg = tab ? await (async () => { const p = await S.phone(jo + '조', 'Galaxy Tab S4'); return p; })() : await S.laptop(jo + '조', jo % 2 ? 1366 : 1280);
            await pg.goto(url);
            await pg.waitForSelector('#cs-cpick:not([hidden])', { timeout: 20000 });
            await pg.selectOption('#cs-cjo', String(jo)); await pg.selectOption('#cs-cnum', '1'); await pg.click('#cs-cjoin');
            await pg.waitForSelector('.cs-chip:visible, #cs-cjoined:visible', { timeout: 15000 });
            G[jo] = { pg, tab, dev: tab ? 'Galaxy Tab S4' : (jo % 2 ? '노트북 1366' : '노트북 1280') };
        }
        let PH = null;
        if (CTX === 'B') { PH = await S.phone('4조-폰'); await PH.goto(url); await PH.waitForSelector('#cs-cpick:not([hidden])'); await PH.selectOption('#cs-cjo', '4'); await PH.selectOption('#cs-cnum', '2'); await PH.click('#cs-cjoin'); await PH.waitForTimeout(1500); }
        await S.shot(G[1].pg, '입장-노트북'); await S.shot(G[TABLET[0]].pg, '입장-태블릿');
        tdump('01-입장-' + G[1].dev, await S.seen(G[1].pg)); tdump('01-입장-태블릿', await S.seen(G[TABLET[0]].pg));

        // 교사: 4K 전자칠판 150 %, 터치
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
            return { title: (s.querySelector('.ls-title') || {}).textContent, chars: clone.textContent.replace(/\s+/g, '').length,
                over: Math.max(s.scrollHeight - s.clientHeight, box.scrollHeight - box.clientHeight), minPx: min, minAt: at, ratio: +(min / innerHeight * 100).toFixed(2),
                stage: (document.querySelector('#pStage, .ct-pstage') || {}).textContent || '' };
        });
        const lessonDoc = () => S.app.db.docs.get('labClasses/' + cls.space) || {};
        const hiddenOn = pg => pg.evaluate(() => ['pk-purpose', 'pk-photon', 'pk-v0', 'pk-rule'].reduce((o, k) => { const e = document.querySelector('[data-lesson-answer="' + k + '"]'); o[k] = e ? e.classList.contains('cs-ans-hide') : null; return o; }, {}));

        // 측정: 조마다 시간 모형으로 넣을 만큼
        async function measure(jo, budgetMin, label) {
            const g = G[jo], pg = g.pg, data = g.data || (g.data = groupData(jo)), done = g.done || (g.done = {});
            await pg.click('nav.steps button[data-step="data"]').catch(() => {}); await pg.waitForTimeout(400);
            if (!g.rset) { await pg.fill('#r-meas', String(R_TRUE)); g.rset = true; }
            let used = g.used || 0; const perPt = (g.tab ? 40 : 25) * (LOW.includes(jo) ? 1.4 : 1) / 60;
            for (const k of Object.keys(data)) {
                const pts = data[k], n0 = done[k] || 0; if (n0 >= pts.length) continue;
                const ledName = { red: '빨강', orange: '주황', yellow: '노랑', green: '초록', blue: '파랑' }[k];
                if (n0 === 0) { if (used + 2 > budgetMin) break; used += 2; }
                const opt = await pg.$$eval('#sel-led option', (os, nm) => (os.find(o => o.textContent.startsWith(nm)) || {}).value, ledName);
                await pg.selectOption('#sel-led', opt);
                await pg.selectOption('#sel-vr-unit', 'mV').catch(() => {});
                for (let q = n0; q < pts.length; q++) {
                    if (used + perPt > budgetMin) { done[k] = q; g.used = used; return; }
                    await pg.fill('#in-v', String(pts[q].v)); await pg.fill('#in-vr', String(pts[q].vr)); await pg.click('#btn-add-iv');
                    used += perPt; done[k] = q + 1;
                }
            }
            g.used = used;
            if (!g.shotTaken) { g.shotTaken = true; await S.shot(pg, label + '-데이터'); tdump('05-데이터-' + jo + '조-' + g.dev, await S.seen(pg)); }
        }

        // ── 교사가 수업을 끝까지: 설명 장을 밀어 넘기고, 응답 장이면 조마다 답하게 하고, 단계 끝 '열까요?' 는 손가락으로 ──
        await TP.waitForFunction(() => true); for (let w = 0; w < 30 && !(lessonDoc().lesson || {}).key; w++) await TP.waitForTimeout(300);
        await TP.waitForTimeout(4000);
        for (const jo of [1, TABLET[0]]) rep.gate[jo + '조-첫장'] = await hiddenOn(G[jo].pg);
        const seenKeys = new Set();
        let chasi = 1, guard = 0, lastTitle = '';
        const phaseOfStage = { purpose: 1, theory: 1, materials: 2, procedure: 2, data: 3, result: 3, conclusion: 4 };
        while (guard++ < 80) {
            const info = await slideInfo(); if (!info) break;
            const d = lessonDoc(), L = d.lesson || {};
            const key = L.key || '';
            if (info.title !== lastTitle) {
                lastTitle = info.title;
                const row = Object.assign({ key, stageNo: d.stage, mode: L.mode || '' }, info);
                rep.slides.push(row);
                const f = await S.shot(TP, 'slide-' + String(rep.slides.length).padStart(2, '0'));
                row.shot = path.basename(f);
                // 응답 장
                if (/^my-pk-/.test(key)) {
                    await TP.waitForTimeout(300);
                    const qs = [];
                    for (let jo = 1; jo <= NG; jo++) {
                        const pg = G[jo].pg;
                        const card = await pg.waitForSelector('.cs-resp:not([hidden]) .cs-resp-q', { timeout: 12000 }).then(() => true).catch(() => false);
                        if (!card) { qs.push({ jo, card: false }); continue; }
                        if (jo === 1 || jo === TABLET[0]) { await S.shot(pg, 'resp-' + key); tdump('03-응답-' + key + '-' + G[jo].dev, await S.seen(pg)); }
                        if (ANS[key]) await pg.click('.cs-resp-choices button[data-ch="' + ANS[key][jo - 1] + '"]');
                        else { await pg.fill('.cs-resp textarea', jo === 3 ? '6.6' : jo === 6 ? '모르겠음' : (6.2 + jo * 0.1).toFixed(1) + '×10⁻³⁴'); await pg.click('.cs-resp [data-send]'); }
                        qs.push({ jo, card: true });
                    }
                    if (PH) { rep.resp.phone = rep.resp.phone || (await PH.$('.cs-resp:not([hidden])') ? 'card' : 'none'); }
                    await TP.waitForTimeout(4500);
                    const cnt = await TP.$$eval('#pSlides .ls-cnt', es => es.map(e => +e.textContent || 0)).catch(() => []);
                    const txt = await TP.$$eval('#pSlides .ls-rtext li, #pSlides .ls-texts li, #pSlides .ls-resp li', es => es.length).catch(() => 0);
                    rep.resp[key] = { cards: qs.filter(q => q.card).length, of: NG, counted: cnt.length ? cnt.reduce((a, b) => a + b, 0) : txt };
                    await S.shot(TP, 'resp-' + key + '-모음');
                }
                // 단계 처음: 학생 화면 가림 확인 + 조 활동
                const sk = L.stage || '';
                if (sk && !seenKeys.has('stage:' + sk) && (L.mode !== 'look' || /purpose|theory|materials/.test(sk))) {
                    seenKeys.add('stage:' + sk);
                    const ph = phaseOfStage[sk] || chasi;
                    if (ph !== chasi) {
                        rep.times['차시' + chasi] = rep.slides.filter(s => s.chasi === chasi).reduce((a, s) => a + (s.min || 0), 0);
                        chasi = ph;
                    }
                    if (sk === 'procedure') {   // 변인 카드 (조 노트북·태블릿)
                        for (let jo = 1; jo <= NG; jo++) {
                            const pg = G[jo].pg;
                            await pg.click('nav.steps button[data-step="procedure"]').catch(() => {});
                            const vc = pg.locator('.rai-inline.rai-vc:not([hidden])').first();
                            if (!(await vc.isVisible().catch(() => false))) { G[jo].vc = 'none'; continue; }
                            await vc.locator('input[data-vc="change"]').first().check().catch(() => {});
                            await vc.locator('input[data-vc="val1"]').fill('빨강 625 nm').catch(() => {});
                            await vc.locator('input[data-vc="val2"]').fill('파랑 470 nm').catch(() => {});
                            await vc.locator('input[data-vc="predict"]').nth(LOW.includes(jo) ? 1 : 0).check().catch(() => {});
                            G[jo].vc = 'ok';
                            if (jo === 1) { await S.shot(pg, '변인카드'); tdump('04-변인카드-' + G[jo].dev, await S.seen(pg)); }
                        }
                    }
                }
                row.chasi = chasi;
                row.min = await TP.evaluate(() => 0);
            }
            // 측정 시간: 4 과정 마지막 장을 지나며 2차시 측정 23분, 6 결과 처음에 3차시 측정 27분 (A 는 합쳐서 40분)
            const sk2 = (lessonDoc().lesson || {}).stage;
            if (sk2 === 'data' && !seenKeys.has('m1')) { seenKeys.add('m1'); for (let jo = 1; jo <= NG; jo++) await measure(jo, CTX === 'A' ? 40 : 23, '2차시'); }
            if (sk2 === 'result' && !seenKeys.has('m2')) { seenKeys.add('m2'); if (CTX === 'B') for (let jo = 1; jo <= NG; jo++) await measure(jo, 50, '3차시');
                for (let jo = 1; jo <= NG; jo++) { const pg = G[jo].pg; await pg.click('nav.steps button[data-step="result"]').catch(() => {}); const b = await pg.$('#btn-send2'); if (b && await b.isVisible()) { await b.click(); await pg.waitForTimeout(1500); }
                    const sm = await pg.$$eval('#sum-body tr', rs => rs.map(r => r.textContent.replace(/\s+/g, ' ').trim()));
                    const verdict = await pg.textContent('#verdict, #results').catch(() => '');
                    G[jo].sum = sm; G[jo].verdict = (verdict || '').replace(/\s+/g, ' ').slice(0, 300);
                    G[jo].send = (await pg.textContent('#send2-status').catch(() => '')).trim();
                }
                await G[1].pg.click('nav.steps button[data-step="result"]').catch(() => {}); await S.shot(G[1].pg, '결과'); tdump('06-결과-1조', await S.seen(G[1].pg));
                const bad = CTX === 'B' ? 3 : 6; await G[bad].pg.click('nav.steps button[data-step="result"]').catch(() => {}); await S.shot(G[bad].pg, '결과-' + bad + '조'); tdump('06-결과-' + bad + '조', await S.seen(G[bad].pg));
                if (CTX === 'B') { await G[6].pg.click('nav.steps button[data-step="result"]').catch(() => {}); await S.shot(G[6].pg, '결과-6조'); tdump('06-결과-6조', await S.seen(G[6].pg)); }
            }
            if ((lessonDoc().lesson || {}).stage === 'conclusion' && !seenKeys.has('gate-final')) {
                seenKeys.add('gate-final');
                for (const jo of [1, TABLET[0]]) rep.gate[jo + '조-결론때'] = await hiddenOn(G[jo].pg);
                await G[1].pg.click('nav.steps button[data-step="conclusion"]').catch(() => {}); await S.shot(G[1].pg, '결론'); tdump('07-결론-' + G[1].dev, await S.seen(G[1].pg));
            }
            // 넘기기: 손가락으로 왼쪽 밀기. 단계 끝 '열까요?' 는 손가락으로 누름
            const before = JSON.stringify([lessonDoc().lesson, info.title]);
            await swipe(-260); await TP.waitForTimeout(900);
            if (await tapT('#pOpenPop .kit-btn.primary')) { await TP.waitForTimeout(1200); }
            const after = JSON.stringify([lessonDoc().lesson, (await slideInfo() || {}).title]);
            if (after === before) {
                // 넘어가지 않음: 마지막 장이면 끝
                const toast = await TP.textContent('#pToast').catch(() => '');
                rep.end = { title: info.title, toast: (toast || '').trim() };
                break;
            }
        }
        // 장 분 (내용 파일)
        global.window = global; require('../../../js/lesson-content/planck.js');
        const content = require('../../../js/lesson-content/planck.js').lesson;
        const mins = {}; Object.keys(content.stages || content).forEach(k => { (content.stages ? content.stages[k] : content[k]).forEach && (content.stages ? content.stages[k] : content[k]).forEach(s => { mins[s.title] = s.min; }); });
        rep.slides.forEach(s => { s.min = mins[s.title] || 0; });
        rep.chasiMin = [1, 2, 3, 4].map(c => rep.slides.filter(s => s.chasi === c).reduce((a, s) => a + s.min, 0));
        // 교사 📋 진행 상황 → 💡 플랑크 결과
        if (await tapT('#btnPExit')) {
            await TP.waitForTimeout(1500);
            const tab = await TP.$$('#rpTabs button');
            for (const b of tab) if (/🔬|플랑크/.test(await b.textContent())) { await b.click(); await TP.waitForTimeout(2500); }
            rep.teacherPlanckBefore = (await TP.textContent('#ctpMsg').catch(() => '')).trim();
            await S.shot(TP, '진행상황-플랑크-열자마자');
            await tapT('#ctpReload'); await TP.waitForTimeout(2500);
            rep.teacherPlanck = (await TP.textContent('#ctpTable').catch(() => '')).replace(/\s+/g, ' ').slice(0, 1500);
            rep.teacherPlanckMsg = (await TP.textContent('#ctpMsg').catch(() => '')).trim();
            await S.shot(TP, '진행상황-플랑크');
        }
        for (let jo = 1; jo <= NG; jo++) { const g = G[jo]; rep.groups[jo] = { dev: g.dev, vc: g.vc, done: g.done, usedMin: +(g.used || 0).toFixed(1), sum: g.sum, verdict: g.verdict, send: g.send, hscroll: await S.hscroll(g.pg) }; }
        if (PH) { rep.phone = { hscroll: await S.hscroll(PH) }; await S.shot(PH, '폰-끝'); tdump('08-폰-끝', await S.seen(PH)); }
        rep.errors = S.log.filter(l => /pageerror/.test(l.kind));
        rep.dialogs = S.log.filter(l => /dialog/.test(l.kind));
    } catch (e) { rep.crash = String(e && e.stack || e); }
    finally {
        fs.writeFileSync(path.join(DIR, 'report.json'), JSON.stringify(rep, null, 1));
        await S.close();
        console.log(JSON.stringify({ ctx: rep.ctx, slides: rep.slides.length, crash: rep.crash, end: rep.end, resp: rep.resp, chasiMin: rep.chasiMin, errors: (rep.errors || []).length }, null, 1));
    }
})();
