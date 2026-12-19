// 화면 시험 도우미: 공통 부품(js/kit/, css/kit.css)만 올린 빈 페이지를 기기 네 종류로 연다 (리빌딩 1단계)
//  사이트 파일만 읽는다(가짜 주소 https://lab.test 로 저장소 파일을 그대로 줌, 밖으로 나가는 요청은 빈 답).
'use strict';
const fs = require('node:fs'), path = require('node:path');
const REPO = path.join(__dirname, '..');
const ORIGIN = 'https://lab.test';
const { DEVICES } = require('../tools/screen-contract.cjs');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8' };

// scripts: 올릴 부품 스크립트 (기본: 팝업 · 알림). body: 페이지 안에 넣을 HTML
function pageHtml(o) {
    o = o || {};
    const scripts = (o.scripts || ['js/kit/popup.js']).map(s => '<script src="/' + s + '"></script>').join('');
    return '<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">' +
        '<link rel="stylesheet" href="/css/lab-base.css"><script src="/js/lab-ui.js"></script><link rel="stylesheet" href="/css/kit.css">' + scripts +
        '<title>부품 시험</title></head><body><main class="wrap"><h1>부품 시험</h1><button type="button" id="opener">열기</button>' + (o.body || '') +
        '<p style="height:1600px">아래로 긴 페이지</p></main></body></html>';
}

async function openKit(browser, dev, o) {
    o = o || {};
    const { devices } = require('playwright');
    const d = DEVICES[dev];
    const opt = d.playwright ? Object.assign({}, devices[d.playwright]) : { viewport: d.viewport };
    opt.deviceScaleFactor = o.scale || 1;
    if (o.reducedMotion) opt.reducedMotion = 'reduce';
    const ctx = await browser.newContext(opt);
    const html = pageHtml(o);
    // store: 가짜 저장소(tests/fake-lab-store.cjs 의 loadLabStore()) — 주면 페이지의 저장소 요청을 거기로 보냄 (수업 연결을 쓰는 화면)
    if (o.store) await ctx.addInitScript(() => { window.LAB_STORE_FAKE_URL = 'https://script.google.com/macros/s/FAKE_LAB_STORE/exec'; });
    await ctx.route('**/*', async route => {
        const u = new URL(route.request().url());
        if (o.store && u.hostname === 'script.google.com') {
            const req = route.request();
            const body = req.method() === 'POST' ? await o.store.post(req.postData() || '{}') : await o.store.get(Object.fromEntries(u.searchParams));
            return route.fulfill({ contentType: 'application/json', body: JSON.stringify(body), headers: { 'access-control-allow-origin': '*' } });
        }
        if (u.origin !== ORIGIN) return route.fulfill({ contentType: 'application/javascript', body: '' });
        if (u.pathname === '/kit-test.html') return route.fulfill({ contentType: TYPES['.html'], body: html });
        const file = path.join(REPO, decodeURIComponent(u.pathname));
        if (!file.startsWith(REPO) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return route.fulfill({ status: 404, body: '' });
        return route.fulfill({ contentType: TYPES[path.extname(file)] || 'application/octet-stream', body: fs.readFileSync(file) });
    });
    const page = await ctx.newPage(), errors = [];
    page.on('pageerror', x => errors.push(x.message));
    page.on('dialog', x => { errors.push('기본 알림 창이 뜸: ' + x.message()); x.dismiss().catch(() => {}); });
    const where = o.path || 'kit-test.html';   // path: 저장소의 진짜 페이지를 엶 (예: 'projects/kit-demo.html', 주소 값이 붙어 있어도 됨)
    await page.goto(ORIGIN + '/' + where + (where.indexOf('?') >= 0 ? '&' : '?') + 'device=' + d.kind);
    await page.waitForFunction(() => !!(window.LabKit && document.body));
    return { ctx, page, errors, device: d };
}
// 화면을 두 번 그릴 때까지 (모양을 재기 전)
const frames = page => page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
// 팝업이 뜰 때까지 · 사라질 때까지
// 열리는 움직임(아래에서 올라옴)이 끝난 뒤에 재야 한다 — 올라오는 중에 재면 팝업 아래쪽이 화면 밖으로 나와 있음
const still = page => page.evaluate(() => Promise.all(document.getAnimations().map(a => a.finished.catch(() => { }))).then(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)))));
const shown = async page => { await page.waitForSelector('.kit-layer:not(.closing) .kit-popup', { state: 'visible' }); await still(page); };
const gone = page => page.waitForFunction(() => !document.querySelector('.kit-layer'));

// 손 흉내: 마우스(노트북 · 전자칠판) 또는 진짜 터치 입력(폰 · 태블릿 — 브라우저가 '화면 밀기인지'를 정하는 것까지 거침)
async function hand(page, touch) {
    if (!touch) return {
        touch: false,
        down: async (x, y) => { await page.mouse.move(x, y); await page.mouse.down(); },
        move: (x, y) => page.mouse.move(x, y),
        up: () => page.mouse.up(),
    };
    const cdp = await page.context().newCDPSession(page);
    const send = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: Math.round(x), y: Math.round(y), id: 1 }] });
    return { touch: true, down: (x, y) => send('touchStart', x, y), move: (x, y) => send('touchMove', x, y), up: () => send('touchEnd') };
}
// 누른 채 (x0, y0) → (x1, y1) 로 여러 걸음에 나눠 움직임 (걸음마다 화면을 그리게 둠)
async function glide(page, h, x0, y0, x1, y1, steps) {
    steps = steps || 8;
    for (let k = 1; k <= steps; k++) { await h.move(x0 + (x1 - x0) * k / steps, y0 + (y1 - y0) * k / steps); await frames(page); }
}

module.exports = { ORIGIN, DEVICES, pageHtml, openKit, frames, still, shown, gone, hand, glide };
