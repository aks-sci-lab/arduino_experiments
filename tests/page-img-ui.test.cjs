// 🖼 실험 페이지 그림 바꾸기 (2026-12-15 편집 3차): 선생님이 ?pedit=1 에서 그림(SVG·img)을 눌러 다른 그림으로 바꾸고 💾 저장 →
// 그 선생님 수업(?c=)으로 연 학생 화면에만 바꾼 그림. 다른 선생님 수업·수업 없이 연 화면은 그대로. 안 쓰는 그림은 저장 때 지워짐. SHOTS=폴더 면 화면을 찍음
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), http = require('node:http'), zlib = require('node:zlib');
const { loadLabStore, labServer, configJs } = require('./fake-lab-store.cjs');
let chromium = null; try { ({ chromium } = require('playwright')); } catch (e) { /* 없으면 건너뜀 */ }
const REPO = path.join(__dirname, '..');
const SHOTS = process.env.SHOTS || '';

// 시험용 PNG (가로 줄무늬 그림, 크기 w×h)
function png(w, h) {
    const crcT = []; for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; crcT[n] = c >>> 0; }
    const crc = b => { let c = 0xffffffff; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
    const chunk = (t, d) => { const len = Buffer.alloc(4); len.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([len, td, c]); };
    const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
    const raw = Buffer.alloc((w * 3 + 1) * h);
    for (let y = 0; y < h; y++) { raw[y * (w * 3 + 1)] = 0; for (let x = 0; x < w; x++) { const o = y * (w * 3 + 1) + 1 + x * 3; raw[o] = y < h / 2 ? 230 : 20; raw[o + 1] = 120; raw[o + 2] = x < w / 2 ? 40 : 220; } }
    return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

test('그림 바꾸기 → 저장 → 내 수업 학생 화면에만', { skip: !chromium && 'playwright 없음', timeout: 240000 }, async () => {
    const app = loadLabStore(), api = labServer(app);
    const stat = http.createServer((req, res) => {
        const p = path.join(REPO, decodeURIComponent(new URL(req.url, 'http://x').pathname));
        fs.readFile(p, (e, d) => { if (e) { res.writeHead(404); return res.end(); }
            res.writeHead(200, { 'Content-Type': ({ '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml' }[path.extname(p)] || 'text/plain') + '; charset=utf-8' }); res.end(d); });
    });
    await new Promise(r => api.listen(0, r)); await new Promise(r => stat.listen(0, r));
    const API = 'http://127.0.0.1:' + api.address().port + '/exec', ROOT = 'http://127.0.0.1:' + stat.address().port + '/';
    const browser = await chromium.launch(), errors = [];
    const ctx = async (opt, user, name) => {
        const c = await browser.newContext(opt);
        await c.route('**/js/pendulum-config.js', r => r.fulfill({ contentType: 'text/javascript', body: configJs(API) }));
        await c.route(/cdn\.jsdelivr|cdnjs/, r => r.fulfill({ contentType: 'text/javascript', body: '' }));
        await c.route(/gstatic|accounts\.google/, r => r.abort());
        if (user) await c.addInitScript(u => { localStorage.setItem('lab-store:fake-user', JSON.stringify(u)); }, user);
        const pg = await c.newPage();
        pg.on('pageerror', e => errors.push(name + ': ' + e.message)); pg.on('dialog', d => d.accept());
        return pg;
    };
    const shot = async (pg, f) => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await pg.screenshot({ path: path.join(SHOTS, f) }); } };
    const T1 = { uid: 'teacher-1', google: true, teacher: true };
    const FIG = 'section[data-step="purpose"] .qd-fig';
    const imgDocs = () => [...app.db.docs.keys()].filter(k => k.startsWith('pageEdits/teacher-1/imgs/'));
    try {
        const T = await ctx({ viewport: { width: 1366, height: 900 }, deviceScaleFactor: SHOTS ? 2 : 1 }, T1, 'T');
        await T.goto(ROOT + 'projects/quantum-dot.html?pedit=1');
        await T.waitForFunction(() => /고친 것이 없어요/.test(document.getElementById('peMsg').textContent));
        // 그림 안 선을 눌러도 그 그림 전체 → 그림 팝업
        await T.click(FIG + ' svg', { position: { x: 30, y: 30 } });
        await T.waitForSelector('.pe-pop[open]');
        assert.equal(await T.textContent('#pePopTitle'), '🖼 이 그림 바꾸기');
        assert.match(await T.textContent('#peWas'), /시료 세 병/);
        assert.equal(await T.isVisible('#peText'), false, '그림에는 글 칸 없음');
        assert.equal(await T.isVisible('#peImgRow'), true);
        assert.ok((await T.$eval('.pe-file', e => e.getBoundingClientRect().height)) >= 43.5, '그림 고르기 단추 44px');
        await shot(T, '1-그림-팝업.png');
        // SVG 파일은 받지 않음
        await T.setInputFiles('#peImgIn', { name: 'x.svg', mimeType: 'image/svg+xml', buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>') });
        await T.waitForFunction(() => /PNG·JPEG·WebP 그림만/.test(document.getElementById('peImgMsg').textContent));
        // 큰 사진 → 줄여 올림
        await T.setInputFiles('#peImgIn', { name: '사진.png', mimeType: 'image/png', buffer: png(2400, 1200) });
        await T.waitForSelector('.pe-pop[open]', { state: 'detached' }).catch(() => {});
        await T.waitForSelector(FIG + ' img.pe-swap');
        const sw = await T.$eval(FIG + ' img.pe-swap', e => ({ src: e.src.slice(0, 22), w: e.naturalWidth, alt: e.alt, shown: e.getBoundingClientRect().width > 100 }));
        assert.match(sw.src, /^data:image\/(webp|jpeg)/);
        assert.equal(sw.w, 1280, '긴 변 1280px 로 줄임');
        assert.match(sw.alt, /시료 세 병/, '설명은 원래 그림 것');
        assert.ok(sw.shown);
        assert.equal(await T.$eval(FIG + ' svg', e => getComputedStyle(e).display), 'none', '원래 그림은 감춤');
        assert.match(await T.textContent('#peCount'), /고친 곳 1 · ● 저장 안 함/);
        assert.equal(imgDocs().length, 1, '고르자마자 내 계정에 올림');
        // 바꾼 그림을 눌러도 같은 곳 → 다시 바꾸기 (예전 그림은 저장 때 지워짐)
        await T.click(FIG + ' img.pe-swap');
        await T.waitForSelector('.pe-pop[open]');
        await T.setInputFiles('#peImgIn', { name: '두번째.png', mimeType: 'image/png', buffer: png(300, 200) });
        await T.waitForFunction(() => { const i = document.querySelector('.qd-fig img.pe-swap'); return i && i.naturalWidth === 300; });
        assert.equal(await T.$$eval(FIG + ' img.pe-swap', l => l.length), 1);
        assert.match(await T.textContent('#peCount'), /고친 곳 1 ·/);
        // ↶ 되돌리기 → 첫 그림
        await T.click('#peUndo');
        await T.waitForFunction(() => document.querySelector('.qd-fig img.pe-swap').naturalWidth === 1280);
        await T.click('#peSave');
        await T.waitForFunction(() => /저장했어요/.test(document.getElementById('peMsg').textContent));
        await shot(T, '2-바꾼-그림.png');
        const doc = app.db.docs.get('pageEdits/teacher-1/pages/quantum-dot');
        assert.equal(doc.ops.length, 1); assert.match(doc.ops[0].img, /^p[a-z0-9]{15}$/);
        assert.equal(doc.ops[0].tag, 'svg'); assert.equal(doc.ops[0].of, 'svg 0 0 360 170');
        assert.deepEqual(imgDocs(), ['pageEdits/teacher-1/imgs/' + doc.ops[0].img], '안 쓰는 두 번째 그림은 지움');
        // 다시 열어도 바꾼 그림
        await T.reload();
        await T.waitForSelector(FIG + ' img.pe-swap');
        // 375px: 가로 스크롤 없음
        await T.setViewportSize({ width: 375, height: 780 });
        assert.equal(await T.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0, '375 가로 스크롤');

        // ---- 학생: 내 수업 / 다른 선생님 수업 / 수업 없이 ----
        const mine = await app.post({ action: 'createClass', exp: 'qdot', ban: 2, nStudents: 4, groupSize: 2 });
        const other = await app.post({ action: 'createClass', exp: 'qdot', ban: 3, nStudents: 4, groupSize: 2 }, { uid: 'teacher-2', google: true });
        assert.ok(mine.ok && other.ok, JSON.stringify(mine));
        const S = await ctx({ viewport: { width: 1280, height: 800 } }, null, 'S');
        await S.goto(ROOT + 'projects/quantum-dot.html?c=' + mine.classCode + '&s=' + mine.space);
        await S.waitForFunction(() => document.documentElement.classList.contains('pe-applied'));
        await S.selectOption('#cs-cjo', '1'); await S.click('#cs-cjoin');   // 조·번호를 고른 뒤에 본문이 보임 (2026-12-24)
        await S.waitForSelector(FIG + ' img.pe-swap');
        assert.equal(await S.$eval(FIG + ' img.pe-swap', e => e.naturalWidth), 1280);
        assert.equal(await S.$eval(FIG + ' svg', e => getComputedStyle(e).display), 'none');
        await shot(S, '3-학생-화면.png');
        const S2 = await ctx({ viewport: { width: 1280, height: 800 } }, null, 'S2');
        await S2.goto(ROOT + 'projects/quantum-dot.html?c=' + other.classCode + '&s=' + other.space);
        await S2.waitForTimeout(1500);
        assert.equal(await S2.$$eval('img.pe-swap', l => l.length), 0, '다른 선생님 수업은 그대로');

        // ---- 모두 원래대로 → 저장하면 그림도 지워짐 ----
        await T.setViewportSize({ width: 1366, height: 900 });
        await T.click('#peReset');
        assert.equal(await T.$$eval('img.pe-swap', l => l.length), 0);
        assert.notEqual(await T.$eval(FIG + ' svg', e => getComputedStyle(e).display), 'none');
        await T.click('#peSave');
        await T.waitForFunction(() => /저장했어요/.test(document.getElementById('peMsg').textContent));
        assert.deepEqual(imgDocs(), []);
        assert.deepEqual(errors, []);
    } finally { await browser.close(); api.close(); stat.close(); }
});

test('그림 목록 저장소: 모양 검사·사이트 전체 목록에는 그림 없음', async () => {
    const app = loadLabStore();
    const T = { uid: 'teacher-1', google: true, teacher: true };
    const bad = await app.post({ action: 'pageImgSave', page: 'quantum-dot', data: 'data:image/svg+xml;base64,PHN2Zy8+' }, T);
    assert.equal(bad.ok, false);
    const anon = await app.post({ action: 'pageImgSave', page: 'quantum-dot', data: 'data:image/png;base64,AAAA' }, { uid: 's1' });
    assert.equal(anon.ok, false, '로그인한 선생님만');
    const r = await app.post({ action: 'pageImgSave', page: 'quantum-dot', data: 'data:image/png;base64,AAAA' }, T);
    assert.ok(r.ok && /^p[a-z0-9]{15}$/.test(r.id));
    const op = { tag: 'svg', near: '', of: 'svg 0 0 360 170', n: 0, img: r.id };
    assert.equal((await app.post({ action: 'pageEditSave', page: 'quantum-dot', ops: [op, { tag: 'svg', near: '', of: 'svg 1', img: 'nope' }] }, T)).ops, 1, '그림 번호 모양');
    const got = await app.post({ action: 'pageEditGet', page: 'quantum-dot' }, T);
    assert.equal(got.imgs[r.id], 'data:image/png;base64,AAAA');
    await app.post({ action: 'siteEditSave', words: [], pages: { 'quantum-dot': [op] } }, T);
    assert.deepEqual((await app.post({ action: 'siteEditGet' })).pages, {}, '사이트 전체에는 그림을 넣지 않음 (누구나 읽는 문서)');
});
