// 발포 비타민 로켓(고등) — 🎬 설명 장(js/lesson-content/vrocket.js) 분량·응답 물음·학생 화면 key 짝 (분량 기준 2026-11-27)
const test = require('node:test');
const assert = require('node:assert/strict');
const { resize } = require('./ui-settle.cjs');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');

test('발포 비타민 로켓 설명 장: 4차시 분량 · 80자 · 장마다 분 · 응답 물음 · 학생 화면 key 짝', () => {
    const { key, lesson } = require('../js/lesson-content/vrocket.js');
    assert.equal(key, 'vrocket');
    const st = lesson.stages;
    assert.deepEqual(Object.keys(st), ['purpose', 'theory', 'materials', 'procedure', 'data', 'result', 'conclusion']);
    const LS = require('../js/lesson-slides.js').LessonSlides;
    assert.deepEqual(LS.check('vrocket', lesson), []);
    const text = h => String(h || '').replace(/<svg[\s\S]*?<\/svg>/g, '').replace(/<[^>]+>/g, '').replace(/&[a-z]+;/g, ' ').length;
    const all = Object.values(st).flat();
    // 변인 통제 장(kind 'vars')은 표 글도 셈 (2026-12-09 가상 수업: 205자 표)
    const varsText = v => v ? text(v.change) + text(v.measure) + text(v.predict) + (v.keep || []).map(text).reduce((a, b) => a + b, 0) : 0;
    assert.deepEqual(all.map(s => [s.title, text(s.body) + text(s.ask) + varsText(s.vars), text(s.reveal)]).filter(x => x[1] > 80 || x[2] > 80), [], '80자 넘는 장');
    all.forEach(s => assert.ok(s.min > 0, s.title + ' 분'));
    // 차시: 1(목적·이론) 2(준비물·과정) 3(데이터·결과) 4(결론)
    [['purpose', 'theory'], ['materials', 'procedure'], ['data', 'result'], ['conclusion']].forEach((ks, i) => {
        const list = ks.flatMap(k => st[k]);
        assert.ok(list.length >= 4 && list.length <= 9, (i + 1) + '차시 장 수 ' + list.length);
        const min = list.reduce((a, s) => a + s.min, 0);
        assert.ok(min <= 32, (i + 1) + '차시 설명 ' + min + '분');
    });
    // 평가 중점: 가설 · 변인 통제 · 반복 · 판정 장이 있음
    ['my-vr-hyp', 'my-vr-keep', 'my-vr-rep', 'my-vr-verdict', 'vr-spread'].forEach(k => assert.ok(all.some(s => s.key === k), k));
    assert.equal(all.filter(s => s.kind === 'vars').length, 1);
    // 식 뒤에는 말로 한 줄
    all.forEach(s => [s.body, s.reveal].forEach(h => { if (/class="formula"/.test(h || '')) assert.match(h, /formula">[^<]*<\/p><p>💬 말로/, s.title); }));
    // 응답 물음(my-vr-…): 정답은 학생에게 가지 않음
    const resp = all.filter(s => s.resp);
    assert.ok(resp.length >= 3);
    resp.forEach(s => { assert.match(s.key, /^my-vr-/); const q = LS.respQ(s); assert.ok(q && !('answer' in q), s.title); assert.equal(s.mode, 'phone'); });
    // 같은 것을 두 번 묻지 않기: 예상은 변인 카드에서만
    assert.equal(all.filter(s => /예상|예측/.test(s.ask || '')).length, 0);
    // 학생 화면 답 가리기 key 는 같은 단계에 짝이 있음
    const page = fs.readFileSync(path.join(ROOT, 'projects', 'vitamin-rocket.html'), 'utf8');
    const want = { 'vr-purpose': 'purpose', 'vr-gas': 'theory', 'vr-rate': 'theory', 'vr-pressure': 'theory', 'vr-height': 'theory', 'vr-spread': 'theory' };
    for (const [k, stage] of Object.entries(want)) {
        assert.ok(st[stage].some(s => s.key === k), k + ' 장은 ' + stage);
        assert.match(page, new RegExp('data-lesson-answer="' + k + '"'));
    }
});

// 그림 속 보기 숫자 · 평가 기준은 학생 화면이 쓰는 계산(js/vitamin-rocket-math.js)과 같아야 함 — 그림만 고치고 계산이 달라지는 일을 막음
test('발포 비타민 로켓 설명 장: 그림 속 보기 숫자는 학생 화면의 판정과 같고, 평가 기준 이름 · 비중도 같음', () => {
    const { lesson, examples: EX, rubric } = require('../js/lesson-content/vrocket.js');
    const M = require('../js/vitamin-rocket-math.js');
    let no = 1;
    const run = (water, h) => ({ no: no++, cond: M.cleanCond({ water, tablet: 1, temp: 20, piece: 'whole', mass: 0 }), tWait: 10, tFlight: Math.sqrt(8 * h / M.G) });
    const judge = b => M.verdict(EX.base.map(t => run(5, t)).concat(b.map(t => run(15, t))), { change: 'water', val1: '5', val2: '15', predict: 'higher' });
    // '↕ 조금 다르면 지지일까?': 최고 높이 ① 평균 2.4 m, ② 평균 2.6 m → 차이 0.2 < 오차 0.6 → 판단 보류
    const close = judge(EX.close);
    assert.deepEqual([close.a.stat.mean, close.b.stat.mean, Math.abs(close.diff), close.jitter, close.state, close.verdict], [2.4, 2.6, 0.2, 0.6, 'unclear', 'hold']);
    const all = Object.values(lesson.stages).flat();
    assert.match(all.find(s => s.key === 'vr-spread').body, /① 평균 2\.4 m, ② 평균 2\.6 m/);
    // '📊 차이와 오차 견주기': 차이 1.1 > 오차 0.6 → 예상한 방향이면 지지
    const clear = judge(EX.clear);
    assert.deepEqual([clear.b.stat.mean, Math.abs(clear.diff), clear.jitter, clear.state, clear.verdict], [3.5, 1.1, 0.6, 'clear', 'support']);
    // '🔄 결과가 가설과 반대라면?': 차이 1.0 > 오차 0.6, 방향이 반대 → 기각
    const opp = judge(EX.opposite);
    assert.deepEqual([opp.b.stat.mean, opp.diff, opp.jitter, opp.state, opp.verdict], [1.4, -1, 0.6, 'clear', 'reject']);
    // 📏 h = g t² / 8: 강사용 글의 보기(1.4 s → 약 2.4 m)
    assert.equal(M.round(M.height(1.4), 1), 2.4);
    // 📋 평가 기준 그림: 이름 · 비중 · 🤖(자료로 미리 점검) 표시
    assert.deepEqual(rubric.map(r => [r[0], r[1], !!r[2]]), M.RUBRIC.criteria.map(c => [c.name, c.weight, !!c.auto]));
    assert.equal(rubric.reduce((a, r) => a + r[1], 0), 100);
});

// 🎬 발표 보기(교사 화면)에서 26장을 풀이까지 모두 그려 4K 배율 100·150·200% 에서 넘치지 않고 글자가 너무 작아지지 않는지
let chromium = null; try { ({ chromium } = require('playwright')); } catch (e) { /* 없으면 건너뜀 */ }
test('발포 비타민 로켓 설명 장: 4K(3840×2160 배율 100·150·200%) 넘침 없음 · 글자 줄임 없음에 가까움', { skip: !chromium && 'playwright 없음', timeout: 180000 }, async () => {
    const http = require('node:http');
    const { loadLabStore, labServer, configJs } = require('./fake-lab-store.cjs');
    const REPO = path.join(__dirname, '..');
    const QR = 'window.qrcode=function(){return{addData(){},make(){},createSvgTag(){return "<svg viewBox=\\"0 0 10 10\\"></svg>"}}};';
    const app = loadLabStore(), api = labServer(app);
    const stat = http.createServer((req, res) => {
        const p = path.join(REPO, decodeURIComponent(new URL(req.url, 'http://x').pathname));
        fs.readFile(p, (e, d) => { if (e) { res.writeHead(404); return res.end(); }
            res.writeHead(200, { 'Content-Type': ({ '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml' }[path.extname(p)] || 'text/plain') + '; charset=utf-8' }); res.end(d); });
    });
    await new Promise(r => api.listen(0, r)); await new Promise(r => stat.listen(0, r));
    const API = 'http://127.0.0.1:' + api.address().port + '/exec', ROOT = 'http://127.0.0.1:' + stat.address().port + '/';
    const browser = await chromium.launch();
    try {
        const q = await app.post({ action: 'createClass', ban: 2, nStudents: 4, groupSize: 2, exp: 'vrocket', stage: 1 });
        const c = await browser.newContext({ viewport: { width: 3840, height: 2160 } });
        await c.route('**/js/pendulum-config.js', r => r.fulfill({ contentType: 'text/javascript', body: configJs(API, { pollSeconds: 3 }) }));
        await c.route(/cdn\.jsdelivr|cdnjs/, r => r.fulfill({ contentType: 'text/javascript', body: /qrcode/.test(r.request().url()) ? QR : '' }));
        await c.route(/gstatic/, r => r.abort());
        await c.addInitScript(() => localStorage.setItem('lab-store:fake-user', JSON.stringify({ uid: 'teacher-1', google: true, teacher: true })));
        const T = await c.newPage(), errors = [];
        T.on('pageerror', e => errors.push(e.message));
        await T.goto(ROOT + 'projects/class-teacher.html#class=' + q.space + '&view=present');
        await T.waitForFunction(() => document.querySelector('#presentPane.ls-on .ls-slide'), null, { timeout: 20000 });
        assert.match(await T.textContent('#pSlides .ls-title'), /더 높이 올라갈까/, '1 목적 첫 장 = 먼저 보기 물음');
        assert.equal(await T.locator('#pSlides .ls-reveal').count(), 0, '풀이는 아직 없음');
        assert.equal(await T.locator('#pSlides svg').count() >= 1, true, '필름통 그림');
        for (const [w, h] of [[3840, 2160], [2560, 1440], [1920, 1080]]) {
            await resize(T, w, h);
            const r = await T.evaluate(() => {
                const d = LessonContent.get('vrocket'), box = document.getElementById('pSlides'), bad = [];
                let n = 0, min = 1;
                Object.keys(d.stages).forEach(k => d.stages[k].forEach((sl, i) => [false, true].forEach(rev => {
                    if (rev && !sl.reveal) return;
                    n++;
                    box.innerHTML = LessonSlides.render(sl, rev, { i, n: d.stages[k].length, stageName: k });
                    const s = LessonSlides.fit(box), el = box.querySelector('.ls-slide');
                    min = Math.min(min, s);
                    if (el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1) bad.push(k + (i + 1) + (rev ? '풀이' : '') + ' 넘침');
                    if (s < 0.85) bad.push(k + (i + 1) + (rev ? '풀이' : '') + ' 글자 ' + s + '배로 줄어듦');
                })));
                return { n, min, bad };
            });
            assert.equal(r.n, 26 + 18, '26장 + 풀이 18장');
            assert.deepEqual(r.bad, [], w + '×' + h + ' (가장 작은 배율 ' + r.min + ')');
        }
        assert.deepEqual(errors, []);
    } finally {
        await browser.close(); api.close(); stat.close();
    }
});
