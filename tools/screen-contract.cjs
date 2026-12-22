#!/usr/bin/env node
// 화면 사진 · 화면 계약 도구 (리빌딩 0단계 ②, 2026-12-10)
//
// 보고서 실험(7단계)을 모두, 단계마다, 기기 네 종류(폰·태블릿·노트북·전자칠판)로 열어
//   ① 화면 사진을 한 번에 뽑고 (--shots)
//   ② 화면 계약을 잰다: 가로 스크롤 없음 · 머리 한 줄 · 한 화면 반 안 · 단추 44px 이상 · '다음' 단추가 같은 자리 ·
//      브라우저 기본 알림 창 0곳 · 용어 사전의 쓰지 않는 말 0곳
// 새 실험 틀로 옮긴 실험(MIGRATED)은 모두 지켜야 하고(tests/screen-contract-ui.test.cjs), 아직 안 옮긴 실험은 지금 값을 기록만 한다.
//
// 쓰는 법
//   node tools/screen-contract.cjs                              # 모두 재서 표로 보여 줌
//   node tools/screen-contract.cjs --only 'malus|planck'        # 실험 이름(정규식)
//   node tools/screen-contract.cjs --device phone,tablet        # 기기: phone | tablet | laptop | board
//   node tools/screen-contract.cjs --shots <폴더> [--scale 2]   # 화면 사진(단계마다 끝까지) + 한눈에 보는 index.html
//   node tools/screen-contract.cjs --shots <폴더> --more        # 그 밖의 화면(메인 · 교사 화면 예시 수업 · 센서 화면 · 행사 · 연수 …)의 첫 화면도 함께
//   node tools/screen-contract.cjs --compare <앞 폴더> <뒤 폴더> [--out <폴더>]   # 두 사진 묶음 견주기: 같음 · 그리기 잡음 · 다름 (다르면 실패, --out 에 다른 곳 그림)
//   node tools/screen-contract.cjs --json <파일>                # 잰 값 전체
//   node tools/screen-contract.cjs --write                      # docs/screen-contract.md (지금 값 기록) 다시 씀
// 사이트 파일만 읽는다(가짜 주소 https://lab.test 로 저장소 파일을 그대로 줌, 밖으로 나가는 요청은 빈 답). 수업 없이 연 화면(?c= 없음)·7단계 순서.
// 잰 값(px)은 글꼴에 따라 조금 달라진다 — 기록(docs/screen-contract.md)은 '이 도구를 돌린 곳' 기준.
// 같은 코드면 늘 같은 사진이 나오게 시각 · 무작위 값을 고정한다(FIXED). 공통 파일을 고칠 때는 고치기 전 · 후에 --shots --more 로 찍어 --compare 로 견준다
//   (사진은 찍은 곳의 글꼴을 따르므로 앞 · 뒤 묶음은 같은 컴퓨터에서 찍는다).
'use strict';
const fs = require('node:fs'), path = require('node:path');
const REPO = path.join(__dirname, '..');
const CC = require(path.join(REPO, 'js/class-cloud.js'));
const ORIGIN = 'https://lab.test';
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.wasm': 'application/wasm' };

const STEPS = ['purpose', 'theory', 'materials', 'procedure', 'data', 'result', 'conclusion'];
// 기기 네 종류. kind 는 주소 ?device= 로 넘겨 LabUI.device() 가 같은 종류로 보게 함
const DEVICES = {
    phone: { name: '폰', label: '폰 (iPhone 13 세로)', playwright: 'iPhone 13', kind: 'phone' },
    tablet: { name: '태블릿', label: '태블릿 (Galaxy Tab S4 가로)', playwright: 'Galaxy Tab S4 landscape', kind: 'tablet' },
    laptop: { name: '노트북', label: '노트북 (1366×768)', viewport: { width: 1366, height: 768 }, kind: 'laptop' },
    board: { name: '전자칠판', label: '전자칠판 (1920×1080)', viewport: { width: 1920, height: 1080 }, kind: 'laptop' },
};
// 화면 계약 기준 (리빌딩 계획 '화면 계약 시험', docs/ui-rules.md). 머리 높이 기준은 실험 틀을 만들 때(2단계) 다시 맞춘다
const RULES = { hOver: 0, headMax: 64, screensMax: 1.5, btnMin: 44, nextSpots: 1, dialogs: 0, banned: 0 };
const ITEMS = { hOver: '가로 스크롤', head: '머리 한 줄', screens: '한 화면 반', btn: '단추 44px', next: "'다음' 자리", dialogs: '기본 알림 창', banned: '쓰지 않는 말' };
// 새 실험 틀로 옮긴 실험 (3단계 시범 실험부터 하나씩 더함) — 여기 든 실험은 화면 계약을 모두 지켜야 시험 통과
const MIGRATED = [];

// 보고서 실험 목록: js/class-cloud.js EXPS 에서 7단계인 것
function reportExps() {
    return Object.keys(CC.EXPS).filter(k => CC.EXPS[k].flows && Object.keys(CC.EXPS[k].steps).join() === STEPS.join())
        .map(k => ({ exp: k, name: CC.EXPS[k].name, page: CC.EXPS[k].page, stepNames: CC.EXPS[k].steps }));
}

