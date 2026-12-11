// 공통 그래프 js/lab-chart.js — 진짜 브라우저(Playwright)에서 그려지는지, 손가락 조작이 되는지
//  1) 시험 쪽 페이지: 그림이 나옴 · 숨은 칸은 보일 때 그려짐 · 점 누르면 값 말풍선 · 범례 누르면 숨기기(다시 그려도 유지)
//     · ⤢ 그래프 펼치기 창(단추 44px, 375px 가로 스크롤 없음) · CSV 저장 · Esc 로 닫기
//  2) 옮긴 페이지(진자 측정 시뮬레이션): 오류 없이 두 그래프가 그려지고 그래프 펼치기 창이 열림
const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
let chromium = null;
try { ({ chromium } = require('playwright')); } catch (e) { /* 없으면 건너뜀 */ }

const ROOT = path.join(__dirname, '..');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8' };
const PAGE = `<!DOCTYPE html><html lang="ko"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0">
<link rel="stylesheet" href="/css/lab-base.css"><script src="/js/lab-chart.js"></script></head>
<body><main style="padding:8px">
<canvas id="c" style="width:100%;height:260px;display:block"></canvas>
<div id="box" hidden><canvas id="h" style="width:100%;height:200px;display:block"></canvas></div>
</main><script>
const spec = () => ({
    x: { label: '시간 (s)' }, y: { label: '거리 (mm)', zero: true },
    series: [
        { label: '측정', line: false, dots: 6, pts: [0, 0.1, 0.2, 0.3, 0.4, 0.5].map(t => ({ x: t, y: +(4900 * t * t).toFixed(1) })) },
        { label: '맞춤', dash: [6, 4], tip: false, pts: LabChart.curve(t => 4900 * t * t, 0, 0.5) }
    ],
    title: '시험 그래프', file: '시험'
});
window.redraw = () => LabChart.draw(document.getElementById('c'), spec());
redraw();
LabChart.draw(document.getElementById('h'), spec());
</script></body></html>`;

function server() {
    return http.createServer((req, res) => {
        const u = new URL(req.url, 'http://x');
        if (u.pathname === '/__lab-chart.html') { res.writeHead(200, { 'Content-Type': TYPES['.html'] }); return res.end(PAGE); }
        const f = path.join(ROOT, decodeURIComponent(u.pathname));
        if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
        res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); res.end(fs.readFileSync(f));
    });
}
// 캔버스에 칠해진 점(투명하지 않은 화소) 수
const painted = (p, sel) => p.evaluate(s => {
    const cv = document.querySelector(s), d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data;
    let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 0) n++;
    return n;
}, sel);

