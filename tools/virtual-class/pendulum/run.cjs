// 스마트폰 진자 가상 수업 — 교사(4K 전자칠판, 손가락) + 조 노트북·태블릿(분석) + 조 폰(진자 추, 측정 보내기)을
// 시나리오(docs/virtual-class/scenario/pendulum.md)대로 끝까지.
//   node tools/virtual-class/pendulum/run.cjs /tmp/vc-pendulum
// 결과: <폴더>/report.json (지표), <폴더>/shots/*.png, <폴더>/student-view/*.txt (학생 역할에게 줄 '보이는 글')
// 제품 코드는 고치지 않는다. 열평형 도구(../thermal/lib.cjs)의 가짜 저장소·파일 서버·기기 흉내를 그대로 씀.
// 폰 센서(DeviceMotion)는 흉내 내지 않음: 조 폰이 QR 주소로 측정 화면을 열고, 짠 주기 결과를 그 화면의 PendulumCloud 로 보냄(💻 노트북으로 보내기와 같은 요청).
'use strict';
const fs = require('node:fs'), path = require('node:path');
const VC = require('../thermal/lib.cjs');
const DIR = path.resolve(process.argv[2] || '/tmp/vc-pendulum');
fs.mkdirSync(path.join(DIR, 'student-view'), { recursive: true });

// ── 짠 측정값: g = 9.80, d = 0.07 m(폰 무게중심), 진폭 보정 1 + θ²/16 ──
function rng(seed) { let s = seed; return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }
const G0 = 9.80, D0 = 0.07;
const Tof = (l, amp) => 2 * Math.PI * Math.sqrt(l / G0) * (1 + Math.pow(amp * Math.PI / 180, 2) / 16);
// 조마다 잴 목록 [L(적은 값), L(진짜), 진폭, T 흔들림 표준편차]
function plan(jo) {
    const Ls = [0.5, 0.7, 0.9, 1.1];
    const base = Ls.map(L => ({ L, Lt: L, amp: 6, sd: 0.006 }));
    if (jo === 2) base[3].L = 1.15;                                          // 1.1 m 에서만 매듭 위부터 잼(L 을 5 cm 길게 적음)
    if (jo === 3) return [{ L: 0.7, Lt: 0.7, amp: 8, sd: 0.01 }, { L: 0.7, Lt: 0.7, amp: 8, sd: 0.01 }, { L: 0.9, Lt: 0.9, amp: 8, sd: 0.01 }];  // 같은 길이 두 번 + 하나
    if (jo === 4) return base.slice(0, 3);                                   // 시간 모자람
    if (jo === 6) { base[1].amp = 30; base[2].sd = 0.09; }                   // 0.7 m 진폭 30°, 0.9 m 폰이 돎
    if (jo === 7) return [5, 10, 20, 30].map(a => ({ L: 0.8, Lt: 0.8, amp: a, sd: 0.006 }));   // 바꿀 것 = 진폭
    return base;
}
// 응답 물음 답 (조 번호 → 고를 칸)
const ANS = {
    'my-pd-look': [2, 2, 0, 2, 0, 1, 2, 0],
    'my-pd-lens': [2, 2, 1, 2, 2, 0, 2, 2],
    'my-pd-graph': [0, 0, 2, 0, 0, 2, 2, 0],
    'my-pd-cause': [2, 0, 1, 1, 0, 2, 1, 3]
};
const NG = 8, TABLET = [6, 7, 8], LOW = [3, 6];
const VC_CHANGE = { 7: 'amp' };   // 변인 카드 바꿀 것 (나머지 len)

