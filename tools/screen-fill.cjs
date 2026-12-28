#!/usr/bin/env node
// 화면 채움 재기 도구 (2026-12-24 선생님 '고등학교 버전도 화면에 정보가 최소 70퍼센트 있도록')
//
// 수업 설명 장을 🎬 발표 보기 화면(개발자 모드의 예시 수업)에 풀이 앞 · 뒤로 하나씩 그려,
//   전자칠판의 설명 칸(.ls-slide — 설명 장이 들어가는 흰 칸)의 몇 % 에 정보가 놓였는지 잰다. 약속은 docs/ui-rules.md '화면 채움'.
// 재는 법
//   · 설명 칸을 세로 24줄의 격자로 나눈다(한 칸 ≈ 글 한 줄 높이, 가로 칸 수는 같은 크기의 정사각형이 되게).
//   · 글 줄, 그림 속 글과 도형(선은 지나가는 칸만), 사진, 입력 칸 · 단추, 테두리나 바탕색이 보이는 상자가 칸 넓이의 10 % 넘게 덮으면 '찬 칸'.
//     그림 틀(svg) 안의 빈 곳과 '🔧 선생님용' · 장 표시 점(아래 줄)은 세지 않는다.
//   · 채움(fill) = 찬 칸과 그 둘레 한 칸까지 센 비율 — 글 줄 사이 · 상자 둘레의 여백은 빈 곳으로 치지 않는다. 엄격(strict) = 찬 칸만 센 비율.
//   · 옆 학생 화면 · 아래 단추 줄은 재지 않는다(설명 칸만).
//   · 낱말 끊김(cut) = 그림 카드의 글에서 낱말 가운데가 끊겨 두 줄이 된 곳('프롬프/트').
//   · 넘침(over) = 본문이 제 칸을 넘음(설명 칸 밖으로 나가거나 아래 줄 쪽으로 내려옴). 겹침(hit) = 그 가운데 본문의 글 줄 · 상자가
//     아래 줄의 장 표시 점이나 '🔧 선생님용' 글자에 4px 넘게 겹쳐 눈에 보이는 것. 화면 채움(grow)을 쓰는 수업은 넘침이 0 이어야 한다.
// 쓰는 법
//   node tools/screen-fill.cjs vrocket                  # 실험 이름(여러 개). 없으면 화면 채움(grow)을 쓰는 수업 모두
//   node tools/screen-fill.cjs vrocket --lay solo       # ⬜ 설명만 화면으로 (기본 side = ⇔ 나란히: 전자칠판을 처음 열었을 때의 화면, both = 둘 다)
//   node tools/screen-fill.cjs vrocket --size 1366x768  # 화면 크기 (기본 1920x1080)
//   node tools/screen-fill.cjs vrocket --shots <폴더>   # 화면 사진 (--grid 를 더하면 찬 칸 · 빈 칸 격자를 겹쳐 그림)
//       --scale 2                                       #   사람에게 보여 줄 사진은 두 배로 또렷하게 (잰 값은 같음)
//   node tools/screen-fill.cjs vrocket --repo <폴더>    # 다른 폴더에 받아 둔 저장소를 잼 (고치기 전 main 과 견줄 때)
//   node tools/screen-fill.cjs vrocket --min 70         # 채움이 이 값보다 낮거나 넘친 화면이 있으면 실패(끝 코드 1)
//   node tools/screen-fill.cjs vrocket --json <파일>    # 화면마다 잰 값 전체
// 저장소 파일만 읽는다(가짜 주소 https://lab.test). 자료는 그 탭의 메모리(개발자 모드)에만 있고 진짜 저장소에는 가지 않는다.
'use strict';
const fs = require('node:fs'), path = require('node:path');
let REPO = path.join(__dirname, '..');   // --repo 로 바꿀 수 있음
const ORIGIN = 'https://lab.test';
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.cjs': 'application/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif', '.woff2': 'font/woff2', '.ico': 'image/x-icon' };
const LAYS = { side: '⇔ 나란히', solo: '⬜ 설명만' };
const ROWS = 24;