test('공통 그래프: 그리기·값 말풍선·범례 숨기기·그래프 펼치기·CSV 저장', { skip: !chromium && 'playwright 없음', timeout: 90000 }, async () => {
    const srv = server();
    await new Promise(r => srv.listen(0, '127.0.0.1', r));
    const browser = await chromium.launch();
    try {
        const ctx = await browser.newContext({ viewport: { width: 375, height: 740 }, hasTouch: true, acceptDownloads: true });
        await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
        const p = await ctx.newPage();
        const errors = [];
        p.on('pageerror', e => errors.push(e.message));
        await p.goto('http://127.0.0.1:' + srv.address().port + '/__lab-chart.html');

        assert.ok(await painted(p, '#c') > 2000, '그래프가 그려짐');
        assert.equal(await p.evaluate(() => LabChart.layout(document.getElementById('h'))), null, '숨은 칸은 그리지 않음');
        await p.evaluate(() => { document.getElementById('box').hidden = false; });
        await p.waitForFunction(() => !!LabChart.layout(document.getElementById('h')), null, { timeout: 5000 });
        assert.ok(await painted(p, '#h') > 2000, '보이게 되면 저절로 그려짐');

        // 점을 톡 → 값 말풍선
        const box = await p.locator('#c').boundingBox();
        const pt = await p.evaluate(() => { const l = LabChart.layout(document.getElementById('c')); return { x: l.X(0.4), y: l.Y(784) }; });
        await p.mouse.click(box.x + pt.x, box.y + pt.y);
        await p.waitForSelector('.lc-tip:not([hidden])');
        const tip = await p.textContent('.lc-tip');
        assert.match(tip, /측정/); assert.match(tip, /784/);

        // 범례 '맞춤' 을 누르면 숨김 → 페이지가 새 자료로 다시 그려도 숨긴 채
        const lg = await p.evaluate(() => LabChart.layout(document.getElementById('c')).legend.map(b => ({ x: b.x + b.w / 2, y: b.y + b.h / 2, t: b.item.text })));
        const fitBox = lg.find(b => b.t === '맞춤');
        assert.ok(fitBox, '범례에 맞춤');
        await p.mouse.click(box.x + fitBox.x, box.y + fitBox.y);
        const shownNames = () => p.evaluate(() => LabChart.layout(document.getElementById('c')).shown.map(s => s.label));
        assert.deepEqual(await shownNames(), ['측정']);
        await p.evaluate(() => redraw());
        assert.deepEqual(await shownNames(), ['측정'], '다시 그려도 숨긴 채');
        await p.mouse.click(box.x + fitBox.x, box.y + fitBox.y);
        assert.deepEqual(await shownNames(), ['측정', '맞춤']);

        // ⤢ 그래프 펼치기 창
        await p.mouse.click(box.x + box.width - 14, box.y + 14);
        await p.waitForSelector('.lc-pop');
        assert.equal(await p.textContent('.lc-pop .lc-title'), '시험 그래프');
        assert.ok(await painted(p, '.lc-pop canvas') > 4000, '팝업 그래프가 그려짐');
        for (const sel of ['.lc-pop .lc-x', '.lc-pop .lc-png', '.lc-pop .lc-csv']) {
            const b = await p.locator(sel).boundingBox();
            assert.ok(b && b.height >= 44 && b.width >= 44, sel + ' 44px 이상');
        }
        assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), '375px 가로 스크롤 없음');
        const [dl] = await Promise.all([p.waitForEvent('download'), p.click('.lc-pop .lc-csv')]);
        assert.match(dl.suggestedFilename(), /^시험.*\.csv$/);
        const csv = fs.readFileSync(await dl.path(), 'utf8').replace(/^﻿/, '');
        const lines = csv.trim().split(/\r?\n/);
        assert.equal(lines[0], '그래프,시간 (s),거리 (mm)');
        assert.equal(lines.length, 7, '측정 점 6개 (맞춤선은 빼고)');
        await p.keyboard.press('Escape');
        await p.waitForFunction(() => !document.querySelector('.lc-pop') || document.querySelector('.lc-pop').hidden);
        // 화면 읽기·키보드: 그래프 이름이 붙고, Tab 으로 골라 Enter 로도 펼쳐짐
        const aria = await p.$eval('#c', c => [c.getAttribute('role'), c.getAttribute('aria-label'), c.tabIndex]);
        assert.equal(aria[0], 'img');
        assert.ok(aria[1].includes('시험 그래프'), aria[1]);
        assert.equal(aria[2], 0);
        await p.focus('#c');
        await p.keyboard.press('Enter');
        await p.waitForSelector('.lc-pop');
        await p.keyboard.press('Escape');
        await p.waitForFunction(() => !document.querySelector('.lc-pop'));
        assert.deepEqual(errors, []);
        await ctx.close();
    } finally {
        await browser.close();
        srv.close();
    }
});

test('옮긴 페이지: 진자 측정 시뮬레이션 그래프가 공통 그래프로 그려짐', { skip: !chromium && 'playwright 없음', timeout: 90000 }, async () => {
    const srv = server();
    await new Promise(r => srv.listen(0, '127.0.0.1', r));
    const browser = await chromium.launch();
    try {
        const ctx = await browser.newContext({ viewport: { width: 800, height: 1000 } });
        await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
        const p = await ctx.newPage();
        const errors = [];
        p.on('pageerror', e => errors.push(e.message));
        await p.goto('http://127.0.0.1:' + srv.address().port + '/projects/pendulum-measure.html?device=tablet&sim=1');
        await p.waitForFunction(() => document.readyState === 'complete');
        await p.fill('#sL', '1.00');
        await p.click('#btnSim');
        await p.click('#pdTabs [data-tab="measure"]');   // 숨은 탭에 있던 그래프는 보일 때 그려짐
        await p.waitForFunction(() => !!(LabChart.layout(document.getElementById('chartGyro')) && LabChart.layout(document.getElementById('chartAcc'))), null, { timeout: 10000 });
        assert.ok(await painted(p, '#chartGyro') > 2000);
        assert.ok(await painted(p, '#chartAcc') > 2000);
        const names = await p.evaluate(() => LabChart.layout(document.getElementById('chartGyro')).series.map(s => s.label));
        assert.deepEqual(names.slice(0, 3), ['α', 'β', 'γ']);
        const box = await p.locator('#chartGyro').boundingBox();
        await p.mouse.click(box.x + box.width - 14, box.y + 14);
        await p.waitForSelector('.lc-pop');
        assert.equal(await p.textContent('.lc-pop .lc-title'), '시간–회전 속도');
        assert.deepEqual(errors, []);
        await ctx.close();
    } finally {
        await browser.close();
        srv.close();
    }
});
