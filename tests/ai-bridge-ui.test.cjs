// 💻 내 컴퓨터 구독 AI 화면 시험 (projects/class-teacher.html + js/ai-bridge-ui.js + js/report-ai.js)
// 가짜 AI 연결 다리 서버(/v1/ping · /pair · /v1/status · /v1/build · /v1/unpair)로
// 선택 → 짝 맺기(팝업 postMessage) → 쓸 AI 고르기 → 시험 호출 → 교사 상태 켜짐 → 연결 끊기까지 끝까지 확인
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), http = require('node:http');
const { loadLabStore, labServer, configJs } = require('./fake-lab-store.cjs');
let chromium = null; try { ({ chromium } = require('playwright')); } catch (e) { /* 없으면 건너뜀 */ }
const REPO = path.join(__dirname, '..');
const QR = 'window.qrcode=function(){return{addData(){},make(){},createSvgTag(){return "<svg data-fake=1 viewBox=\\"0 0 10 10\\"></svg>"}}};';

test('내 컴퓨터 구독 AI: 짝 맺기 → CLI 선택 → 시험 답 → 켜짐 상태 → 연결 끊기 (375px)', { skip: !chromium && 'playwright 없음', timeout: 120000 }, async () => {
    const app = loadLabStore();
    const api = labServer(app);
    const stat = http.createServer((req, res) => {
        const p = path.join(REPO, decodeURIComponent(new URL(req.url, 'http://x').pathname));
        fs.readFile(p, (e, d) => {
            if (e) { res.writeHead(404); return res.end(); }
            res.writeHead(200, { 'Content-Type': ({ '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' }[path.extname(p)] || 'text/plain') + '; charset=utf-8' });
            res.end(d);
        });
    });

    // 가짜 AI 연결 다리 서버 (웹앱제작기 lib/ai-bridge.js 판 2 규약 그대로)
    const TOK = 'wb_fakebridge_token_1234567890abcdef';
    let paired = false;
    const buildCalls = [];
    let unpairCalls = 0;
    const bridge = http.createServer((req, res) => {
        const u = new URL(req.url, 'http://127.0.0.1');
        const origin = req.headers.origin || '*';
        const cors = {
            'Access-Control-Allow-Origin': origin,
            'Access-Control-Allow-Headers': 'Authorization, Content-Type',
            'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
            'Access-Control-Allow-Private-Network': 'true'
        };
        if (req.method === 'OPTIONS') { res.writeHead(204, cors); return res.end(); }
        const json = (code, o) => { res.writeHead(code, Object.assign({ 'Content-Type': 'application/json; charset=utf-8' }, cors)); res.end(JSON.stringify(o)); };
        const auth = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');

        if (req.method === 'GET' && u.pathname === '/v1/ping') return json(200, { ok: true, app: 'webapp-ide-ai-bridge', version: 2 });
        if (req.method === 'GET' && u.pathname === '/pair') {
            const target = u.searchParams.get('origin') || '*';
            const st = u.searchParams.get('state') || '';
            paired = true;
            res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
            return res.end('<!doctype html><meta charset="utf-8"><button id="allow">허락</button><script>' +
                'document.getElementById("allow").onclick=function(){if(window.opener){window.opener.postMessage({type:"webapp-ide-bridge-pair",state:' + JSON.stringify(st) + ',token:' + JSON.stringify(TOK) + '},' + JSON.stringify(target) + ');}setTimeout(function(){window.close();},50);};' +
                '</script>');
        }
        if (req.method === 'GET' && u.pathname === '/v1/status') {
            if (!paired || auth !== TOK) return json(401, { ok: false, paired: false, code: 'unpaired', error: '연결 끊김' });
            return json(200, {
                ok: true, app: 'webapp-ide-ai-bridge', version: 2, paired: true, kind: 'builder',
                clis: [
                    { id: 'claude', label: 'Claude Code', company: 'Anthropic', installed: true, loggedIn: true },
                    { id: 'codex', label: 'Codex (ChatGPT)', company: 'OpenAI', installed: true, loggedIn: true },
                    { id: 'gemini', label: 'Gemini CLI', company: 'Google', installed: false, loggedIn: false }
                ]
            });
        }
        if (req.method === 'POST' && u.pathname === '/v1/unpair') {
            unpairCalls++; paired = false;
            return json(200, { ok: true });
        }
        if (req.method === 'POST' && u.pathname === '/v1/build') {
            if (!paired || auth !== TOK) return json(401, { error: 'unpaired', code: 'unpaired' });
            let raw = '';
            req.on('data', c => { raw += c; });
            req.on('end', () => {
                const body = JSON.parse(raw || '{}');
                buildCalls.push(body);
                res.writeHead(200, Object.assign({ 'Content-Type': 'application/json; charset=utf-8' }, cors));
                res.write('  '); // 실제 ai-bridge.js 의 스트림 유지 공백 재현
                res.end(JSON.stringify({ text: '준비', cli: body.cli, ms: 42 }));
            });
            return;
        }
        json(404, { error: 'not found' });
    });

    await new Promise(r => api.listen(0, r));
    await new Promise(r => stat.listen(0, r));
    await new Promise(r => bridge.listen(0, '127.0.0.1', r));
    const API = 'http://127.0.0.1:' + api.address().port + '/exec';
    const ROOT = 'http://127.0.0.1:' + stat.address().port + '/';
    const BRIDGE_URL = 'http://127.0.0.1:' + bridge.address().port;

    const browser = await chromium.launch();
    const errors = [];
    try {
        const ctx = await browser.newContext({ viewport: { width: 375, height: 800 } });
        await ctx.addInitScript(url => { window.LAB_AI_BRIDGE_URL = url; }, BRIDGE_URL);
        await ctx.route('**/js/pendulum-config.js', r => r.fulfill({ contentType: 'text/javascript', body: configJs(API) }));
        await ctx.route(/cdn\.jsdelivr|cdnjs/, r => r.fulfill({ contentType: 'text/javascript', body: /qrcode/.test(r.request().url()) ? QR : '' }));
        await ctx.route(/gstatic|accounts\.google/, r => r.abort());

        const pg = await ctx.newPage();
        pg.on('pageerror', e => errors.push(e.message));
        await pg.goto(ROOT + 'projects/class-teacher.html');
        await pg.click('#btnLogin');
        await pg.waitForSelector('#btnSettings:not([hidden])');
        await pg.click('#btnSettings');
        await pg.click('#ctTabs button[data-tab="ai"]');
        await pg.waitForSelector('#aiProvider', { state: 'visible' });

        // 1) 내 컴퓨터 구독 AI 선택 → API 키 칸 숨김, AI 연결 켜져 있음 확인
        await pg.selectOption('#aiProvider', 'bridge');
        await pg.waitForFunction(() => document.getElementById('aiKeyWrap').hidden === true && !document.getElementById('aiBridgeBox').hidden);
        await pg.waitForFunction(() => /AI 연결이 켜져 있어요/.test(document.getElementById('aiBridgeBox').textContent));
        assert.match(await pg.textContent('#aiDeskNow'), /내 컴퓨터 AI 와 연결하면 켜져요/);

        // 2) [🔗 연결하기] → 허락 창 팝업 → 허락 클릭 → 연결 완료 & CLI 목록 표시
        const [popup] = await Promise.all([
            pg.waitForEvent('popup'),
            pg.click('#aiBridgeBox [data-ab="pair"]')
        ]);
        await popup.waitForSelector('#allow');
        await popup.click('#allow');
        await pg.waitForFunction(() => /이 사이트와 연결했어요/.test(document.getElementById('aiBridgeBox').textContent));
        assert.match(await pg.textContent('#aiBridgeBox'), /Claude Code/);
        assert.match(await pg.textContent('#aiBridgeBox'), /Codex \(ChatGPT\)/);

        // 3) codex 고르고 [시험] 클릭 → 실제 /v1/build 호출 및 답 표시
        await pg.click('#aiBridgeBox [data-ab="test"][data-cli="codex"]');
        await pg.waitForFunction(() => /답했어요/.test(document.getElementById('aiBridgeBox').textContent));
        assert.equal(buildCalls.length, 1);
        assert.equal(buildCalls[0].cli, 'codex');
        assert.equal(await pg.inputValue('#aiModel'), 'codex');
        assert.match(await pg.textContent('#aiDeskNow'), /AI 답하기 켜짐/);

        // 4) 375px 가로 스크롤 없음 + 44px 버튼 크기 확인
        assert.equal(await pg.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0, '375px 가로 스크롤');
        const small = await pg.evaluate(() => [...document.querySelectorAll('#aiBridgeBox button, #aiBridgeBox a.ab-btn')].filter(e => e.offsetParent && e.getBoundingClientRect().height < 43.5).map(e => e.textContent.trim()));
        assert.deepEqual(small, [], '44px 보다 작은 단추');

        // 5) 연결 끊기 → /v1/unpair 호출 및 열쇠 삭제
        await pg.click('#aiBridgeBox [data-ab="unpair"]');
        await pg.waitForFunction(() => /연결을 끊었어요/.test(document.getElementById('aiBridgeBox').textContent));
        assert.equal(unpairCalls, 1);
        assert.equal(await pg.inputValue('#aiKey'), '');
        assert.match(await pg.textContent('#aiDeskNow'), /AI 답하기 멈춤/);
        assert.deepEqual(errors, []);
    } finally {
        await browser.close();
        api.close(); stat.close(); bridge.close();
    }
});