(async () => {
    const S = await VC.start({ dir: DIR, role: 'teacher' });
    const rep = { slides: [], resp: {}, gate: {}, groups: {}, times: {} };
    const tdump = (name, txt) => fs.writeFileSync(path.join(DIR, 'student-view', name + '.txt'), txt);
    const KEYS = ['pd-purpose', 'pd-d', 'pd-sq', 'pd-slope'];
    try {
        const cls = await S.app.post({ action: 'createClass', ban: 2, nStudents: NG * 3, groupSize: 3, exp: 'pendulum', stage: 1 });
        if (!cls.ok) throw new Error(cls.error);
        const url = S.ROOT + 'projects/pendulum-report.html?c=' + cls.classCode + '&s=' + cls.space;
        const G = {};
        for (let jo = 1; jo <= NG; jo++) {
            const tab = TABLET.includes(jo);
            const pg = tab ? await S.phone(jo + '조', 'Galaxy Tab S4') : await S.laptop(jo + '조', jo % 2 ? 1366 : 1280);
            await pg.goto(url);
            await pg.waitForSelector('#cs-cpick:not([hidden])', { timeout: 20000 });
            await pg.selectOption('#cs-cjo', String(jo)); await pg.selectOption('#cs-cnum', '1'); await pg.click('#cs-cjoin');
            await pg.waitForSelector('.cs-chip:visible, #cs-cjoined:visible', { timeout: 15000 });
            G[jo] = { pg, tab, dev: tab ? 'Galaxy Tab S4' : (jo % 2 ? '노트북 1366' : '노트북 1280'), sent: [] };
        }
        await S.shot(G[1].pg, '입장-노트북'); await S.shot(G[6].pg, '입장-태블릿');
        tdump('01-입장-' + G[1].dev, await S.seen(G[1].pg)); tdump('01-입장-태블릿', await S.seen(G[6].pg));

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
            return { title: (s.querySelector('.ls-title') || {}).textContent, over: Math.max(s.scrollHeight - s.clientHeight, box.scrollHeight - box.clientHeight), minPx: min, minAt: at, ratio: +(min / innerHeight * 100).toFixed(2) };
        });
        const lessonDoc = () => S.app.db.docs.get('labClasses/' + cls.space) || {};
        const hiddenOn = pg => pg.evaluate(keys => keys.reduce((o, k) => { const e = document.querySelector('[data-lesson-answer="' + k + '"]'); o[k] = e ? e.classList.contains('cs-ans-hide') : null; return o; }, {}), KEYS);

        // 측정: 조 폰이 노트북 QR 주소로 측정 화면을 열고, 길이마다 '💻 노트북으로 보내기'와 같은 요청
        async function measure(jo, budgetMin, label) {
            const g = G[jo], list = g.plan || (g.plan = plan(jo));
            let used = g.used || 0; const per = 4 * (LOW.includes(jo) ? 1.4 : 1);
            if (!g.phone) {
                await g.pg.click('nav.steps button[data-step="data"]').catch(() => {}); await g.pg.waitForTimeout(800);
                const href = await g.pg.$eval('#qrUrl', a => a.href).catch(() => '');
                g.qrVisible = await g.pg.isVisible('#qrCard').catch(() => false);
                g.qrHref = href;
                if (!href) { g.noQr = true; return; }
                g.phone = await S.phone(jo + '조-폰');
                await g.phone.goto(S.local(href)); await g.phone.waitForTimeout(1500);
                if (jo === 1) { await S.shot(g.phone, '폰-측정화면'); tdump('05-폰-측정화면', await S.seen(g.phone)); }
                used += 2;   // 매달기·QR
            }
            const r = rng(jo * 31 + 7 + (g.k || 0)); g.k = g.k || 0;
            while ((g.k || 0) < list.length) {
                if (used + per > budgetMin) break;
                const m = list[g.k], T = Tof(m.Lt + D0, m.amp) + (r() - 0.5) * m.sd * 0.6;
                const res = await g.phone.evaluate(o => {
                    const PC = window.PendulumCloud, srv = PC.resolveServer(location.search);
                    const group = new URLSearchParams(location.search).get('group');
                    const b = PC.buildSavePayload({ id: 'm' + o.i + '-' + Date.now().toString(36), group, conditions: { L: o.L, amplitude: o.amp, note: '' },
                        result: { T: o.T, Tstd: o.sd, Tsem: o.sd / 3, n: 10, axis: 'gyroZ', kind: 'gyro', rate: 100 }, samples: [], source: 'sensor', device: 'iPhone', measuredAt: new Date().toISOString() });
                    if (b.error) return { ok: false, error: b.error };
                    return PC.save(srv.url, b.payload);
                }, { i: g.k, L: m.L, amp: m.amp, T, sd: m.sd });
                g.sent.push({ L: m.L, amp: m.amp, T: +T.toFixed(4), ok: res && res.ok, err: res && res.error });
                g.k = (g.k || 0) + 1; used += per;
            }
            g.used = used;
            await g.pg.waitForTimeout(3500);
            if (!g.shotTaken) { g.shotTaken = true; await S.shot(g.pg, label + '-데이터'); tdump('05-데이터-' + jo + '조-' + g.dev, await S.seen(g.pg)); }
        }

        for (let w = 0; w < 30 && !(lessonDoc().lesson || {}).key; w++) await TP.waitForTimeout(300);
        await TP.waitForTimeout(4000);
        for (const jo of [1, 6]) rep.gate[jo + '조-첫장'] = await hiddenOn(G[jo].pg);
        const seen = new Set();
        let chasi = 1, guard = 0, lastTitle = '';
        const phaseOfStage = { purpose: 1, theory: 1, materials: 2, procedure: 2, data: 3, result: 3, conclusion: 4 };
        while (guard++ < 80) {
            const info = await slideInfo(); if (!info) break;
            const d = lessonDoc(), L = d.lesson || {}, key = L.key || '';
            if (info.title !== lastTitle) {
                lastTitle = info.title;
                const sk = L.stage || '';
                if (phaseOfStage[sk] && phaseOfStage[sk] !== chasi) chasi = phaseOfStage[sk];
                const row = Object.assign({ key, chasi, stage: sk }, info);
                rep.slides.push(row);
                row.shot = path.basename(await S.shot(TP, 'slide-' + String(rep.slides.length).padStart(2, '0')));
                if (/^my-pd-/.test(key)) {
                    await TP.waitForTimeout(300);
                    const qs = [];
                    for (let jo = 1; jo <= NG; jo++) {
                        const pg = G[jo].pg;
                        const card = await pg.waitForSelector('.cs-resp:not([hidden]) .cs-resp-q', { timeout: 12000 }).then(() => true).catch(() => false);
                        if (!card) { qs.push({ jo, card: false }); continue; }
                        if (jo === 1 || jo === 6) { await S.shot(pg, 'resp-' + key); tdump('03-응답-' + key + '-' + G[jo].dev, await S.seen(pg)); }
                        if (ANS[key]) await pg.click('.cs-resp-choices button[data-ch="' + ANS[key][jo - 1] + '"]');
                        else {
                            const fit = G[jo].fit || '';
                            const gv = (fit.match(/g\s*=\s*([\d.]+)/) || [])[1];
                            await pg.fill('.cs-resp textarea', jo === 3 ? '모르겠음 (계산 안 됨)' : gv || '9.8'); await pg.click('.cs-resp [data-send]');
                        }
                        qs.push({ jo, card: true });
                    }
                    await TP.waitForTimeout(4500);
                    const cnt = await TP.$$eval('#pSlides .ls-cnt', es => es.map(e => +e.textContent || 0)).catch(() => []);
                    const txt = await TP.$$eval('#pSlides .ls-texts li', es => es.map(e => e.textContent)).catch(() => []);
                    rep.resp[key] = { cards: qs.filter(q => q.card).length, of: NG, counted: cnt.length ? cnt.reduce((a, b) => a + b, 0) : txt.length, texts: txt };
                    await S.shot(TP, 'resp-' + key + '-모음');
                }
                if (sk === 'procedure' && !seen.has('vc')) {
                    seen.add('vc');
                    for (let jo = 1; jo <= NG; jo++) {
                        const pg = G[jo].pg;
                        await pg.click('nav.steps button[data-step="procedure"]').catch(() => {});
                        const vc = pg.locator('.rai-inline.rai-vc:not([hidden])').first();
                        if (!(await vc.isVisible().catch(() => false))) { G[jo].vc = 'none'; continue; }
                        const ch = VC_CHANGE[jo] || 'len';
                        await vc.locator('input[data-vc="change"][value="' + ch + '"]').check().catch(async () => { await vc.locator('input[data-vc="change"]').first().check().catch(() => {}); });
                        await vc.locator('input[data-vc="val1"]').fill(ch === 'amp' ? '5°' : '0.5 m').catch(() => {});
                        await vc.locator('input[data-vc="val2"]').fill(ch === 'amp' ? '30°' : '1.1 m').catch(() => {});
                        await vc.locator('input[data-vc="predict"]').nth(ch === 'amp' ? 2 : (LOW.includes(jo) ? 2 : 0)).check().catch(() => {});
                        G[jo].vc = 'ok';
                        if (jo === 1 || jo === 7) { await S.shot(pg, '변인카드-' + jo + '조'); tdump('04-변인카드-' + jo + '조', await S.seen(pg)); }
                    }
                }
            }
            const sk2 = (lessonDoc().lesson || {}).stage;
            if (sk2 === 'data' && !seen.has('m1')) { seen.add('m1'); for (let jo = 1; jo <= NG; jo++) await measure(jo, 20, '2차시'); }
            if (sk2 === 'result' && !seen.has('m2')) {
                seen.add('m2');
                for (let jo = 1; jo <= NG; jo++) await measure(jo, 45, '3차시');
                for (let jo = 1; jo <= NG; jo++) {
                    const pg = G[jo].pg;
                    await pg.click('nav.steps button[data-step="data"]').catch(() => {}); await pg.waitForTimeout(300);
                    G[jo].table = await pg.$$eval('#mTable tbody tr', rs => rs.map(r => r.textContent.replace(/\s+/g, ' ').trim())).catch(() => []);
                    G[jo].brief = (await pg.textContent('#fitBrief').catch(() => '') || '').trim();
                    await pg.click('nav.steps button[data-step="result"]').catch(() => {}); await pg.waitForTimeout(600);
                    G[jo].fit = (await pg.textContent('#fitBox').catch(() => '') || '').replace(/\s+/g, ' ').trim().slice(0, 400);
                }
                for (const jo of [1, 2, 3, 6, 7]) { await G[jo].pg.click('nav.steps button[data-step="result"]').catch(() => {}); await S.shot(G[jo].pg, '결과-' + jo + '조'); tdump('06-결과-' + jo + '조', await S.seen(G[jo].pg)); }
                await G[6].pg.click('nav.steps button[data-step="data"]').catch(() => {}); await S.shot(G[6].pg, '데이터표-6조', true); tdump('05-데이터표-6조', await S.seen(G[6].pg));
            }
            if (sk2 === 'conclusion' && !seen.has('gate-final')) {
                seen.add('gate-final');
                for (const jo of [1, 6]) rep.gate[jo + '조-결론때'] = await hiddenOn(G[jo].pg);
                await G[1].pg.click('nav.steps button[data-step="conclusion"]').catch(() => {}); await S.shot(G[1].pg, '결론'); tdump('07-결론-' + G[1].dev, await S.seen(G[1].pg));
            }
            const before = JSON.stringify([lessonDoc().lesson, info.title]);
            await swipe(-260); await TP.waitForTimeout(900);
            if (await tapT('#pOpenPop .kit-btn.primary')) await TP.waitForTimeout(1200);
            const after = JSON.stringify([lessonDoc().lesson, (await slideInfo() || {}).title]);
            if (after === before) { rep.end = { title: info.title, toast: ((await TP.textContent('#pToast').catch(() => '')) || '').trim() }; break; }
        }
        const content = require('../../../js/lesson-content/pendulum.js').lesson;
        const mins = {}; Object.values(content.stages).flat().forEach(s => { mins[s.title] = s.min; });
        rep.slides.forEach(s => { s.min = mins[s.title] || 0; });
        rep.chasiMin = [1, 2, 3, 4].map(c => rep.slides.filter(s => s.chasi === c).reduce((a, s) => a + s.min, 0));
        // 교사 📋 진행 상황 · 🧩 모아 보기
        if (await tapT('#btnPExit')) { await TP.waitForTimeout(1500); await S.shot(TP, '진행상황'); rep.runPop = ((await TP.textContent('#runPop').catch(() => '')) || '').replace(/\s+/g, ' ').slice(0, 1500); await TP.keyboard.press('Escape').catch(() => {}); }
        for (let jo = 1; jo <= NG; jo++) { const g = G[jo]; rep.groups[jo] = { dev: g.dev, vc: g.vc, qrVisible: g.qrVisible, noQr: g.noQr, sent: g.sent, used: g.used, table: g.table, brief: g.brief, fit: g.fit, hscroll: await S.hscroll(g.pg) }; }
        rep.errors = S.log.filter(l => /pageerror/.test(l.kind));
        rep.dialogs = S.log.filter(l => /dialog/.test(l.kind));
    } catch (e) { rep.crash = String(e && e.stack || e); }
    finally {
        fs.writeFileSync(path.join(DIR, 'report.json'), JSON.stringify(rep, null, 1));
        await S.close();
        console.log(JSON.stringify({ slides: rep.slides.length, crash: rep.crash, end: rep.end, resp: Object.fromEntries(Object.entries(rep.resp).map(([k, v]) => [k, v.cards + '/' + v.of + ' 수 ' + v.counted])), chasiMin: rep.chasiMin, errors: (rep.errors || []).length }, null, 1));
    }
})();
