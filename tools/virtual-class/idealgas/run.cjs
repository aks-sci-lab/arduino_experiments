// 이상기체 상태 방정식 가상 수업 — 교사(4K 전자칠판, 손가락) + 조 노트북·태블릿을 시나리오(docs/virtual-class/scenario/idealgas.md)대로 끝까지.
//   node tools/virtual-class/idealgas/run.cjs /tmp/vc-idealgas      (고2 8조, 4차시)
// 결과: <폴더>/report.json (지표), <폴더>/shots/*.png, <폴더>/student-view/*.txt (학생 역할에게 줄 '보이는 글')
// 제품 코드는 고치지 않는다. 열평형 도구(../thermal/lib.cjs)의 가짜 저장소·파일 서버·기기 흉내를 그대로 씀. 센서는 없음(값을 손으로 넣음).
'use strict';
const fs = require('node:fs'), path = require('node:path');
const VC = require('../thermal/lib.cjs');
const DIR = path.resolve(process.argv[2] || '/tmp/vc-idealgas');
fs.mkdirSync(path.join(DIR, 'student-view'), { recursive: true });
const CTX = 'B';

// ── 짠 측정값 (시나리오 3장) ──
function rng(seed) { let s = seed; return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }
const DEAD = 1.2, V0 = 20, P0 = 101.2, T0 = 21.0;
const PSTEP = [101.2, 92, 83, 75, 67, 60, 53, 47];
// 실험 1: 주사기 눈금 V (숨은 부피 DEAD 는 눈금에 안 보임)
function boyleData(jo) {
    const r = rng(jo * 31 + 5), pts = [];
    const n = jo === 4 ? 4 : 8;
    for (let k = 0; k < n; k++) {
        let p = PSTEP[k] + (r() - 0.5) * 0.4, t = T0 + (r() - 0.5) * 0.3;
        let vTrue = P0 * (V0 + DEAD) / p - DEAD;
        if (jo === 2 && k > 0) { t -= 1.8; vTrue *= 0.965; }                          // 펌프질하자마자 기록 (식은 채)
        if (jo === 6) vTrue -= Math.min(k, 3) * 0.6;                                  // 피스톤 마찰 큼 (덜 밀려 나옴)
        const noise = jo === 7 ? 1.0 : 0.3;
        let v = Math.round((vTrue + (r() - 0.5) * noise) * 2) / 2;                    // 0.5 mL 눈금
        let row = { v, p: +p.toFixed(2), t: +t.toFixed(1) };
        if (jo === 3 && k === 4) row = { v: row.p, p: row.v, t: row.t };              // V·P 칸을 바꿔 넣음
        pts.push(row);
    }
    return pts;
}
// 실험 2: 밀폐 용기 P–t (데우고 식힘)
function gayData(jo) {
    const r = rng(jo * 53 + 11), pts = [];
    const lo = jo === 8 ? 6 : 21, hi = jo === 2 ? 30 : 45, n = 12, Pst = 70.0;
    for (let k = 0; k < n; k++) {
        const up = k < n / 2, f = up ? k / (n / 2 - 1) : (n - 1 - k) / (n / 2 - 1);
        const tAir = jo === 8 && !up ? lo + (hi - lo) * f : (jo === 8 ? 21 + (hi - 21) * f : lo + (hi - lo) * f);
        const tSen = tAir + (up ? -0.8 : 0.8);                                         // 센서가 공기보다 늦게 따라감
        let p = Pst * (tAir + 273.15) / (T0 + 273.15) + (r() - 0.5) * 0.06;
        if (jo === 6) p -= 0.18 * k;                                                   // 뚜껑으로 공기가 샘
        pts.push({ p: +p.toFixed(2), t: +tSen.toFixed(1) });
    }
    return pts;
}
function t0Of(pts) {
    const n = pts.length; let sx = 0, sy = 0, sxy = 0, sxx = 0;
    pts.forEach(q => { sx += q.t; sy += q.p; sxy += q.t * q.p; sxx += q.t * q.t; });
    const a = (n * sxy - sx * sy) / (n * sxx - sx * sx), b = (sy - a * sx) / n; return -b / a;
}
const ANS = { 'my-ig-look': [0, 0, 1, 2, 0, 1, 0, 0], 'my-ig-wait': [1, 0, 1, 1, 1, 0, 1, 1], 'my-ig-icpt': [1, 1, 0, 1, 1, 0, 1, 1], 'my-ig-cause': [1, 2, 4, 1, 0, 4, 0, 3] };
const NG = 8;
const TABLET = [6, 7, 8];
const LOW = [3, 6];
const KEYS = ['ig-goal', 'ig-press', 'ig-boyle', 'ig-gay', 'ig-zero', 'ig-syringe', 'my-ig-wait', 'ig-vinv'];

