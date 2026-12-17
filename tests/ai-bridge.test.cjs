// 💻 내 컴퓨터 구독 AI (js/report-ai.js bridge 프로토콜) 계산·요청·오류 시험
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const RA = require('../js/report-ai.js');

const GOOD_TOK = 'wb_abcdefghijklmnopqrstuvwxyz123456';

test('bridge 주소·열쇠·모델 검사: 이 컴퓨터 주소만 허용, wb_ 열쇠만 허용', () => {
    assert.equal(RA.cleanBridgeUrl(''), 'http://127.0.0.1:47815');
    assert.equal(RA.cleanBridgeUrl('http://localhost:48000/'), 'http://localhost:48000');
    assert.equal(RA.cleanBridgeUrl('http://[::1]:47815'), 'http://[::1]:47815');
    // 바깥 주소나 https 는 기본 로컬 주소로 되돌림
    assert.equal(RA.cleanBridgeUrl('https://evil.example.com'), 'http://127.0.0.1:47815');
    assert.equal(RA.cleanBridgeUrl('http://192.168.0.10:47815'), 'http://127.0.0.1:47815');

    assert.equal(RA.validBridgeToken(GOOD_TOK), true);
    assert.equal(RA.validBridgeToken('wb_short'), false);
    assert.equal(RA.validBridgeToken('sk-ant-1234567890123456789012345'), false);

    assert.deepEqual(RA.parseBridgeModel('claude'), { cli: 'claude', model: '' });
    assert.deepEqual(RA.parseBridgeModel('codex:o3'), { cli: 'codex', model: 'o3' });
    assert.deepEqual(RA.parseBridgeModel('gemini:2.5-pro'), { cli: 'gemini', model: '2.5-pro' });
    assert.deepEqual(RA.parseBridgeModel('unknown'), { cli: 'claude', model: '' });
    assert.match(RA.bridgePairUrl('https://aks-sci-lab.web.app', 'st123'), /^http:\/\/127\.0\.0\.1:47815\/pair\?origin=https%3A%2F%2Faks-sci-lab\.web\.app&state=st123$/);
});

test('bridge chatRequest · callAI: /v1/build, 공백 패딩 응답, 200 오류, 미연결·오프라인 안내', async () => {
    const req = RA.chatRequest('bridge', 'codex:gpt-5', GOOD_TOK, '규칙', '질문', 1200, [{ mime: 'image/jpeg', data: 'abc' }], 'http://127.0.0.1:49999');
    assert.equal(req.url, 'http://127.0.0.1:49999/v1/build');
    assert.equal(req.init.headers.Authorization, 'Bearer ' + GOOD_TOK);
    assert.equal(req.init.targetAddressSpace, 'loopback');
    assert.equal(req.init.credentials, 'omit');
    const body = JSON.parse(req.init.body);
    assert.equal(body.cli, 'codex');
    assert.equal(body.model, 'gpt-5');
    assert.equal(body.system, '규칙');
    assert.match(body.prompt, /질문/);
    assert.match(body.prompt, /화면 사진 1장/);

    // 스트림 유지용 공백이 앞에 붙은 정상 응답
    const ok = await RA.callAI({
        provider: 'bridge', model: 'claude', key: GOOD_TOK, system: 's', user: 'u',
        fetch: async () => ({ ok: true, status: 200, text: async () => '   {"text":"준비됐어요","cli":"claude"}' })
    });
    assert.deepEqual(ok, { ok: true, text: '준비됐어요' });

    // HTTP 200 이지만 본문에 { error, code } 가 온 경우
    const err200 = await RA.callAI({
        provider: 'bridge', model: 'claude', key: GOOD_TOK, system: 's', user: 'u',
        fetch: async () => ({ ok: true, status: 200, text: async () => '  {"error":"시간 초과","code":"timeout","status":504}' })
    });
    assert.equal(err200.ok, false);
    assert.equal(err200.code, 'timeout');
    assert.match(err200.error, /시간 초과/);

    // 401 연결 끊김
    const unp = await RA.callAI({
        provider: 'bridge', model: 'claude', key: GOOD_TOK, system: 's', user: 'u',
        fetch: async () => ({ ok: false, status: 401, text: async () => JSON.stringify({ error: 'unpaired', code: 'unpaired' }) })
    });
    assert.equal(unp.ok, false);
    assert.equal(unp.status, 401);
    assert.match(unp.error, /연결이 끊겼/);

    // 열쇠가 없으면 요청을 보내지 않고 바로 안내
    let called = false;
    const noTok = await RA.callAI({
        provider: 'bridge', model: 'claude', key: '', system: 's', user: 'u',
        fetch: async () => { called = true; throw new Error('should not call'); }
    });
    assert.equal(noTok.ok, false);
    assert.equal(called, false);
    assert.match(noTok.error, /먼저 연결/);

    // 꺼져 있을 때(네트워크 오류)
    const off = await RA.callAI({
        provider: 'bridge', model: 'claude', key: GOOD_TOK, system: 's', user: 'u',
        fetch: async () => { throw new TypeError('Failed to fetch'); }
    });
    assert.equal(off.ok, false);
    assert.equal(off.code, 'bridge-off');
    assert.match(off.error, /AI 연결/);
});

