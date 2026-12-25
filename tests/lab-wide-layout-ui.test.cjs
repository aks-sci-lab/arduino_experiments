// 화면 비율에 맞춘 배치 (2026-12-09 사용자 '화면은 비율에 맞춰서 표시하게해'):
// 가로로 넓은 화면(노트북·태블릿 가로)은 머리 한 줄(.lab-head)·두 칸(.lab-split: 입력 왼쪽 | 그래프 오른쪽),
// 세로·좁은 화면(태블릿 세로·폰)은 예전처럼 한 칸. css/lab-base.css · js/lab-ui.js tidyHead
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
let chromium = null; try { ({ chromium } = require('playwright')); } catch (e) { /* 없으면 건너뜀 */ }

const ROOT = path.join(__dirname, '..');
const ORIGIN = 'https://lab.test';
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml' };

async function open(browser, url, viewport, touch) {
    const ctx = await browser.newContext({ viewport, hasTouch: !!touch });
    await ctx.route('**/*', route => {
        const u = new URL(route.request().url());
        if (u.origin !== ORIGIN) return route.fulfill({ contentType: 'application/javascript', body: '' });
        const file = path.join(ROOT, decodeURIComponent(u.pathname));
        if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return route.fulfill({ status: 404, body: '' });
        return route.fulfill({ contentType: TYPES[path.extname(file)] || 'application/octet-stream', body: fs.readFileSync(file) });
    });
    await ctx.addInitScript(() => { try { localStorage.setItem('lab-flow', 'report'); } catch (e) { /* 무시 */ } });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(ORIGIN + url);
    await page.waitForTimeout(400);
    return { ctx, page, errors };
}
const box = (page, sel) => page.evaluate(s => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.left, y: r.top + scrollY, w: r.width, h: r.height }; }, sel);

test('플랑크 5. 데이터: 노트북 가로는 입력 왼쪽 · 그래프 오른쪽(첫 화면 안), 태블릿 세로·폰은 한 칸', { skip: !chromium }, async () => {
    const browser = await chromium.launch();
    try {
        // 💻 1366×768: 머리 한 줄, 폭 넓힘, 그래프가 첫 화면 안
        let { ctx, page, errors } = await open(browser, '/projects/planck-led.html?device=laptop#step-5', { width: 1366, height: 768 });
        assert.ok(await page.$('.lab-head > h1'), '제목이 머리 묶음 안');
        assert.ok(await page.$('.lab-head > .flow-pick'), '진행 방법 고르기가 머리 한 줄에');
        const head = await box(page, '.lab-head');
        assert.ok(head.h < 80, '머리가 한 줄: ' + head.h);
        const main = await box(page, '.step-panel[data-step="data"] .lab-main'), side = await box(page, '.step-panel[data-step="data"] .lab-side');
        assert.ok(side.x > main.x + main.w - 1, '그래프 칸이 입력 칸 오른쪽');
        assert.ok(main.w + side.w > 1100, '폭을 넓게 씀: ' + (main.w + side.w));
        const chart = await box(page, '#chart-iv');
        assert.ok(chart.y < 768, 'I–V 그래프가 첫 화면 안에서 시작: ' + chart.y);
        assert.deepEqual(errors, []);
        await ctx.close();

        // 📟 태블릿 가로 1024×768 도 두 칸
        ({ ctx, page } = await open(browser, '/projects/planck-led.html?device=tablet#step-5', { width: 1024, height: 768 }, true));
        let m = await box(page, '.step-panel[data-step="data"] .lab-main'), s = await box(page, '.step-panel[data-step="data"] .lab-side');
        assert.ok(s.x > m.x + 100, '태블릿 가로도 두 칸');
        await ctx.close();

        // 📟 태블릿 세로 820×1180: 한 칸(그래프는 입력 아래)
        ({ ctx, page } = await open(browser, '/projects/planck-led.html?device=tablet#step-5', { width: 820, height: 1180 }, true));
        m = await box(page, '.step-panel[data-step="data"] .lab-main'); s = await box(page, '.step-panel[data-step="data"] .lab-side');
        assert.ok(s.y >= m.y + m.h - 1 && Math.abs(s.x - m.x) < 2, '세로 화면은 한 칸');
        assert.ok((await box(page, '.wrap')).w <= 860, '세로 화면 폭은 예전 그대로');
        await ctx.close();

        // 📱 폰 390: 가로 스크롤 없음
        ({ ctx, page } = await open(browser, '/projects/planck-led.html?device=phone#step-5', { width: 390, height: 844 }, true));
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), '폰 가로 스크롤 없음');
        await ctx.close();
    } finally { await browser.close(); }
});

