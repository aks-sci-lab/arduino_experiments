#!/usr/bin/env node
/* 💬 수업 흐름 점검 코멘트를 PC 의 Claude Code 로 (2026-12-24 선생님 'cli로 연동시키면 될거 같아')
   점검 화면(projects/lesson-flow.html)에 단 코멘트를 읽고, 고친 뒤 '고침' 표시를 한다. 쓰는 순서는 .claude/skills/fix-comments/SKILL.md
     node tools/flow-notes.cjs connect               번호 받기 → 선생님이 점검 화면 '📋 코멘트 → 💻 PC 연결'에 넣어 승인 (180일)
     node tools/flow-notes.cjs list [실험] [--all] [--json]   고칠 코멘트 (--all 이면 고친 것도)
     node tools/flow-notes.cjs done <번호> "한 일"     '고침' 표시 + 한 줄 답
     node tools/flow-notes.cjs open <번호>            '고침' 표시를 되돌림
     node tools/flow-notes.cjs disconnect            이 PC 연결 끊기
   비밀 열쇠 파일 없음: 학생 기기처럼 익명으로 들어가고, 승인한 선생님의 코멘트만 읽음(firestore.rules flowNotes · flowLinks).
   이 PC 의 연결 표는 저장소 밖 <홈>/.sensor-lab/flow-notes.json 에만 둔다(커밋되지 않게). 설치할 것 없음 — Node 18 이상 */
'use strict';
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const REPO = path.join(__dirname, '..');
const FILE = process.env.FLOW_NOTES_FILE || path.join(os.homedir(), '.sensor-lab', 'flow-notes.json');
// 사이트의 웹 열쇠는 허락된 주소에서 온 요청만 받음 → 허락 목록에 있는 localhost
const REFERER = 'http://localhost/';

function siteConfig() {
    const s = fs.readFileSync(path.join(REPO, 'js', 'lab-store.js'), 'utf8');
    const pick = k => (new RegExp(k + ":\\s*'([^']+)'").exec(s) || [])[1];
    return { apiKey: pick('apiKey'), projectId: pick('projectId') };
}
const DEV = { board: '전자칠판', laptop: '학생 노트북', phone: '학생 폰' };
class Say extends Error {}   // 사람에게 그대로 보일 말

// Firestore REST 값 ↔ JS
function dec(f) {
    const o = {};
    for (const [k, v] of Object.entries(f || {})) o[k] = 'integerValue' in v ? Number(v.integerValue) : 'nullValue' in v ? null : Object.values(v)[0];
    return o;
}
const str = v => ({ stringValue: String(v) });