(async () => {
    const S = await VC.start({ dir: DIR, role: 'teacher' });
    const rep = { ctx: CTX, slides: [], resp: {}, gate: {}, groups: {}, touchOnly: true, keyPresses: 0, times: {} };
    const tdump = (name, txt) => fs.writeFileSync(path.join(DIR, 'student-view', name + '.txt'), txt);
    try {
        const cls = await S.app.post({ action: 'createClass', ban: 2, nStudents: NG * 2, groupSize: 2, exp: 'idealgas', stage: 1 });
        if (!cls.ok) throw new Error(cls.error);
        const url = S.ROOT + 'projects/ideal-gas.html?c=' + cls.classCode + '&s=' + cls.space;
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
        const hiddenOn = pg => pg.evaluate(keys => keys.reduce((o, k) => { const e = document.querySelector('[data-lesson-answer="' + k + '"]'); o[k] = e ? e.classList.contains('cs-ans-hide') : null; return o; }, {}), KEYS);

        // 측정: 조마다 시간 모형으로 넣을 만큼 (센서 없음 → 칸에 손으로)
        //  실험 1: 꾸미기·연결 8분 + 점마다 펌프·기다림·넣기 노트북 50초·태블릿 65초 (하 ×1.4)
        //  실험 2: 70 kPa 만들기·새는지 확인 5분 + 데우고 식히기 15분 (점 12개는 그동안 넣음)
        async function measure1(jo, budgetMin, label) {
            const g = G[jo], pg = g.pg, data = g.b1 || (g.b1 = boyleData(jo));
            await pg.click('nav.steps button[data-step="data"]', { timeout: 1500 }).catch(() => {}); await pg.waitForTimeout(400);
            await pg.click('label:has(input[name=method][value=boyle])').catch(() => {});
            let used = g.used1 || 8; const per = (g.tab ? 65 : 50) * (LOW.includes(jo) ? 1.4 : 1) / 60;
            g.n1 = g.n1 || 0;
            for (let q = g.n1; q < data.length; q++) {
                if (used + per > budgetMin) break;
                await pg.fill('#in-v', String(data[q].v)); await pg.fill('#in-p', String(data[q].p)); await pg.fill('#in-t', String(data[q].t)); await pg.click('#btn-add-boyle');
                used += per; g.n1 = q + 1;
            }
            g.used1 = used; g.msg1 = (await pg.textContent('#boyle-msg').catch(() => '')).trim();
            if (!g.shot1) { g.shot1 = true; if ([1, 3, 6].includes(jo)) { await S.shot(pg, label + '-실험1'); tdump('05-실험1-' + jo + '조-' + g.dev, await S.seen(pg)); } }
        }
        async function measure2(jo, budgetMin, label) {
            const g = G[jo], pg = g.pg;
            await pg.click('nav.steps button[data-step="data"]', { timeout: 1500 }).catch(() => {}); await pg.waitForTimeout(300);
            // 실험 1 이 덜 끝난 조는 먼저 마저 (그만큼 실험 2 시간이 줄어듦)
            let left = budgetMin;
            if ((g.n1 || 0) < (g.b1 || boyleData(jo)).length && jo !== 4) { const before = g.used1; await measure1(jo, g.used1 + 6, label); left -= (g.used1 - before); await pg.click('nav.steps button[data-step="data"]', { timeout: 1500 }).catch(() => {}); }
            await pg.click('label:has(input[name=method][value=gay])').catch(() => {}); await pg.waitForTimeout(300);
            const data = gayData(jo), avail = left - 5, frac = Math.max(0, Math.min(1, avail / 15));
            const use = data.slice(0, Math.max(0, Math.round(data.length * frac)));
            for (const q of use) { await pg.fill('#in-gp', String(q.p)); await pg.fill('#in-gt', String(q.t)); await pg.click('#btn-add-gay'); }
            g.n2 = use.length; g.t0true = use.length > 2 ? t0Of(use) : null;
            g.msg2 = (await pg.textContent('#gay-msg').catch(() => '')).trim();
            if ([1, 2, 6].includes(jo)) { await S.shot(pg, label + '-실험2'); tdump('05-실험2-' + jo + '조-' + g.dev, await S.seen(pg)); }
        }

        // ── 교사가 수업을 끝까지: 설명 장을 밀어 넘기고, 응답 장이면 조마다 답하게 하고, 단계 끝 '열까요?' 는 손가락으로 ──
        await TP.waitForFunction(() => true); for (let w = 0; w < 30 && !(lessonDoc().lesson || {}).key; w++) await TP.waitForTimeout(300);
        await TP.waitForTimeout(4000);
        for (const jo of [1, TABLET[0]]) rep.gate[jo + '조-첫장'] = await hiddenOn(G[jo].pg);
        const seenKeys = new Set();
        let chasi = 1, guard = 0, lastTitle = '';
        const phaseOfStage = { purpose: 1, theory: 1, materials: 2, procedure: 2, data: 2, result: 3, conclusion: 4 };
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
                if (/^my-ig-/.test(key)) {
                    await TP.waitForTimeout(300);
                    const qs = [];
                    for (let jo = 1; jo <= NG; jo++) {
                        const pg = G[jo].pg;
                        const card = await pg.waitForSelector('.cs-resp:not([hidden]) .cs-resp-q', { timeout: 12000 }).then(() => true).catch(() => false);
                        if (!card) { qs.push({ jo, card: false }); continue; }
                        if (jo === 1 || jo === TABLET[0]) { await S.shot(pg, 'resp-' + key); tdump('03-응답-' + key + '-' + G[jo].dev, await S.seen(pg)); }
                        if (ANS[key]) await pg.click('.cs-resp-choices button[data-ch="' + ANS[key][jo - 1] + '"]');
                        else { const t0 = G[jo].t0true; await pg.fill('.cs-resp textarea', jo === 3 ? '-273' : jo === 6 ? '모르겠음' : t0 == null ? '못 구함' : String(Math.round(t0))); await pg.click('.cs-resp [data-send]'); }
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
                            await pg.click('nav.steps button[data-step="procedure"]', { timeout: 1500 }).catch(() => {});
                            const vc = pg.locator('.rai-inline.rai-vc:not([hidden])').first();
                            if (!(await vc.isVisible().catch(() => false))) { G[jo].vc = 'none'; continue; }
                            await vc.locator('input[data-vc="change"]').first().check().catch(() => {});
                            await vc.locator('input[data-vc="val1"]').fill('100 kPa').catch(() => {});
                            await vc.locator('input[data-vc="val2"]').fill('45 kPa').catch(() => {});
                            // 예측 물음은 '늘리면' — 실제로는 압력을 낮추는 실험이라 헷갈림: 상·중은 '작아진다'(맞음), 하 수준은 '커진다'
                            await vc.locator('input[data-vc="predict"]').nth(LOW.includes(jo) ? 0 : 1).check().catch(() => {});
                            G[jo].vcText = (await vc.textContent().catch(() => '')).replace(/\s+/g, ' ').slice(0, 400);
                            G[jo].vc = 'ok';
                            if (jo === 1) { await S.shot(pg, '변인카드'); tdump('04-변인카드-' + G[jo].dev, await S.seen(pg)); }
                        }
                    }
                }
                if (/실험 2 전에/.test(info.title) && chasi === 2) chasi = 3;
                row.chasi = chasi;
                row.min = await TP.evaluate(() => 0);
            }
            // 측정 시간: 5 데이터 처음(2차시 끝) 실험 1 20분, 6 결과 처음(3차시) 실험 2 25분
            const sk2 = (lessonDoc().lesson || {}).stage;
            // 선생님이 받은 조 (수업이면 기록할 때마다 저절로 보냄 — 2026-12-09 고침): 측정 뒤마다 세어 둠
            const teacherGot = async label => {
                await TP.waitForTimeout(2500);
                const ex = await S.app.post({ action: 'classExport', space: cls.space, classCode: cls.classCode });
                const gs = [...new Set((ex.items || []).map(it => String(it.group || '').split('-').slice(0, 2).join('-')))];
                rep.teacherGot = rep.teacherGot || {};
                rep.teacherGot[label] = { groups: gs.length, items: (ex.items || []).length, sent: {} };
                for (let jo = 1; jo <= NG; jo++) rep.teacherGot[label].sent[jo] = ((await G[jo].pg.textContent('[data-step="data"] .ig-sent').catch(() => '')) || '').trim().slice(0, 80);
            };
            if (sk2 === 'data' && !seenKeys.has('m1')) { seenKeys.add('m1'); for (let jo = 1; jo <= NG; jo++) await measure1(jo, 20, '2차시'); await teacherGot('2차시 실험 1 뒤'); }
            // 3차시 측정은 5 데이터 마지막 장을 띄운 채 (6 결과를 열기 전 — 열면 학생 화면이 결과 탭으로 넘어감)
            if (sk2 === 'data' && /같은 조끼리/.test(info.title) && !seenKeys.has('m2a')) { seenKeys.add('m2a'); for (let jo = 1; jo <= NG; jo++) await measure2(jo, 25, '3차시'); await teacherGot('3차시 실험 2 뒤'); }
            if (sk2 === 'result' && !seenKeys.has('m2')) { seenKeys.add('m2');
                for (let jo = 1; jo <= NG; jo++) { const pg = G[jo].pg; await pg.click('nav.steps button[data-step="result"]', { timeout: 1500 }).catch(() => {}); await pg.waitForTimeout(500);
                    const b = await pg.$('#btn-send2');
                    if (b) { await pg.click('nav.steps button[data-step="conclusion"]', { timeout: 1500 }).catch(() => {}); await pg.waitForTimeout(300);
                        await pg.click('[data-key="write"] nav.subtabs button:has-text("내기")', { timeout: 1000 }).catch(() => {});   // 틀로 옮긴 뒤: 보내기 단추는 작은 탭 '📤 내기' 안 (예전 화면에는 탭이 없어 그냥 넘어감)
                        if (await b.isVisible()) { await b.click(); await pg.waitForTimeout(1500); } G[jo].send = (await pg.textContent('#send2-status').catch(() => '')).trim(); await pg.click('nav.steps button[data-step="result"]', { timeout: 1500 }).catch(() => {}); }
                    G[jo].resBoyle = (await pg.textContent('#res-boyle').catch(() => '')).replace(/\s+/g, ' ').slice(0, 500);
                    G[jo].resGay = (await pg.textContent('#res-gay').catch(() => '')).replace(/\s+/g, ' ').slice(0, 500);
                    G[jo].resComb = (await pg.textContent('#res-comb').catch(() => '')).replace(/\s+/g, ' ').slice(0, 400);
                }
                for (const jo of [1, 3, 6, 2]) { await G[jo].pg.click('nav.steps button[data-step="result"]', { timeout: 1500 }).catch(() => {}); await S.shot(G[jo].pg, '결과-' + jo + '조'); tdump('06-결과-' + jo + '조-' + G[jo].dev, await S.seen(G[jo].pg)); }
            }
            if ((lessonDoc().lesson || {}).stage === 'conclusion' && !seenKeys.has('gate-final')) {
                seenKeys.add('gate-final');
                for (const jo of [1, TABLET[0]]) rep.gate[jo + '조-결론때'] = await hiddenOn(G[jo].pg);
                await G[1].pg.click('nav.steps button[data-step="conclusion"]', { timeout: 1500 }).catch(() => {}); await S.shot(G[1].pg, '결론'); tdump('07-결론-' + G[1].dev, await S.seen(G[1].pg));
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
        global.window = global; require('../../../js/lesson-content/idealgas.js');
        const content = require('../../../js/lesson-content/idealgas.js').lesson;
        const mins = {}; Object.keys(content.stages || content).forEach(k => { (content.stages ? content.stages[k] : content[k]).forEach && (content.stages ? content.stages[k] : content[k]).forEach(s => { mins[s.title] = s.min; }); });
        rep.slides.forEach(s => { s.min = mins[s.title] || 0; });
        rep.chasiMin = [1, 2, 3, 4].map(c => rep.slides.filter(s => s.chasi === c).reduce((a, s) => a + s.min, 0));
        // 교사 📋 진행 상황 → 제출·모아 보기
        if (await tapT('#btnPExit')) {
            await TP.waitForTimeout(1500);
            await S.shot(TP, '진행상황');
            rep.teacherPop = (await TP.textContent('#runPop').catch(() => '')).replace(/\s+/g, ' ').slice(0, 2000);
        }
        for (let jo = 1; jo <= NG; jo++) { const g = G[jo]; rep.groups[jo] = { dev: g.dev, vc: g.vc, vcText: g.vcText, n1: g.n1, n2: g.n2, used1: +(g.used1 || 0).toFixed(1), t0true: g.t0true, msg1: g.msg1, msg2: g.msg2, resBoyle: g.resBoyle, resGay: g.resGay, resComb: g.resComb, send: g.send, hscroll: await S.hscroll(g.pg) }; }
        if (PH) { rep.phone = { hscroll: await S.hscroll(PH) }; await S.shot(PH, '폰-끝'); tdump('08-폰-끝', await S.seen(PH)); }
        rep.errors = S.log.filter(l => /pageerror/.test(l.kind));
        rep.dialogs = S.log.filter(l => /dialog/.test(l.kind));
    } catch (e) { rep.crash = String(e && e.stack || e); }
    finally {
        fs.writeFileSync(path.join(DIR, 'report.json'), JSON.stringify(rep, null, 1));
        await S.close();
        console.log(JSON.stringify({ slides: rep.slides.length, crash: rep.crash, end: rep.end, resp: rep.resp, chasiMin: rep.chasiMin, errors: (rep.errors || []).length }, null, 1));
    }
})();
