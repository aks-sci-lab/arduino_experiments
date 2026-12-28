// 단추 글자가 바탕과 구분되는지 — 모든 페이지의 모든 단추를 보통 · 마우스를 올렸을 때 두 번 잼 (Playwright, 1366×768)
//  왜 (2026-12-28 전수 조사 다시 보기): 실험 틀의 '마우스를 올리면 진한 파랑' 규칙이 흰 바탕 단추(🔍 가설연역 · ← 이전 · 🖨 인쇄 …)까지 덮어
//  검은 글자가 안 보였음. 바탕색과 글자색을 서로 다른 파일이 정해서 생기는 일이라, 화면을 그대로 열어 실제 색으로 잼.
//  재는 값: 글자색과 바탕색의 밝기 비율(WCAG 대비, 1 = 같은 색 · 21 = 검정과 흰색). 4.5 아래면 실패. 꺼진 단추는 흐리게 보이는 것이 맞아 재지 않음.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), http = require('node:http');
let chromium = null; try { ({ chromium } = require('playwright')); } catch (e) { /* 없으면 건너뜀 */ }
const REPO = path.join(__dirname, '..');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml' };
const SKIP = ['figure-maker.html' /* 다른 사이트로 넘기는 페이지 */, 'vernier-temp-lab.html' /* 🛠 센서 시험 페이지(따로 만든 화면) */];
const PAGES = fs.readdirSync(path.join(REPO, 'projects')).filter(f => f.endsWith('.html') && !SKIP.includes(f)).map(f => 'projects/' + f).concat('index.html');
const MIN = 4.5;

// 페이지 안에서: 단추마다 [이름, 대비, 글자색, 바탕색]. 반투명 바탕은 뒤의 색과 섞어서, 그림 바탕은 잴 수 없어 뺌
function measure() {
    const rgba = s => { const q = (s.match(/[\d.]+/g) || [0, 0, 0, 0]).map(Number); return [q[0], q[1], q[2], q.length > 3 ? q[3] : 1]; };
    const over = (top, under) => [0, 1, 2].map(i => top[i] * top[3] + under[i] * (1 - top[3]));
    const light = c => { const m = c.map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2]; };
    const backOf = el => {
        const layers = [];
        for (let x = el; x; x = x.parentElement) {
            const s = getComputedStyle(x), q = rgba(s.backgroundColor);
            if (s.backgroundImage !== 'none') return null;
            if (q[3] > 0) { layers.push(q); if (q[3] >= 1) break; }
        }
        return layers.reverse().reduce((under, q) => over(q, under), [255, 255, 255]);
    };
    const out = [];
    document.querySelectorAll('button, a.btn, label.cs-btn, a.cs-btn').forEach(el => {
        const t = (el.textContent || '').trim().replace(/\s+/g, ' ');
        if (!t || el.disabled) return;
        const back = backOf(el); if (!back) return;
        const c = rgba(getComputedStyle(el).color), front = over(c, back), a = light(front), b = light(back);
        out.push([t.slice(0, 24) + (el.id ? ' #' + el.id : '') + (el.className ? ' .' + String(el.className).split(' ').join('.') : ''),
            Math.round((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05) * 10) / 10, 'rgb(' + front.map(Math.round) + ')', 'rgb(' + back.map(Math.round) + ')']);
    });
    return out;
}

test('단추 글자가 바탕과 구분됨: 모든 페이지 · 보통 · 마우스를 올렸을 때', { skip: !chromium && 'playwright 없음', timeout: 180000 }, async () => {
    const site = http.createServer((req, res) => {
        const file = path.join(REPO, decodeURIComponent(new URL(req.url, 'http://x').pathname));
        fs.readFile(file, (e, d) => { if (e) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' }); res.end(d); });
    });
    await new Promise(r => site.listen(0, '127.0.0.1', r));
    const ORIGIN = 'http://127.0.0.1:' + site.address().port;
    const browser = await chromium.launch();
    try {
        const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 } });
        await ctx.route(u => u.origin !== ORIGIN, route => route.fulfill({ contentType: 'application/javascript', body: '' }));   // 바깥 도구(CDN)는 빈 답
        const bad = [], counts = {}, queue = PAGES.slice();
        await Promise.all([0, 1, 2, 3].map(async () => {
            for (let name = queue.shift(); name; name = queue.shift()) {
                const p = await ctx.newPage();
                p.on('dialog', d => d.dismiss().catch(() => { }));
                await p.goto(ORIGIN + '/' + name, { waitUntil: 'load' });
                await p.waitForTimeout(300);
                // 색이 서서히 바뀌는 효과를 끄고, 아직 화면에 없는 공통 단추(수업 띠)도 하나씩 넣어 함께 잼
                await p.addStyleTag({ content: '*, *::before, *::after { transition: none !important; animation: none !important; }' });
                await p.evaluate(() => {
                    const host = document.querySelector('.kit-lab') || document.querySelector('main') || document.body;
                    if (![...document.styleSheets].some(s => /class-share\.css/.test(s.href || ''))) return;
                    ['cs-btn', 'cs-btn secondary', 'cs-btn good', 'cs-btn danger'].forEach(k => { const b = document.createElement('button'); b.type = 'button'; b.className = k; b.textContent = '(시험) ' + k; host.appendChild(b); });
                });
                const see = (when, list) => list.filter(x => x[1] < MIN).forEach(x => bad.push(name + ' · ' + when + ' · ' + x.join(' ')));
                const rest = await p.evaluate(measure); counts[name] = rest.length; see('보통', rest);
                const cdp = await ctx.newCDPSession(p);
                await cdp.send('DOM.enable'); await cdp.send('CSS.enable');
                const { root } = await cdp.send('DOM.getDocument', { depth: 0 });
                const { nodeIds } = await cdp.send('DOM.querySelectorAll', { nodeId: root.nodeId, selector: 'button, a.btn, label.cs-btn, a.cs-btn' });
                await Promise.all(nodeIds.map(nodeId => cdp.send('CSS.forcePseudoState', { nodeId, forcedPseudoClasses: ['hover'] }).catch(() => { })));
                see('마우스 올림', await p.evaluate(measure));
                await p.close();
            }
        }));
        assert.ok(Object.values(counts).reduce((a, b) => a + b, 0) > 800, '단추를 제대로 찾아 쟀는지: ' + JSON.stringify(counts));
        assert.deepEqual([...new Set(bad)].sort(), [], '글자가 안 보이는 단추 없음');
    } finally { await browser.close(); site.close(); }
});
