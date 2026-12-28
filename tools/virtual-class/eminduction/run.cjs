// 전자기 유도 가상 수업 — 교사(4K 전자칠판, 손가락) + 조 노트북·태블릿을 시나리오(docs/virtual-class/scenario/eminduction.md)대로 끝까지.
//   node tools/virtual-class/eminduction/run.cjs /tmp/vc-em
// 결과: <폴더>/report.json (지표), <폴더>/shots/*.png, <폴더>/student-view/*.txt (학생 역할에게 줄 '보이는 글')
// 노트북은 가짜 아두이노(웹 시리얼 흉내, 펌웨어와 같은 't_ms,vcoil_uV,vshunt_uV' 줄 · 약 200 Hz · PGA 범위에서 잘림)에 짠 낙하를 넣음.
// 태블릿은 웹 시리얼이 없어 페이지 그대로(🧪 시뮬레이션만). 제품 코드는 고치지 않는다.
'use strict';
const fs = require('node:fs'), path = require('node:path');
const VC = require('../thermal/lib.cjs');
const DIR = path.resolve(process.argv[2] || '/tmp/vc-em');
fs.mkdirSync(path.join(DIR, 'student-view'), { recursive: true });

// ── 가짜 아두이노 (페이지 안에 심음): window.__emDrop({ h: 높이 cm } | { v: 손으로 민 빠르기 m/s, half: 들어가기만 }) ──
const FAKE_SERIAL = () => {
    const PGA_MV = { 2: 2048, 3: 1024, 4: 512, 5: 256 };
    let pga = 5, t0 = performance.now(), drops = [], ctl = null, timer = null;
    const R = 10, r = 5, AREA = 5, OFF_V = 1200, OFF_I = 250;   // 기전력 넓이 5 mV·s (N 200 → |ΔΦ| 25 µWb), 센서 0점 어긋남 µV
    const gauss = (x, s) => Math.exp(-x * x / (2 * s * s));
    const eps = t => drops.reduce((a, d) => {
        const s1 = 0.012 / d.v1, s2 = 0.012 / d.v2, k = 1 / Math.sqrt(2 * Math.PI);
        return a + AREA * k / s1 * gauss(t - d.t1, s1) - (d.half ? 0 : AREA * k / s2 * gauss(t - d.t2, s2));
    }, 0);
    window.__emDrop = o => {
        const now = (performance.now() - t0) / 1000;
        let v1, v2;
        if (o.h) { v1 = Math.sqrt(2 * 9.8 * o.h / 100); v2 = Math.sqrt(2 * 9.8 * (o.h + 4) / 100); } else { v1 = o.v; v2 = o.v * 1.05; }
        const t1 = now + (o.h ? Math.sqrt(2 * o.h / 100 / 9.8) : 0.2);
        drops.push({ t1, t2: t1 + 0.04 / ((v1 + v2) / 2), v1, v2, half: !!o.half });
    };
    const port = {
        async open() {
            const te = new TextEncoder();
            this.readable = new ReadableStream({ start(c) { ctl = c; let n = 0;
                timer = setInterval(() => { const now = (performance.now() - t0) / 1000; let out = '';
                    while (n * 0.005 <= now) { const t = n * 0.005; n++;
                        const vt = eps(t) * R / (R + r), lim = PGA_MV[pga];
                        const clip = x => Math.max(-lim * 1000, Math.min(lim * 1000, x));
                        out += Math.round(t * 1000) + ',' + Math.round(clip(vt * 1000 + OFF_V + (Math.random() - 0.5) * 400)) + ',' + Math.round(clip(vt * 1000 + OFF_I + (Math.random() - 0.5) * 300)) + '\n'; }
                    if (out) c.enqueue(te.encode(out)); }, 40); } });
            this.writable = new WritableStream({ write(ch) { const m = /G(\d)/.exec(new TextDecoder().decode(ch)); if (m) pga = +m[1]; } });
        },
        async close() { clearInterval(timer); try { ctl.close(); } catch (e) { /* 무시 */ } }
    };
    Object.defineProperty(navigator, 'serial', { value: { requestPort: async () => port, getPorts: async () => [port] }, configurable: true });
};

