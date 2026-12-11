/* ✏️ 실험 페이지 글 고치기 (2026-12-09 선생님 "웹페이지를 직접 편집할 수 있는 기능도 가능하면 만들어줘")
   - 선생님: 실험 페이지를 ?pedit=1 로 열면 아래 띠가 생기고, 글을 누르면 팝업에서 글 바꾸기·숨기기(그 글 / 둘러싼 칸).
     🤖 AI 에게 부탁(보이는 글 목록 → 고친 안 → 고를 것만 적용), ↶ 되돌리기, 💾 내 계정에 저장(pageEdits/{uid}/pages/{page}).
   - 학생: 그 선생님 수업(?c=)으로 연 화면이 고친 목록을 읽어 글자(textContent)로 바꾸고 숨김. 🎬 발표 보기(?present=1&c=)도 같음.
   - 사이트 코드는 그대로: 측정·계산·그래프·배치는 못 바꿈. 고친 곳은 '태그 + 원래 글 + 가까운 id + 같은 글 중 몇 번째'로 찾고,
     사이트가 바뀌어 원래 글을 못 찾으면 그 곳은 조용히 건너뜀(엉뚱한 곳을 바꾸지 않게).
   - 불러오기: js/lab-ui.js 가 ?pedit=1·?c= 일 때만 이 파일을 붙임. 저장소 js/lab-store.js pageEdit…, 규칙 firestore.rules pageEdits */