// 화면 채움(grow)을 쓰는 수업: js/lesson-content/<실험>.js 의 lesson.grow
function growLessons() {
    return fs.readdirSync(path.join(REPO, 'js/lesson-content')).filter(f => f.endsWith('.js')).map(f => f.slice(0, -3))
        .filter(k => { const d = require(path.join(REPO, 'js/lesson-content', k + '.js')), l = d && (d.lesson || d); return !!(l && l.grow); }).sort();
}

/* 브라우저 안에서 도는 함수: root(설명 칸)를 격자로 나눠 찬 칸을 센다. opt = { rows, skip(세지 않을 곳 선택자), show(격자를 겹쳐 그림) } */
function fillInPage(root, opt) {
    opt = opt || {};
    const R = root.getBoundingClientRect();
    const rows = opt.rows || 24, ch = R.height / rows, cols = Math.max(1, Math.round(R.width / ch)), cw = R.width / cols;
    const ink = new Uint8Array(cols * rows), full = new Uint8Array(cols * rows);   // ink = 글 · 그림만, full = 상자까지
    const skip = opt.skip || '.ls-note, .ls-dots, [hidden]';
    const visible = el => { for (let e = el; e && e !== root.parentElement; e = e.parentElement) { const s = getComputedStyle(e); if (s.display === 'none' || s.visibility === 'hidden' || +s.opacity < 0.05) return false; } return true; };
    // 네모 r 이 칸 넓이의 min(기본 10 %) 넘게 덮는 칸에 표시
    const mark = (g, r, min) => {
        const x0 = Math.max(R.left, r.left), x1 = Math.min(R.right, r.right), y0 = Math.max(R.top, r.top), y1 = Math.min(R.bottom, r.bottom);
        if (x1 - x0 < 1 || y1 - y0 < 1) return;
        const c0 = Math.floor((x0 - R.left) / cw), c1 = Math.min(cols - 1, Math.floor((x1 - R.left - 0.01) / cw)), r0 = Math.floor((y0 - R.top) / ch), r1 = Math.min(rows - 1, Math.floor((y1 - R.top - 0.01) / ch));
        for (let y = r0; y <= r1; y++) for (let x = c0; x <= c1; x++) {
            const ox = Math.min(x1, R.left + (x + 1) * cw) - Math.max(x0, R.left + x * cw), oy = Math.min(y1, R.top + (y + 1) * ch) - Math.max(y0, R.top + y * ch);
            if (ox * oy >= (min == null ? 0.1 : min) * cw * ch) g[y * cols + x] = 1;
        }
    };
    const both = (r, min) => { mark(ink, r, min); mark(full, r, min); };
    // 글: 줄마다 놓인 자리
    const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); let n;
    while ((n = tw.nextNode())) {
        if (!n.data.trim()) continue; const p = n.parentElement;
        if (!p || p.closest('svg, script, style') || (skip && p.closest(skip)) || !visible(p)) continue;
        const rg = document.createRange(); rg.selectNodeContents(n);
        for (const r of rg.getClientRects()) both(r);
    }
    // 그림(svg): 안의 글 · 도형 하나하나가 놓인 자리만 (그림 틀 안의 빈 곳은 세지 않음). 선은 지나가는 칸만
    const clear = c => !c || c === 'none' || c === 'transparent' || /rgba\(.*,\s*0\)$/.test(c);
    const whiteish = c => { const m = /rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(c || ''); return m && +m[1] > 244 && +m[2] > 244 && +m[3] > 244; };
    let minText = 1e9;   // 그림 속 가장 작은 글자 크기(px) — 키우다가 그림 글이 작아지지 않았는지 볼 때
    root.querySelectorAll('svg').forEach(sv => {
        if ((sv.parentElement && sv.parentElement.closest('svg')) || (skip && sv.closest(skip)) || !visible(sv)) return;
        const SR = sv.getBoundingClientRect(); if (SR.width < 4 || SR.height < 4) return;
        const area = SR.width * SR.height;
        sv.querySelectorAll('text, rect, circle, ellipse, line, path, polygon, polyline, image').forEach(el => {
            const r = el.getBoundingClientRect(); if (r.width < 0.5 && r.height < 0.5) return;
            const tag = el.tagName.toLowerCase(), cs = getComputedStyle(el), m = el.getScreenCTM();
            if (tag === 'text') { if ((el.textContent || '').trim()) { both(r); minText = Math.min(minText, parseFloat(cs.fontSize) * (m ? Math.hypot(m.a, m.b) : 1)); } return; }
            if (tag === 'image') { both(r); return; }
            const hasFill = !clear(cs.fill), hasStroke = !clear(cs.stroke) && parseFloat(cs.strokeWidth) > 0;
            if (!hasFill && !hasStroke) return;
            if (tag === 'line' || !hasFill) {
                let len = 0; try { len = el.getTotalLength(); } catch (e) { len = 0; }
                if (!len || !m) { both(r, 0); return; }
                const k = Math.hypot(m.a, m.b) || 1, step = Math.max(1, (cw / 3) / k);
                for (let d = 0; d <= len; d += step) { const p = el.getPointAtLength(d), x = m.a * p.x + m.c * p.y + m.e, y = m.b * p.x + m.d * p.y + m.f; both({ left: x - 1.5, right: x + 1.5, top: y - 1.5, bottom: y + 1.5 }, 0); }
                return;
            }
            if (r.width * r.height > 0.3 * area) { if (hasStroke || !whiteish(cs.fill)) mark(full, r); return; }   // 그림 속 큰 바탕은 상자로
            both(r);
        });
    });
    root.querySelectorAll('img, canvas, video, input, textarea, select, button').forEach(el => { if ((skip && el.closest(skip)) || !visible(el)) return; const r = el.getBoundingClientRect(); if (r.width >= 4 && r.height >= 4) both(r); });
    // 상자: 바탕색이나 테두리가 보이는 칸 (설명 칸을 거의 다 덮는 틀은 빼고)
    const rootBg = getComputedStyle(root).backgroundColor;
    root.querySelectorAll('*').forEach(el => {
        if (el.closest('svg') || (skip && el.closest(skip)) || !visible(el)) return;
        const s = getComputedStyle(el), r = el.getBoundingClientRect();
        if (r.width < 8 || r.height < 8 || r.width * r.height > 0.6 * R.width * R.height) return;
        const bg = !clear(s.backgroundColor) && s.backgroundColor !== rootBg;
        const bd = ['Top', 'Right', 'Bottom', 'Left'].filter(k => parseFloat(s['border' + k + 'Width']) >= 1 && s['border' + k + 'Style'] !== 'none' && !clear(s['border' + k + 'Color'])).length >= 2;
        if (bg || bd) mark(full, r);
    });
    // 채움: 찬 칸에서 한 칸 안에 있는 칸까지
    const near = new Uint8Array(cols * rows);
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
        let on = 0;
        for (let dy = -1; dy <= 1 && !on; dy++) for (let dx = -1; dx <= 1 && !on; dx++) { const yy = y + dy, xx = x + dx; if (yy >= 0 && yy < rows && xx >= 0 && xx < cols && full[yy * cols + xx]) on = 1; }
        near[y * cols + x] = on;
    }
    document.querySelectorAll('.__screen-fill').forEach(e => e.remove());
    if (opt.show) {   // 격자를 겹쳐 그림: 초록 = 글 · 그림, 파랑 = 상자, 노랑 = 둘레 한 칸, 빨강 = 빈 칸
        const o = document.createElement('div'); o.className = '__screen-fill';
        o.style.cssText = 'position:fixed;left:' + R.left + 'px;top:' + R.top + 'px;width:' + R.width + 'px;height:' + R.height + 'px;pointer-events:none;z-index:99999';
        let h = '';
        for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) { const i = y * cols + x; h += '<i style="position:absolute;left:' + (x * cw) + 'px;top:' + (y * ch) + 'px;width:' + (cw - 1) + 'px;height:' + (ch - 1) + 'px;background:' + (ink[i] ? 'rgba(46,125,50,.22)' : full[i] ? 'rgba(21,101,192,.18)' : near[i] ? 'rgba(255,193,7,.16)' : 'rgba(198,40,40,.26)') + '"></i>'; }
        o.innerHTML = h; document.body.appendChild(o);
    }
    const pct = g => Math.round(1000 * g.reduce((a, b) => a + b, 0) / g.length) / 10;
    return { cols, rows, fill: pct(near), strict: pct(full), ink: pct(ink), minText: minText > 1e8 ? null : Math.round(minText * 10) / 10 };
}