// ── 조 · 짠 측정 계획 (B. 고2 8조: 노트북 1~5, 태블릿 6~8) ──
const NG = 8, TABLET = [6, 7, 8], LOW = [3, 6];
const PLAN = {
    1: { m1: [{ h: 5 }, { h: 15 }, { h: 30 }], m2: [{ h: 5 }, { h: 15 }, { h: 30 }, { h: 30 }] },                 // 상: 30 cm 잘림을 그대로
    2: { m1: [{ h: 5 }, { h: 15 }], m2: [{ h: 30 }, { h: 5 }, { h: 15 }], noZero: true },                       // 영점을 안 누름
    3: { m1: [{ v: 1.2 }, { v: 0.6, half: true }], m2: [{ v: 2.0 }, { v: 1.4 }], names: false },                // 하: 손으로 밀기, 이름 기본값
    4: { m1: [{ h: 15 }, { h: 15 }, { h: 30 }], m2: [{ h: 5 }, { h: 5 }, { h: 30 }] },
    5: { m1: [{ h: 5 }, { h: 15 }, { h: 30 }], m2: [{ h: 30, pga: 4 }, { h: 5 }, { h: 15 }, { h: 30, pga: 4 }] },  // 상: 잘림을 보고 PGA ±512
    // 태블릿: 화면의 시뮬레이션 높이를 고를 수 있으면 고름 (없으면 그대로 시뮬레이션)
    6: { m1: [{ h: 5 }, { h: 30 }], m2: [{ h: 5 }, { h: 30 }, { h: 15 }] },
    7: { m1: [{ h: 15 }, { h: 15 }], m2: [{ h: 5 }, { h: 30 }] },
    8: { m1: [{ h: 5 }, { h: 15 }], m2: [{ h: 30 }, { h: 5 }], noZero: true }
};
// 작은 탭 안에 든 칸이면 그 탭을 엶 (틀로 옮긴 뒤 6 결과는 ① 그래프 · 분석 / ② 측정 비교)
const openTabOf = (pg, sel) => pg.evaluate(q => {
    const el = document.querySelector(q), box = el && el.closest('.tab-panel');
    if (!box || box.getClientRects().length) return;
    const b = box.parentElement.querySelector(':scope > nav.subtabs button[data-tab="' + box.dataset.tab + '"]');
    if (b) b.click();
}, sel).catch(() => {});
const ANS = { 'my-em-look': [1, 1, 2, 1, 1, 0, 1, 2], 'my-em-speed': [1, 1, 0, 1, 1, 1, 2, 1], 'my-em-peak2': [0, 0, 2, 0, 0, 0, 0, 1], 'my-em-cause': [0, 0, 1, 2, 0, 1, 3, 0] };

