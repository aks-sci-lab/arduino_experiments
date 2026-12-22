// 🧩 블록 실험 제작기 화면 시험 (projects/lab-maker.html)
// 공식 실험 가져오기 → 블록 넣기/고치기 → 가짜 AI 로 ✨ AI 마감 → 가짜 v1.1.0 새 판으로 🤖 AI 3방향 병합 → 스냅샷 되돌리기 → 👁 미리보기 → 📦 단일 HTML 내보내기 (375px·44px)
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), http = require('node:http');
let chromium = null; try { ({ chromium } = require('playwright')); } catch (e) { /* 없으면 건너뜀 */ }
const REPO = path.join(__dirname, '..');

test('블록 실험 제작기: 공식 가져오기 → 블록 조립 → AI 마감 → AI 3방향 병합 → 미리보기·내보내기 (375px)', { skip: !chromium && 'playwright 없음', timeout: 120000 }, async () => {
    const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json' };
    let updatedManifest = false;
    const origSpec = JSON.parse(fs.readFileSync(path.join(REPO, 'data/experiments/vrocket-blocks.json'), 'utf8'));
    const v11Spec = JSON.parse(JSON.stringify(origSpec));
    v11Spec.version = '1.1.0';
    v11Spec.menus[0].blocks[0].heading = '👀 먼저 보기 (v1.1 개선)';

    const stat = http.createServer((req, res) => {
        const u = decodeURIComponent(new URL(req.url, 'http://x').pathname);
        if (updatedManifest && u === '/data/experiments-manifest.json') {
            const m = JSON.parse(fs.readFileSync(path.join(REPO, 'data/experiments-manifest.json'), 'utf8'));
            m.experiments[0].version = '1.1.0';
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            return res.end(JSON.stringify(m));
        }
        if (updatedManifest && u === '/data/experiments/vrocket-blocks.json') {
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            return res.end(JSON.stringify(v11Spec));
        }
        const p = path.join(REPO, u);
        fs.readFile(p, (e, d) => {
            if (e) { res.writeHead(404); return res.end(); }
            res.writeHead(200, { 'Content-Type': (types[path.extname(p)] || 'text/plain') + '; charset=utf-8' });
            res.end(d);
        });
    });
    await new Promise(r => stat.listen(0, r));
    const ROOT = 'http://127.0.0.1:' + stat.address().port + '/';
    const browser = await chromium.launch();
    const errors = [];
    const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS' };

    try {
        const ctx = await browser.newContext({ viewport: { width: 375, height: 800 }, acceptDownloads: true });
        await ctx.route(/gstatic|accounts\.google|cdn\.jsdelivr|cdnjs/, r => r.abort());
        // 가짜 Gemini API (AI 마감 및 AI 3방향 병합 응답)
        await ctx.route(/generativelanguage\.googleapis\.com/, async route => {
            const req = route.request();
            if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS });
            const body = JSON.parse(req.postData() || '{}');
            const userText = body.contents[0].parts[0].text || '';
            let ans;
            if (/충돌 블록 번호/.test(userText)) {
                ans = JSON.stringify({
                    summary: '새 판 제목과 우리 반 안내를 함께 살렸어요',
                    menuKey: 'purpose',
                    block: Object.assign({}, origSpec.menus[0].blocks[0], { heading: '👀 먼저 보기 (v1.1 개선)', body: '우리 반 맞춤 설명' })
                });
            } else {
                const cur = JSON.parse(JSON.stringify(origSpec));
                cur.upstream = { expId: 'vrocket-blocks', baseVersion: '1.0.0', file: 'data/experiments/vrocket-blocks.json' };
                cur.menus[0].blocks[0].body = '우리 반 맞춤 설명';
                ans = JSON.stringify({ summary: '우리 반 설명으로 마감했어요', spec: cur });
            }
            return route.fulfill({
                status: 200,
                headers: Object.assign({ 'Content-Type': 'application/json' }, CORS),
                body: JSON.stringify({ candidates: [{ content: { parts: [{ text: ans }] } }] })
            });
        });

        const pg = await ctx.newPage();
        pg.on('pageerror', e => errors.push(e.message));
        await pg.goto(ROOT + 'projects/lab-maker.html');

        // 1) 공식 실험 가져오기
        await pg.waitForSelector('[data-clone-official="vrocket-blocks"]');
        await pg.click('[data-clone-official="vrocket-blocks"]');
        await pg.waitForSelector('#lmBlockList .lm-item');
        assert.match(await pg.textContent('#lmCurName'), /발포 비타민 로켓/);

        // 2) ✨ AI 마감 탭 → 가짜 Gemini 키로 마감 실행 (vr-intro 의 body 수정 → 충돌 준비)
        await pg.click('[data-mtab="ai"]');
        await pg.fill('#lmAiKey', 'AIzaFakeMakerKey1234567890');
        await pg.fill('#lmAiPrompt', '1단계 설명을 우리 반 맞춤으로 바꿔 줘');
        await pg.click('#lmAiRun');
        await pg.waitForFunction(() => /마감 완료/.test(document.getElementById('lmAiStatus').textContent));

        // 3) 원본이 v1.1.0 으로 업데이트됨 → 새 판 확인 → 충돌 블록 1개 → 🤖 내 AI 로 합치기 → 적용
        updatedManifest = true;
        await pg.click('#lmCheckUpdate');
        await pg.waitForFunction(() => /v1\.1\.0 발견/.test(document.getElementById('lmMergeStatus').textContent));
        await pg.waitForSelector('[data-mact="ai"][data-ck="vr-intro"]');
        await pg.click('[data-mact="ai"][data-ck="vr-intro"]');
        await pg.waitForFunction(() => /AI 병합 완료/.test(document.getElementById('lmConflictList').textContent));
        await pg.click('#lmApplyMerge');
        await pg.waitForFunction(() => /병합을 마쳤어요/.test(document.getElementById('lmMergeStatus').textContent));
        assert.match(await pg.textContent('#lmCurName'), /v1\.1\.0/);

        // 4) 👁 미리보기 · 5중 점검 통과 · 📦 단일 HTML 내보내기
        await pg.click('[data-mtab="preview"]');
        await pg.waitForFunction(() => /5중 자동 점검 통과/.test(document.getElementById('lmCheckOut').textContent));
        assert.match(await pg.textContent('#lmPrevMount'), /v1\.1 개선/);
        assert.match(await pg.textContent('#lmPrevMount'), /우리 반 맞춤 설명/);
        // 미리보기는 제작기 화면 안에 넣은 실험 틀: ← 메인 없음 · 단추 줄은 제자리 · 제작기 화면 전체에는 손대지 않음
        const prev = await pg.evaluate(() => {
            const m = document.getElementById('lmPrevMount'), row = [...m.querySelectorAll('.step-next')].find(e => e.offsetParent);
            return { embed: m.classList.contains('kit-embed'), back: !!m.querySelector('a.back'), framed: document.documentElement.classList.contains('kit-framed'), row: row && getComputedStyle(row).position, head: !!m.querySelector('.kit-head h1') };
        });
        assert.deepEqual(prev, { embed: true, back: false, framed: false, row: 'static', head: true });
        const [dl] = await Promise.all([pg.waitForEvent('download'), pg.click('#lmExportHtml')]);
        assert.match(dl.suggestedFilename(), /\.html$/);

        // 5) 375px 가로 스크롤 없음 + 44px 버튼 확인
        assert.equal(await pg.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0, '375px 가로 스크롤');
        const small = await pg.evaluate(() => [...document.querySelectorAll('.lm-btn, .lm-tabs button, .lm-deploy-help > summary')].filter(e => e.offsetParent && e.getBoundingClientRect().height < 43.5).map(e => e.textContent.trim()));
        assert.deepEqual(small, [], '44px 보다 작은 단추');

        // 5-1) 여백: 글 · 카드가 화면 가장자리에 붙지 않고, 카드 안 글도 카드 가장자리에서 떨어짐 (폰 · 노트북 · 큰 모니터)
        for (const [width, height, min] of [[375, 800, 12], [1366, 768, 24], [1920, 1027, 24]]) {
            await pg.setViewportSize({ width, height });
            for (const tab of ['home', 'blocks', 'ai', 'preview']) {
                await pg.click('[data-mtab="' + tab + '"]');
                const gap = await pg.evaluate(() => {
                    const W = document.documentElement.clientWidth;
                    const side = e => { const r = e.getBoundingClientRect(); return Math.min(r.left, W - r.right); };
                    const cards = [...document.querySelectorAll('[data-mpane] > .card, [data-mpane] > .lm-grid > .card')].filter(e => e.offsetParent);
                    return {
                        page: Math.min(...[document.querySelector('.lm-head'), ...cards].map(side)),
                        card: Math.min(...cards.map(c => c.querySelector('h2').getBoundingClientRect().left - c.getBoundingClientRect().left))
                    };
                });
                assert.ok(gap.page >= min && gap.card >= 12, width + 'px ' + tab + ' 여백: ' + JSON.stringify(gap));
            }
        }
        await pg.setViewportSize({ width: 375, height: 800 });

        // 6) 병합 뒤 다시 확인 → 이미 최신. '병합 전' 스냅샷으로 되돌리면 → 같은 새 판을 다시 찾고 충돌도 다시 보여야 함
        await pg.click('[data-mtab="ai"]');
        await pg.click('#lmCheckUpdate');
        await pg.waitForFunction(() => /이미 최신 판 \(v1\.1\.0\)/.test(document.getElementById('lmMergeStatus').textContent));
        await pg.click('#lmSnapList [data-snap="0"]');
        await pg.waitForFunction(() => /v1\.0\.0/.test(document.getElementById('lmCurName').textContent));
        await pg.click('#lmCheckUpdate');
        await pg.waitForFunction(() => /v1\.1\.0 발견/.test(document.getElementById('lmMergeStatus').textContent));
        assert.match(await pg.textContent('#lmMergeStatus'), /충돌 1개/, '되돌린 뒤에도 새 판 바뀐 곳을 다시 찾음');
        assert.deepEqual(errors, []);
    } finally {
        await browser.close();
        stat.close();
    }
});
