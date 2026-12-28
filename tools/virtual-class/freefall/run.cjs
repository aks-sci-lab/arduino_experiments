// 자유낙하 가상 수업 — 교사(4K 전자칠판, 손가락) + 조 태블릿·노트북(+폰)을 시나리오(docs/virtual-class/scenario/freefall.md)대로 끝까지.
//   node tools/virtual-class/freefall/run.cjs /tmp/vc-freefall
// 결과: <폴더>/report.json (지표), <폴더>/shots/*.png, <폴더>/student-view/*.txt (학생 역할에게 줄 '보이는 글')
// 제품 코드는 고치지 않는다. 열평형 도구(../thermal/lib.cjs)의 가짜 저장소·파일 서버·기기 흉내를 그대로 씀.
// 카메라는 가짜(캔버스 captureStream): 흰 벽·자·떨어지는 어두운 공. 조마다 fps·공의 가속도(px/s²)를 짜 넣음.
'use strict';
const fs = require('node:fs'), path = require('node:path');
const VC = require('../thermal/lib.cjs');
const DIR = path.resolve(process.argv[2] || '/tmp/vc-freefall');
fs.mkdirSync(path.join(DIR, 'student-view'), { recursive: true });

// ── 짠 조건 (시나리오 3장) — 참 축척 10 mm/px, 980 px/s² = 9.8 m/s² ──
//  mmpx: 그 조가 넣는 mm/px (2조 = 자를 카메라 가까이 → 9.0, 3조 = 기준 길이를 안 잼 → 1 그대로)
//  runs: 바꾼 것 ① ② 마다 공 가속도(px/s²). 1조 탁구공(②)은 공기 저항으로 조금 작게
const PLAN = {
    1: { dev: 'tab', lv: '상', mmpx: 10, fps: 60, k: 10, vary: '공의 무게', v: ['골프공', '탁구공'], runs: [[981, 974], [948, 952]] },
    2: { dev: 'tab', lv: '중', mmpx: 9.0, fps: 60, k: 10, vary: '공의 무게', v: ['고무공', '골프공'], runs: [[978], [983]] },
    3: { dev: 'tab', lv: '하', mmpx: null, fps: 60, k: 9, vary: '떨어뜨리는 높이', v: ['1 m', '1.5 m'], runs: [[979], [982]] },
    4: { dev: 'tab', lv: '중', mmpx: 10, fps: 30, k: 6, vary: '떨어뜨리는 높이', v: ['1 m', '1.5 m'], runs: [[976], [985]] },
    5: { dev: 'lap', lv: '중', mmpx: 10, fps: 60, k: 10, vary: '떨어뜨리는 높이', v: ['1 m', '1.5 m'], runs: [[980, 977], [984]] },
    6: { dev: 'lap', lv: '상', mmpx: 10, fps: 60, k: 10, vary: '공의 무게', v: ['고무공', '골프공'], runs: [[979, 983], [981, 976]] }
};
const NG = 6, LOW = [3];
// 응답 물음 (조 → 고를 칸). 1차시 먼저 보기: 3조 = '늘 똑같다', 4조 = '짧아진다'
const ANS = {
    'my-ff-look': [1, 1, 0, 2, 1, 1],
    'my-ff-ruler': [1, 0, 2, 1, 0, 1],
    'my-ff-graph': [1, 1, 2, 1, 1, 1],
    'my-ff-cause': [3, 0, 2, 2, 1, 3]
};