(async () => {
    const S = await VC.start({ dir: DIR, role: 'teacher' });
    const rep = { slides: [], resp: {}, gate: {}, groups: {}, flux: {}, times: {} };
    const tdump = (name, txt) => fs.writeFileSync(path.join(DIR, 'student-view', name + '.txt'), txt);
    try {
        const cls = await S.app.post({ action: 'createClass', ban: 2, nStudents: NG * 2, groupSize: 2, exp: 'eminduction', stage: 1 });
        if (!cls.ok) throw new Error(cls.error);
        const url = S.ROOT + 'projects/em-induction.html?c=' + cls.classCode + '&s=' + cls.space;
        const G = {};
        for (let jo = 1; jo <= NG; jo++) {
            const tab = TABLET.includes(jo);
            const pg = tab ? await S.phone(jo + '조', 'Galaxy Tab S4') : await S.laptop(jo + '조', jo % 2 ? 1366 : 1280);
            if (!tab) await pg.context().addInitScript(FAKE_SERIAL);
            pg.removeAllListeners('dialog');
            pg.on('dialog', d => { S.log.push({ who: jo + '조', kind: 'dialog:' + d.type(), text: d.message() }); d.accept(pg.__name || undefined).catch(() => {}); });
            await pg.goto(url);
            await pg.waitForSelector('#cs-cpick:not([hidden])', { timeout: 20000 });
            await pg.selectOption('#cs-cjo', String(jo)); await pg.selectOption('#cs-cnum', '1'); await pg.click('#cs-cjoin');
            await pg.waitForSelector('.cs-chip:visible, #cs-cjoined:visible', { timeout: 15000 });
            G[jo] = { pg, tab, dev: tab ? 'Galaxy Tab S4' : (jo % 2 ? '노트북 1366' : '노트북 1280'), n: 0 };
        }
        await S.shot(G[1].pg, '입장-노트북'); await S.shot(G[6].pg, '입장-태블릿');
        tdump('01-입장-노트북', await S.seen(G[1].pg)); tdump('01-입장-태블릿', await S.seen(G[6].pg));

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
        const KEYS = ['em-purpose', 'em-faraday', 'em-lenz', 'em-area', 'em-shunt'];
        const hiddenOn = pg => pg.evaluate(keys => keys.reduce((o, k) => { const e = [...document.querySelectorAll('[data-lesson-answer="' + k + '"]')]; o[k] = e.length ? e.every(x => x.classList.contains('cs-ans-hide')) : null; return o; }, {}), KEYS);

        // 측정 한 번 (노트북: 가짜 아두이노 / 태블릿: 시뮬레이션)
        async function measureGroup(jo, list) {
            const g = G[jo], pg = g.pg, plan = PLAN[jo] || {};
            await pg.click('nav.steps button[data-step="data"]').catch(() => {}); await pg.waitForTimeout(400);
            if (!g.connected) {
                if (g.tab) { await pg.click('#btnDemo'); g.connected = 'demo'; }
                else { await pg.click('#btnConnect'); g.connected = 'serial'; }
                await pg.waitForTimeout(1500);
                await S.shot(pg, '연결'); tdump('05-연결-' + jo + '조', await S.seen(pg));
                g.serialWarn = await pg.isVisible('#serialWarn');
            }
            for (const m of list) {
                if (m.pga) await pg.selectOption('#pga', String(m.pga));
                if (g.tab && m.h && await pg.isVisible('#demoH').catch(() => false)) { await pg.selectOption('#demoH', String(m.h)); g.demoH = true; }
                if (!plan.noZero) { await pg.waitForTimeout(1200); await pg.click('#btnZero').catch(() => {}); }
                await pg.click('#btnRec');
                if (!g.tab) { await pg.waitForTimeout(700); await pg.evaluate(o => window.__emDrop(o), m); }
                await pg.waitForFunction(() => /측정 시작/.test(document.getElementById('btnRec').textContent), null, { timeout: 15000 });
                g.n++;
                if (!g.checkShot && await pg.$('#emCheck')) { g.checkShot = true; g.check = (await pg.textContent('#emCheck')).trim(); await S.shot(pg, '점검안내'); }
                pg.__name = plan.names === false ? undefined : (m.h && (!g.tab || g.demoH) ? m.h + 'cm' : g.tab ? '시뮬' : '손') + (m.pga ? '-512' : '') + '-' + g.n;
                await pg.click('#btnSave'); await pg.waitForTimeout(400);
            }
        }
        async function measureAll(key) {
            await Promise.all(Array.from({ length: NG }, (_, i) => i + 1).map(jo => {
                const plan = PLAN[jo];
                const list = plan ? plan[key] : [{}, {}, {}];
                return measureGroup(jo, list);
            }));
        }

        await TP.waitForTimeout(4000);
        for (const jo of [1, 6]) rep.gate[jo + '조-첫장'] = await hiddenOn(G[jo].pg);
        const seen = new Set();
        let guard = 0, lastTitle = '';
        while (guard++ < 80) {
            const info = await slideInfo(); if (!info) break;
            const L = lessonDoc().lesson || {}, key = L.key || '';
            if (info.title !== lastTitle) {
                lastTitle = info.title;
                const row = Object.assign({ key, stage: L.stage }, info);
                rep.slides.push(row);
                row.shot = path.basename(await S.shot(TP, 'slide-' + String(rep.slides.length).padStart(2, '0')));
                if (/^my-em-/.test(key)) {
                    const qs = [];
                    for (let jo = 1; jo <= NG; jo++) {
                        const pg = G[jo].pg;
                        const card = await pg.waitForSelector('.cs-resp:not([hidden]) .cs-resp-q', { timeout: 12000 }).then(() => true).catch(() => false);
                        if (!card) { qs.push({ jo, card: false }); continue; }
                        if (jo === 1 || jo === 6) { await S.shot(pg, 'resp-' + key); tdump('03-응답-' + key + '-' + G[jo].dev, await S.seen(pg)); }
                        if (ANS[key]) await pg.click('.cs-resp-choices button[data-ch="' + ANS[key][jo - 1] + '"]');
                        else {
                            // |ΔΦ| 짧은 글: 학생은 6. 결과 표의 'ΔΦ (µWb)' 칸을 그대로 읽어 씀 (화면에 보이는 것만)
                            const col = await pg.$$eval('#trials', ts => { const th = [...ts[0].closest('table').querySelectorAll('thead th')]; return th.findIndex(h => /ΔΦ/.test(h.textContent)); });
                            const vals = await pg.$$eval('#trials tr', (rs, c) => rs.map(r => (r.children[c] || {}).textContent), col);
                            rep.flux[jo] = vals;
                            const txt = jo === 3 ? '모르겠음' : vals.filter(Boolean).slice(0, 3).join(', ') + ' µWb';
                            await pg.fill('.cs-resp textarea', txt); await pg.click('.cs-resp [data-send]');
                        }
                        qs.push({ jo, card: true });
                    }
                    await TP.waitForTimeout(4500);
                    const cnt = await TP.$$eval('#pSlides .ls-cnt', es => es.map(e => +e.textContent || 0)).catch(() => []);
                    const txt = await TP.$$eval('#pSlides .ls-texts li', es => es.map(e => e.textContent)).catch(() => []);
                    rep.resp[key] = { cards: qs.filter(q => q.card).length, of: NG, counted: cnt.length ? cnt.reduce((a, b) => a + b, 0) : txt.length, texts: txt };
                    await S.shot(TP, 'resp-' + key + '-모음');
                }
                const sk = L.stage || '';
                if (sk && !seen.has('stage:' + sk) && (L.mode !== 'look' || /purpose|theory|materials/.test(sk))) {
                    seen.add('stage:' + sk);
                    if (sk === 'procedure') {
                        for (let jo = 1; jo <= NG; jo++) {
                            const pg = G[jo].pg;
                            await pg.click('nav.steps button[data-step="procedure"]').catch(() => {});
                            const vc = pg.locator('.rai-inline.rai-vc:not([hidden])').first();
                            if (!(await vc.isVisible().catch(() => false))) { G[jo].vc = 'none'; continue; }
                            await vc.locator('input[data-vc="change"]').first().check().catch(() => {});
                            await vc.locator('input[data-vc="val1"]').fill(jo === 3 ? '느리게' : '5 cm').catch(() => {});
                            await vc.locator('input[data-vc="val2"]').fill(jo === 3 ? '빠르게' : '30 cm').catch(() => {});
                            await vc.locator('input[data-vc="predict"]').nth(LOW.includes(jo) ? 2 : 0).check().catch(() => {});
                            G[jo].vc = 'ok';
                            if (jo === 1) { await S.shot(pg, '변인카드'); tdump('04-변인카드-노트북', await S.seen(pg)); }
                        }
                    }
                }
            }
            const sk2 = (lessonDoc().lesson || {}).stage;
            if (sk2 === 'data' && !seen.has('m1')) { seen.add('m1'); await measureAll('m1');
                for (const jo of [1, 2, 6]) { await G[jo].pg.click('nav.steps button[data-step="result"]').catch(() => {}); await S.shot(G[jo].pg, '2차시-결과-' + jo + '조'); tdump('05-2차시-결과-' + jo + '조', await S.seen(G[jo].pg)); }
            }
            if (sk2 === 'result' && !seen.has('m2')) { seen.add('m2'); await measureAll('m2');
                for (let jo = 1; jo <= NG; jo++) { const pg = G[jo].pg; await pg.click('nav.steps button[data-step="result"]').catch(() => {});
                    await openTabOf(pg, '#btnSend2');   // 틀로 옮긴 뒤: 📤 보내기는 6 결과의 '② 측정 비교' 작은 탭 안
                    await pg.click('#btnSend2').catch(() => {}); await pg.waitForTimeout(1500);
                    G[jo].send = (await pg.textContent('#send2Status').catch(() => '')).trim();
                    G[jo].trials = await pg.$$eval('#trials tr', rs => rs.map(r => [...r.children].slice(0, 8).map(c => c.textContent.trim()).join(' | ')));
                }
                for (const jo of [1, 2, 3, 5, 6]) { await S.shot(G[jo].pg, '3차시-결과-' + jo + '조', true); tdump('06-결과-' + jo + '조-' + G[jo].dev, await S.seen(G[jo].pg)); }
            }
            if (sk2 === 'conclusion' && !seen.has('gate-final')) {
                seen.add('gate-final');
                for (const jo of [1, 6]) rep.gate[jo + '조-결론때'] = await hiddenOn(G[jo].pg);
                await G[1].pg.click('nav.steps button[data-step="conclusion"]').catch(() => {}); await S.shot(G[1].pg, '결론'); tdump('07-결론-노트북', await S.seen(G[1].pg));
            }
            const before = JSON.stringify([lessonDoc().lesson, info.title]);
            await swipe(-260); await TP.waitForTimeout(900);
            if (await tapT('#pOpenPop .kit-btn.primary')) await TP.waitForTimeout(1200);
            const after = JSON.stringify([lessonDoc().lesson, (await slideInfo() || {}).title]);
            if (after === before) { rep.end = { title: info.title, toast: ((await TP.textContent('#pToast').catch(() => '')) || '').trim() }; break; }
        }
        // 교사 📋 진행 상황
        if (await tapT('#btnPExit')) { await TP.waitForTimeout(2000); await S.shot(TP, '진행상황'); rep.teacherPop = (await TP.textContent('#runPop').catch(() => '')).replace(/\s+/g, ' ').slice(0, 1500); }
        for (let jo = 1; jo <= NG; jo++) { const g = G[jo]; rep.groups[jo] = { check: g.check, demoH: g.demoH, dev: g.dev, vc: g.vc, conn: g.connected, serialWarn: g.serialWarn, n: g.n, trials: g.trials, send: g.send, hscroll: await S.hscroll(g.pg) }; }
        rep.errors = S.log.filter(l => /pageerror/.test(l.kind));
        rep.dialogs = S.log.filter(l => /dialog/.test(l.kind)).length;
    } catch (e) { rep.crash = String(e && e.stack || e); }
    finally {
        fs.writeFileSync(path.join(DIR, 'report.json'), JSON.stringify(rep, null, 1));
        await S.close();
        console.log(JSON.stringify({ slides: rep.slides.length, crash: rep.crash, end: rep.end, resp: rep.resp, errors: (rep.errors || []).length }, null, 1));
    }
})();
