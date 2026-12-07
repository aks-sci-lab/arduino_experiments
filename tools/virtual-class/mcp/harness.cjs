// MCP 가상 학생 — 켜 두는 서버 (2026-12-07 시범). 제품 코드는 고치지 않는다.
//   교사는 rocket5 도구(lib.cjs)가 맡고, 팀 폰은 아이폰 13 흉내 브라우저를 따로 켜 둔 채 CDP 로 열어 둔다
//   → 학생 AI 가 Playwright MCP 로 그 폰에 붙었다 떨어져도 화면·로그인·저장(localStorage)이 그대로 이어진다.
//   node tools/virtual-class/mcp/harness.cjs <작업 폴더> [팀 글자들, 기본 AB]
//   포트: 걸음 8787(rocket5/live.cjs 와 같은 모양) · 학생용 파일 서버 8710 · 팀 폰 CDP 9301, 9302 …
'use strict';
const http = require('node:http'), path = require('node:path'), fs = require('node:fs');
const REPO = path.join(__dirname, '..', '..', '..');
const VC = require('../rocket5/lib.cjs'), R = require('../rocket5/team.cjs');
const { configJs } = require(path.join(REPO, 'tests', 'fake-lab-store.cjs'));
const { chromium, devices } = require('playwright');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.csv': 'text/csv', '.wasm': 'application/wasm', '.task': 'application/octet-stream', '.webp': 'image/webp', '.jpg': 'image/jpeg' };
const PORT_STEP = 8787, PORT_STU = 8710, CDP0 = 9301;

(async () => {
    const dir = path.resolve(process.argv[2] || 'vc-mcp'), teams = (process.argv[3] || 'AB').split('');
    fs.mkdirSync(dir, { recursive: true });
    const S = await VC.start({ dir, role: 'teacher' });
    // 학생 폰이 여는 파일 서버: pendulum-config.js 자리에 가짜 저장소 주소를 넣음 (MCP 브라우저에는 route 를 걸 수 없어서)
    const CFG = configJs(S.API, { pollSeconds: 3 });
    http.createServer((req, res) => {
        const u = decodeURIComponent(new URL(req.url, 'http://x').pathname);
        if (u.endsWith('/js/pendulum-config.js')) { res.writeHead(200, { 'Content-Type': 'text/javascript' }); return res.end(CFG); }
        let p = path.join(REPO, u); if (u.endsWith('/')) p = path.join(p, 'index.html');
        if (!p.startsWith(REPO)) { res.writeHead(403); return res.end(); }
        fs.readFile(p, (e, d) => {
            if (e) { res.writeHead(404); return res.end(); }
            const t = TYPES[path.extname(p)] || 'application/octet-stream';
            res.writeHead(200, { 'Content-Type': t + (/text|json|javascript/.test(t) ? '; charset=utf-8' : '') }); res.end(d);
        });
    }).listen(PORT_STU, '127.0.0.1');
    S.STU = 'http://127.0.0.1:' + PORT_STU + '/';
    // 팀 폰: 팀마다 따로 켠 브라우저(아이폰 13, 가짜 카메라), CDP 포트로 MCP 가 붙음
    S.phones = {};
    for (let i = 0; i < teams.length; i++) {
        const k = teams[i];
        const ctx = await chromium.launchPersistentContext(path.join(dir, 'phone-' + k), Object.assign({}, devices['iPhone 13'], {
            locale: 'ko-KR', timezoneId: 'Asia/Seoul', permissions: ['camera'],
            args: ['--remote-debugging-port=' + (CDP0 + i), '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--autoplay-policy=no-user-gesture-required'] }));
        await ctx.route(/gstatic|accounts\.google|firestore\.googleapis|identitytoolkit|securetoken/, r => r.abort());
        S.phones[k] = ctx;
    }
    // 걸음: async 함수 몸통을 POST (rocket5/live.cjs 와 같음)
    const AsyncFn = Object.getPrototypeOf(async function () {}).constructor;
    http.createServer((req, res) => {
        let body = ''; req.on('data', c => { body += c; });
        req.on('end', async () => {
            let out;
            try { out = { ok: true, value: await new AsyncFn('S', 'pg', 'VC', 'R', 'require', body)(S, S.pages, VC, R, require) }; S.save(); }
            catch (e) { out = { ok: false, error: String(e && e.stack || e).slice(0, 2000) }; }
            out.log = S.log.splice(0);
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' }); res.end(JSON.stringify(out, null, 1));
        });
    }).listen(PORT_STEP, '127.0.0.1');
    console.log('ready 걸음 http://127.0.0.1:' + PORT_STEP + '/  학생 ' + S.STU + '  팀 ' + teams.map((k, i) => k + '=CDP ' + (CDP0 + i)).join(', '));
})();