/* o = { base(문서 주소 앞부분), projectId, uid, token: () => Promise<글>, fetch } — 시험은 에뮬레이터 주소와 토큰을 넣음 */
function client(o) {
    const root = 'projects/' + o.projectId + '/databases/(default)/documents', url = o.base + '/v1/' + root;
    async function req(u, body) {
        const r = await (o.fetch || fetch)(u, { method: body ? 'POST' : 'GET', headers: { Authorization: 'Bearer ' + await o.token(), 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
        const j = await r.json().catch(() => ({}));
        if (r.ok) return j;
        const e = new Error((j.error && j.error.message) || ('HTTP ' + r.status)); e.status = r.status; e.code = j.error && j.error.status; throw e;
    }
    const get = p => req(url + '/' + p).then(j => dec(j.fields), e => { if (e.status === 404) return null; throw e; });
    const now = f => ({ fieldPath: f, setToServerValue: 'REQUEST_TIME' });
    async function owner() {
        const l = await get('flowLinks/' + o.uid);
        if (!l || !(new Date(l.expireAt) > new Date())) throw new Say('아직 선생님이 승인하지 않았거나 연결이 끝났어요.\n점검 화면의 📋 코멘트 → 💻 PC 연결에 번호를 넣어 주세요. 번호를 받은 지 10분이 지났으면 connect 로 다시 받아요.');
        return l.owner;
    }
    async function list() {
        const own = await owner(), out = [];
        let page = '';
        do {
            const j = await req(url + '/flowNotes/' + own + '/notes?pageSize=300' + (page ? '&pageToken=' + encodeURIComponent(page) : ''));
            (j.documents || []).forEach(d => { const f = dec(d.fields); let n = {}; try { n = JSON.parse(f.data) || {}; } catch (e) { /* 깨진 글 */ } out.push({ id: d.name.split('/').pop(), exp: f.exp, state: f.state, reply: f.reply, createdAt: f.createdAt, updatedAt: f.updatedAt, note: n }); });
            page = j.nextPageToken || '';
        } while (page);
        return out.sort((a, b) => a.exp.localeCompare(b.exp) || (a.note.k || 0) - (b.note.k || 0) || String(a.createdAt).localeCompare(String(b.createdAt)));
    }
    async function mark(id, state, reply) {
        if (!/^n[a-z0-9]{15}$/.test(String(id))) throw new Say('코멘트 번호가 올바르지 않아요: ' + id);
        const own = await owner();
        try {
            await req(url + ':commit', { writes: [{ update: { name: root + '/flowNotes/' + own + '/notes/' + id, fields: { state: str(state), reply: str(String(reply || '').slice(0, 500)) } },
                updateMask: { fieldPaths: ['state', 'reply'] }, updateTransforms: [now('updatedAt')], currentDocument: { exists: true } }] });
        } catch (e) { if (e.status === 404) throw new Say('그 코멘트가 없어요 (선생님이 지웠을 수 있어요): ' + id); throw e; }
    }
    // 번호 만들기 (전자칠판 연결과 같은 자리) — 이미 있는 번호면 다른 번호로
    async function pair() {
        for (let i = 0; i < 6; i++) {
            const code = String(require('node:crypto').randomInt(100000, 1000000));
            try {
                await req(url + ':commit', { writes: [{ update: { name: root + '/labBoardPairs/' + code, fields: { uid: str(o.uid), expireAt: { timestampValue: new Date(Date.now() + 86400000).toISOString() } } },
                    updateTransforms: [now('createdAt')], currentDocument: { exists: false } }] });
                return code;
            } catch (e) { if (!/ALREADY_EXISTS|FAILED_PRECONDITION|PERMISSION_DENIED/.test(e.code || '') || i === 5) throw e; }
        }
    }
    const unlink = () => req(url + ':commit', { writes: [{ delete: root + '/flowLinks/' + o.uid }] });
    return { owner, list, mark, pair, unlink };
}

// ---- 이 PC 의 익명 계정 ----
function load() { try { return JSON.parse(fs.readFileSync(FILE, 'utf8')); } catch (e) { return null; } }
function save(o) { fs.mkdirSync(path.dirname(FILE), { recursive: true, mode: 0o700 }); fs.writeFileSync(FILE, JSON.stringify(o), { mode: 0o600 }); }
async function google(u, body) {
    const r = await fetch(u + '?key=' + siteConfig().apiKey, { method: 'POST', headers: { Referer: REFERER, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { const e = new Error((j.error && j.error.message) || ('HTTP ' + r.status)); e.status = r.status; throw e; }
    return j;
}
function real(me) {
    let t = null;
    return client({ base: 'https://firestore.googleapis.com', projectId: siteConfig().projectId, uid: me.uid, token: async () => {
        if (!t) t = (await google('https://securetoken.googleapis.com/v1/token', { grant_type: 'refresh_token', refresh_token: me.refresh }).catch(e => {
            if (e.status === 400) throw new Say('이 PC 의 연결이 끝났어요. node tools/flow-notes.cjs connect 로 다시 연결해 주세요.');
            throw e;
        })).id_token;
        return t;
    } });
}

// ---- 보여 주기 ----
function describe(x) {
    const n = x.note || {}, at = [];
    at.push('■ ' + x.id + (x.state === 'fixed' ? ' (고침)' : ''));
    at.push('  코멘트: ' + String(n.text || '').replace(/\n/g, '\n          '));
    at.push('  실험 ' + x.exp + ' · ' + (n.k + 1) + '장 "' + (n.title || '') + '" · 단계 ' + (n.stage || n.gate || '') + (n.reveal ? ' · 풀이를 연 화면' : ''));
    at.push('  화면: ' + (DEV[n.dev] || n.dev) + (n.page ? ' (' + n.page + ')' : '') + ' · 왼쪽에서 ' + Math.round(n.x / 10) + '%, 위에서 ' + Math.round(n.y / 10) + '%' + (n.scroll ? ' · 아래로 ' + n.scroll + 'px 내린 자리' : ''));
    if (n.sel) at.push('  자리: ' + n.sel);
    if (n.at) at.push('  그 자리 글: "' + n.at + '"');
    at.push('  설명 장 자료: js/lesson-content/' + x.exp + '.js · 단계 ' + (n.gate || '') + (n.key ? ' · key ' + n.key : '') + ' · 그 단계 ' + (n.i + 1) + '번째 장');
    if (n.own) at.push('  ⚠ 선생님이 📖 수업 자료 편집에서 이 실험 자료를 따로 고쳐 씀 → 설명 장은 저장소를 고쳐도 선생님 수업에 안 보일 수 있음');
    if (x.reply) at.push('  답: ' + x.reply);
    return at.join('\n');
}

async function main(argv) {
    const cmd = argv[0] || 'list', rest = argv.slice(1), flag = f => rest.includes(f), args = rest.filter(a => !/^--/.test(a));
    if (!/^(connect|list|done|open|disconnect)$/.test(cmd)) throw new Say('쓸 수 있는 말: connect · list [실험] · done <번호> "한 일" · open <번호> · disconnect');
    let me = load();
    if (cmd === 'connect') {
        if (me && !flag('--new')) {
            const ok = await real(me).owner().then(() => true, () => false);
            if (ok) { console.log('이미 연결돼 있어요. list 로 코멘트를 볼 수 있어요. (다시 연결하려면 connect --new)'); return; }
        }
        const j = await google('https://identitytoolkit.googleapis.com/v1/accounts:signUp', { returnSecureToken: true });
        me = { uid: j.localId, refresh: j.refreshToken }; save(me);
        const code = await real(me).pair();
        console.log('PC 연결 번호: ' + code + '  (10분 안에)\n선생님: 사이트의 🔍 수업 흐름 점검 → 📋 코멘트 → 💻 PC 연결에 이 번호를 넣어 주세요.\n그다음: node tools/flow-notes.cjs list');
        return;
    }
    if (!me) throw new Say('이 PC 는 아직 연결되지 않았어요. 먼저: node tools/flow-notes.cjs connect');
    const c = real(me);
    if (cmd === 'disconnect') { await c.unlink(); fs.unlinkSync(FILE); console.log('이 PC 연결을 끊었어요.'); return; }
    if (cmd === 'done' || cmd === 'open') {
        if (!args[0]) throw new Say('코멘트 번호를 넣어 주세요 (list 에서 ■ 뒤).');
        if (cmd === 'done' && !String(args[1] || '').trim()) throw new Say('무엇을 고쳤는지 한 줄을 함께 넣어 주세요: done ' + args[0] + ' "PR 350: 글자를 키움"');
        await c.mark(args[0], cmd === 'done' ? 'fixed' : 'open', args[1]);
        console.log((cmd === 'done' ? '고침 표시: ' : '다시 고칠 것으로: ') + args[0]); return;
    }
    const all = (await c.list()).filter(x => !args[0] || x.exp === args[0]), rows = flag('--all') ? all : all.filter(x => x.state !== 'fixed');
    if (flag('--json')) { console.log(JSON.stringify(rows, null, 1)); return; }
    console.log(rows.length ? '코멘트 ' + rows.length + '개\n\n' + rows.map(describe).join('\n\n') : '고칠 코멘트가 없어요.' + (all.length ? ' (고친 것 ' + all.length + '개는 --all)' : ''));
}
module.exports = { client, describe, siteConfig, dec };
if (require.main === module) main(process.argv.slice(2)).catch(e => { console.error('⚠ ' + (e instanceof Say ? e.message : '하지 못했어요: ' + String(e && e.message || e).slice(0, 300))); process.exitCode = 1; });