test('말루스·양자점·자유낙하: 가로 태블릿 두 칸, 양자점 6. 결과는 그래프 둘 나란히', { skip: !chromium }, async () => {
    const browser = await chromium.launch();
    try {
        for (const [url, sel] of [['/projects/malus-law.html?device=tablet#step-5', 'data'], ['/projects/quantum-dot.html?device=laptop#step-6', 'result']]) {
            const { ctx, page, errors } = await open(browser, url, { width: 1180, height: 820 }, /tablet/.test(url));
            const r = await page.evaluate(s => {
                const sp = document.querySelector('.step-panel[data-step="' + s + '"] .lab-split');
                if (!sp) return null;
                sp.querySelectorAll(':scope > div').forEach(d => { d.style.minHeight = '20px'; });   // 숨은 카드뿐이어도 자리 재기
                const a = sp.querySelector(':scope > .lab-main').getBoundingClientRect(), b = sp.querySelector(':scope > .lab-side').getBoundingClientRect();
                return { mainX: a.left, sideX: b.left, top: Math.abs(a.top - b.top), cols: getComputedStyle(sp).display };
            }, sel);
            assert.ok(r, url + ' 에 .lab-split');
            assert.equal(r.cols, 'grid', url);
            assert.ok(r.top < 2, url + ' 두 칸이 같은 높이에서 시작');
            assert.notEqual(Math.round(r.mainX), Math.round(r.sideX), url + ' 두 칸');
            assert.deepEqual(errors, [], url);
            assert.ok(await page.$('.lab-head > h1'), url + ' 머리 묶음');
            await ctx.close();
        }
        // 자유낙하 (2026-12-23 틀로 옮김): 5. 데이터는 작은 탭 ① 찍기 · ② 점 찍기 · ③ 표 · 사진.
        //  가로 태블릿은 ① = QR 카드 | 카메라. ② 점 찍기는 화면 가득 팝업 안에서(2026-12-23): 가로 화면은 장면(왼쪽, 넓게) | 안내 · 단추,
        //  좁은(세로) 화면에서는 안내가 위, 장면이 아래
        const FF = '/projects/free-fall.html?device=tablet#step-5';
        const pick = async pg => {
            assert.equal(await pg.isVisible('#canvas'), false, FF + ' 장면을 찍기 전에는 ② 점 찍기에 안내만');
            await pg.evaluate(() => {
                canvas.width = 400; canvas.height = 300; canvasStrobo.width = 400; canvasStrobo.height = 300;
                frames = Array.from({ length: 4 }, (_, i) => ({ img: new ImageData(400, 300), time: i / 30 })); fps = 30;
                finishExtraction();
            });
            await pg.waitForSelector('.kit-layer.kit-full .pick-pop');
            return pg.evaluate(() => {
                const s = document.getElementById('canvas').getBoundingClientRect(), m = document.getElementById('status-msg').getBoundingClientRect();
                return { sx: s.left, sw: s.width, sTop: s.top, mx: m.left, mw: m.width, mTop: m.top, mBottom: m.bottom };
            });
        };
        {
            const { ctx, page, errors } = await open(browser, FF, { width: 1180, height: 820 }, true);
            const r = await page.evaluate(() => {
                const a = document.querySelector('.ff-shoot > .ff-qr').getBoundingClientRect(), b = document.getElementById('cam-box').getBoundingClientRect();
                return { top: Math.abs(a.top - b.top), ax: a.left, aw: a.width, bx: b.left, bw: b.width };
            });
            assert.ok(r.aw > 100 && r.bw > 100, FF + ' ① 찍기: QR 카드와 카메라 카드가 보임');
            assert.ok(r.top < 2 && r.bx > r.ax + r.aw - 2, FF + ' ① 찍기: QR 카드 | 카메라 두 칸 ' + JSON.stringify(r));
            await page.click('.ff-measure > nav.subtabs button:nth-of-type(2)');
            const p = await pick(page);
            assert.ok(p.sw > 100 && p.mx > p.sx + p.sw - 2, FF + ' ② 점 찍기 팝업: 장면 왼쪽 | 안내 오른쪽 ' + JSON.stringify(p));
            assert.ok(p.sw > p.mw, FF + ' 장면 칸이 더 넓음');
            assert.deepEqual(errors, [], FF);
            assert.ok(await page.$('.lab-head > h1'), FF + ' 머리 묶음');
            await ctx.close();
        }
        const { ctx, page } = await open(browser, FF, { width: 820, height: 1180 }, true);
        await page.click('.ff-measure > nav.subtabs button:nth-of-type(2)');
        const q = await pick(page);
        assert.ok(q.sTop >= q.mBottom - 1 && q.sx >= q.mx - 2 && q.sw > 400, FF + ' 세로 화면 팝업: 안내가 위, 장면이 아래 ' + JSON.stringify(q));
        await ctx.close();
    } finally { await browser.close(); }
});