const FAKE_CAM = o => {
    const W = 480, H = 640, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const g = cv.getContext('2d'); window.__ff = o; const t0 = performance.now();
    (function draw() {
        const a = (window.__ff && window.__ff.gpx) || 980, tau = ((performance.now() - t0) / 1000) % 0.8;
        g.fillStyle = '#fff'; g.fillRect(0, 0, W, H);
        g.fillStyle = '#c8a000'; g.fillRect(20, 40, 8, 500);
        g.fillStyle = '#111'; g.beginPath(); g.arc(240, 40 + 0.5 * a * tau * tau, 9, 0, Math.PI * 2); g.fill();
        requestAnimationFrame(draw);
    })();
    navigator.mediaDevices.getUserMedia = async () => {
        const s = cv.captureStream((window.__ff && window.__ff.fps) || 60), tr = s.getVideoTracks()[0];
        const set = { width: W, height: H, frameRate: (window.__ff && window.__ff.fps) || 60, exposureMode: 'continuous', exposureTime: 160, iso: 100 };
        tr.getCapabilities = () => ({ exposureMode: ['continuous', 'manual'], exposureTime: { min: 1, max: 1250, step: 1 }, iso: { min: 50, max: 3200, step: 1 } });
        tr.getSettings = () => Object.assign({}, set);
        tr.applyConstraints = async k => { (k.advanced || []).forEach(x => Object.assign(set, x)); };
        return s;
    };
};