(function () {
    'use strict';
    if (window.PageEdit) return;
    var ME = (document.currentScript && document.currentScript.src) || '';
    var Q = location.search || '';
    var EDIT = /[?&]pedit=1(?:&|#|$)/.test(Q);
    var PAGE = (location.pathname.split('/').pop() || '').replace(/\.html$/i, '').toLowerCase();
    if (!/^[a-z0-9-]{1,40}$/.test(PAGE)) return;
    var Store = window.LabStore;
    var EDIT_SEL = 'p, li, h1, h2, h3, h4, h5, label, button, summary, legend, dt, dd, figcaption, th, small, a, .note';
    var BOX_SEL = 'section, details, fieldset, figure, table, aside, article, li, .card, [class*="-card"], [class*="card "], .callout, .step-panel > div';
    var INLINE = /^(B|I|STRONG|EM|SMALL|SUB|SUP|BR|CODE|MARK|U|S|SPAN|KBD|ABBR)$/;
    var MAX = 400;
    var TAGN = { p: '글', li: '목록', h1: '제목', h2: '제목', h3: '제목', h4: '제목', h5: '제목', label: '칸 이름', button: '단추', summary: '접기 제목', legend: '묶음 제목', dt: '낱말', dd: '뜻', figcaption: '그림 설명', th: '표 머리', small: '작은 글', a: '링크' };
    var orig = new Map();   // 바꾼 요소 → 원래 innerHTML (되돌리기)

    function norm(s) { return String(s == null ? '' : s).replace(/\s+/g, ' ').trim().slice(0, MAX); }
    function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
    function inUi(el) { return !!(el && el.closest && el.closest('.pe-ui')); }
    function textOf(el) { return el.dataset && el.dataset.peOf != null ? el.dataset.peOf : norm(el.textContent); }
    // 글만 바꿀 수 있는 요소: 안에 입력 칸·단추·그림 없이 글과 굵게 같은 꾸밈만
    function textOk(el) {
        return Array.prototype.every.call(el.querySelectorAll('*'), function (c) { return INLINE.test(c.tagName); }) && norm(el.textContent).length > 0;
    }
    function nearOf(el) {
        for (var p = el.parentElement; p && p !== document.body; p = p.parentElement) if (p.id && /^[A-Za-z][\w-]{0,60}$/.test(p.id) && !inUi(p)) return p.id;
        return '';
    }
    function candidates(tag, near, of) {
        var root = near ? document.getElementById(near) : document.body;
        if (!root) return [];
        return Array.prototype.filter.call(root.querySelectorAll(tag), function (e) { return !inUi(e) && textOf(e) === of; });
    }
    function sigOf(el) {
        var tag = el.tagName.toLowerCase(), near = nearOf(el), of = textOf(el);
        return { tag: tag, near: near, of: of, n: Math.max(0, candidates(tag, near, of).indexOf(el)) };
    }
    function same(a, b) { return a.tag === b.tag && a.near === b.near && a.of === b.of && (a.n || 0) === (b.n || 0); }
    function find(op) { return candidates(op.tag, op.near, op.of)[op.n || 0] || null; }

    // ---------- 고친 목록 덮어쓰기 ----------
    function applyOne(op, el) {
        if (!el) return false;
        if (op.hide) { el.classList.add(EDIT ? 'pe-hid-edit' : 'pe-hid'); el.dataset.peHide = '1'; return true; }
        if (typeof op.text === 'string' && textOk(el)) {
            if (el.dataset.peOf == null) { el.dataset.peOf = textOf(el); orig.set(el, el.innerHTML); }
            if (el.textContent !== op.text) el.textContent = op.text;
            el.dataset.peText = '1';
            return true;
        }
        return false;
    }
    function resetAll() {
        orig.forEach(function (html, el) { el.innerHTML = html; delete el.dataset.peOf; delete el.dataset.peText; });
        orig.clear();
        Array.prototype.forEach.call(document.querySelectorAll('[data-pe-hide]'), function (el) { el.classList.remove('pe-hid', 'pe-hid-edit'); delete el.dataset.peHide; });
    }
    function applyAll(ops) {
        var n = 0;
        (ops || []).forEach(function (op) { if (applyOne(op, find(op))) n++; });
        return n;
    }
    // 페이지가 글을 다시 그리면(단계 탭·작은 탭 만들기 등) 다시 덮어씀. 바꾼 뒤 글은 원래 글과 달라 되풀이되지 않음
    var watchOps = null, mo = null, moT = 0;
    function watch(getOps) {
        watchOps = getOps;
        if (mo || typeof MutationObserver !== 'function') return;
        mo = new MutationObserver(function (list) {
            if (list.every(function (m) { return inUi(m.target); })) return;
            clearTimeout(moT); moT = setTimeout(function () { var ops = watchOps(); ops.forEach(function (op) { var el = find(op); if (el && (op.hide ? !el.dataset.peHide : el.textContent !== op.text)) applyOne(op, el); }); }, 250);
        });
        mo.observe(document.body, { childList: true, subtree: true, characterData: true });
    }
    function style() {
        var s = document.createElement('style');
        s.textContent = '.pe-hid{display:none!important}';
        document.head.appendChild(s);
    }

    window.PageEdit = { page: PAGE, edit: EDIT, sigOf: sigOf, find: find, applyAll: applyAll };
    if (!Store) return;
    style();

    // ---------- 학생 화면 (수업으로 연 화면) ----------
    if (!EDIT) {
        var m = /[?&]c=([^&#]*)/.exec(Q), code = m ? decodeURIComponent(m[1]) : '';
        var sm = /[?&]s=([^&#]*)/.exec(Q), sp = sm ? decodeURIComponent(sm[1]).replace(/^lab:/, '') : '';
        if (!code) return;
        var got = [];
        var go = function () {
            Store.call('lab:' + sp, { action: 'pageEditForClass', 'class': code, page: PAGE }).then(function (r) {
                if (!r || !r.ok || !r.ops || !r.ops.length) return;
                got = r.ops; applyAll(got); watch(function () { return got; });
                document.documentElement.classList.add('pe-applied');
            }, function () { /* 못 읽으면 원래 화면 그대로 */ });
        };
        if (document.readyState === 'complete') setTimeout(go, 200); else window.addEventListener('load', function () { setTimeout(go, 200); });
        return;
    }

    // ================= 선생님 편집 (?pedit=1) =================
    var st = { user: null, ops: [], undo: [], dirty: false, saved: '' };
    var link = document.createElement('link'); link.rel = 'stylesheet'; link.href = ME.replace(/js\/page-edit\.js.*$/, 'css/page-edit.css');
    document.head.appendChild(link);
    document.documentElement.classList.add('pe-editing');
    var bar = document.createElement('div');
    bar.className = 'pe-ui pe-bar'; bar.setAttribute('role', 'region'); bar.setAttribute('aria-label', '페이지 편집');
    bar.innerHTML = '<div class="pe-row"><b>✏️ 페이지 편집</b> <span class="pe-help">글을 누르면 고치거나 숨겨요 · 단추·링크도 눌러 고칠 수 있어요</span> <span class="pe-count" id="peCount"></span></div>' +
        '<div class="pe-row"><button type="button" id="peAI">🤖 AI 에게 부탁</button><button type="button" id="peUndo" disabled>↶ 되돌리기</button>' +
        '<button type="button" id="peSave" class="good">💾 내 계정에 저장</button><button type="button" id="peReset" class="danger">↩ 모두 원래대로</button>' +
        '<button type="button" id="peLogin" hidden>🔐 구글 로그인</button><a id="peExit" class="pe-btn" href="#">✕ 끝내기</a></div>' +
        '<p id="peMsg" class="pe-msg" role="status" aria-live="polite">⏳ 로그인 상태를 확인하는 중…</p>';
    document.body.appendChild(bar);
    var $ = function (id) { return document.getElementById(id); };
    $('peExit').href = location.pathname + (Q.replace(/([?&])pedit=1(&|$)/, '$1').replace(/[?&]$/, '')) + location.hash;
    function msg(t) { $('peMsg').textContent = t; }
    function setDirty(on) { st.dirty = on; drawCount(); }
    function drawCount() {
        var miss = st.ops.filter(function (op) { return !find(op); }).length;
        $('peCount').textContent = '고친 곳 ' + st.ops.length + (miss ? ' (이 화면에 안 보이는 곳 ' + miss + ')' : '') + (st.dirty ? ' · ● 저장 안 함' : '');
        $('peUndo').disabled = !st.undo.length;
    }
    window.addEventListener('beforeunload', function (e) { if (st.dirty) { e.preventDefault(); e.returnValue = ''; } });
    function snapshot() { st.undo.push(JSON.stringify(st.ops)); if (st.undo.length > 30) st.undo.shift(); }
    function redraw() { resetAll(); applyAll(st.ops); drawCount(); }
    function setOp(op) {   // 같은 곳의 예전 것을 바꿈 (숨기기와 글 바꾸기는 따로)
        st.ops = st.ops.filter(function (x) { return !(same(x, op) && !!x.hide === !!op.hide); });
        st.ops.push(op);
    }
    function dropOps(sig) { st.ops = st.ops.filter(function (x) { return !same(x, sig); }); }

    Store.onUser(function (u) {
        st.user = u;
        if (!u || !u.google) { $('peLogin').hidden = false; lock(true); msg('🔐 로그인한 선생님만 고칠 수 있어요. 구글 로그인을 해 주세요.'); return; }
        lock(false);
        $('peLogin').hidden = true;
        Store.call('lab:', { action: 'pageEditGet', page: PAGE }).then(function (r) {
            if (r && r.ok) {
                if (!st.dirty) { st.ops = r.ops || []; redraw(); watch(function () { return st.ops; }); }
                msg(r.ops && r.ops.length ? '✏️ 내가 고친 것을 불러왔어요. 이 선생님 수업으로 연 학생 화면에 쓰여요.' : '고친 것이 없어요. 글을 눌러 고쳐 보세요. 💾 저장하면 내 수업 학생 화면에 쓰여요.');
            } else msg('⚠ 내가 고친 것을 읽지 못했어요: ' + ((r && r.error) || ''));
        });
    });
    // 로그인한 선생님만 고침 (2026-12-11 선생님 "로그인 된 상태에서만 편집할 수 있게"): 로그인 전에는 고치기 단추를 감추고 글을 눌러도 팝업 없음
    function canEdit() { return !!(st.user && st.user.google); }
    function lock(on) {
        ['peAI', 'peUndo', 'peSave', 'peReset'].forEach(function (id) { $(id).hidden = on; });
        document.documentElement.classList.toggle('pe-locked', on);
    }
    lock(true);
    $('peLogin').addEventListener('click', function () { Store.signInGoogle().catch(function (e) { msg('⚠ 로그인하지 못했어요: ' + (e && e.message || e)); }); });

    // ---------- 눌러서 고치기 ----------
    var hoverEl = null;
    function pickable(t) {
        if (!t || !t.closest || inUi(t) || t === document.body) return null;
        var el = t.closest(EDIT_SEL);
        if (el && !inUi(el) && norm(el.textContent)) return el;
        return null;
    }
    document.addEventListener('mouseover', function (e) {
        var el = canEdit() ? pickable(e.target) : null;
        if (hoverEl && hoverEl !== el) hoverEl.classList.remove('pe-hover');
        hoverEl = el; if (el) el.classList.add('pe-hover');
    }, true);
    // 편집 중에는 페이지 단추·링크가 동작하지 않게 (단계 탭은 그대로 넘어가도록 .steps·.subtabs·nav 안은 통과)
    document.addEventListener('click', function (e) {
        if (inUi(e.target) || !canEdit()) return;
        var el = pickable(e.target);
        var nav = e.target.closest && e.target.closest('nav, .steps, .subtabs, [role="tablist"]');
        if (nav && !e.altKey) return;   // 탭 이름은 Alt+누르기로 고침
        if (!el) { if (e.target.closest && e.target.closest('a, button, input, select, textarea, label')) { e.preventDefault(); e.stopPropagation(); } return; }
        e.preventDefault(); e.stopPropagation();
        openPop(el);
    }, true);
    ['submit', 'change'].forEach(function (t) { document.addEventListener(t, function (e) { if (!inUi(e.target) && t === 'submit') e.preventDefault(); }, true); });

    var pop = document.createElement('dialog');
    pop.className = 'pe-ui pe-pop'; pop.setAttribute('aria-labelledby', 'pePopTitle');
    pop.innerHTML = '<div class="pe-head"><h2 id="pePopTitle">✏️ 이 글 고치기</h2><button type="button" class="pe-x" data-act="close" aria-label="닫기">✕</button></div>' +
        '<p class="pe-was" id="peWas"></p><label class="pe-field">바꿀 글 <textarea id="peText" rows="3" maxlength="400"></textarea></label><p class="pe-note" id="peNoText" hidden>이 칸 안에는 입력 칸·단추가 있어 글은 못 바꾸고 숨기기만 돼요.</p>' +
        '<div class="pe-row"><button type="button" class="good" data-act="text">✅ 이 글로 바꾸기</button><button type="button" data-act="hide">🙈 이 글 숨기기</button>' +
        '<button type="button" data-act="hidebox" id="peHideBox">🙈 둘러싼 칸 숨기기</button><button type="button" data-act="show" id="peShow" hidden>👁 다시 보이기</button>' +
        '<button type="button" class="secondary" data-act="undo" id="peOne" hidden>↩ 이 곳 원래대로</button></div>' +
        '<p class="pe-note">바꾼 글은 이 선생님 수업으로 연 학생 화면(🎬 발표 보기 포함)에 쓰여요. 측정·계산은 바뀌지 않아요.</p>';
    document.body.appendChild(pop);
    var cur = null;
    function boxOf(el) { var b = el.parentElement && el.parentElement.closest(BOX_SEL); return b && b !== document.body && !inUi(b) ? b : null; }
    function openPop(el) {
        cur = el;
        var sig = sigOf(el), ok = textOk(el), box = boxOf(el), hidBy = el.closest('[data-pe-hide]');
        $('peWas').textContent = '원래 글: ' + sig.of;
        $('peText').value = norm(el.textContent); $('peText').disabled = !ok;
        $('peNoText').hidden = ok;
        pop.querySelector('[data-act="text"]').disabled = !ok;
        $('peHideBox').hidden = !box || !!hidBy;
        $('peShow').hidden = !hidBy;
        $('peOne').hidden = !st.ops.some(function (x) { return same(x, sig); });
        if (typeof pop.showModal === 'function') pop.showModal(); else pop.setAttribute('open', '');
        if (box) box.classList.add('pe-boxmark');
        (ok ? $('peText') : pop.querySelector('[data-act="hide"]')).focus();
    }
    function closePop() { Array.prototype.forEach.call(document.querySelectorAll('.pe-boxmark'), function (b) { b.classList.remove('pe-boxmark'); }); if (pop.open && pop.close) pop.close(); else pop.removeAttribute('open'); cur = null; }
    pop.addEventListener('close', function () { Array.prototype.forEach.call(document.querySelectorAll('.pe-boxmark'), function (b) { b.classList.remove('pe-boxmark'); }); });
    pop.addEventListener('click', function (e) {
        if (e.target === pop) { closePop(); return; }
        var b = e.target.closest('[data-act]'); if (!b || !cur) return;
        var act = b.dataset.act, el = cur, sig = sigOf(el);
        if (act === 'close') { closePop(); return; }
        snapshot();
        if (act === 'text') {
            var t = $('peText').value.replace(/\s+/g, ' ').trim().slice(0, MAX);
            if (!t) { st.undo.pop(); $('peText').focus(); return; }
            if (t === sig.of) { st.ops = st.ops.filter(function (x) { return !(same(x, sig) && !x.hide); }); }
            else setOp(Object.assign({}, sig, { text: t }));
        } else if (act === 'hide') setOp(Object.assign({}, sig, { hide: true }));
        else if (act === 'hidebox') { var box = boxOf(el); if (box) setOp(Object.assign(sigOf(box), { hide: true })); }
        else if (act === 'show') { var h = el.closest('[data-pe-hide]'); if (h) { var hs = sigOf(h); st.ops = st.ops.filter(function (x) { return !(same(x, hs) && x.hide); }); } }
        else if (act === 'undo') dropOps(sig);
        setDirty(true); closePop(); redraw();
        msg('✏️ 고쳤어요. 💾 저장해야 학생 화면에 쓰여요.');
    });

    $('peUndo').addEventListener('click', function () { if (!st.undo.length) return; st.ops = JSON.parse(st.undo.pop()); setDirty(true); redraw(); msg('↶ 되돌렸어요.'); });
    $('peSave').addEventListener('click', function () {
        if (!st.user || !st.user.google) { msg('🔐 먼저 구글 로그인을 해 주세요.'); $('peLogin').focus(); return; }
        $('peSave').disabled = true; msg('⏳ 저장하는 중…');
        Store.call('lab:', { action: 'pageEditSave', page: PAGE, ops: st.ops }).then(function (r) {
            $('peSave').disabled = false;
            if (r && r.ok) { setDirty(false); msg('✅ 내 계정에 저장했어요. 내 수업으로 여는 학생 화면에 쓰여요 (열려 있는 화면은 새로 고치면 보여요).'); }
            else msg('⚠ 저장하지 못했어요: ' + ((r && r.error) || ''));
        });
    });
    $('peReset').addEventListener('click', function () {
        if (!st.ops.length || !confirm('이 페이지에서 고친 것을 모두 지우고 원래대로 할까요? (저장해야 학생 화면에도 원래대로 보여요)')) return;
        snapshot(); st.ops = []; setDirty(true); redraw(); msg('↩ 모두 원래대로 했어요. 💾 저장하면 학생 화면도 원래대로.');
    });

    // ---------- 🤖 AI 에게 부탁 (보이는 글 목록 → 고친 안 → 고른 것만 적용) ----------
    var RA = window.ReportAI, AIP = 'report-ai-teacher:';
    var ss = null, ls = null; try { ss = window.sessionStorage; } catch (e) { ss = null; } try { ls = window.localStorage; } catch (e) { ls = null; }
    function kget(s, k) { try { return s ? s.getItem(AIP + k) : null; } catch (e) { return null; } }
    function kput(s, k, v) { try { if (!s) return; if (v == null || v === '') s.removeItem(AIP + k); else s.setItem(AIP + k, v); } catch (e) { /* 저장 불가 */ } }
    var CHIPS = [
        ['✂️ 짧고 쉽게', '안내 글을 학생이 한눈에 읽게 짧고 쉬운 말로 바꿔 줘. 뜻은 그대로.'],
        ['🎓 고등학생 수준으로', '고등학생 수준으로 용어를 정확히 써 줘. 길이는 비슷하게.'],
        ['🗣 말투 통일', '학생에게 말을 거는 "~해요" 말투로 통일해 줘.'],
        ['🙈 필요 없는 안내 숨기기', '수업에 꼭 필요하지 않은 긴 안내 글은 숨겨 줘 (hide). 단추·입력 칸 이름은 남겨.']
    ];
    var dlg = document.createElement('dialog');
    dlg.className = 'pe-ui pe-pop pe-ai'; dlg.setAttribute('aria-labelledby', 'peAiTitle');
    dlg.innerHTML = '<div class="pe-head"><h2 id="peAiTitle">🤖 AI 에게 부탁하기</h2><button type="button" class="pe-x" data-act="close" aria-label="닫기">✕</button></div>' +
        '<div id="peAiAsk"><p class="pe-note">지금 화면에 보이는 글(최대 120개)을 AI 에게 보내요. 학생 이름·자료는 보내지 않아요.</p>' +
        '<label class="pe-field">무엇을 고칠까요? <textarea id="peAiReq" rows="3" maxlength="1500" placeholder="예: 이 단계 안내 글을 중학생도 알게 쉽게 바꿔 줘"></textarea></label>' +
        '<div class="pe-chips">' + CHIPS.map(function (c, i) { return '<button type="button" data-chip="' + i + '">' + esc(c[0]) + '</button>'; }).join('') + '</div>' +
        '<details id="peAiSet" class="pe-set"><summary id="peAiSum">🔑 AI 설정</summary>' +
        '<label class="pe-field">AI 회사 <select id="peAiProv"></select></label><label class="pe-field">모델 <input type="text" id="peAiModel" autocomplete="off"></label>' +
        '<label class="pe-field">API 키 <input type="password" id="peAiKey" autocomplete="off"></label>' +
        '<p class="pe-note">키는 이 브라우저에만 있고 서버·학생에게 가지 않아요. 🤖 보고서 AI 와 같은 키를 써요.</p></details>' +
        '<div class="pe-row"><button type="button" class="good" id="peAiGo">🤖 고친 안 받기</button></div><p class="pe-msg" id="peAiMsg" role="status" aria-live="polite"></p></div>' +
        '<div id="peAiRes" hidden><p class="pe-sum" id="peAiSummary"></p><ol class="pe-diff" id="peAiDiff"></ol>' +
        '<div class="pe-row"><button type="button" class="good" id="peAiApply">✅ 고른 것 적용</button><button type="button" class="secondary" id="peAiBack">✏️ 부탁 고치기</button></div>' +
        '<p class="pe-note">적용한 뒤에도 💾 저장해야 학생 화면에 쓰여요. 마음에 안 들면 ↶ 되돌리기.</p></div>';
    document.body.appendChild(dlg);
    var ai = { items: [], plan: [] };
    if (RA) {
        $('peAiProv').innerHTML = Object.keys(RA.PROVIDERS).map(function (k) { return '<option value="' + k + '">' + esc(RA.PROVIDERS[k].name) + '</option>'; }).join('');
        $('peAiProv').value = kget(ls, 'provider') || 'gemini';
    }
    function aiLoad() {
        var p = $('peAiProv').value, info = RA.PROVIDERS[p];
        $('peAiModel').value = kget(ls, 'model:' + p) || info.models[0];
        $('peAiKey').value = kget(ss, 'key:' + p) || kget(ls, 'key:' + p) || '';
        $('peAiKey').placeholder = info.keyHint; aiSum();
    }
    function aiSum() { var ok = !!$('peAiKey').value.trim(); $('peAiSum').textContent = '🔑 AI 설정 — ' + (ok ? '✅ ' + RA.PROVIDERS[$('peAiProv').value].name : '키를 넣어 주세요'); if (!ok) $('peAiSet').open = true; }
    $('peAiProv').addEventListener('change', function () { kput(ls, 'provider', $('peAiProv').value); aiLoad(); });
    $('peAiModel').addEventListener('change', function () { kput(ls, 'model:' + $('peAiProv').value, $('peAiModel').value.trim()); });
    $('peAiKey').addEventListener('input', function () { var p = $('peAiProv').value, k = $('peAiKey').value.trim(); kput(ss, 'key:' + p, k); if (kget(ls, 'remember') === '1') kput(ls, 'key:' + p, k); aiSum(); });
    dlg.querySelector('.pe-chips').addEventListener('click', function (e) { var b = e.target.closest('[data-chip]'); if (!b) return; var t = $('peAiReq'); t.value = (t.value.trim() ? t.value.trim() + '\n' : '') + CHIPS[Number(b.dataset.chip)][1]; t.focus(); });
    function aiShow(w) { $('peAiAsk').hidden = w !== 'ask'; $('peAiRes').hidden = w !== 'res'; }
    $('peAI').addEventListener('click', function () {
        if (!canEdit()) return;
        if (!RA) { msg('⚠ AI 도구를 불러오지 못했어요. 새로 고쳐 보세요.'); return; }
        aiLoad(); aiShow('ask'); $('peAiMsg').textContent = '';
        if (typeof dlg.showModal === 'function') dlg.showModal(); else dlg.setAttribute('open', '');
        ($('peAiKey').value ? $('peAiReq') : $('peAiKey')).focus();
    });
    dlg.addEventListener('click', function (e) { if (e.target === dlg || (e.target.closest('[data-act="close"]') && !ai.busy)) { if (dlg.open && dlg.close) dlg.close(); else dlg.removeAttribute('open'); } });
    dlg.addEventListener('cancel', function (e) { if (ai.busy) e.preventDefault(); });
    $('peAiBack').addEventListener('click', function () { aiShow('ask'); });
    function visible(el) { if (!el.offsetParent && getComputedStyle(el).position !== 'fixed') return false; var r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; }
    function collect() {
        var seen = [], out = [];
        Array.prototype.forEach.call(document.body.querySelectorAll(EDIT_SEL), function (el) {
            if (out.length >= 120 || inUi(el) || el.closest('[data-pe-hide]') || !visible(el)) return;
            if (seen.some(function (s) { return s.contains(el); })) return;   // 안쪽 글은 바깥 글과 함께
            var t = norm(el.textContent); if (!t || t.length > MAX) return;
            seen.push(el); out.push({ el: el, sig: sigOf(el), text: t, ok: textOk(el) });
        });
        return out;
    }
    var SYSTEM = ['너는 한국 중·고등학교 과학 실험 웹페이지의 화면 글을 선생님 부탁대로 고치는 도우미다.',
        '받은 목록의 글만 고치고, JSON 하나로만 답한다(설명 글·코드 블록 표시 없이).',
        '지킬 것: 1) 뜻과 과학 내용은 정확히(가설을 사실처럼, 근사를 정확한 값처럼 쓰지 않음). 2) 단추·칸 이름(tag 가 button, label, summary)은 짧게(15자 안), 무엇을 하는지 그대로. 3) 학생에게 말을 거는 짧은 문장. 4) 부탁받지 않은 글은 목록에 넣지 않는다. 5) 용어는 교과서 용어로 정확히: 측정값이 퍼진 정도는 "흔들림"이 아니라 "오차", 변인은 "조작 변인·종속 변인·통제 변인", 물리에서 물체의 양은 "질량", 가설은 "지지된다·기각된다". 6) 숨기기(hide)는 선생님이 숨겨 달라고 할 때만, 단추·입력 칸 이름은 숨기지 않는다. 7) 글자만(HTML 태그 없이).',
        '답 모양: {"summary":"무엇을 바꿨는지 한두 문장","changes":[{"id":3,"text":"새 글"},{"id":7,"hide":true}]}'].join('\n');
    $('peAiGo').addEventListener('click', function () {
        var req = $('peAiReq').value.trim(), key = $('peAiKey').value.trim();
        if (!req) { $('peAiMsg').textContent = '✏️ 무엇을 고칠지 써 주세요.'; $('peAiReq').focus(); return; }
        if (!key) { $('peAiMsg').textContent = '🔑 API 키를 넣어 주세요.'; $('peAiSet').open = true; $('peAiKey').focus(); return; }
        ai.items = collect();
        if (!ai.items.length) { $('peAiMsg').textContent = '이 화면에 고칠 글이 없어요.'; return; }
        var list = ai.items.map(function (x, i) { return { id: i + 1, tag: x.sig.tag, text: x.text, onlyHide: !x.ok || undefined }; });
        var user = '[페이지] ' + (document.title || PAGE) + '\n\n[선생님 부탁]\n' + req.slice(0, 1500) + '\n\n[화면 글 목록] (onlyHide: true 는 안에 입력 칸이 있어 글은 못 바꾸고 숨기기만 됨)\n' + JSON.stringify(list).slice(0, 30000);
        ai.busy = true; $('peAiGo').disabled = true; $('peAiMsg').textContent = '⏳ AI 가 고친 안을 쓰는 중… (10~60초)';
        RA.callAI({ provider: $('peAiProv').value, model: $('peAiModel').value.trim(), key: key, system: SYSTEM, user: user, maxTokens: 4000, timeoutMs: 150000 }).then(function (r) {
            ai.busy = false; $('peAiGo').disabled = false;
            if (!r.ok) { $('peAiMsg').textContent = '⚠ ' + r.error; return; }
            var t = String(r.text || ''), a = t.indexOf('{'), b = t.lastIndexOf('}'), j = null;
            try { j = JSON.parse(t.slice(a, b + 1)); } catch (e) { j = null; }
            if (!j || !Array.isArray(j.changes)) { $('peAiMsg').textContent = '⚠ AI 답을 읽지 못했어요. 다시 부탁해 보세요.'; return; }
            ai.plan = [];
            j.changes.slice(0, 120).forEach(function (c) {
                var it = ai.items[Number(c.id) - 1]; if (!it || !c || typeof c !== 'object') return;
                if (c.hide === true) ai.plan.push({ it: it, hide: true });
                else if (typeof c.text === 'string' && it.ok) { var nt = c.text.replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim().slice(0, MAX); if (nt && nt !== it.text) ai.plan.push({ it: it, text: nt }); }
            });
            $('peAiMsg').textContent = '';
            $('peAiSummary').textContent = '🤖 ' + (String(j.summary || '').slice(0, 300) || '고친 안이에요.') + ' — 바꿀 곳 ' + ai.plan.length + '개';
            $('peAiDiff').innerHTML = ai.plan.length ? ai.plan.map(function (p, i) {
                var long = p.text && /^(button|label|summary)$/.test(p.it.sig.tag) && p.text.length > 20;
                return '<li><label class="pe-pick"><input type="checkbox" data-i="' + i + '" checked> <span class="pe-tag">' + (p.hide ? '🙈 숨김' : '✏️ ' + esc(TAGN[p.it.sig.tag] || '글')) + '</span></label>' +
                    '<div class="pe-del">' + esc(p.it.text) + '</div>' + (p.hide ? '' : '<div class="pe-ins">' + esc(p.text) + '</div>') + (long ? '<p class="pe-warn">⚠ 단추·칸 이름이 길어요 (' + p.text.length + '자)</p>' : '') + (p.text && /흔들림/.test(p.text) ? '<p class="pe-warn">⚠ ‘흔들림’ 대신 ‘오차’라고 써요</p>' : '') + '</li>';
            }).join('') : '<li class="pe-note">바꿀 곳이 없어요. 부탁을 고쳐 다시 해 보세요.</li>';
            $('peAiApply').disabled = !ai.plan.length;
            aiShow('res');
            // 고칠 곳을 화면에 표시 (미리 보기)
            ai.plan.forEach(function (p) { p.it.el.classList.add('pe-aimark'); });
        });
    });
    function unmark() { Array.prototype.forEach.call(document.querySelectorAll('.pe-aimark'), function (e) { e.classList.remove('pe-aimark'); }); }
    dlg.addEventListener('close', unmark);
    $('peAiApply').addEventListener('click', function () {
        var picks = Array.prototype.filter.call(dlg.querySelectorAll('#peAiDiff input[data-i]'), function (c) { return c.checked; }).map(function (c) { return ai.plan[Number(c.dataset.i)]; });
        if (!picks.length) return;
        snapshot();
        picks.forEach(function (p) { setOp(p.hide ? Object.assign({}, p.it.sig, { hide: true }) : Object.assign({}, p.it.sig, { text: p.text })); });
        setDirty(true); unmark(); if (dlg.close) dlg.close(); redraw();
        msg('🤖 AI 가 고친 ' + picks.length + '곳을 넣었어요. 화면으로 확인하고 💾 저장해요 (↶ 되돌리기 가능).');
    });
    drawCount();
})();