test('bridgeStatus · listModels: 꺼짐 → 구판 → 미연결 → 연결됨', async () => {
    const off = await RA.bridgeStatus({ fetch: async () => { throw new TypeError('Failed to fetch'); } });
    assert.equal(off.running, false);
    assert.equal(off.code, 'bridge-off');

    const old = await RA.bridgeStatus({ fetch: async () => ({ ok: true, status: 200, text: async () => JSON.stringify({ app: 'webapp-ide-ai-bridge', version: 1 }) }) });
    assert.equal(old.running, true);
    assert.equal(old.versionOk, false);
    assert.equal(old.code, 'bridge-old');

    const mk = (paired) => async (url) => {
        if (url.endsWith('/v1/ping')) return { ok: true, status: 200, text: async () => JSON.stringify({ app: 'webapp-ide-ai-bridge', version: 2 }) };
        if (url.includes('/v1/status')) {
            if (!paired) return { ok: false, status: 401, text: async () => JSON.stringify({ paired: false, code: 'unpaired' }) };
            return { ok: true, status: 200, text: async () => JSON.stringify({
                ok: true, paired: true, kind: 'builder',
                clis: [
                    { id: 'claude', label: 'Claude Code', installed: true, loggedIn: true },
                    { id: 'codex', label: 'Codex', installed: true, loggedIn: false },
                    { id: 'gemini', label: 'Gemini CLI', installed: false, loggedIn: false }
                ]
            }) };
        }
        return { ok: false, status: 404, text: async () => '{}' };
    };

    const unpaired = await RA.bridgeStatus({ token: GOOD_TOK, fetch: mk(false) });
    assert.equal(unpaired.running, true);
    assert.equal(unpaired.paired, false);
    assert.equal(unpaired.code, 'unpaired');

    const ready = await RA.bridgeStatus({ token: GOOD_TOK, withLogin: true, fetch: mk(true) });
    assert.equal(ready.ok, true);
    assert.equal(ready.paired, true);
    assert.equal(ready.clis.length, 3);
    assert.equal(ready.clis[0].id, 'claude');

    const models = await RA.listModels({ provider: 'bridge', key: GOOD_TOK, fetch: mk(true) });
    assert.equal(models.ok, true);
    assert.deepEqual(models.models, ['claude']);
});

test('local AI 주소·요청·응답·오류: 이 컴퓨터 주소만 허용, OpenAI·Ollama 응답 모두 해석', async () => {
    assert.equal(RA.cleanLocalUrl(''), 'http://127.0.0.1:11434/v1');
    assert.equal(RA.cleanLocalUrl('http://localhost:1234/v1/'), 'http://localhost:1234/v1');
    assert.equal(RA.cleanLocalUrl('http://[::1]:11434/v1'), 'http://[::1]:11434/v1');
    // 외부 주소·사설망·https 는 빈 문자열로 거부
    assert.equal(RA.cleanLocalUrl('https://evil.example.com/v1'), '');
    assert.equal(RA.cleanLocalUrl('http://192.168.0.10:11434/v1'), '');
    assert.equal(RA.validLocalUrl('http://127.0.0.1:11434/v1'), true);
    assert.equal(RA.validLocalUrl('https://api.openai.com/v1'), false);

    const req = RA.chatRequest('local', 'gemma3', 'http://127.0.0.1:11434/v1', '규칙', '질문', 800, [{ mime: 'image/png', data: 'abc' }]);
    assert.equal(req.url, 'http://127.0.0.1:11434/v1/chat/completions');
    assert.equal(req.init.targetAddressSpace, 'loopback');
    assert.equal(req.init.credentials, 'omit');
    assert.equal(req.init.headers.Authorization, undefined);
    const body = JSON.parse(req.init.body);
    assert.equal(body.model, 'gemma3');
    assert.equal(body.messages[0].role, 'system');
    assert.equal(body.messages[1].content[0].type, 'image_url');

    const mreq = RA.modelsRequest('local', 'http://127.0.0.1:1234/v1');
    assert.equal(mreq.url, 'http://127.0.0.1:1234/v1/models');
    assert.equal(mreq.init.targetAddressSpace, 'loopback');

    // OpenAI 호환 응답 + Ollama /api/tags 응답 모두 해석
    assert.deepEqual(RA.parseModels('local', { data: [{ id: 'gemma3' }, { id: 'qwen2.5' }] }), ['gemma3', 'qwen2.5']);
    assert.deepEqual(RA.parseModels('local', { models: [{ name: 'llama3.2:latest' }] }), ['llama3.2:latest']);
    assert.equal(RA.parseAnswer('local', { choices: [{ message: { content: '준비' } }] }), '준비');
    assert.equal(RA.parseAnswer('local', { message: { content: '올라마 답' } }), '올라마 답');

    // 키 없이 기본 주소로 정상 호출
    const ok = await RA.callAI({
        provider: 'local', model: 'gemma3', key: '', system: 's', user: 'u',
        fetch: async (url) => {
            assert.equal(url, 'http://127.0.0.1:11434/v1/chat/completions');
            return { ok: true, status: 200, text: async () => JSON.stringify({ choices: [{ message: { content: '로컬 답' } }] }) };
        }
    });
    assert.deepEqual(ok, { ok: true, text: '로컬 답' });

    // 외부 주소를 넣으면 fetch 호출 없이 거부
    let called = false;
    const bad = await RA.callAI({
        provider: 'local', model: 'gemma3', key: 'https://evil.example.com/v1', system: 's', user: 'u',
        fetch: async () => { called = true; throw new Error('should not call'); }
    });
    assert.equal(bad.ok, false);
    assert.equal(bad.code, 'local-url');
    assert.equal(called, false);

    // 오프라인(꺼짐) 오류 안내
    const off = await RA.listModels({
        provider: 'local', key: 'http://127.0.0.1:11434/v1',
        fetch: async () => { throw new TypeError('Failed to fetch'); }
    });
    assert.equal(off.ok, false);
    assert.equal(off.code, 'local-off');
    assert.match(off.error, /Ollama/);
});