// 그 밖의 화면: 보고서 실험 밖의 화면을 연 첫 모습 (공통 파일을 고쳤을 때 전 · 후를 견주려고, 2단계)
//   메인 · 교사 화면(개발자 모드 ?demo=1 의 예시 수업: 목록, 플랑크 · 필름통 로켓의 QR · 진행 보기 · 발표 보기) · 수업 실험 목록의 나머지 페이지 · 그 밖의 projects/*.html (넘김 페이지는 뺌)
function moreScreens() {
    const out = [{ name: 'index', page: 'index.html' }], T = 'projects/class-teacher.html?demo=1';
    out.push({ name: 'teacher-list', page: T });
    ['planck', 'rocket'].forEach(exp => {
        const space = ('cdemo' + exp + '0'.repeat(24)).slice(0, 24);   // js/lab-store.js demoPad 와 같게
        // 진행 보기는 '🔄 새로 보기', 결과 카드의 '🔄 다시 불러오기'를 차례로 누른 뒤 찍는다: 결과 카드(플랑크 결과 · 🧩 모아 보기)는 진행 자료를 받았다는 알림(ct-watch)을 듣고 나타나는데,
        //   예시 수업은 자료가 바로 와서 그 스크립트들이 붙기 전에 첫 알림이 지나갈 때가 있다(40번에 1~3번, 그러면 다음 알림까지 카드가 안 보임 · 카드에 적히는 '불러온 시각'도 달라짐)
        [['qr', '', null], ['run', '&view=run', ['#btnRefresh', '#ctpReload']], ['present', '&view=present', null]].forEach(v => out.push(Object.assign({ name: 'teacher-' + v[0] + '-' + exp, page: T + '#class=' + space + v[1] }, v[2] ? { tap: v[2] } : {})));
    });
    const report = new Set(reportExps().map(e => e.page.split('?')[0])), seen = new Set(['projects/class-teacher.html']);
    Object.keys(CC.EXPS).forEach(k => {
        const pg = CC.EXPS[k].page, file = pg.split('?')[0];
        if (report.has(file)) return;
        out.push({ name: 'exp-' + k, page: pg }); seen.add(file);
    });
    fs.readdirSync(path.join(REPO, 'projects')).filter(f => /\.html$/.test(f)).sort().forEach(f => {
        const file = 'projects/' + f;
        if (report.has(file) || seen.has(file)) return;
        if (isRedirectPage(fs.readFileSync(path.join(REPO, file), 'utf8'))) return;
        out.push({ name: f.replace(/\.html$/, ''), page: file });
    });
    return out;
}
// 다른 주소로 넘기기만 하는 페이지 (예전 주소를 살려 둔 것): 바로 넘기거나(meta refresh), 안내 한 줄 뒤 넘기는 작은 페이지
function isRedirectPage(html) { return /http-equiv=["']refresh/i.test(html) || (html.length < 3000 && /location\.replace\(/.test(html)); }

// docs/GLOSSARY.md '3. 쓰지 않는 말' 표 (tests/glossary.test.cjs 와 같은 읽기)
function bannedWords() {
    const doc = fs.readFileSync(path.join(REPO, 'docs/GLOSSARY.md'), 'utf8');
    const part = doc.split(/^## 3\./m)[1] || '';
    return part.split('\n').filter(l => /^\|/.test(l) && !/^\|\s*(쓰지 않는 말|---)/.test(l)).map(l => {
        const c = l.split('|').slice(1, -1).map(s => s.trim());
        return { word: c[0], ok: (c[2] || '').split(/[,，]/).map(s => s.trim()).filter(Boolean) };
    }).filter(x => x.word);
}

// 브라우저 기본 알림 창(alert·confirm·prompt)을 부르는 곳 수 — 페이지와 그 페이지가 부르는 js/ 파일 (주석은 뺌)
function stripComments(src, html) {
    let s = src.replace(/(^|\n)[ \t]*\/\*[\s\S]*?\*\//g, m => m.replace(/[^\n]/g, ' ')).replace(/\/\*[^\n]*?\*\//g, m => m.replace(/./g, ' '));
    if (html) s = s.replace(/<!--[\s\S]*?-->/g, m => m.replace(/[^\n]/g, ' '));
    return s.split('\n').map(l => { if (/^\s*\/\//.test(l)) return ''; const i = l.search(/(^|[^:'"\\])\/\/ /); return i >= 0 ? l.slice(0, i + 1) : l; }).join('\n');
}
function countDialogs(src, html) {
    // HTML 은 onclick="confirm(…)" 처럼 따옴표 바로 뒤에서 부르기도 하므로 따옴표를 허용, JS 는 글 속 낱말('alert(1)')을 빼려고 따옴표 뒤는 세지 않음
    const m = stripComments(src, html).match(html ? /(?<![\w.$])(?:window\.)?(?:alert|confirm|prompt)\s*\(/g : /(?<![\w.$'"])(?:window\.)?(?:alert|confirm|prompt)\s*\(/g);
    return m ? m.length : 0;
}
function pageDialogs(page) {
    const file = path.join(REPO, page.split('?')[0]);
    const html = fs.readFileSync(file, 'utf8'), by = {};
    const add = (name, n) => { if (n) by[name] = (by[name] || 0) + n; };
    add(path.relative(REPO, file), countDialogs(html, true));
    const re = /<script[^>]*\ssrc=["']([^"']+)["']/g; let m;
    while ((m = re.exec(html))) {
        if (/^(https?:)?\/\//.test(m[1])) continue;
        const f = path.join(path.dirname(file), m[1].split('?')[0]);
        if (f.startsWith(REPO) && fs.existsSync(f)) add(path.relative(REPO, f), countDialogs(fs.readFileSync(f, 'utf8'), false));
    }
    return { total: Object.values(by).reduce((a, b) => a + b, 0), by };
}
// 사이트 전체(index.html · projects/*.html · js/*.js)의 기본 알림 창 수 — 리빌딩이 끝나면 0
function siteDialogs() {
    const files = ['index.html'].concat(fs.readdirSync(path.join(REPO, 'projects')).filter(f => /\.html$/.test(f)).map(f => 'projects/' + f),
        fs.readdirSync(path.join(REPO, 'js')).filter(f => /\.js$/.test(f)).map(f => 'js/' + f));
    let total = 0, n = 0;
    files.forEach(f => { const c = countDialogs(fs.readFileSync(path.join(REPO, f), 'utf8'), /\.html$/.test(f)); if (c) { total += c; n++; } });
    return { total, files: n };
}

// ---- 브라우저 안에서 도는 재기 (한 단계) ----
function measureInPage(a) {
    const doc = document.documentElement;
    const shown = e => { if (!e.getClientRects().length) return false; const cs = getComputedStyle(e); return cs.visibility !== 'hidden' && Number(cs.opacity) !== 0; };
    const label = e => (e.innerText || e.value || e.getAttribute('aria-label') || e.id || e.tagName).replace(/\s+/g, ' ').trim().slice(0, 24);
    const nav = document.querySelector('nav.steps');
    const panel = document.querySelector('.step-panel[data-step="' + a.step + '"]');
    const pageH = Math.max(doc.scrollHeight, document.body ? document.body.scrollHeight : 0);
    const ctl = Array.from(document.querySelectorAll('button, [role="button"], select, input[type="button"], input[type="submit"], a.btn, a.button')).filter(shown);
    const small = ctl.filter(e => e.getBoundingClientRect().height < a.btnMin - 0.5);
    let minBtn = null; ctl.forEach(e => { const h = e.getBoundingClientRect().height; if (minBtn == null || h < minBtn) minBtn = h; });
    // '다음' 단추: 그 단계 맨 아래 이전·다음 줄(.step-next, 플랑크·이상기체는 .row.next)에서 다음 단계로 가는 단추
    // 실험 틀이 넓은 가로 화면에서 이웃한 두 단계를 한 화면에 보이면(단계 합치기) 단추 줄은 뒤 단계의 것 하나이고 '다음'은 뒤 단계의 다음으로 감
    let next = null;
    const frame = (document.querySelector('[data-lab]') || {})._kitFrame, pair = frame && frame.joined ? frame.joined() : null;
    const joined = pair && pair.indexOf(a.step) >= 0 ? pair : null, last = joined ? joined[1] : a.step;
    const want = a.steps[a.steps.indexOf(last) + 1];
    const rowPanel = last === a.step ? panel : document.querySelector('.step-panel[data-step="' + last + '"]');
    if (rowPanel && want) {
        const rows = rowPanel.querySelectorAll('.step-next, .row.next'), row = rows.length ? rows[rows.length - 1] : null;
        const bs = row ? Array.from(row.querySelectorAll('button')).filter(shown) : [];
        const b = bs.find(x => x.dataset.go === want) || null;
        // 화면 끝에서 거리: 보통은 페이지 맨 아래에서. 단추 줄이 화면 아래에 붙어 다니면(실험 틀의 sticky 줄) 화면(보이는 곳) 아래에서 — 내용 길이와 상관없이 같은 자리
        const stuck = !!row && /sticky|fixed/.test(getComputedStyle(row).position);
        if (b) { const r = b.getBoundingClientRect(); next = { right: Math.round(doc.clientWidth - r.right), w: Math.round(r.width), h: Math.round(r.height), fromBottom: Math.round(stuck ? innerHeight - r.bottom : pageH - (r.bottom + scrollY)), stuck: stuck }; }
    }
    const text = (document.body && document.body.innerText) || '', banned = [];
    a.banned.forEach(x => { let t = text; x.ok.forEach(o => { t = t.split(o).join(''); }); const n = t.split(x.word).length - 1; if (n) banned.push(x.word + '×' + n); });
    return {
        vw: doc.clientWidth, vh: innerHeight, panelShown: !!panel && !panel.hidden && (shown(panel) || getComputedStyle(panel).display === 'contents'),   // 단계 합치기에서는 단계 상자 없이(display: contents) 안의 칸 묶음이 바로 놓임
        hOver: Math.max(0, doc.scrollWidth - doc.clientWidth),
        headH: nav ? Math.round(nav.getBoundingClientRect().top + scrollY) : null,   // 단계 탭 위에 놓인 것 전체 높이
        pageH, screens: Math.round(pageH / innerHeight * 100) / 100,
        controls: ctl.length, small: small.length, minBtn: minBtn == null ? null : Math.round(minBtn), smallEx: small.slice(0, 4).map(label),
        next, banned, joined: joined ? joined.join('+') : null,
    };
}

// 변인 카드 채우기: 바꿀 것 첫째 · 예상 방향 첫째 · 바꿀 값 ①→② (보이는 카드만)
function fillVarsCard() {
    const seen = s => Array.from(document.querySelectorAll(s)).filter(e => e.getClientRects().length || (e.closest('label') && e.closest('label').getClientRects().length));
    const pick = s => { const e = seen(s)[0]; if (e && !e.checked) e.click(); return !!e; };
    const type = (s, v) => { const e = seen(s)[0]; if (!e) return false; e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); return true; };
    return [pick('input[data-vc="change"]'), type('input[data-vc="val1"]', '1'), type('input[data-vc="val2"]', '2'), pick('input[data-vc="predict"]')];
}

// ---- 열기 · 재기 ----
async function openPage(browser, e, dev, opts) {
    const { devices } = require('playwright');
    const d = DEVICES[dev];
    const o = d.playwright ? Object.assign({}, devices[d.playwright]) : { viewport: d.viewport };
    o.deviceScaleFactor = opts.scale || 1;   // 재는 값(CSS px)은 배율과 상관없음. 사진을 크게 보려면 --scale 2
    const ctx = await browser.newContext(o);
    await ctx.route('**/*', route => {
        const u = new URL(route.request().url());
        if (u.origin !== ORIGIN) return route.fulfill({ contentType: 'application/javascript', body: '' });
        const file = path.join(REPO, decodeURIComponent(u.pathname));
        if (!file.startsWith(REPO) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return route.fulfill({ status: 404, body: '' });
        return route.fulfill({ contentType: TYPES[path.extname(file)] || 'application/octet-stream', body: fs.readFileSync(file) });
    });
    await ctx.addInitScript(() => { try { localStorage.setItem('lab-flow', 'report'); } catch (x) { /* 무시 */ } });
    await ctx.addInitScript(fixedRandom, FIXED.seed);
    const page = await ctx.newPage(), errors = [];
    // 시각은 정한 때에서 멈춰 두고 도구가 보낸 만큼만 간다(pass) — 시각을 아예 멈추면 '1.5초 지났으면 다시 불러오기' 같은 코드가 영영 안 돌아 화면이 달라짐
    await page.clock.install({ time: new Date(FIXED.time) });
    await page.clock.pauseAt(new Date(FIXED.time));
    let busy = 0; const less = () => { busy = Math.max(0, busy - 1); };
    page.on('request', () => { busy++; }); page.on('requestfinished', less); page.on('requestfailed', less);
    page.__busy = () => busy; page.__errors = errors;
    page.on('pageerror', x => errors.push(x.message));
    page.on('dialog', x => x.dismiss().catch(() => {}));
    await page.goto(pageUrl(e.page, d.kind));
    if (!e.more) await page.waitForSelector('nav.steps button[data-step="purpose"]', { state: 'attached', timeout: 15000 });
    return { ctx, page, errors };
}
// 주소: ?device= 를 # 앞에 넣음
function pageUrl(pg, kind) {
    const i = pg.indexOf('#'), base = i < 0 ? pg : pg.slice(0, i), hash = i < 0 ? '' : pg.slice(i);
    return ORIGIN + '/' + base + (base.includes('?') ? '&' : '?') + 'device=' + kind + hash;
}
// 요청이 모두 끝날 때까지 (진짜 시간으로) 기다림 — 30ms 동안 오가는 요청이 없을 때
async function quiet(page) {
    for (let i = 0, ok = 0; i < 500 && ok < 3; i++) { await new Promise(r => setTimeout(r, 10)); ok = page.__busy() === 0 ? ok + 1 : 0; }
}
// 화면 속 시각을 ms 만큼 보냄: 그동안의 타이머 · 그리기 예약이 차례로 돌고, 거기서 생긴 요청이 끝날 때까지 기다림
// 타이머 안에서 페이지 코드가 오류를 내면 시각 보내기가 거기서 멈추므로, 오류는 페이지 오류로 적어 두고 남은 만큼을 마저 보낸다 (늘 같은 만큼 가도록)
async function pass(page, ms) {
    await quiet(page);
    // 페이지가 다른 주소로 넘어가는 중이면 다 열릴 때까지 기다렸다 다시 읽음
    const now = async () => {
        for (let i = 0; i < 3; i++) {
            try { return await page.evaluate(() => Date.now()); }
            catch (e) { if (!/Execution context|navigat/i.test(String(e && e.message))) throw e; await page.waitForLoadState('load').catch(() => {}); }
        }
        return Infinity;
    };
    const end = await now() + ms;
    for (let i = 0; i < 20; i++) {
        const left = end - await now();
        if (!(left > 0)) break;
        try { await page.clock.runFor(left); }
        catch (e) {
            const m = String(e && e.message || e).split('\n')[0].replace(/^clock\.runFor:\s*/, '');
            if (/Target .*closed|browser has been closed/i.test(m)) throw e;
            if (!/Execution context|navigat/i.test(m)) page.__errors.push(m);
        }
    }
    await quiet(page);
}

// ---- 같은 코드면 늘 같은 사진 (2단계 '바꾸기 전 · 후 화면 사진이 한 점도 다르지 않다'를 재려고, 2026-12-15) ----
// 시각은 정한 때에서 시작해 도구가 보낸 만큼만 가고(pass), 무작위 값은 씨앗 하나에서 차례로 나오게 한다. 사진은 움직이는 효과를 끝까지 보낸 뒤 찍는다
const FIXED = { time: '2026-12-10T01:00:00.000Z', seed: 20261210 };
function fixedRandom(seed) {
    let a = seed >>> 0;
    const next = () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    Math.random = next;
    try {
        const C = self.crypto;
        if (C) {
            C.getRandomValues = function (arr) { const b = new Uint8Array(arr.buffer, arr.byteOffset, arr.byteLength); for (let i = 0; i < b.length; i++) b[i] = Math.floor(next() * 256); return arr; };
            C.randomUUID = function () { const h = n => Array.from({ length: n }, () => Math.floor(next() * 16).toString(16)).join(''); return h(8) + '-' + h(4) + '-4' + h(3) + '-a' + h(3) + '-' + h(12); };
        }
    } catch (x) { /* 무시 */ }
}
// 사진 찍기: 글꼴이 다 온 뒤, 움직이는 효과(transition · animation)는 끝난 모습으로, 글 깜빡이 막대는 숨김
// 위에 붙는 줄(position: sticky — 단계 탭 등)은 브라우저가 페이지를 열 때마다 글자를 1px 다르게 그릴 때가 있다(같은 배치인데 30번에 3~12번).
// 그래서 지금 제자리에 있는 것(붙어서 밀려나지 않은 것)은 사진 찍는 동안만 relative 로 두었다가 되돌린다 — 보이는 모습은 같고 늘 같은 점으로 그려진다
function unstick() {
    const held = [];
    document.querySelectorAll('*').forEach(el => {
        if (getComputedStyle(el).position !== 'sticky') return;
        const a = el.getBoundingClientRect(), keep = el.getAttribute('style');
        el.style.setProperty('position', 'relative', 'important'); el.style.setProperty('inset', 'auto', 'important');
        const b = el.getBoundingClientRect();
        if (Math.abs(a.left - b.left) > 0.01 || Math.abs(a.top - b.top) > 0.01) { if (keep == null) el.removeAttribute('style'); else el.setAttribute('style', keep); return; }   // 붙어서 밀려나 있던 것은 그대로 둠
        held.push([el, keep]);
    });
    window.__shotHeld = held;
    return held.length;
}
function restick() {
    (window.__shotHeld || []).forEach(x => { if (x[1] == null) x[0].removeAttribute('style'); else x[0].setAttribute('style', x[1]); });
    delete window.__shotHeld;
}
async function shoot(page, file) {
    await page.evaluate(() => (document.fonts && document.fonts.ready ? document.fonts.ready.then(() => null) : null));
    const frames = page.frames();   // 발표 보기 안의 학생 화면처럼 페이지 속 페이지(iframe)도 함께
    for (const f of frames) await f.evaluate(unstick).catch(() => {});
    try { await page.screenshot({ path: file, fullPage: true, animations: 'disabled', caret: 'hide' }); }
    finally { for (const f of frames) await f.evaluate(restick).catch(() => {}); }
}

// 실험 하나 × 기기 하나: 단계 7개를 차례로 열어 잼 (사진 폴더를 주면 단계마다 끝까지 찍음)
async function measureExp(browser, e, dev, opts) {
    opts = opts || {};
    const banned = bannedWords(), rows = [];
    const { ctx, page, errors } = await openPage(browser, e, dev, opts);
    try {
        await pass(page, 1000);
        for (let i = 0; i < STEPS.length; i++) {
            const step = STEPS[i];
            await page.evaluate(k => { const b = document.querySelector('nav.steps button[data-step="' + k + '"]'); if (b) b.click(); scrollTo(0, 0); }, step);
            await pass(page, 400);
            const m = await page.evaluate(measureInPage, { step, steps: STEPS, btnMin: RULES.btnMin, banned });
            rows.push(Object.assign({ exp: e.exp, device: dev, step, no: i + 1 }, m));
            if (opts.shots) {
                const dir = path.join(opts.shots, dev, e.exp); fs.mkdirSync(dir, { recursive: true });
                await shoot(page, path.join(dir, (i + 1) + '-' + step + '.png'));
            }
            // 4. 과정을 (빈 카드로) 잰 뒤에는 변인 카드를 학생처럼 채운다 — 노트북·태블릿은 카드를 채워야 5단계부터 열림('골라야 다음', js/report-ai.js)
            if (step === 'procedure') { await page.evaluate(fillVarsCard); await pass(page, 400); }
        }
    } finally { await ctx.close(); }
    return { rows, errors };
}

// 화면이 가라앉게 화면 속 시각을 4초 보냄 (1초씩 네 번, 사이사이 요청이 끝나기를 기다림). 늘 같은 만큼만 보낸다 —
// '가라앉을 때까지'처럼 그때그때 다르게 보내면 화면에 적히는 시각('오전 10:00:03 에 불러옴')이 달라진다. 화면 속 시각이라 진짜로는 금방 지나간다
async function calm(page) { for (let i = 0; i < 4; i++) await pass(page, 1000); }

// 그 밖의 화면 하나 × 기기 하나: 연 첫 모습만 (가로 스크롤 · 페이지 오류 수만 적고, 사진 폴더를 주면 찍음)
async function shootMore(browser, m, dev, opts) {
    const { ctx, page, errors } = await openPage(browser, { page: m.page, more: true }, dev, opts || {});
    try {
        await calm(page);
        for (const sel of m.tap || []) { await page.evaluate(q => { const b = document.querySelector(q); if (b && b.getClientRects().length) b.click(); }, sel); await calm(page); }   // 보이는 단추만 누름
        const r = await page.evaluate(() => ({ hOver: Math.max(0, document.documentElement.scrollWidth - document.documentElement.clientWidth), pageH: Math.max(document.documentElement.scrollHeight, document.body ? document.body.scrollHeight : 0) }));
        if (opts && opts.shots) {
            const dir = path.join(opts.shots, dev, '_more'); fs.mkdirSync(dir, { recursive: true });
            await shoot(page, path.join(dir, m.name + '.png'));
        }
        return Object.assign({ name: m.name, page: m.page, device: dev, errors: errors.length, errorList: errors.slice(0, 3) }, r);
    } finally { await ctx.close(); }
}

async function measureAll(opts) {
    opts = opts || {};
    const { chromium } = require('playwright');
    const exps = reportExps().filter(e => !opts.only || new RegExp(opts.only).test(e.exp));
    const devs = (opts.devices && opts.devices.length ? opts.devices : Object.keys(DEVICES));
    const browser = opts.browser || await chromium.launch();
    const rows = [], errors = [], more = [];
    try {
        for (const dev of devs) for (const e of exps) {
            const r = await measureExp(browser, e, dev, opts);
            rows.push(...r.rows); r.errors.forEach(x => errors.push(e.exp + ' · ' + DEVICES[dev].name + ': ' + x));
            if (opts.log) opts.log(DEVICES[dev].name + ' · ' + e.exp);
        }
        if (opts.more) {
            const list = moreScreens().filter(m => !opts.only || new RegExp(opts.only).test(m.name));
            for (const dev of devs) for (const m of list) {
                more.push(await shootMore(browser, m, dev, opts));
                if (opts.log) opts.log(DEVICES[dev].name + ' · ' + m.name);
            }
        }
    } finally { if (!opts.browser) await browser.close(); }
    const dialogs = {}; exps.forEach(e => { dialogs[e.exp] = pageDialogs(e.page); });
    return { exps, devices: devs, rows, errors, dialogs, site: siteDialogs(), more };
}

// ---- 판정 · 요약 (브라우저 없이 계산만) ----
// 한 단계가 어긴 항목
function judgeRow(r) {
    const bad = [];
    if (!r.panelShown) bad.push('단계가 안 열림');
    if (r.hOver > RULES.hOver) bad.push(ITEMS.hOver);
    if (r.headH == null || r.headH > RULES.headMax) bad.push(ITEMS.head);
    if (r.screens > RULES.screensMax) bad.push(ITEMS.screens);
    if (r.small > 0) bad.push(ITEMS.btn);
    if (r.banned.length > RULES.banned) bad.push(ITEMS.banned);
    return bad;
}
// '다음' 단추 자리 수: 1~6단계의 (오른쪽 여백, 화면 끝에서 거리)가 몇 가지인지. 단추가 없는 단계는 '없음' 한 가지로 침
function nextSpots(rows) {
    const set = new Set();
    rows.filter(r => r.no < STEPS.length).forEach(r => set.add(r.next ? r.next.right + '/' + r.next.fromBottom : '없음'));
    return { n: set.size, missing: rows.filter(r => r.no < STEPS.length && !r.next).length };
}
// 실험 × 기기 요약
function summarize(res) {
    const out = [];
    res.devices.forEach(dev => res.exps.forEach(e => {
        const rows = res.rows.filter(r => r.exp === e.exp && r.device === dev);
        if (!rows.length) return;
        const long = rows.filter(r => r.screens > RULES.screensMax), longest = rows.reduce((a, b) => (b.screens > a.screens ? b : a));
        const ns = nextSpots(rows), dialogs = (res.dialogs[e.exp] || { total: 0 }).total;
        const s = {
            exp: e.exp, name: e.name, device: dev, steps: rows.length,
            notShown: rows.filter(r => !r.panelShown).length,
            hOver: rows.filter(r => r.hOver > RULES.hOver).length, hOverMax: Math.max(...rows.map(r => r.hOver)),
            headH: Math.max(...rows.map(r => (r.headH == null ? 9999 : r.headH))),
            long: long.length, longest: { no: longest.no, screens: longest.screens, px: longest.pageH },
            small: Math.max(...rows.map(r => r.small)), smallSteps: rows.filter(r => r.small > 0).length, minBtn: Math.min(...rows.map(r => (r.minBtn == null ? 999 : r.minBtn))),
            nextSpots: ns.n, nextMissing: ns.missing, dialogs, banned: rows.reduce((a, r) => a + r.banned.length, 0),
        };
        // 그 기기에서는 단계 화면을 아예 보이지 않고 안내만 하는 페이지(스마트폰 진자의 노트북 분석 페이지를 폰으로 연 경우)는 '해당 없음'
        s.na = s.notShown === rows.length;
        const bad = [];
        if (s.notShown && !s.na) bad.push('단계가 안 열림');
        if (s.hOver) bad.push(ITEMS.hOver);
        if (!s.na && s.headH > RULES.headMax) bad.push(ITEMS.head);
        if (s.long) bad.push(ITEMS.screens);
        if (s.small) bad.push(ITEMS.btn);
        if (!s.na && (s.nextSpots > RULES.nextSpots || s.nextMissing)) bad.push(ITEMS.next);
        if (s.dialogs > RULES.dialogs) bad.push(ITEMS.dialogs);
        if (s.banned > RULES.banned) bad.push(ITEMS.banned);
        s.bad = bad; s.pass = !bad.length && !s.na; s.migrated = MIGRATED.indexOf(e.exp) >= 0;
        out.push(s);
    }));
    return out;
}
// 새 틀로 옮긴 실험이 어긴 것 (시험이 실패로 치는 것)
function violations(summary) {
    return summary.filter(s => s.migrated && !s.pass && !s.na).map(s => s.exp + ' · ' + DEVICES[s.device].name + ': ' + s.bad.join(', '));
}

// 열리지 않은 단계 (그 기기에서 안내만 하는 페이지는 뺌) — 옮긴 실험이든 아니든 있으면 안 됨
function notOpened(summary) {
    return summary.filter(s => s.notShown && !s.na).map(s => s.exp + ' · ' + DEVICES[s.device].name + ': 단계 ' + s.notShown + '개가 안 열림');
}

function table(summary, dev) {
    const head = '| 실험 | 가로 스크롤 | 머리 높이 | 한 화면 반 넘는 단계 | 가장 긴 단계 | 44px 보다 작은 단추 | \'다음\' 자리 | 기본 알림 창 | 쓰지 않는 말 | 지킴 |\n|---|---|---|---|---|---|---|---|---|---|\n';
    return head + summary.filter(s => s.device === dev).map(s => s.na ? '| ' + s.exp + ' | 이 기기에서는 단계 화면 없이 안내만 보임 (해당 없음) | | | | | | ' + s.dialogs + '곳 | ' + s.banned + '곳 | – |' : '| ' + [
        s.exp + (s.migrated ? ' (새 틀)' : ''),
        s.hOver ? s.hOver + '단계 (최대 ' + s.hOverMax + 'px)' : '없음',
        s.headH + 'px', s.long + ' / ' + s.steps,
        s.longest.no + '단계 ' + s.longest.screens + '화면 (' + s.longest.px + 'px)',
        s.small ? '단계 ' + s.smallSteps + '개에서, 많게는 ' + s.small + '개 (가장 작은 것 ' + s.minBtn + 'px)' : '없음',
        s.nextSpots + '가지' + (s.nextMissing ? ' (없는 단계 ' + s.nextMissing + ')' : ''),
        s.dialogs + '곳', s.banned + '곳', s.pass ? '✅' : (s.notShown ? '단계 ' + s.notShown + '개 안 열림' : (7 - s.bad.length) + ' / 7'),
    ].join(' | ') + ' |').join('\n') + '\n';
}
function markdown(res, summary, when) {
    const all = summary.filter(s => !s.na).length, pass = summary.filter(s => s.pass).length;
    const rows = res.rows.filter(r => r.panelShown), long = rows.filter(r => r.screens > RULES.screensMax).length;
    let md = '# 화면 계약: 지금 값 기록\n\n' +
        '보고서 실험 ' + res.exps.length + '개를 단계 7개, 기기 ' + res.devices.length + '종류로 열어 잰 값입니다(`node tools/screen-contract.cjs --write` 가 다시 씀, ' + when + ').\n' +
        '수업 없이 연 화면(자료 없음), 7단계 순서 기준입니다. 글꼴에 따라 px 값은 조금 달라질 수 있습니다.\n\n' +
        '## 기준\n\n' +
        '| 항목 | 기준 |\n|---|---|\n' +
        '| 가로 스크롤 | 없음 |\n| 머리 한 줄 | 단계 탭 위에 놓인 것 전체가 ' + RULES.headMax + 'px 안 |\n| 한 화면 반 | 단계 화면 길이가 화면 높이의 ' + RULES.screensMax + '배 안 |\n' +
        '| 단추 44px | 보이는 단추·고르기 칸 높이 ' + RULES.btnMin + 'px 이상 |\n| \'다음\' 자리 | 1~6단계의 \'다음\' 단추가 모두 있고 같은 자리 (자리 = 오른쪽 여백과 끝에서 거리. 단추 줄이 화면 아래에 붙어 다니는 실험 틀 페이지는 화면 아래에서, 나머지는 페이지 맨 아래에서 잼) |\n' +
        '| 기본 알림 창 | 그 페이지와 페이지가 부르는 스크립트에서 alert·confirm·prompt 0곳 |\n| 쓰지 않는 말 | 보이는 글에 `docs/GLOSSARY.md` 3. 의 말 0곳 |\n\n' +
        '새 실험 틀로 옮긴 실험(`tools/screen-contract.cjs` 의 `MIGRATED`)은 모두 지켜야 시험을 통과합니다. 지금은 ' + (MIGRATED.length ? MIGRATED.join(', ') : '아직 없음') + '.\n\n' +
        '## 한눈에\n\n' +
        '- 실험 × 기기 ' + all + '칸 가운데 모두 지킨 칸: **' + pass + '**\n' +
        '- 잰 단계 화면 ' + rows.length + '개 가운데 한 화면 반을 넘는 것: **' + long + '**\n' +
        '- 가로 스크롤이 생기는 단계 화면: **' + rows.filter(r => r.hOver > 0).length + '**\n' +
        '- 44px 보다 작은 단추가 있는 단계 화면: **' + rows.filter(r => r.small > 0).length + '**\n' +
        '- 사이트 전체 기본 알림 창: **' + res.site.total + '곳** (파일 ' + res.site.files + '개)\n\n';
    res.devices.forEach(dev => { md += '## ' + DEVICES[dev].label + '\n\n' + table(summary, dev) + '\n'; });
    return md;
}

// 화면 사진을 한눈에 보는 페이지 (기기 → 단계 → 실험 9개 나란히)
function shotsIndex(res, dir) {
    const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
    let h = '<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>화면 사진 묶음</title><style>' +
        'body{margin:0;padding:16px;font-family:system-ui,sans-serif;background:#f4f6f9;color:#1c2733}h1{font-size:22px;margin:0 0 4px}h2{font-size:19px;margin:22px 0 6px;position:sticky;top:0;background:#f4f6f9;padding:6px 0}h3{font-size:15px;margin:14px 0 6px;color:#4a5866}' +
        '.row{display:flex;gap:10px;overflow-x:auto;padding-bottom:8px;align-items:flex-start}figure{margin:0;flex:0 0 auto;background:#fff;border:1px solid #cfd8e3;border-radius:8px;overflow:hidden}' +
        'figcaption{font-size:12px;padding:4px 8px;display:flex;justify-content:space-between;gap:8px}figcaption .bad{color:#c62828}img{display:block;width:var(--w);height:auto;max-height:900px;object-fit:cover;object-position:top}' +
        'nav a{margin-right:12px}</style><h1>화면 사진 묶음</h1><p>실험 ' + res.exps.length + '개 · 단계 7개 · 기기 ' + res.devices.length + '종류. 사진을 누르면 크게 보입니다. 빨간 글은 화면 길이가 한 화면 반을 넘는 것입니다.</p><nav>' +
        res.devices.map(d => '<a href="#' + d + '">' + esc(DEVICES[d].label) + '</a>').join('') + '</nav>';
    res.devices.forEach(dev => {
        h += '<h2 id="' + dev + '">' + esc(DEVICES[dev].label) + '</h2>';
        STEPS.forEach((step, i) => {
            h += '<h3>' + (i + 1) + '. ' + esc(step) + '</h3><div class="row" style="--w:' + (dev === 'phone' ? 180 : 300) + 'px">';
            res.exps.forEach(e => {
                const r = res.rows.find(x => x.exp === e.exp && x.device === dev && x.step === step), f = dev + '/' + e.exp + '/' + (i + 1) + '-' + step + '.png';
                if (!r || !fs.existsSync(path.join(dir, f))) return;
                h += '<figure><a href="' + f + '"><img loading="lazy" src="' + f + '" alt="' + esc(e.exp + ' ' + step) + '"></a><figcaption><b>' + esc(e.exp) + '</b><span class="' + (r.screens > RULES.screensMax ? 'bad' : '') + '">' + r.screens + '화면</span></figcaption></figure>';
            });
            h += '</div>';
        });
        const more = (res.more || []).filter(m => m.device === dev && fs.existsSync(path.join(dir, dev, '_more', m.name + '.png')));
        if (more.length) {
            h += '<h3>그 밖의 화면 (연 첫 모습)</h3><div class="row" style="--w:' + (dev === 'phone' ? 180 : 300) + 'px">';
            more.forEach(m => { const f = dev + '/_more/' + m.name + '.png'; h += '<figure><a href="' + f + '"><img loading="lazy" src="' + f + '" alt="' + esc(m.name) + '"></a><figcaption><b>' + esc(m.name) + '</b><span class="' + (m.hOver ? 'bad' : '') + '">' + (m.hOver ? '가로 스크롤 ' + m.hOver + 'px' : '') + '</span></figcaption></figure>'; });
            h += '</div>';
        }
    });
    fs.writeFileSync(path.join(dir, 'index.html'), h + '</html>');
}

// ---- 두 사진 묶음 견주기 (앞 = 고치기 전, 뒤 = 고친 뒤) ----
// 파일이 한 글자도 다르지 않으면 '같음'. 다르면 점마다 견줘서, 색 차이가 아주 작고 점도 적으면 '그리기 잡음'(브라우저가 같은 화면을 그릴 때마다 생기는 차이), 그 밖은 '다름'
// 그리기 잡음 = 눈에 보이지 않을 만큼의 차이, 두 가지 가운데 하나일 때만 (색 차이는 0~255):
//   옅게 넓게: 색 차이 3 이하 · 300점 이하 (두 번 찍어 보면 372장 가운데 6~13장이 색 차이 1~2 · 44점 이하)
//   몇 점만: 색 차이 32 이하 · 30점 이하 (짙은 테두리의 둥근 모서리 — 발표 보기의 폰 틀에서 7~15점 · 색 차이 18)
// 글자 · 선이 바뀌면 색 차이가 100 을 넘고, 넓은 곳의 색이 조금 바뀌면 점이 수천이라 둘 다 '다름'이 된다
const NOISE = { faint: { max: 3, n: 300 }, few: { max: 32, n: 30 } };
const NOISE_TEXT = '색 차이 ' + NOISE.faint.max + ' 이하 · ' + NOISE.faint.n + '점 이하, 또는 색 차이 ' + NOISE.few.max + ' 이하 · ' + NOISE.few.n + '점 이하';
function classify(d) {
    if (!d) return 'same';
    if (d.size) return 'diff';   // 사진 크기가 다름 (화면 길이가 달라짐)
    if (d.n === 0) return 'same';
    return (d.max <= NOISE.faint.max && d.n <= NOISE.faint.n) || (d.max <= NOISE.few.max && d.n <= NOISE.few.n) ? 'noise' : 'diff';
}
function listPngs(dir) {
    const out = [];
    (function walk(d, rel) {
        fs.readdirSync(d, { withFileTypes: true }).forEach(x => {
            if (x.isDirectory()) walk(path.join(d, x.name), rel ? rel + '/' + x.name : x.name);
            else if (/\.png$/.test(x.name)) out.push(rel ? rel + '/' + x.name : x.name);
        });
    })(dir, '');
    return out.sort();
}
// 브라우저 안에서: 두 사진을 점마다 견줌 → 다른 점 수 · 가장 큰 색 차이 · 다른 곳을 감싼 네모 (mask = 다른 점을 빨갛게 칠한 그림)
async function diffInPage(a) {
    const load = s => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('사진을 못 읽음')); i.src = 'data:image/png;base64,' + s; });
    const ia = await load(a.a), ib = await load(a.b);
    if (ia.width !== ib.width || ia.height !== ib.height) return { size: [ia.width, ia.height, ib.width, ib.height] };
    const w = ia.width, h = ia.height;
    const px = img => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.drawImage(img, 0, 0); return g.getImageData(0, 0, w, h); };
    const da = px(ia).data, B = px(ib), db = B.data;
    let n = 0, max = 0, x0 = w, y0 = h, x1 = -1, y1 = -1;
    const out = a.mask ? new ImageData(w, h) : null;
    for (let i = 0; i < da.length; i += 4) {
        const d = Math.max(Math.abs(da[i] - db[i]), Math.abs(da[i + 1] - db[i + 1]), Math.abs(da[i + 2] - db[i + 2]), Math.abs(da[i + 3] - db[i + 3]));
        if (d) { n++; if (d > max) max = d; const k = i / 4, x = k % w, y = (k - x) / w; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
        if (out) { if (d) { out.data[i] = 220; out.data[i + 1] = 20; out.data[i + 2] = 20; } else { const v = 150 + (db[i] + db[i + 1] + db[i + 2]) / 3 * 0.4; out.data[i] = out.data[i + 1] = out.data[i + 2] = v; } out.data[i + 3] = 255; }
    }
    const r = { n, max, box: n ? [x0, y0, x1, y1] : null };
    if (out && n) { const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').putImageData(out, 0, 0); r.mask = c.toDataURL('image/png').split(',')[1]; }
    return r;
}
async function compareShots(dirA, dirB, opts) {
    opts = opts || {};
    const A = listPngs(dirA), B = listPngs(dirB), inB = new Set(B), inA = new Set(A);
    const res = { a: dirA, b: dirB, total: 0, same: 0, noise: [], diff: [], onlyA: A.filter(f => !inB.has(f)), onlyB: B.filter(f => !inA.has(f)) };
    const both = A.filter(f => inB.has(f)); res.total = both.length;
    const todo = both.filter(f => { if (fs.readFileSync(path.join(dirA, f)).equals(fs.readFileSync(path.join(dirB, f)))) { res.same++; return false; } return true; });
    if (todo.length) {
        const browser = opts.browser || await require('playwright').chromium.launch();
        try {
            const page = await browser.newPage();
            for (const f of todo) {
                const d = await page.evaluate(diffInPage, { a: fs.readFileSync(path.join(dirA, f)).toString('base64'), b: fs.readFileSync(path.join(dirB, f)).toString('base64'), mask: !!opts.out });
                const kind = classify(d), row = { file: f, n: d.n || 0, max: d.max || 0, box: d.box || null, size: d.size || null };
                if (kind === 'same') { res.same++; continue; }   // 파일은 다르지만(저장 방식) 점은 모두 같음
                if (opts.out && d.mask) { const m = path.join(opts.out, 'diff', f); fs.mkdirSync(path.dirname(m), { recursive: true }); fs.writeFileSync(m, Buffer.from(d.mask, 'base64')); row.mask = 'diff/' + f; }
                res[kind].push(row);
                if (opts.log) opts.log((kind === 'diff' ? '다름 ' : '잡음 ') + f);
            }
            await page.close();
        } finally { if (!opts.browser) await browser.close(); }
    }
    res.ok = !res.diff.length && !res.onlyA.length && !res.onlyB.length;
    if (opts.out) compareIndex(res, opts.out);
    return res;
}
const diffLine = r => r.file + ' — ' + (r.size ? '사진 크기가 다름 (' + r.size[0] + '×' + r.size[1] + ' → ' + r.size[2] + '×' + r.size[3] + ')' : r.n + '점, 색 차이 최대 ' + r.max + ', 자리 (' + r.box[0] + ',' + r.box[1] + ')~(' + r.box[2] + ',' + r.box[3] + ')');
function compareText(res) {
    let t = '두 사진 묶음 견주기\n  앞: ' + res.a + '\n  뒤: ' + res.b + '\n  함께 있는 사진 ' + res.total + '장: 같음 ' + res.same + '장 · 그리기 잡음 ' + res.noise.length + '장 · 다름 ' + res.diff.length + '장\n';
    if (res.diff.length) t += '\n다른 사진:\n' + res.diff.map(r => '  ' + diffLine(r)).join('\n') + '\n';
    if (res.noise.length) t += '\n그리기 잡음 (같다고 봄 — ' + NOISE_TEXT + '):\n' + res.noise.map(r => '  ' + diffLine(r)).join('\n') + '\n';
    if (res.onlyA.length) t += '\n앞에만 있는 사진 ' + res.onlyA.length + '장:\n  ' + res.onlyA.join('\n  ') + '\n';
    if (res.onlyB.length) t += '\n뒤에만 있는 사진 ' + res.onlyB.length + '장:\n  ' + res.onlyB.join('\n  ') + '\n';
    return t + '\n' + (res.ok ? '결과: 화면이 달라지지 않았어요.' : '결과: 달라진 화면이 있어요.');
}
// 다른 사진을 앞 · 뒤 · 다른 곳(빨간 점) 세 장으로 나란히 보는 페이지
function compareIndex(res, out) {
    fs.mkdirSync(out, { recursive: true });
    const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
    const rel = (dir, f) => esc(path.relative(out, path.join(dir, f)).split(path.sep).join('/'));
    let h = '<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>화면 사진 견주기</title><style>' +
        'body{margin:0;padding:16px;font-family:system-ui,sans-serif;background:#f4f6f9;color:#1c2733}h1{font-size:22px;margin:0 0 4px}h2{font-size:17px;margin:22px 0 6px}p{margin:4px 0}' +
        '.row{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;align-items:start}figure{margin:0;background:#fff;border:1px solid #cfd8e3;border-radius:8px;overflow:hidden}' +
        'figcaption{font-size:12px;padding:4px 8px}img{display:block;width:100%;height:auto}.ok{color:#1b6e3c}.bad{color:#c62828}</style><h1>화면 사진 견주기</h1>' +
        '<p>함께 있는 사진 ' + res.total + '장: 같음 ' + res.same + '장 · 그리기 잡음 ' + res.noise.length + '장 · 다름 ' + res.diff.length + '장</p>' +
        '<p class="' + (res.ok ? 'ok' : 'bad') + '"><b>' + (res.ok ? '화면이 달라지지 않았어요.' : '달라진 화면이 있어요.') + '</b></p>';
    const block = (title, list) => { if (!list.length) return; h += '<h2>' + title + ' ' + list.length + '장</h2>'; list.forEach(r => { h += '<p>' + esc(diffLine(r)) + '</p><div class="row"><figure><img loading="lazy" src="' + rel(res.a, r.file) + '" alt=""><figcaption>앞</figcaption></figure><figure><img loading="lazy" src="' + rel(res.b, r.file) + '" alt=""><figcaption>뒤</figcaption></figure>' + (r.mask ? '<figure><img loading="lazy" src="' + esc(r.mask) + '" alt=""><figcaption>다른 곳 (빨간 점)</figcaption></figure>' : '') + '</div>'; }); };
    block('다른 사진', res.diff); block('그리기 잡음 (같다고 봄)', res.noise);
    if (res.onlyA.length) h += '<h2>앞에만 있는 사진 ' + res.onlyA.length + '장</h2><p>' + res.onlyA.map(esc).join('<br>') + '</p>';
    if (res.onlyB.length) h += '<h2>뒤에만 있는 사진 ' + res.onlyB.length + '장</h2><p>' + res.onlyB.map(esc).join('<br>') + '</p>';
    fs.writeFileSync(path.join(out, 'index.html'), h + '</html>');
}

function parseArgs(argv) {
    const o = { devices: [] };
    for (let i = 0; i < argv.length; i++) {
        const a = argv[i], v = () => { if (i + 1 >= argv.length) throw new Error(a + ' 뒤에 값이 없어요'); return argv[++i]; };
        if (a === '--only') { o.only = v(); new RegExp(o.only); }
        else if (a === '--device') { o.devices = v().split(',').map(s => s.trim()).filter(Boolean); o.devices.forEach(d => { if (!DEVICES[d]) throw new Error('모르는 기기: ' + d + ' (phone | tablet | laptop | board)'); }); }
        else if (a === '--shots') o.shots = path.resolve(v());
        else if (a === '--scale') { o.scale = Number(v()); if (!(o.scale >= 1 && o.scale <= 3)) throw new Error('--scale 은 1~3'); }
        else if (a === '--json') o.json = path.resolve(v());
        else if (a === '--write') o.write = true;
        else if (a === '--more') o.more = true;
        else if (a === '--compare') { o.compare = [path.resolve(v()), path.resolve(v())]; }
        else if (a === '--out') o.out = path.resolve(v());
        else throw new Error('모르는 옵션: ' + a);
    }
    if (o.write && (o.only || o.devices.length)) throw new Error('--write 는 모든 실험·모든 기기를 잴 때만 (--only, --device 와 함께 쓰지 않아요)');
    if (o.compare && (o.shots || o.write || o.json || o.more || o.only || o.devices.length || o.scale)) throw new Error('--compare 는 --out 하고만 함께 써요 (사진은 먼저 --shots 로 찍어 둠)');
    if (o.out && !o.compare) throw new Error('--out 은 --compare 와 함께 써요');
    if (o.more && !o.shots) throw new Error('--more 는 --shots 와 함께 써요 (그 밖의 화면은 사진만 찍음)');
    if (o.more && o.write) throw new Error('--write 는 --more 없이');
    return o;
}

async function main() {
    let o; try { o = parseArgs(process.argv.slice(2)); } catch (e) { console.error(e.message); process.exit(2); }
    if (o.compare) {
        o.compare.forEach(d => { if (!fs.existsSync(d) || !fs.statSync(d).isDirectory()) { console.error('폴더가 없어요: ' + d); process.exit(2); } });
        const c = await compareShots(o.compare[0], o.compare[1], { out: o.out, log: s => process.stderr.write('  ' + s + '\n') });
        console.log(compareText(c));
        if (o.out) console.log('나란히 보기: ' + path.join(o.out, 'index.html'));
        process.exit(c.ok ? 0 : 1);
    }
    if (o.shots) fs.mkdirSync(o.shots, { recursive: true });
    const res = await measureAll(Object.assign({ log: s => process.stderr.write('  ' + s + '\n') }, o));
    const summary = summarize(res);
    res.devices.forEach(dev => { console.log('\n== ' + DEVICES[dev].label + ' ==\n' + table(summary, dev)); });
    console.log('사이트 전체 기본 알림 창: ' + res.site.total + '곳 (파일 ' + res.site.files + '개)');
    if (res.errors.length) console.log('\n페이지 오류 ' + res.errors.length + '건:\n  ' + res.errors.join('\n  '));
    if (res.more.length) {
        const wide = res.more.filter(m => m.hOver > 0), bad = res.more.filter(m => m.errors > 0);
        console.log('\n그 밖의 화면 ' + res.more.length + '장 (연 첫 모습, 사진만)' + (wide.length ? ' — 가로 스크롤: ' + wide.map(m => m.name + ' · ' + DEVICES[m.device].name + ' ' + m.hOver + 'px').join(', ') : ''));
        // 로그인 · 인터넷 없이 여는 화면이라 페이지 오류가 날 수 있다 — 실패로 치지 않고 알려만 줌 (내용은 --json)
        if (bad.length) console.log('  페이지 오류가 난 화면 ' + bad.length + '장: ' + Array.from(new Set(bad.map(m => m.name))).join(', '));
    }
    if (o.json) fs.writeFileSync(o.json, JSON.stringify({ rules: RULES, rows: res.rows, summary, dialogs: res.dialogs, site: res.site, errors: res.errors, more: res.more }, null, 1));
    if (o.shots) { shotsIndex(res, o.shots); console.log('\n화면 사진: ' + path.join(o.shots, 'index.html')); }
    if (o.write) {
        const d = new Date(), when = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
        fs.writeFileSync(path.join(REPO, 'docs/screen-contract.md'), markdown(res, summary, when));
        console.log('\n기록: docs/screen-contract.md');
    }
    const v = violations(summary), n = notOpened(summary);
    if (n.length) console.log('\n열리지 않은 단계:\n  ' + n.join('\n  '));
    if (v.length) console.log('\n새 틀로 옮긴 실험이 화면 계약을 어김:\n  ' + v.join('\n  '));
    if (v.length || n.length || res.errors.length) process.exit(1);
}

module.exports = { STEPS, DEVICES, RULES, ITEMS, MIGRATED, FIXED, NOISE, reportExps, moreScreens, isRedirectPage, pageUrl, bannedWords, countDialogs, pageDialogs, siteDialogs, fixedRandom, measureExp, shootMore, measureAll, judgeRow, nextSpots, summarize, violations, notOpened, table, markdown, parseArgs, classify, listPngs, compareShots, compareText };
if (require.main === module) main().catch(e => { console.error(e); process.exit(1); });