test('내 컴퓨터 로컬 AI (Ollama·LM Studio): 모델 목록 불러오기 → 모델 선택 → 시험 답 → 375px 확인', { skip: !chromium && 'playwright 없음', timeout: 120000 }, async () => {
    const app = loadLabStore();
    const api = labServer(app);
    const stat = http.createServer((req, res) => {
        const p = path.join(REPO, decodeURIComponent(new URL(req.url, 'http://x').pathname));
        fs.readFile(p, (e, d) => {
            if (e) { res.writeHead(404); return res.end(); }
            res.writeHead(200, { 'Content-Type': ({ '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' }[path.extname(p)] || 'text/plain') + '; charset=utf-8' });
            res.end(d);
        });
    });

    const chatCalls = [];
    const localSrv = http.createServer((req, res) => {
        const u = new URL(req.url, 'http://127.0.0.1');
        const cors = {
            'Access-Control-Allow-Origin': req.headers.origin || '*',
            'Access-Control-Allow-Headers': 'Authorization, Content-Type',
            'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
            'Access-Control-Allow-Private-Network': 'true'
        };
        if (req.method === 'OPTIONS') { res.writeHead(204, cors); return res.end(); }
        const json = (code, o) => { res.writeHead(code, Object.assign({ 'Content-Type': 'application/json; charset=utf-8' }, cors)); res.end(JSON.stringify(o)); };
        if (req.method === 'GET' && u.pathname === '/v1/models') {
            return json(200, { data: [{ id: 'gemma3:4b' }, { id: 'qwen2.5:7b' }] });
        }
        if (req.method === 'POST' && u.pathname === '/v1/chat/completions') {
            let raw = '';
            req.on('data', c => { raw += c; });
            req.on('end', () => {
                const body = JSON.parse(raw || '{}');
                chatCalls.push(body);
                json(200, { choices: [{ message: { content: '준비' } }] });
            });
            return;
        }
        json(404, { error: 'not found' });
    });

    await new Promise(r => api.listen(0, r));
    await new Promise(r => stat.listen(0, r));
    await new Promise(r => localSrv.listen(0, '127.0.0.1', r));
    const API = 'http://127.0.0.1:' + api.address().port + '/exec';
    const ROOT = 'http://127.0.0.1:' + stat.address().port + '/';
    const LOCAL_URL = 'http://127.0.0.1:' + localSrv.address().port + '/v1';

    const browser = await chromium.launch();
    const errors = [];
    try {
        const ctx = await browser.newContext({ viewport: { width: 375, height: 800 } });
        await ctx.addInitScript(url => { window.LAB_AI_LOCAL_URL = url; }, LOCAL_URL);
        await ctx.route('**/js/pendulum-config.js', r => r.fulfill({ contentType: 'text/javascript', body: configJs(API) }));
        await ctx.route(/cdn\.jsdelivr|cdnjs/, r => r.fulfill({ contentType: 'text/javascript', body: /qrcode/.test(r.request().url()) ? QR : '' }));
        await ctx.route(/gstatic|accounts\.google/, r => r.abort());

        const pg = await ctx.newPage();
        pg.on('pageerror', e => errors.push(e.message));
        await pg.goto(ROOT + 'projects/class-teacher.html');
        await pg.click('#btnLogin');
        await pg.waitForSelector('#btnSettings:not([hidden])');
        await pg.click('#btnSettings');
        await pg.click('#ctTabs button[data-tab="ai"]');
        await pg.waitForSelector('#aiProvider', { state: 'visible' });

        await pg.selectOption('#aiProvider', 'local');
        await pg.waitForFunction(() => document.getElementById('aiKeyWrap').hidden === true && !document.getElementById('aiBridgeBox').hidden);
        await pg.waitForFunction(() => /gemma3:4b/.test(document.getElementById('aiBridgeBox').textContent));
        assert.match(await pg.textContent('#aiBridgeBox'), /qwen2\.5:7b/);

        await pg.click('#aiBridgeBox [data-al="test"][data-model="qwen2.5:7b"]');
        await pg.waitForFunction(() => /답했어요/.test(document.getElementById('aiBridgeBox').textContent));
        assert.equal(chatCalls.length, 1);
        assert.equal(chatCalls[0].model, 'qwen2.5:7b');
        assert.equal(await pg.inputValue('#aiModel'), 'qwen2.5:7b');
        assert.match(await pg.textContent('#aiDeskNow'), /AI 답하기 켜짐/);

        assert.equal(await pg.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0, '로컬 AI 375px 가로 스크롤');
        const small = await pg.evaluate(() => [...document.querySelectorAll('#aiBridgeBox button, #aiBridgeBox input')].filter(e => e.offsetParent && e.getBoundingClientRect().height < 43.5).map(e => e.textContent.trim() || e.tagName));
        assert.deepEqual(small, [], '로컬 AI 44px 보다 작은 부품');
        assert.deepEqual(errors, []);
    } finally {
        await browser.close();
        api.close(); stat.close(); localSrv.close();
    }
});