test('이상기체·전자기 유도·진자 분석·열평형: 노트북 가로 두 칸, 세로 화면 한 칸·폭 그대로', { skip: !chromium }, async () => {
    const browser = await chromium.launch();
    const pages = [
        // 이상기체 6. 결과는 작은 탭 안에서 표 옆에 그래프(틀로 옮긴 뒤, 2026-12-22) — 두 칸 묶음 이름만 다름
        ['/projects/ideal-gas.html', 5, 'data'], ['/projects/ideal-gas.html', 6, 'result', ['.ig-res-boyle', '#res-boyle-table', '.ig-res-chart']],
        // 전자기 유도 6. 결과도 작은 탭 안에서 그래프 옆에 분석 값(틀로 옮긴 뒤, 2026-12-22)
        ['/projects/em-induction.html', 5, 'data'], ['/projects/em-induction.html', 6, 'result', ['.em-view', ':scope > div:first-child', ':scope > div:last-child']],
        ['/projects/pendulum-report.html', 5, 'data'], ['/projects/pendulum-report.html', 6, 'result'],
        ['/projects/thermal-equilibrium.html', 5, 'data'], ['/projects/thermal-equilibrium.html', 6, 'result'],
    ];
    try {
        for (const [p, n, step, own] of pages) {
            const url = p + '?device=laptop#step-' + n;
            const { ctx, page, errors } = await open(browser, url, { width: 1366, height: 768 });
            const r = await page.evaluate(o => {
                const q = o.own || ['.lab-split', ':scope > .lab-main', ':scope > .lab-side'];
                const sp = document.querySelector('.step-panel[data-step="' + o.s + '"] ' + q[0]);
                if (!sp) return null;
                const a = sp.querySelector(q[1]).getBoundingClientRect(), b = sp.querySelector(q[2]).getBoundingClientRect();
                return { a: { x: a.left, w: a.width }, b: { x: b.left, w: b.width }, top: Math.abs(a.top - b.top), cols: getComputedStyle(sp).display };
            }, { s: step, own: own || null });
            assert.ok(r, url + ' 에 .lab-split');
            assert.equal(r.cols, 'grid', url);
            assert.ok(r.top < 2, url + ' 두 칸이 같은 높이에서 시작');
            if (/pendulum-report/.test(url) && /step-5/.test(url)) assert.ok(r.a.x > r.b.x + r.b.w - 1, url + ' QR 이 왼쪽 칸(먼저 할 일)');
            else assert.ok(r.b.x > r.a.x + r.a.w - 1, url + ' 오른쪽 칸');
            assert.ok(await page.$('.lab-head > h1'), url + ' 머리 묶음');
            assert.deepEqual(errors, [], url);
            await ctx.close();
        }
        for (const p of ['/projects/ideal-gas.html', '/projects/em-induction.html', '/projects/pendulum-report.html', '/projects/thermal-equilibrium.html']) {
            const { ctx, page } = await open(browser, p + '?device=tablet#step-5', { width: 820, height: 1180 }, true);
            const r = await page.evaluate(() => {
                const sp = document.querySelector('.step-panel[data-step="data"] .lab-split');
                const w = (document.querySelector('body > .wrap, body > main')).getBoundingClientRect().width;
                return { d: getComputedStyle(sp).display, w, over: document.documentElement.scrollWidth > innerWidth + 1 };
            });
            assert.equal(r.d, 'block', p + ' 세로 화면은 한 칸');
            assert.ok(r.w <= 860, p + ' 세로 화면 폭 그대로: ' + r.w);
            assert.ok(!r.over, p + ' 가로 스크롤 없음');
            await ctx.close();
        }
    } finally { await browser.close(); }
});
