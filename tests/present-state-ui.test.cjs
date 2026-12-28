// 🎬 발표용 화면(?present=1: 전자칠판의 교사 화면 · 그 옆 학생 화면 · 연수 화면 안 틀)은 같은 브라우저에 저장된 '하던 단계'를 주고받지 않음
//  (2026-12-28 연수 2교시 '미션: 보고서 AI': 옆 학생 화면이 새로 열린 6. 결과로 옮기며 저장 → 전자칠판의 교사 화면이 그 저장을 따라가 6. 결과가 되고 참가자만 7. 결론.
//   단계를 옮기는 것은 그 화면을 띄운 교사 화면 · 연수 화면이 함)
//  · 학생 화면에서 단계를 바꿔도 발표용 화면은 그대로
//  · 발표용 화면에서 단계를 바꿔도 학생 화면은 그대로, 새로 고침해도 학생의 하던 단계가 남음
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), http = require('node:http');
let chromium = null; try { ({ chromium } = require('playwright')); } catch (e) { /* 없으면 건너뜀 */ }
const REPO = path.join(__dirname, '..');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg' };

const PAGES = [['플랑크', 'planck-led.html'], ['이상기체', 'ideal-gas.html']];

for (const [name, page] of PAGES) {
    test('발표용 화면은 학생 화면의 하던 단계를 따라가지도 바꾸지도 않음: ' + name, { skip: !chromium && 'playwright 없음', timeout: 90000 }, async () => {
        const stat = http.createServer((req, res) => {
            const p = path.join(REPO, decodeURIComponent(new URL(req.url, 'http://x').pathname));
            fs.readFile(p, (e, d) => { if (e) { res.writeHead(404); return res.end(); }
                res.writeHead(200, { 'Content-Type': (MIME[path.extname(p)] || 'text/plain') + '; charset=utf-8' }); res.end(d); });
        });
        await new Promise(r => stat.listen(0, r));
        const ROOT = 'http://127.0.0.1:' + stat.address().port + '/', browser = await chromium.launch(), errors = [];
        try {
            const c = await browser.newContext({ viewport: { width: 1366, height: 768 } });   // 한 브라우저 = 저장소가 같음
            await c.route(/cdn\.jsdelivr|cdnjs|gstatic/, r => r.abort());
            const open = async query => {
                const p = await c.newPage();
                p.on('pageerror', e => errors.push(e.message));
                await p.goto(ROOT + 'projects/' + page + query);
                await p.waitForSelector('nav.steps button[data-step][aria-selected="true"]');
                return p;
            };
            const cur = p => p.evaluate(() => document.querySelector('nav.steps button[data-step][aria-selected="true"]').dataset.step);
            const go = (p, step) => p.click('nav.steps button[data-step="' + step + '"]');
            const student = await open(''), shown = await open('?present=1');
            assert.equal(await cur(shown), 'purpose');

            await go(student, 'theory');
            assert.equal(await cur(student), 'theory');
            await shown.waitForTimeout(600);
            assert.equal(await cur(shown), 'purpose', '학생 화면이 바꾼 단계를 발표용 화면이 따라가면 안 됨');

            await go(shown, 'materials');
            assert.equal(await cur(shown), 'materials');
            await student.waitForTimeout(600);
            assert.equal(await cur(student), 'theory', '발표용 화면이 바꾼 단계가 학생 화면에 번지면 안 됨');

            await student.reload();
            await student.waitForSelector('nav.steps button[data-step][aria-selected="true"]');
            assert.equal(await cur(student), 'theory', '새로 고쳐도 학생의 하던 단계가 남음');
            assert.deepEqual(errors, []);
        } finally {
            await browser.close();
            stat.closeAllConnections();
            stat.close();
        }
    });
}