(async () => {
    const S = await VC.start({ dir: DIR, role: 'teacher' });
    const rep = { slides: [], resp: {}, gate: {}, groups: {}, keyPresses: 0, steps: [] };
    const tdump = (name, txt) => fs.writeFileSync(path.join(DIR, 'student-view', name + '.txt'), txt);
    const step = (who, what) => { rep.steps.push(who + ': ' + what); };
    try {
        const cls = await S.app.post({ action: 'createClass', ban: 1, nStudents: NG * 3, groupSize: 3, exp: 'freefall', stage: 1 });
        if (!cls.ok) throw new Error(cls.error);
        const url = S.ROOT + 'projects/free-fall.html?c=' + cls.classCode + '&s=' + cls.space;
        const G = {};
        for (let jo = 1; jo <= NG; jo++) {
            const p = PLAN[jo], tab = p.dev === 'tab';
            const pg = tab ? await S.phone(jo + '조', 'Galaxy Tab S4') : await S.laptop(jo + '조', jo % 2 ? 1366 : 1280);
            await pg.context().addInitScript(FAKE_CAM, { fps: p.fps, gpx: 980 });
            await pg.goto(url);
            await pg.waitForSelector('#cs-cpick:not([hidden])', { timeout: 20000 });
            await pg.selectOption('#cs-cjo', String(jo)); await pg.selectOption('#cs-cnum', '1'); await pg.click('#cs-cjoin');
            await pg.waitForSelector('.cs-chip:visible, #cs-cjoined:visible', { timeout: 15000 });
            G[jo] = { pg, tab, dev: tab ? 'Galaxy Tab S4' : (jo % 2 ? '노트북 1366' : '노트북 1280'), runs: [] };
        }
        await S.shot(G[1].pg, '입장-태블릿'); await S.shot(G[5].pg, '입장-노트북');
        tdump('01-입장-태블릿', await S.seen(G[1].pg)); tdump('01-입장-노트북', await S.seen(G[5].pg));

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
        const KEYS = ['ff-purpose', 'ff-quad', 'ff-fit'];
        const hiddenOn = pg => pg.evaluate(ks => ks.reduce((o, k) => { const e = document.querySelector('[data-lesson-answer="' + k + '"]'); o[k] = e ? e.classList.contains('cs-ans-hide') : null; return o; }, {}), KEYS);

        // ── 한 번 찍고 점 찍기 (태블릿 = 그 기기, 노트북 조 = 짝지은 폰) ──
        const centers = pg => pg.evaluate(() => frames.map(f => { const d = f.img.data, w = f.img.width; let sx = 0, sy = 0, n = 0;
            for (let i = 0; i < d.length; i += 4) if (d[i] < 60 && d[i + 1] < 60 && d[i + 2] < 60) { const p = i / 4; sx += p % w; sy += Math.floor(p / w); n++; }
            return n > 20 ? { x: sx / n, y: sy / n } : null; }));
        // 5 데이터의 작은 탭 열기 (2026-12-23 틀로 옮긴 뒤): 1 = ① 찍기, 2 = ② 점 찍기, 3 = ③ 표 · 사진(QR 로 연 폰은 ③ 사진 · 보내기). 탭이 없는 화면에서는 아무 일도 없음
        const openTab = async (pg, n) => {
            await pg.evaluate(k => { const b = document.querySelectorAll('.ff-measure > nav.subtabs button')[k - 1]; if (b && b.getAttribute('aria-selected') !== 'true') b.click(); }, n);
            await pg.waitForTimeout(150);
        };
        async function shoot(jo, gpx, label, val) {
            const g = G[jo], p = PLAN[jo], pg = g.cam;
            await pg.evaluate(a => { window.__ff.gpx = a; }, gpx);
            await pg.click('nav.steps button[data-step="data"]').catch(() => {});
            await openTab(pg, 1);
            if (await pg.isVisible('#cam-retake')) await pg.click('#cam-retake');
            if (await pg.isVisible('#cam-on')) await pg.click('#cam-on');
            await pg.waitForSelector('#cam-live:not([hidden])', { timeout: 10000 });
            await pg.waitForFunction(() => document.getElementById('cam-video').videoWidth > 0);
            if (!g.locked || !g.tab) { await pg.click('#cam-lock'); await pg.waitForTimeout(500); g.locked = true; }
            await pg.click('#cam-rec'); await pg.waitForTimeout(2200); await pg.click('#cam-rec');
            await pg.waitForFunction(() => frames.length > 0, null, { timeout: 15000 });
            if (!g.shotCam) { g.shotCam = true; await S.shot(pg, '찍은뒤'); tdump('05-찍은뒤-' + jo + '조', await S.seen(pg)); }
            // 2026-12-23 점 찍기는 화면 가득 팝업 안에서: 찍으면 저절로 열림. 좁은 화면은 ⚙️ 설정을 눌러야 mm/px 칸이 보임
            await pg.waitForSelector('.kit-layer.kit-full .pick-pop', { timeout: 10000 });
            if (p.mmpx != null) {
                if (!(await pg.isVisible('#pixel-to-mm'))) await pg.click('#btn-pick-set');
                await pg.fill('#pixel-to-mm', String(p.mmpx));
            }
            const defVal = await pg.$eval('#ff-val', s => s.value).catch(() => '');
            const cs = await centers(pg);
            let st = -1;
            for (let i = 1; i + p.k <= cs.length && st < 0; i++) {   // 놓는 순간이 아닌 곳부터 (b ≠ 0)
                let ok = true; for (let j = i; j < i + p.k; j++) if (!cs[j] || (j > i && !(cs[j].y > cs[j - 1].y + 0.5)) || cs[j].y > 560) { ok = false; break; }
                if (ok) st = i;
            }
            if (st < 0) return { fail: '한 번 떨어지는 구간 없음' };
            const size = await pg.evaluate(() => [canvas.width, canvas.height]);
            await pg.evaluate(i => displayFrame(i), st);
            await pg.click('#btn-manual-track');
            if (val && defVal !== String(val)) await pg.selectOption('#ff-val', String(val)).catch(() => {});   // 회차 값 고르기는 점 찍기를 시작하면 보임
            await pg.evaluate(i => displayFrame(i), st);
            for (let j = st; j < st + p.k; j++) {
                await pg.locator('#canvas').scrollIntoViewIfNeeded();
                const box = await pg.locator('#canvas').boundingBox();
                if (g.tab || g.phone) await pg.touchscreen.tap(box.x + cs[j].x * box.width / size[0], box.y + cs[j].y * box.height / size[1]);
                else await pg.mouse.click(box.x + cs[j].x * box.width / size[0], box.y + cs[j].y * box.height / size[1]);
                await pg.waitForTimeout(250);
            }
            await pg.click('#btn-strobo');
            await pg.click('nav.steps button[data-step="result"]'); await pg.waitForTimeout(400);
            const fit = (await pg.textContent('#fit-result').catch(() => '')).replace(/\s+/g, ' ');
            const gm = /g = 2c\s*([\d.]+)/.exec(fit), fps = await pg.evaluate(() => fps);
            const warn = await pg.$eval('#ff-warn', e => e.hidden ? '' : e.textContent).catch(() => '');
            const r = { label, val, defVal, gpx, g: gm ? +gm[1] : null, warn, fit: fit.slice(0, 200), fps: +fps.toFixed(1) };
            g.runs.push(r); return r;
        }

        // 노트북 조: 5 데이터 📱 QR → 폰
        async function pairPhone(jo) {
            const g = G[jo]; if (g.cam) return;
            if (g.tab) { g.cam = g.pg; return; }
            await g.pg.click('nav.steps button[data-step="data"]').catch(() => {});
            const a = await g.pg.waitForSelector('#phone-card a[href*="role=phone"], .cs-bar a[href*="role=phone"]', { timeout: 8000 }).catch(() => null);
            g.pairWhere = a ? 'phone-card' : 'none';
            if (!a) { await S.shot(g.pg, '폰QR없음'); tdump('05-폰QR없음-' + jo + '조', await S.seen(g.pg)); }
            const href = a ? await a.getAttribute('href') : url + '&role=phone';
            const ph = await S.phone(jo + '조-폰'); await ph.context().addInitScript(FAKE_CAM, { fps: PLAN[jo].fps, gpx: 980 });
            await ph.goto(S.local(href)); await ph.waitForTimeout(1500);
            g.cam = ph; g.phone = true;
            if (jo === 5) { await S.shot(g.pg, '노트북-데이터'); tdump('05-데이터-노트북', await S.seen(g.pg)); await S.shot(ph, '폰-데이터'); tdump('05-데이터-폰', await S.seen(ph)); }
        }

        async function measure(jo, part) {
            const p = PLAN[jo];
            await pairPhone(jo);
            const list = part === 1 ? [[p.runs[0][0], p.v[0] + ' 1', 1]] : [];
            if (part === 2) { p.runs[1].forEach((a, i) => list.push([a, p.v[1] + ' ' + (i + 1), 2])); p.runs[0].slice(1).forEach((a, i) => list.push([a, p.v[0] + ' ' + (i + 2), 1])); }
            for (const [a, lab, v] of list) { const r = await shoot(jo, a, lab, v).catch(e => ({ fail: String(e.message || e).slice(0, 120) })); if (r.fail) G[jo].runs.push({ label: lab, fail: r.fail }); }
        }
        // 보내기: 태블릿은 5 데이터 '👥 조 공유' 접힘 안 📤, 노트북 조는 폰 띠의 '📤 고른 회차 보내기'
        async function send(jo) {
            const g = G[jo], pg = g.cam;
            if (g.phone) {
                await pg.click('nav.steps button[data-step="data"]').catch(() => {});
                await openTab(pg, 3);
                const b = await pg.$('#cs-rsend'); if (!b) return (g.send = 'rsend 없음');
                await pg.evaluate(() => document.querySelectorAll('.cs-run input[type=checkbox]').forEach(c => { if (!c.checked) c.click(); }));
                await b.click(); await pg.waitForTimeout(2500); g.send = (await pg.textContent('#cs-pmsg').catch(() => '')).trim();
            } else {
                await pg.click('nav.steps button[data-step="result"]');
                await pg.waitForFunction(() => /선생님께 보냄/.test((document.getElementById('ff-sent') || {}).textContent || ''), null, { timeout: 10000 }).catch(() => {});
                g.autoSent = (await pg.textContent('#ff-sent').catch(() => '')).trim();
                g.pair = (await pg.textContent('#group-pair').catch(() => '')).replace(/\s+/g, ' ').trim();
                const vis = await pg.isVisible('#cs-send');
                g.sendVisibleOnResult = vis;
                await pg.click('nav.steps button[data-step="data"]');
                await openTab(pg, 3);
                g.sendVisibleOnData = await pg.isVisible('#cs-send');
                await pg.evaluate(() => { const d = document.getElementById('cs-share'); if (d) d.open = true; });
                await pg.click('#cs-send'); await pg.waitForTimeout(2500);
                g.send = (await pg.textContent('#cs-share').catch(() => '')).replace(/\s+/g, ' ').match(/(보냄[^.。]*|실패[^.。]*)/)?.[0] || '?';
            }
        }

        // ── 교사가 수업을 끝까지 ──
        for (let w = 0; w < 30 && !(lessonDoc().lesson || {}).key; w++) await TP.waitForTimeout(300);
        await TP.waitForTimeout(3000);
        for (const jo of [1, 5]) rep.gate[jo + '조-첫장'] = await hiddenOn(G[jo].pg);
        const seen = new Set(); let guard = 0, lastTitle = '';
        while (guard++ < 60) {
            const info = await slideInfo(); if (!info) break;
            const d = lessonDoc(), L = d.lesson || {}, key = L.key || '';
            if (info.title !== lastTitle) {
                lastTitle = info.title;
                const row = Object.assign({ key, stage: L.stage, mode: L.mode || '' }, info); rep.slides.push(row);
                await S.shot(TP, 'slide-' + String(rep.slides.length).padStart(2, '0'));
                if (/^my-ff-/.test(key)) {
                    await TP.waitForTimeout(300);
                    let cards = 0;
                    for (let jo = 1; jo <= NG; jo++) {
                        const pg = G[jo].pg;
                        const ok = await pg.waitForSelector('.cs-resp:not([hidden]) .cs-resp-q', { timeout: 12000 }).then(() => true).catch(() => false);
                        if (!ok) continue; cards++;
                        if (jo === 1 || jo === 5) { await S.shot(pg, 'resp-' + key); tdump('03-응답-' + key + '-' + G[jo].dev, await S.seen(pg)); }
                        if (ANS[key]) await pg.click('.cs-resp-choices button[data-ch="' + ANS[key][jo - 1] + '"]');
                        else { const r = (G[jo].runs.find(x => x.g) || {}).g; await pg.fill('.cs-resp textarea', r ? String(r) : '모르겠음'); await pg.click('.cs-resp [data-send]'); }
                    }
                    await TP.waitForTimeout(4500);
                    const cnt = await TP.$$eval('#pSlides .ls-cnt', es => es.map(e => +e.textContent || 0)).catch(() => []);
                    const txt = await TP.$$eval('#pSlides .ls-texts li', es => es.map(e => e.textContent)).catch(() => []);
                    rep.resp[key] = { cards, of: NG, counted: cnt.length ? cnt.reduce((a, b) => a + b, 0) : txt.length, texts: txt };
                    await S.shot(TP, 'resp-' + key + '-모음');
                }
                const sk = L.stage || '';
                if (sk === 'procedure' && !seen.has('vc')) {
                    seen.add('vc');
                    for (let jo = 1; jo <= NG; jo++) {
                        const pg = G[jo].pg, p = PLAN[jo];
                        await pg.click('nav.steps button[data-step="procedure"]').catch(() => {});
                        const vc = pg.locator('.rai-inline.rai-vc:not([hidden])').first();
                        if (!(await vc.isVisible().catch(() => false))) { G[jo].vc = 'none'; continue; }
                        await vc.locator('input[data-vc="change"]').nth(p.vary === '공의 무게' ? 0 : 1).check().catch(() => {});
                        await vc.locator('input[data-vc="val1"]').fill(p.v[0]).catch(() => {});
                        await vc.locator('input[data-vc="val2"]').fill(p.v[1]).catch(() => {});
                        await vc.locator('input[data-vc="predict"]').nth(jo === 2 || jo === 4 ? 0 : jo === 3 ? 3 : 2).check().catch(() => {});
                        G[jo].vc = 'ok';
                        if (jo === 1) { await S.shot(pg, '변인카드'); tdump('04-변인카드-태블릿', await S.seen(pg)); }
                    }
                }
            }
            const sk2 = (lessonDoc().lesson || {}).stage;
            if (sk2 === 'data' && !seen.has('m1')) { seen.add('m1'); for (let jo = 1; jo <= NG; jo++) await measure(jo, 1); }
            if (sk2 === 'result' && !seen.has('m2')) {
                seen.add('m2');
                for (let jo = 1; jo <= NG; jo++) { await measure(jo, 2); await send(jo); }
                for (const jo of [1, 2, 3]) { const pg = G[jo].pg; await pg.click('nav.steps button[data-step="result"]').catch(() => {}); await S.shot(pg, '결과-' + jo + '조'); tdump('06-결과-' + jo + '조', await S.seen(pg)); }
                await G[5].pg.click('nav.steps button[data-step="result"]').catch(() => {}); await G[5].pg.waitForTimeout(2500); await S.shot(G[5].pg, '결과-5조-노트북'); tdump('06-결과-5조-노트북', await S.seen(G[5].pg));
            }
            if (sk2 === 'conclusion' && !seen.has('end')) {
                seen.add('end');
                for (const jo of [1, 5]) rep.gate[jo + '조-결론때'] = await hiddenOn(G[jo].pg);
                await G[1].pg.click('nav.steps button[data-step="conclusion"]').catch(() => {}); await S.shot(G[1].pg, '결론'); tdump('07-결론-태블릿', await S.seen(G[1].pg));
            }
            const before = JSON.stringify([lessonDoc().lesson, info.title]);
            await swipe(-260); await TP.waitForTimeout(900);
            if (await tapT('#pOpenPop .kit-btn.primary')) await TP.waitForTimeout(1200);
            const after = JSON.stringify([lessonDoc().lesson, (await slideInfo() || {}).title]);
            if (after === before) { rep.end = { title: info.title, toast: ((await TP.textContent('#pToast').catch(() => '')) || '').trim() }; break; }
        }
        const content = require('../../../js/lesson-content/freefall.js').lesson, mins = {}, chasiOf = { purpose: 1, theory: 1, materials: 2, procedure: 2, data: 3, result: 3, conclusion: 4 };
        Object.keys(content.stages).forEach(k => content.stages[k].forEach(s => { mins[s.title] = [s.min, chasiOf[k]]; }));
        rep.slides.forEach(s => { const m = mins[s.title] || [0, 0]; s.min = m[0]; s.chasi = m[1]; });
        rep.chasiMin = [1, 2, 3, 4].map(c => rep.slides.filter(s => s.chasi === c).reduce((a, s) => a + s.min, 0));
        // 교사: 📋 진행 상황 · 🧩 모아 보기
        if (await tapT('#btnPExit')) {
            await TP.waitForTimeout(2000); await S.shot(TP, '진행상황');
            rep.teacherRun = (await TP.textContent('#runPop').catch(() => '')).replace(/\s+/g, ' ').slice(0, 1500);
            const tabs = await TP.$$('#rpTabs button'); rep.teacherTabs = [];
            for (const b of tabs) { const t = (await b.textContent()).trim(); rep.teacherTabs.push(t); }
            for (const b of tabs) if (/제출/.test(await b.textContent())) { await b.click(); await TP.waitForTimeout(1500); rep.teacherSubmit = (await TP.textContent('#runPop').catch(() => '')).replace(/\s+/g, ' ').slice(0, 2000); await S.shot(TP, '진행상황-제출'); }
        }
        for (let jo = 1; jo <= NG; jo++) { const g = G[jo]; rep.groups[jo] = { dev: g.dev, plan: PLAN[jo], vc: g.vc, runs: g.runs, send: g.send, autoSent: g.autoSent, pair: g.pair, sendVisibleOnResult: g.sendVisibleOnResult, sendVisibleOnData: g.sendVisibleOnData, pair: g.pairWhere, hscroll: await S.hscroll(g.pg) }; }
        rep.errors = S.log.filter(l => /pageerror/.test(l.kind));
        rep.dialogs = S.log.filter(l => /dialog/.test(l.kind));
    } catch (e) { rep.crash = String(e && e.stack || e); }
    finally {
        fs.writeFileSync(path.join(DIR, 'report.json'), JSON.stringify(rep, null, 1));
        await S.close();
        console.log(JSON.stringify({ slides: rep.slides.length, crash: rep.crash, end: rep.end, resp: Object.fromEntries(Object.entries(rep.resp).map(([k, v]) => [k, [v.cards, v.counted]])), chasiMin: rep.chasiMin, errors: (rep.errors || []).length }, null, 1));
    }
})();