/* 브라우저 안에서 도는 함수: 본문(.ls-main)의 글 줄 · 상자가 아래 줄의 장 표시 점 · '🔧 선생님용' 글자와 겹쳐 보이는지.
   겹친 것의 이름 목록을 돌려줌(없으면 []). 빈 자리로 조금 내려온 것 · 닿기만 한 것(깊이 4px 아래)은 세지 않는다 */
function footHitInPage(el, minDepth) {
    const main = el.querySelector('.ls-main'), dots = el.querySelector('.ls-foot .ls-dots'), mark = el.querySelector('.ls-foot summary');
    if (!main) return [];
    const targets = [], rects = [];
    if (dots) targets.push(['점', dots.getBoundingClientRect()]);
    if (mark) { const rg = document.createRange(); rg.selectNodeContents(mark); targets.push(['선생님용', rg.getBoundingClientRect()]); }
    const tw = document.createTreeWalker(main, NodeFilter.SHOW_TEXT);
    for (let n; (n = tw.nextNode());) { if (!n.nodeValue.trim()) continue; const rg = document.createRange(); rg.selectNodeContents(n); for (const c of rg.getClientRects()) rects.push(c); }
    main.querySelectorAll('*').forEach(n => {
        const cs = getComputedStyle(n);
        if (cs.display === 'none' || cs.visibility === 'hidden') return;
        const box = (parseFloat(cs.borderTopWidth) > 0 && cs.borderTopStyle !== 'none') || (cs.backgroundColor !== 'rgba(0, 0, 0, 0)' && cs.backgroundColor !== 'transparent');
        if (box || n.tagName === 'IMG' || n.tagName === 'svg') rects.push(n.getBoundingClientRect());
    });
    const depth = (a, b) => Math.min(Math.min(a.right, b.right) - Math.max(a.left, b.left), Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
    return targets.filter(t => t[1].width > 0 && t[1].height > 0 && rects.some(c => c.width > 1 && c.height > 1 && depth(c, t[1]) >= (minDepth || 4))).map(t => t[0]);
}

/* 브라우저 안에서 도는 함수: 그림 카드 글(.ls-step-t)에서 낱말 가운데가 끊긴 곳 — '프롬프/트' 처럼 끊긴 자리를 / 로 적어 돌려줌(없으면 []) */
function cutWordsInPage(el) {
    const out = [], letter = /[\p{L}\p{N}]/u;
    el.querySelectorAll('.ls-step-t').forEach(card => {
        const tw = document.createTreeWalker(card, NodeFilter.SHOW_TEXT);
        for (let t; (t = tw.nextNode());) for (let i = 0, top = null; i < t.data.length; i++) {
            const rg = document.createRange(); rg.setStart(t, i); rg.setEnd(t, i + 1);
            const r = rg.getClientRects()[0]; if (!r || !r.width) { top = null; continue; }
            if (top != null && r.top - top > r.height / 2 && letter.test(t.data[i - 1]) && letter.test(t.data[i])) out.push(t.data.slice(0, i).split(/\s/).pop() + '/' + t.data.slice(i).split(/\s/)[0]);
            top = r.top;
        }
    });
    return out;
}

async function context(browser, size, scale) {
    const ctx = await browser.newContext({ viewport: { width: size[0], height: size[1] }, deviceScaleFactor: scale || 1, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.route('**/*', route => {
        const u = new URL(route.request().url());
        if (u.origin !== ORIGIN) return route.fulfill({ contentType: 'application/javascript', body: '' });
        const file = path.join(REPO, decodeURIComponent(u.pathname));
        if (!file.startsWith(REPO) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return route.fulfill({ status: 404, body: '' });
        return route.fulfill({ contentType: TYPES[path.extname(file)] || 'application/octet-stream', body: fs.readFileSync(file) });
    });
    await ctx.addInitScript({ content: 'window.__screenFill = ' + fillInPage.toString() + ';window.__footHit = ' + footHitInPage.toString() + ';window.__cutWords = ' + cutWordsInPage.toString() + ';' });
    return ctx;
}

/* 발표 보기 화면을 엶 (개발자 모드의 예시 수업). page 와 pageerror 목록을 돌려줌 */
async function open(browser, exp, opts) {
    opts = opts || {};
    const ctx = await context(browser, opts.size || [1920, 1080], opts.scale), page = await ctx.newPage(), errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(ORIGIN + '/projects/class-teacher.html?demo=1#class=' + ('cdemo' + exp).padEnd(24, '0') + '&view=present');   // js/lab-store.js demoPad 와 같게
    await page.waitForSelector('#pSlides .ls-slide', { timeout: 30000 });
    await page.waitForTimeout(600);
    return { ctx, page, errors };
}
/* 화면 배치: side(⇔ 나란히) · solo(⬜ 설명만) */
async function layout(page, lay) {
    const side = await page.evaluate(() => document.getElementById('presentPane').classList.contains('lay-side'));
    if ((lay === 'side') !== side) { await page.click('#btnPLayout'); await page.waitForTimeout(400); }
}
/* 설명 장 하나를 설명 칸에 그려 잰다. slide = 장(내용 파일의 것 또는 시험이 만든 것), pos = { i, n, stageName } */
function drawAndMeasure(page, o) {
    return page.evaluate(o => {
        const d = o.slide ? null : LessonContent.get(o.exp), sl = o.slide || d.stages[o.stage][o.i], box = document.getElementById('pSlides');
        box.innerHTML = LessonSlides.render(sl, !!o.rev, { i: o.i || 0, n: o.n || 1, stageName: o.stageName || (o.slide ? '' : (ClassCloud.stepName(o.exp, o.stage, '') || o.stage)) });
        const scale = LessonSlides.fit(box), el = box.querySelector('.ls-slide'), main = el.querySelector('.ls-main');
        const f = window.__screenFill(el, { rows: o.rows, show: !!o.show });
        const lines = n => { const cs = getComputedStyle(n), lh = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.2; return Math.round(n.offsetHeight / lh); };
        return Object.assign(f, {
            scale, over: el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1 || (!!main && (main.scrollHeight > main.clientHeight + 1 || main.scrollWidth > main.clientWidth + 1)),
            hit: window.__footHit(el), cut: window.__cutWords(el), titleLines: lines(el.querySelector('.ls-title')), labelLines: [...el.querySelectorAll('.ls-step-t')].map(lines)
        });
    }, o);
}
/* 한 수업의 모든 화면(장마다 풀이 앞 · 뒤)을 잰다 → [{ stage, i, rev, title, fill, strict, ink, scale, over, hit, cut, minText, lay }] */
async function measure(browser, exp, opts) {
    opts = opts || {};
    const { ctx, page, errors } = await open(browser, exp, opts), rows = [];
    try {
        const list = await page.evaluate(e => { const d = LessonContent.get(e), o = []; Object.keys(d.stages).forEach(k => d.stages[k].forEach((sl, i) => o.push({ stage: k, i, n: d.stages[k].length, rev: !!(sl.reveal || sl.revealImg), title: String(sl.title).replace(/<[^>]+>/g, '') }))); return o; }, exp);
        for (const lay of (opts.lays || ['side'])) {
            await layout(page, lay);
            for (const s of list) for (const rev of (s.rev ? [false, true] : [false])) {
                const r = await drawAndMeasure(page, { exp, stage: s.stage, i: s.i, n: s.n, rev, rows: ROWS, show: !!(opts.shots && opts.grid) });
                rows.push({ exp, lay, stage: s.stage, i: s.i + 1, rev, title: s.title, fill: r.fill, strict: r.strict, ink: r.ink, scale: r.scale, over: r.over, hit: r.hit, cut: r.cut, minText: r.minText });
                if (opts.shots) { fs.mkdirSync(opts.shots, { recursive: true }); await page.screenshot({ path: path.join(opts.shots, [exp, lay, s.stage + (s.i + 1) + (rev ? 'r' : '')].join('-') + '.jpg'), type: 'jpeg', quality: 70 }); }
            }
        }
        if (errors.length) throw new Error(exp + ' 화면 오류: ' + errors.join(' / '));
    } finally { await ctx.close(); }
    return rows;
}
/* 요약: 화면 수 · 평균 · 가장 낮은 값 · min 보다 낮은 화면 · 넘친 화면 · 그 가운데 아래 줄과 겹쳐 보이는 화면 · 카드 글의 낱말이 끊긴 화면 */
function summary(rows, min) {
    const avg = k => Math.round(10 * rows.reduce((a, r) => a + r[k], 0) / Math.max(1, rows.length)) / 10;
    const name = r => r.stage + r.i + (r.rev ? ' 풀이' : '') + ' ' + r.title;
    return { n: rows.length, fill: avg('fill'), strict: avg('strict'), lowest: rows.length ? Math.min(...rows.map(r => r.fill)) : 0,
        low: rows.filter(r => r.fill < (min == null ? 70 : min)).map(r => name(r) + ' ' + r.fill + ' %'), over: rows.filter(r => r.over).map(name),
        hit: rows.filter(r => r.hit && r.hit.length).map(r => name(r) + ' — ' + r.hit.join(' · ') + '과 겹침'),
        cut: rows.filter(r => r.cut && r.cut.length).map(r => name(r) + ' — ' + r.cut.join(' · ')) };
}

async function main() {
    const a = process.argv.slice(2), val = (k, d) => (a.includes(k) ? a[a.indexOf(k) + 1] : d);
    const flags = new Set(['--lay', '--size', '--shots', '--min', '--json', '--scale', '--repo']), exps = a.filter((x, i) => !x.startsWith('--') && !flags.has(a[i - 1]));
    const lay = val('--lay', 'side'), lays = lay === 'both' ? ['side', 'solo'] : [lay], size = val('--size', '1920x1080').split('x').map(Number), min = a.includes('--min') ? Number(val('--min')) : null;
    if (lays.some(l => !LAYS[l]) || size.length !== 2 || size.some(n => !(n > 0))) { console.error('쓰는 법은 파일 맨 위 설명을 보기.'); process.exit(2); }
    if (a.includes('--repo')) { REPO = path.resolve(val('--repo')); if (!fs.existsSync(path.join(REPO, 'js/lesson-slides.js'))) { console.error('저장소 폴더가 아님: ' + REPO); process.exit(2); } }
    const { chromium } = require('playwright'), browser = await chromium.launch(), all = [];
    let bad = 0;
    try {
        for (const exp of (exps.length ? exps : growLessons())) {
            const rows = await measure(browser, exp, { lays, size, shots: val('--shots', ''), grid: a.includes('--grid'), scale: Number(val('--scale', '1')) || 1 });
            all.push(...rows);
            for (const l of lays) {
                const s = summary(rows.filter(r => r.lay === l), min == null ? 70 : min);
                console.log(exp + ' · ' + LAYS[l] + ' · ' + size.join('×') + ': 화면 ' + s.n + '개 · 채움 평균 ' + s.fill + ' % (엄격 ' + s.strict + ' %) · 가장 낮은 화면 ' + s.lowest + ' % · ' + (min == null ? 70 : min) + ' % 아래 ' + s.low.length + '개 · 넘침 ' + s.over.length + '개' + (s.over.length ? '(그 가운데 아래 줄과 겹쳐 보임 ' + s.hit.length + '개)' : ''));
                s.low.forEach(t => console.log('    ▽ ' + t)); s.over.forEach(t => console.log('    ✖ 넘침: ' + t)); s.hit.forEach(t => console.log('    ✖ 겹침: ' + t)); s.cut.forEach(t => console.log('    ✖ 낱말 끊김: ' + t));
                if (min != null && (s.low.length || s.over.length)) bad++;
            }
        }
    } finally { await browser.close(); }
    if (a.includes('--json')) fs.writeFileSync(val('--json'), JSON.stringify(all, null, 1));
    if (bad) process.exit(1);
}

if (require.main === module) main().catch(e => { console.error(e); process.exit(1); });
module.exports = { ROWS, LAYS, growLessons, fillInPage, footHitInPage, cutWordsInPage, open, layout, drawAndMeasure, measure, summary };
