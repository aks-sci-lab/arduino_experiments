/* 🤖 수업 자료 AI 고치기 (2026-12-09 선생님 "교사가 화면을 AI를 이용해 편집할 수 있게 해")
   📖 수업 자료 편집 화면(projects/lesson-editor.html)에서 선생님이 "이 장 더 짧게", "물음 하나 더" 처럼 부탁하면
   AI 가 고친 안(JSON)을 보내고 → 바뀐 곳·규칙 점검을 보여 주고 → 선생님이 '적용'을 눌러야만 편집 목록에 들어감(💾 저장은 따로).
   - AI 는 선생님 브라우저에서 선생님 키로 바로 부름 (js/report-ai.js callAI, 키는 서버·Firestore 로 보내지 않음)
   - 이 파일은 그리기 없는 순수 계산 (프롬프트·답 읽기·고친 안 적용·바뀐 곳·규칙 점검) → Node 시험 tests/lesson-ai.test.cjs
   - 규칙(2026-11-27 수업 분량): 한 장에 일 하나, 프로젝터 글(본문+물음+변인 표) 80자 안·풀이 80자 안, 같은 것을 두 번 묻지 않기 */
(function (root, factory) {
    var LS = root && root.LessonSlides;
    if (!LS && typeof require === 'function') LS = require('./lesson-slides.js').LessonSlides;
    var api = factory(LS);
    if (typeof module === 'object' && module.exports) module.exports = api;
    if (root) root.LessonAI = api;
})(typeof window !== 'undefined' ? window : null, function (LS) {
    'use strict';
    var MAX_TEXT = 80, MAX_REVEAL = 80, MAX_TOKENS = 6000;
    var FIELDS = ['title', 'body', 'ask', 'reveal', 'note'];
    var NAMES = { title: '제목', body: '본문', ask: '❓ 물음', reveal: '💡 풀이', note: '🔧 선생님용', vars: '⚖️ 변인 표', resp: '📱 학생 응답', kind: '종류' };
    var CHIPS = [
        { t: '✂️ 80자 안으로 짧게', q: '프로젝터 글(본문+물음)을 80자 안으로 줄여 줘. 빠지는 설명은 🔧 선생님용(note)으로 옮겨 줘.' },
        { t: '❓ 물음 하나 더', q: '이 내용을 학생이 스스로 생각하게 하는 물음 장을 하나 더해 줘. 답은 풀이에만.' },
        { t: '📱 응답 물음으로', q: '학생이 폰·노트북으로 고르는 응답 물음 장(고르기 3~4개)을 하나 만들어 줘.' },
        { t: '✂️ 한 장에 일 하나', q: '한 장에 개념이나 물음이 둘 이상 있으면 장을 나눠 줘.' },
        { t: '🧒 더 쉬운 말로', q: '중학생도 바로 알아듣게 쉬운 말로 바꿔 줘. 용어는 쉬운 말 뒤 괄호에.' },
        { t: '🎓 고등학생 수준으로', q: '고등학생 수준으로 용어와 식을 정확히 써 줘. 길이는 80자 안.' }
    ];
    function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
    function len(h) { return String(h || '').replace(/<svg[\s\S]*?<\/svg>/g, '').replace(/<[^>]+>/g, '').replace(/&[a-z#0-9]+;/gi, ' ').length; }
    function copy(o) { return o == null ? o : JSON.parse(JSON.stringify(o)); }
    function isNew(e) { return !e.base; }
    function val(e, f) {
        if (!e.base) return e[f] == null ? '' : e[f];
        return typeof e.set[f] === 'string' ? e.set[f] : (e.base[f] || '');
    }
    function kindOf(e) { return e.base ? e.base.kind : e.kind; }
    function varsOf(e) { return e.base ? (e.set.vars || e.base.vars || null) : (e.vars || null); }
    function varsLen(v) { return v ? len(v.change) + len(v.measure) + len(v.predict) + (v.keep || []).map(len).reduce(function (a, b) { return a + b; }, 0) : 0; }
    function cloneEntry(e) {
        if (e.base) return { ref: e.ref, base: e.base, hide: !!e.hide, set: copy(e.set || {}) };   // 기본 장은 원본(base)을 함께 씀
        return copy(e);
    }
    function cloneList(list) { return (list || []).map(cloneEntry); }

    // 편집 목록의 장 하나 → AI 에게 보이는 모양 (그림은 보내지 않음)
    function view(e) {
        var v = { kind: kindOf(e), title: LS.plain(val(e, 'title')) };
        ['body', 'ask', 'reveal', 'note'].forEach(function (f) { var x = LS.sanitize(val(e, f)); if (x) v[f] = x; });
        var vr = kindOf(e) === 'vars' ? varsOf(e) : null;
        if (vr) v.vars = { change: LS.plain(vr.change), keep: (vr.keep || []).map(LS.plain), measure: LS.plain(vr.measure), predict: LS.plain(vr.predict) };
        if (e.base && e.base.key) v.linked = true;   // 학생 화면 답과 묶인 장 (물음을 없애면 안 됨)
        var r = e.base ? e.base.resp : e.resp;
        if (r) v.resp = copy(r);
        if (isNew(e)) v.mine = true;
        return v;
    }

    var SYSTEM = [
        '너는 한국 중·고등학교 과학 교사가 프로젝터(전자칠판)에 띄우는 수업 설명 장을 고치도록 돕는 편집 도우미다.',
        '선생님 부탁대로 고친 안을 JSON 하나로만 답한다(앞뒤 설명 글·코드 블록 표시 없이).',
        '',
        '지킬 것:',
        '1. 한 장에 일 하나(개념 하나 또는 물음 하나). 둘이 섞이면 장을 나눈다.',
        '2. 프로젝터 글(body + ask + 변인 표)은 한 장 80자 안, 풀이(reveal)도 80자 안. 빠지는 설명은 note(🔧 선생님용, 학생 화면에서 접힘)로 옮긴다.',
        '3. 같은 것을 두 번 묻지 않는다. [다른 장의 물음]과 겹치는 물음을 만들지 않는다.',
        '4. 물음(ask)이 있는 장은 답을 body 에 먼저 쓰지 않고 풀이(reveal)에만 둔다.',
        '5. 과학 내용은 교과서 범위로 정확히. 가설을 사실처럼, 근사를 정확한 값처럼 쓰지 않는다. 출처·숫자를 지어내지 않는다.',
        '6. 말투는 개조식: 문장을 "~함, ~음, ~기" 나 명사로 끝낸다("~해요, ~합니다, ~하세요" 를 쓰지 않음). 물음은 "~일까?, ~는?" 으로. 학생에게 하는 말만 쓴다. 선생님에게 하는 말은 note 에.',
        '7. 부탁받지 않은 장은 글을 바꾸지 말고 그대로(같은 from, 같은 글) 둔다.',
        '8. linked: true 인 장은 학생 화면의 답과 묶여 있으니 물음(ask)을 없애지 않는다.',
        '9. 용어는 교과서 용어로 정확히: 측정값이 퍼진 정도는 "흔들림"이 아니라 "오차"(반복 측정의 범위·차이), 변인은 "조작 변인·종속 변인·통제 변인", 물리에서 물체의 양은 "질량"(무게는 중력의 크기일 때만), 가설은 "지지된다·기각된다·판단 보류".',
        '10. 글에는 <p> <b> <ul> <ol> <li> <br> <small> <sub> <sup> 태그만 쓴다. 다른 태그·속성·그림은 쓰지 않는다.',
        '',
        '답 모양:',
        '{"summary":"무엇을 바꿨는지 한두 문장","slides":[',
        '  {"from":1,"title":"…","body":"…","ask":"…","reveal":"…","note":"…"},',
        '  {"from":null,"kind":"ask","title":"…","ask":"…","reveal":"…","resp":{"type":"pick","choices":["…","…","…"],"answer":0}}',
        ']}',
        '- slides 는 [받은 장] 범위의 고친 뒤 전체 목록이고, 순서가 곧 발표 순서다.',
        '- from: 받은 장의 n(그대로 두거나 고친 장). 새 장은 null. 받은 장을 빼려면 목록에 넣지 않는다.',
        '- 칸을 비우려면 "" 를 넣는다. 넣지 않은 칸은 그대로 둔다.',
        '- kind(새 장만): why(왜 할까) | concept(개념) | how(이렇게 하기) | ask(생각해 보기) | safety(안전).',
        '- resp(새 장만, 학생이 폰·노트북으로 답함): {"type":"pick","choices":[2~6개, 한 줄 30자 안],"answer":정답 번호(0부터) 또는 -1(정답 없음)} 또는 {"type":"text"}. 응답 장에는 ask 를 꼭 쓴다.',
        '- vars(변인 표 장만): {"change":"…","keep":["…"],"measure":"…","predict":"…"}.'
    ].join('\n');

    // { expName, stageName, scope:'one'|'stage', request, slides:[편집 항목(보이는 장)], others:[{where, ask}] } → { system, user }
    function buildPrompt(o) {
        var list = (o.slides || []).map(function (e, i) { var v = view(e); v.n = i + 1; return v; });
        var others = (o.others || []).filter(function (x) { return x && x.ask; }).slice(0, 80);
        var user = '[실험] ' + (o.expName || '') + '\n[단계] ' + (o.stageName || '') +
            '\n[범위] ' + (o.scope === 'stage' ? '이 단계 전체 (' + list.length + '장)' : '이 장 하나 (필요하면 둘로 나눠도 됨)') +
            '\n\n[선생님 부탁]\n' + String(o.request || '').slice(0, 1500) +
            '\n\n[받은 장]\n' + JSON.stringify(list, null, 1) +
            '\n\n[다른 장의 물음 — 겹치지 않게]\n' + (others.length ? others.map(function (x) { return '- (' + x.where + ') ' + LS.plain(x.ask); }).join('\n') : '(없음)');
        return { system: SYSTEM, user: user.slice(0, 24000), maxTokens: MAX_TOKENS };
    }

    // AI 답 글 → { ok, summary, slides } (코드 블록·앞뒤 글이 붙어 와도 첫 { … } 를 읽음)
    function parseReply(text) {
        var t = String(text || '').trim().replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '');
        var a = t.indexOf('{'), b = t.lastIndexOf('}');
        if (a < 0 || b <= a) return { ok: false, error: 'AI 답에서 고친 안(JSON)을 찾지 못함. 다시 부탁해 보기.' };
        var j = null;
        try { j = JSON.parse(t.slice(a, b + 1)); } catch (e) { return { ok: false, error: 'AI 답을 읽지 못함 (모양이 깨짐 — 너무 길었을 수 있음). 범위를 "이 장만"으로 줄여 다시 해 보기.' }; }
        var slides = Array.isArray(j) ? j : j && Array.isArray(j.slides) ? j.slides : null;
        if (!slides) return { ok: false, error: 'AI 답에 장 목록(slides)이 없음. 다시 부탁해 보기.' };
        slides = slides.filter(function (s) { return s && typeof s === 'object'; }).slice(0, 30);
        if (!slides.length) return { ok: false, error: 'AI 가 장을 하나도 보내지 않음. 다시 부탁해 보기.' };
        return { ok: true, summary: String(j.summary || '').slice(0, 400), slides: slides };
    }

    function newKey() { return 'my-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
    function cleanField(f, v) { return f === 'title' ? esc(LS.plain(v)).slice(0, 200) : LS.sanitize(v, LS.EDIT_FIELDS[f]); }
    function cleanVarsIn(v) {
        if (!v || typeof v !== 'object') return null;
        return { change: esc(LS.plain(v.change)), keep: (Array.isArray(v.keep) ? v.keep : []).map(function (x) { return esc(LS.plain(x)); }).filter(Boolean).slice(0, 8),
            measure: esc(LS.plain(v.measure)), predict: esc(LS.plain(v.predict)) };
    }
    function changedFields(a, b) {   // a, b = view
        var out = [];
        ['kind'].concat(FIELDS).forEach(function (f) {
            var x = f === 'title' || f === 'kind' ? String(a[f] || '') : LS.sanitize(a[f] || ''), y = f === 'title' || f === 'kind' ? String(b[f] || '') : LS.sanitize(b[f] || '');
            if (x !== y) out.push(f);
        });
        if (JSON.stringify(a.vars || null) !== JSON.stringify(b.vars || null)) out.push('vars');
        if (JSON.stringify(a.resp || null) !== JSON.stringify(b.resp || null)) out.push('resp');
        return out;
    }

    /* 고친 안 적용 (화면에 넣기 전 미리 만들어 봄)
       win = 고칠 범위의 편집 항목(숨긴 장 포함, 원래 순서), aiSlides = parseReply().slides
       → { list: 새 항목 목록(범위 자리에 넣음), rows: 바뀐 곳 [{ type, n, at, before, after, fields }], notes: [못 받은 것] }
       · 기본 장은 지우지 않고 숨김(발표 보기에 안 나옴, 👁 로 다시 보이기) · 새로 더한 장만 지움 · 숨겨 둔 장은 그대로 끝에 */
    function applyPlan(win, aiSlides) {
        var vis = [], hid = [];
        (win || []).forEach(function (e) { (e.hide ? hid : vis).push(e); });
        var used = {}, list = [], rows = [], notes = [];
        (aiSlides || []).forEach(function (s) {
            var n = Number(s.from), orig = n >= 1 && n <= vis.length && Math.floor(n) === n && !used[n] ? vis[n - 1] : null;
            var e;
            if (orig) {
                used[n] = true;
                e = cloneEntry(orig);
                FIELDS.forEach(function (f) {
                    if (typeof s[f] !== 'string') return;
                    var v = cleanField(f, s[f]);
                    if (f === 'title' && !v) return;   // 제목은 비우지 않음
                    if (e.base) {
                        var same = f === 'title' ? LS.plain(v) === LS.plain(e.base.title) : LS.sanitize(v) === LS.sanitize(e.base[f] || '');
                        if (same) delete e.set[f];   // 원래 글로 돌아오면 고친 표시 없앰
                        else e.set[f] = v;
                    } else if (v) e[f] = v; else delete e[f];
                });
                if (s.vars && kindOf(e) === 'vars') { var cv = cleanVarsIn(s.vars); if (cv && cv.change) { if (e.base) e.set.vars = cv; else e.vars = cv; } }
                if (s.resp) {
                    if (e.base) notes.push((n) + '번 장은 기본 장이라 학생 응답 칸을 달 수 없어 뺌 (새 장으로 만들면 됨).');
                    else { var r = LS.cleanResp(s.resp); if (r) { e.resp = r; e.kind = 'ask'; } }
                } else if (!e.base && s.resp === null) delete e.resp;
                if (!e.base && s.kind && LS.KINDS[s.kind] && s.kind !== 'vars' && !e.resp) e.kind = s.kind;
            } else {
                if (s.from != null && s.from !== '' && !(n >= 1 && n <= vis.length)) notes.push('AI 가 없는 장 번호(' + String(s.from).slice(0, 8) + ')를 보내 새 장으로 받음.');
                e = { add: newKey(), kind: LS.KINDS[s.kind] && s.kind !== 'vars' ? s.kind : 'concept', title: cleanField('title', s.title) || '새 장' };
                ['body', 'ask', 'reveal', 'note'].forEach(function (f) { if (typeof s[f] === 'string') { var v = cleanField(f, s[f]); if (v) e[f] = v; } });
                var r2 = s.resp ? LS.cleanResp(s.resp) : null;
                if (r2) { e.resp = r2; e.kind = 'ask'; if (!e.ask) e.ask = e.title; }
            }
            if (!LS.plain(val(e, 'ask'))) { if (e.base) { if (e.set.reveal) delete e.set.reveal; } else delete e.reveal; }
            var before = orig ? view(orig) : null, after = view(e), fields = before ? changedFields(before, after) : [];
            rows.push({ type: !orig ? 'new' : fields.length ? 'edit' : 'same', n: orig ? n : null, at: list.length + 1, moved: !!orig && n !== list.length + 1, before: before, after: after, fields: fields });
            list.push(e);
        });
        vis.forEach(function (e, i) {
            if (used[i + 1]) return;
            if (e.base) { var h = cloneEntry(e); h.hide = true; list.push(h); rows.push({ type: 'hide', n: i + 1, before: view(e), after: null, fields: [] }); }
            else rows.push({ type: 'remove', n: i + 1, before: view(e), after: null, fields: [] });
        });
        hid.forEach(function (e) { list.push(cloneEntry(e)); });
        var touched = list.filter(function (e, i) { return rows[i] && (rows[i].type === 'edit' || rows[i].type === 'new'); });
        return { list: list, rows: rows, notes: notes, touched: touched };
    }

    // 고친 뒤 단계 목록 점검 → [{ at(보이는 장 번호), msg }]. others = 다른 단계의 보이는 항목 [{ where, e }]
    // only = 이번에 AI 가 고치거나 더한 항목 (주면 그 장만 점검 — 손대지 않은 장의 예전 글로 선생님을 헷갈리게 하지 않게)
    function norm(s) { return LS.plain(s).replace(/[\s.,!?·~…"'()\[\]]/g, '').toLowerCase(); }
    // 용어 점검 (2026-12-09 사용자 '흔들림 대신 오차라고 표현해, 용어는 정확한 용어를'): 고친 글에 남으면 알림
    // docs/GLOSSARY.md '쓰지 않는 말' 가운데 설명 장에 나올 만한 것 (사전과 함께 고침)
    var TERMS = [[/흔들림/, '‘흔들림’ 대신 ‘오차’라고 쓰기'], [/실측/, '‘실측’ 대신 ‘측정값’이라고 쓰기'], [/상대 오차/, '‘상대 오차’ 대신 ‘오차율’이라고 쓰기'],
        [/판단하기 어려움/, '‘판단하기 어려움’ 대신 ‘판단 보류’라고 쓰기'], [/독립 ?변인/, '‘독립 변인’ 대신 ‘조작 변인’이라고 쓰기'], [/같게 할 것/, '‘같게 할 것’ 대신 ‘같게 둘 것’이라고 쓰기']];
    function termIssues(text) { return TERMS.filter(function (t) { return t[0].test(text); }).map(function (t) { return t[1]; }); }
    function check(list, others, only) {
        var out = [], seen = {};
        (others || []).forEach(function (o) { var k = norm(val(o.e, 'ask')); if (k.length >= 6 && !seen[k]) seen[k] = o.where; });
        var at = 0;
        (list || []).forEach(function (e) {
            if (e.hide) return;
            at++;
            var sl = LS.entrySlide(e); if (!sl) return;
            var k = norm(sl.ask);
            if (only && only.indexOf(e) < 0) { if (k.length >= 6 && !seen[k]) seen[k] = at + '번 장'; return; }
            var main = len(sl.body) + len(sl.ask) + (sl.kind === 'vars' ? varsLen(sl.vars) : 0);
            // 기본 장은 이번에 바뀐 칸만 길이를 봄 (예전부터 긴 풀이를 AI 탓으로 알리지 않게)
            var setOf = e.base ? e.set : null, mainCh = !setOf || ['body', 'ask', 'vars'].some(function (f) { return f in setOf; }), revCh = !setOf || 'reveal' in setOf;
            if (mainCh && main > MAX_TEXT) out.push({ at: at, msg: '프로젝터 글이 ' + main + '자임 (80자 안). 긴 설명은 🔧 선생님용으로 옮기기.' });
            if (revCh && len(sl.reveal) > MAX_REVEAL) out.push({ at: at, msg: '풀이가 ' + len(sl.reveal) + '자임 (80자 안).' });
            if (!LS.plain(sl.title) || LS.plain(sl.title) === '(제목 없음)') out.push({ at: at, msg: '제목이 없음.' });
            var q = LS.plain(sl.ask);
            if (e.base && e.base.key && LS.plain(e.base.ask) && !q) out.push({ at: at, msg: '🔗 학생 화면 답과 묶인 장인데 물음이 없어짐.' });
            if (sl.resp && sl.resp.type === 'pick' && (sl.resp.choices || []).filter(Boolean).length < 2) out.push({ at: at, msg: '📱 고를 답이 2개보다 적음.' });
            var changed = setOf ? Object.keys(setOf) : ['title', 'body', 'ask', 'reveal', 'note'];
            termIssues(changed.map(function (f) { return f === 'vars' ? '' : LS.plain(sl[f] || ''); }).join(' ')).forEach(function (m) { out.push({ at: at, msg: m }); });
            if (k.length >= 6) { if (seen[k]) out.push({ at: at, msg: '물음이 ' + seen[k] + ' 과 같음 — 같은 것을 두 번 묻지 않음.' }); else seen[k] = at + '번 장'; }
        });
        return out;
    }

    // 점검에서 걸린 것 → 다시 부탁할 글
    function fixRequest(prev, problems) {
        return String(prev || '').trim() + '\n\n[먼저 고친 안에서 걸린 것 — 이것도 고쳐 줘]\n' + problems.map(function (p) { return '- ' + p.at + '번 장: ' + p.msg; }).join('\n');
    }

    return { SYSTEM: SYSTEM, CHIPS: CHIPS, NAMES: NAMES, MAX_TEXT: MAX_TEXT, MAX_TOKENS: MAX_TOKENS, view: view, buildPrompt: buildPrompt, parseReply: parseReply,
        applyPlan: applyPlan, check: check, termIssues: termIssues, fixRequest: fixRequest, cloneList: cloneList, len: len };
});
