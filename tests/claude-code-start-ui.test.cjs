// Claude Code 시작 안내 한 장(projects/claude-code-start.html) — 2026-12-28 교사 연수 주제 맞춤 검토 제안 7
// 왜: 연수 마지막 장의 QR 로 폰에서 여는 페이지라 ① 폰에서 한눈에(네 칸 접힘 · 가로 스크롤 없음 · 단추 44px) 보여야 하고,
//     ② 적어 둔 설치 명령 · 바깥 링크가 공식 주소(claude.ai · claude.com)에서 벗어나면 안 됨(명령 한 줄을 그대로 붙여 넣는 글이므로).
// 적은 사실(요금제 이름 · 화면 이름 · 설치 명령)은 2026-12-28 에 공식 문서에서 확인한 것 — 문서가 바뀌어 고칠 때는 이 시험의 명령도 함께 고침.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), http = require('node:http');
let chromium = null, devices = null; try { ({ chromium, devices } = require('playwright')); } catch (e) { /* 없으면 화면 시험은 건너뜀 */ }
const REPO = path.join(__dirname, '..');
const FILE = 'projects/claude-code-start.html';
const html = fs.readFileSync(path.join(REPO, FILE), 'utf8');

test('머리: viewport 바로 다음에 lab-base.css · lab-ui.js, 바깥 스크립트 없음', () => {
    assert.match(html, /<meta name="viewport"[^>]*>\s*<link rel="stylesheet" href="\.\.\/css\/lab-base\.css">\s*<script src="\.\.\/js\/lab-ui\.js"><\/script>/);
    const scripts = [...html.matchAll(/<script[^>]*\ssrc="([^"]+)"/g)].map(m => m[1]);
    assert.deepEqual(scripts, ['../js/lab-ui.js'], '읽는 페이지: 불러오는 스크립트는 공통 파일 하나');
    assert.doesNotMatch(html, /\balert\(|\bconfirm\(|\bprompt\(/, '브라우저 기본 알림 창을 쓰지 않음');
});

test('설치 명령 · 바깥 링크는 공식 주소만, 안쪽 링크는 있는 파일만', () => {
    // 그대로 붙여 넣는 명령 두 줄(2026-12-28 code.claude.com/docs/ko/quickstart 에서 확인)
    const cmds = [...html.matchAll(/<span class="cc-cmd"><b>[^<]*<\/b>([^<]+)<\/span>/g)].map(m => m[1].trim());
    assert.deepEqual(cmds, ['curl -fsSL https://claude.ai/install.sh | bash', 'irm https://claude.ai/install.ps1 | iex']);
    // 페이지에 적힌 모든 http 주소(링크 · 글 · 명령)는 공식 주소
    const OFFICIAL = ['claude.ai', 'claude.com', 'code.claude.com', 'academy.claude.com', 'support.claude.com'];
    const body = html.slice(html.indexOf('<body'));
    const urls = [...body.matchAll(/https?:\/\/[^\s"'<>)]+/g)].map(m => m[0]);
    assert.ok(urls.length >= 7, '공식 안내 링크가 있음');
    urls.forEach(u => { assert.ok(u.startsWith('https://'), 'https 만: ' + u); assert.ok(OFFICIAL.includes(new URL(u).hostname), '공식 주소가 아님: ' + u); });
    // 새 창으로 여는 바깥 링크에는 rel="noopener"
    [...body.matchAll(/<a [^>]*href="https:[^>]*>/g)].forEach(m => assert.match(m[0], /target="_blank" rel="noopener"/, m[0]));
    // 안쪽 링크
    const inner = [...body.matchAll(/<a [^>]*href="([^"#]+)"/g)].map(m => m[1]).filter(h => !/^https?:/.test(h));
    assert.ok(inner.includes('training.html') && inner.includes('../index.html'));
    inner.forEach(h => assert.ok(fs.existsSync(path.join(REPO, 'projects', h)), '없는 파일로 가는 링크: ' + h));
    // 값(요금)은 Pro 하나만 확인한 날과 함께 — 자주 바뀌므로 나머지는 공식 요금 안내를 가리킴 (2027-01-01 연수 가상 검증: '대략값이라도')
    assert.deepEqual(body.replace(/<[^>]+>/g, ' ').match(/\$\s?\d+|\d+\s?(달러|원)(?![가-힣])/g), ['20달러'], '요금은 Pro 하나만');
    assert.match(body, /요금 · 나눠 주기는 2027-01-01/);
    assert.match(body, /확인한 날: 2026-12-28/);
});

test('연수 화면에서 이 페이지로 가는 길: 마무리의 정리 · ✏️ 내 수업 탭', () => {
    const page = fs.readFileSync(path.join(REPO, 'projects/training.html'), 'utf8');
    assert.equal((page.match(/href="claude-code-start\.html"/g) || []).length, 2);
});

function statServer() {
    return http.createServer((req, res) => {
        const p = path.join(REPO, decodeURIComponent(new URL(req.url, 'http://x').pathname));
        fs.readFile(p, (e, d) => { if (e) { res.writeHead(404); return res.end(); }
            res.writeHead(200, { 'Content-Type': ({ '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' }[path.extname(p)] || 'text/plain') + '; charset=utf-8' }); res.end(d); });
    });
}

test('화면: 노트북은 네 칸 모두 펼침 · 폰은 접어 두고 누른 칸만 · 가로 스크롤 없음 · 단추 44px · 복사 단추', { skip: !chromium && 'playwright 없음', timeout: 120000 }, async () => {
    const stat = statServer();
    await new Promise(r => stat.listen(0, r));
    const URL_ = 'http://127.0.0.1:' + stat.address().port + '/' + FILE;
    const browser = await chromium.launch(), errors = [];
    const open = async (opt, name) => {
        const c = await browser.newContext(opt);
        await c.route(u => !/^http:\/\/127\.0\.0\.1/.test(u.href), r => r.abort());
        const pg = await c.newPage();
        pg.on('pageerror', e => errors.push(name + ': ' + e.message));
        pg.on('dialog', d => { errors.push(name + ': 브라우저 기본 창 ' + d.message()); d.accept(); });
        await pg.goto(URL_); await pg.waitForLoadState('load');
        return pg;
    };
    const measure = pg => pg.evaluate(() => ({
        over: document.documentElement.scrollWidth - innerWidth,
        open: [...document.querySelectorAll('details[data-phone-fold]')].map(d => d.open),
        small: [...document.querySelectorAll('a.cc-btn, button, a.back, details > summary')].filter(e => e.offsetParent && getComputedStyle(e).pointerEvents !== 'none' && e.getBoundingClientRect().height < 44).map(e => e.textContent.trim().slice(0, 16) + ' ' + Math.round(e.getBoundingClientRect().height)),
        cols: getComputedStyle(document.querySelector('.cc-grid')).gridTemplateColumns.split(' ').length
    }));
    try {
        // 노트북 1366 × 768: 모두 펼쳐 두 칸
        const L = await open({ viewport: { width: 1366, height: 768 } }, '노트북');
        let m = await measure(L);
        assert.deepEqual([m.over, m.open, m.small, m.cols], [0, [true, true, true, true, true], [], 2]);
        // 폰: 네 칸이 접혀 한 화면 남짓, 누른 칸만 펼쳐짐
        const P = await open(devices['iPhone 13'], '폰');
        m = await measure(P);
        assert.deepEqual([m.over, m.open, m.small, m.cols], [0, [false, false, false, false, false], [], 1]);
        const h = await P.evaluate(() => document.documentElement.scrollHeight / innerHeight);
        assert.ok(h <= 1.5, '폰 첫 화면: 1.5화면 안 (' + h.toFixed(2) + ')');
        for (let i = 0; i < 5; i++) {
            await P.locator('details[data-phone-fold] > summary').nth(i).click();
            m = await measure(P);
            assert.deepEqual([m.over, m.open[i], m.small], [0, true, []], (i + 1) + '번 칸을 펼친 화면');
            await P.locator('details[data-phone-fold] > summary').nth(i).click();
        }
        // 가로로 돌린 큰 폰(915 × 412, 예: 갤럭시 울트라): 넓은 화면 배치(두 칸)가 되어도 폰이라 접혀 있으므로 제목 줄을 눌러 펼 수 있어야 함
        //   (넓은 화면에서는 제목 줄이 누르는 곳이 아니게 해 두었는데, 폰까지 그러면 접힌 칸을 열 길이 없음)
        const W = await open(Object.assign({}, devices['Galaxy S9+'], { viewport: { width: 915, height: 412 } }), '가로로 돌린 큰 폰');
        m = await measure(W);
        assert.deepEqual([m.over, m.open, m.small, m.cols], [0, [false, false, false, false, false], [], 2]);
        for (let i = 0; i < 5; i++) {
            await W.locator('details[data-phone-fold] > summary').nth(i).tap({ timeout: 5000 });
            m = await measure(W);
            assert.deepEqual([m.over, m.open[i], m.small], [0, true, []], '가로 폰 ' + (i + 1) + '번 칸을 펼친 화면');
        }
        // 가장 좁은 폰(375px)에서 모두 펼쳐도 가로 스크롤 없음
        const S = await open({ viewport: { width: 375, height: 667 } }, '375');
        await S.evaluate(() => document.querySelectorAll('details').forEach(d => { d.open = true; }));
        m = await measure(S);
        assert.deepEqual([m.over, m.small], [0, []]);
        // 📋 복사: 클립보드에 부탁 글이 들어가고 옆에 알림 한 줄
        const C = await browser.newContext({ viewport: { width: 1366, height: 768 }, permissions: ['clipboard-read', 'clipboard-write'] });
        const cp = await C.newPage(); await cp.goto(URL_);
        await cp.click('[data-copy="cc-ask"]');
        await cp.waitForFunction(() => /복사함/.test(document.querySelector('[data-copy-msg="cc-ask"]').textContent));
        const clip = await cp.evaluate(() => navigator.clipboard.readText());
        assert.match(clip, /^\[할 일\]/);
        assert.match(clip, /\[꼭 지킬 것\][\s\S]*\[이룰 결과: 이것이 되면 끝\][\s\S]*\[확인 방법\]/, '부탁 글 세 칸 + 확인 방법');
        await cp.click('[data-copy="cc-rule"]');
        await cp.waitForFunction(() => /복사함/.test(document.querySelector('[data-copy-msg="cc-rule"]').textContent));
        assert.match(await cp.evaluate(() => navigator.clipboard.readText()), /^# 작업 안내/);
        // 2026-12-29: 클립보드를 쓰지 못하는 브라우저에서도 복사됨(글을 선택해 예전 방식으로). 그것도 안 되면 글을 선택해 두고 알림
        //   — 이 페이지는 QR 로 폰에서 열기도 하므로, 폰 · 태블릿에는 'Ctrl + C' 대신 '길게 눌러 복사'
        await cp.evaluate(() => { window.__clip = navigator.clipboard; Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true }); });
        await cp.click('[data-copy="cc-ask"]');
        await cp.waitForFunction(() => /복사함/.test(document.querySelector('[data-copy-msg="cc-ask"]').textContent));
        assert.match(await cp.evaluate(() => window.__clip.readText()), /^\[할 일\]/, '클립보드 기능이 없어도 복사됨');
        await cp.evaluate(() => { document.execCommand = () => false; });
        await cp.click('[data-copy="cc-rule"]');
        assert.equal(await cp.textContent('[data-copy-msg="cc-rule"]'), '글이 선택됨: Ctrl + C 로 복사하기');
        assert.match(await cp.evaluate(() => String(getSelection())), /^# 작업 안내/);
        const T = await browser.newContext(Object.assign({}, devices['iPhone 13']));
        const tp = await T.newPage(); await tp.goto(URL_);
        await tp.evaluate(() => { document.querySelectorAll('details').forEach(d => { d.open = true; }); Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true }); document.execCommand = () => false; });
        await tp.click('[data-copy="cc-ask"]');
        assert.equal(await tp.textContent('[data-copy-msg="cc-ask"]'), '글이 선택됨: 길게 눌러 복사하기');
        assert.deepEqual(errors, []);
    } finally { await browser.close(); stat.close(); }
});
