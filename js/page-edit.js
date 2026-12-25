/* ✏️ 실험 페이지 글 고치기 (2026-12-09 선생님 "웹페이지를 직접 편집할 수 있는 기능도 가능하면 만들어줘")
   - 선생님: 실험 페이지를 ?pedit=1 로 열면 아래 띠가 생기고, 글을 누르면 팝업에서 글 바꾸기·숨기기(그 글 / 둘러싼 칸).
     💬 AI 채팅(js/edit-chat.js, 세 범위·사진·💡 다른 곳에도), 📱 학생 화면(폰 크기 칸에서 눌러 고침, ?pembed=1), ↶ 되돌리기, 💾 내 계정에 저장(pageEdits/{uid}/pages/{page}).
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
    var EMBED = EDIT && /[?&]pembed=1(?:&|#|$)/.test(Q) && window.parent !== window;   // 📱 학생 화면 보기 칸 안 (부모 편집 화면이 고친 목록을 가짐)
    var PAGE = (location.pathname.split('/').pop() || '').replace(/\.html$/i, '').toLowerCase();
    if (!/^[a-z0-9-]{1,40}$/.test(PAGE)) return;
    var Store = window.LabStore;
    var EDIT_SEL = 'p, li, h1, h2, h3, h4, h5, label, button, summary, legend, dt, dd, figcaption, th, small, a, .note';
    var BOX_SEL = 'section, details, fieldset, figure, table, aside, article, li, .card, [class*="-card"], [class*="card "], .callout, .step-panel > div';
    var INLINE = /^(B|I|STRONG|EM|SMALL|SUB|SUP|BR|CODE|MARK|U|S|SPAN|KBD|ABBR)$/;
    var MAX = 400;
    var TAGN = { p: '글', li: '목록', h1: '제목', h2: '제목', h3: '제목', h4: '제목', h5: '제목', label: '칸 이름', button: '단추', summary: '접기 제목', legend: '묶음 제목', dt: '낱말', dd: '뜻', figcaption: '그림 설명', th: '표 머리', small: '작은 글', a: '링크' };
    var orig = new Map();   // 바꾼 요소 → 원래 innerHTML (되돌리기)
    var IMGS = {};          // 🖼 바꿔 넣은 그림 id → data URL (저장소가 고친 목록과 함께 줌)
    var swaps = [];         // 그림을 바꾼 원래 요소들 (되돌리기)

    function norm(s) { return String(s == null ? '' : s).replace(/\s+/g, ' ').trim().slice(0, MAX); }
    function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
    function inUi(el) { return !!(el && el.closest && el.closest('.pe-ui')); }
    // 🌐 사이트 전체 낱말 바꾸기(js/site-edit.js)가 바꾸기 전 원래 글로 찾음
    function origText(el) { var S = window.SiteEdit; return S && S.origText && el.ownerDocument === document ? S.origText(el) : el.textContent; }
    function W(t) { var S = window.SiteEdit; return S && S.words ? S.words(t) : t; }
    // 🖼 그림: <img>(파일 이름)과 그림 SVG(viewBox) — 글이 없으므로 이 열쇠로 찾음
    function isMedia(el) { return !!el && /^(img|svg)$/i.test(el.tagName || ''); }
    function mediaKey(el) {
        if (/^img$/i.test(el.tagName)) { var s = el.getAttribute('src') || ''; return !s || /^data:/i.test(s) ? '' : ('img ' + s.split(/[?#]/)[0].split('/').pop()).slice(0, 120); }
        var v = el.getAttribute('viewBox'); return v ? ('svg ' + v.replace(/\s+/g, ' ').trim()).slice(0, 120) : '';
    }
    // 가설연역 화면은 단계 이름이 바뀌어 있으므로(js/lab-ui.js flowText) 고친 목록의 원래 글도 같은 이름으로 바꿔 견줌
    function flowSame(a, b) { if (a === b) return true; var F = window.LabUI && LabUI.flowText; return !!F && F(a) === F(b); }
    function textOf(el) { return el.dataset && el.dataset.peOf != null ? el.dataset.peOf : isMedia(el) ? mediaKey(el) : norm(origText(el)); }
    // 글만 바꿀 수 있는 요소: 안에 입력 칸·단추·그림 없이 글과 굵게 같은 꾸밈만
    function textOk(el) {
        return Array.prototype.every.call(el.querySelectorAll('*'), function (c) { return INLINE.test(c.tagName); }) && norm(el.textContent).length > 0;
    }
    function nearOf(el) {
        var body = el.ownerDocument.body;
        for (var p = el.parentElement; p && p !== body; p = p.parentElement) if (p.id && /^[A-Za-z][\w-]{0,60}$/.test(p.id) && !inUi(p)) return p.id;
        return '';
    }
    function candidates(tag, near, of, doc) {
        doc = doc || document;
        var root = near ? doc.getElementById(near) : doc.body;
        if (!root) return [];
        return Array.prototype.filter.call(root.querySelectorAll(tag), function (e) { return !inUi(e) && flowSame(textOf(e), of); });
    }
    function sigOf(el) {
        var tag = el.tagName.toLowerCase(), near = nearOf(el), of = textOf(el);
        return { tag: tag, near: near, of: of, n: Math.max(0, candidates(tag, near, of, el.ownerDocument).indexOf(el)) };
    }
    function same(a, b) { return a.tag === b.tag && a.near === b.near && a.of === b.of && (a.n || 0) === (b.n || 0); }
    function find(op) { return candidates(op.tag, op.near, op.of)[op.n || 0] || null; }

    // ---------- 고친 목록 덮어쓰기 ----------
    function applyOne(op, el) {
        if (!el) return false;
        if (op.hide) { el.classList.add(EDIT ? 'pe-hid-edit' : 'pe-hid'); el.dataset.peHide = '1'; if (el.__peSwap) el.__peSwap.classList.add(EDIT ? 'pe-hid-edit' : 'pe-hid'); return true; }
        if (op.img) {   // 원래 그림은 감추고 바로 뒤에 바꾼 그림(같은 class·설명)
            var data = IMGS[op.img];
            if (!data || !isMedia(el) || !/^data:image\/(webp|jpeg|png);base64,/.test(data)) return false;
            if (el.dataset.peOf == null) el.dataset.peOf = textOf(el);
            var sw = el.__peSwap;
            if (!sw) {
                sw = document.createElement('img');
                sw.className = 'pe-swap ' + (el.getAttribute('class') || '');
                sw.alt = el.getAttribute('aria-label') || el.getAttribute('alt') || '그림';
                sw.__peFor = el; el.__peSwap = sw; swaps.push(el);
                el.parentNode.insertBefore(sw, el.nextSibling);
            }
            if (sw.getAttribute('src') !== data) sw.src = data;
            if (el.dataset.peHide) sw.classList.add(EDIT ? 'pe-hid-edit' : 'pe-hid');
            el.classList.add('pe-swapped'); el.dataset.peImg = op.img;
            return true;
        }
        if (typeof op.text === 'string' && textOk(el)) {
            if (el.dataset.peOf == null) { el.dataset.peOf = textOf(el); orig.set(el, el.innerHTML); }
            if (el.textContent !== W(op.text)) el.textContent = op.text;
            el.dataset.peText = '1';
            return true;
        }
        return false;
    }
    function resetAll() {
        orig.forEach(function (html, el) { el.innerHTML = html; delete el.dataset.peOf; delete el.dataset.peText; });
        orig.clear();
        swaps.forEach(function (el) { if (el.__peSwap) el.__peSwap.remove(); el.__peSwap = null; el.classList.remove('pe-swapped'); delete el.dataset.peImg; delete el.dataset.peOf; });
        swaps = [];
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
            clearTimeout(moT); moT = setTimeout(function () { var ops = watchOps(); ops.forEach(function (op) { var el = find(op); if (el && (op.hide ? !el.dataset.peHide : op.img ? el.dataset.peImg !== op.img : el.textContent !== W(op.text))) applyOne(op, el); }); }, 250);
        });
        mo.observe(document.body, { childList: true, subtree: true, characterData: true });
    }
    function style() {
        var s = document.createElement('style');
        s.textContent = '.pe-hid,.pe-swapped{display:none!important}img.pe-swap{display:block;max-width:100%;height:auto;margin-left:auto;margin-right:auto}';
        document.head.appendChild(s);
    }

    // 글 목록 (💬 AI 채팅이 AI 에게 보냄): 숨은 단계 안 글도 (doc = 다른 페이지를 읽은 문서도 됨)
    function visible(el) { if (!el.offsetParent && getComputedStyle(el).position !== 'fixed') return false; var r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; }
    function collectAll(doc, max, onlyVisible) {
        doc = doc || document; max = max || 300;
        var seen = [], out = [];
        Array.prototype.forEach.call(doc.body.querySelectorAll(EDIT_SEL), function (el) {
            if (out.length >= max || inUi(el) || el.closest('[data-pe-hide], script, template, noscript, .lab-edit-fab')) return;
            if (onlyVisible && !visible(el)) return;
            if (seen.some(function (x) { return x.contains(el); })) return;   // 안쪽 글은 바깥 글과 함께
            var t = norm(el.textContent); if (!t || t.length >= MAX) return;
            seen.push(el); out.push({ el: el, sig: sigOf(el), text: t, ok: textOk(el) });
        });
        return out;
    }
    window.PageEdit = { page: PAGE, edit: EDIT, sigOf: sigOf, find: find, applyAll: applyAll, collectAll: collectAll };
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
                Object.assign(IMGS, r.imgs || {});
                got = r.ops; applyAll(got); watch(function () { return got; });
                document.documentElement.classList.add('pe-applied');
            }, function () { /* 못 읽으면 원래 화면 그대로 */ });
        };
        if (document.readyState === 'complete') setTimeout(go, 200); else window.addEventListener('load', function () { setTimeout(go, 200); });
        return;
    }

    // ================= 선생님 편집 (?pedit=1) =================
    var st = { user: null, ops: [], undo: [], dirty: false, saved: '', ext: { pages: {}, lesson: {}, words: null } };   // ext = 💬 AI 채팅이 고친 다른 곳 (js/edit-chat.js)
    var hooks = { redraw: [], save: null, count: null };
    var link = document.createElement('link'); link.rel = 'stylesheet'; link.href = ME.replace(/js\/page-edit\.js.*$/, 'css/page-edit.css');
    document.head.appendChild(link);
    document.documentElement.classList.add('pe-editing');
    if (EMBED) document.documentElement.classList.add('pe-embed');
    var bar = document.createElement('div');
    bar.className = 'pe-ui pe-bar'; bar.setAttribute('role', 'region'); bar.setAttribute('aria-label', '페이지 편집');
    bar.innerHTML = '<div class="pe-row"><b>✏️ 페이지 편집</b> <span class="pe-help">글·그림을 누르면 고치거나 숨겨요 · 단추·링크도 눌러 고칠 수 있어요</span> <span class="pe-count" id="peCount"></span></div>' +
        '<div class="pe-row"><button type="button" id="peAI">💬 AI 채팅</button><button type="button" id="pePhone">📱 학생 화면</button><button type="button" id="peUndo" disabled>↶ 되돌리기</button>' +
        '<button type="button" id="peSave" class="good">💾 내 계정에 저장</button><button type="button" id="peReset" class="danger">↩ 모두 원래대로</button>' +
        '<button type="button" id="peLogin" hidden>🔐 구글 로그인</button><a id="peExit" class="pe-btn" href="#">✕ 끝내기</a></div>' +
        '<p id="peMsg" class="pe-msg" role="status" aria-live="polite">⏳ 로그인 상태를 확인하는 중…</p>';
    document.body.appendChild(bar);
    var $ = function (id) { return document.getElementById(id); };
    $('peExit').href = location.pathname + (Q.replace(/([?&])pedit=1(&|$)/, '$1').replace(/[?&]$/, '')) + location.hash;
    function msg(t) { $('peMsg').textContent = t; }
    function setDirty(on) {
        st.dirty = on; drawCount();
        if (EMBED && on) window.parent.postMessage({ type: 'pe-change', page: PAGE, ops: st.ops, imgs: usedImgs() }, location.origin);
    }
    function drawCount() {
        var miss = st.ops.filter(function (op) { return !find(op); }).length, more = hooks.count ? hooks.count() : '';
        $('peCount').textContent = '고친 곳 ' + st.ops.length + (miss ? ' (이 화면에 안 보이는 곳 ' + miss + ')' : '') + (more ? ' · ' + more : '') + (st.dirty ? ' · ● 저장 안 함' : '');
        $('peUndo').disabled = !st.undo.length;
    }
    window.addEventListener('beforeunload', function (e) { if (st.dirty && !EMBED) { e.preventDefault(); e.returnValue = ''; } });
    function snapshot() { st.undo.push(JSON.stringify({ ops: st.ops, ext: st.ext })); if (st.undo.length > 30) st.undo.shift(); }
    function restore(json) { var o = JSON.parse(json); st.ops = o.ops || []; st.ext = o.ext || { pages: {}, lesson: {}, words: null }; }
    function redraw() { resetAll(); applyAll(st.ops); drawCount(); hooks.redraw.forEach(function (f) { try { f(); } catch (e) { /* 한 곳 오류가 편집을 막지 않게 */ } }); }
    function setOp(op) {   // 같은 곳의 예전 것을 바꿈 (숨기기와 글 바꾸기는 따로)
        st.ops = st.ops.filter(function (x) { return !(same(x, op) && !!x.hide === !!op.hide); });
        st.ops.push(op);
    }
    function usedImgs() { var o = {}; st.ops.forEach(function (x) { if (x.img && IMGS[x.img]) o[x.img] = IMGS[x.img]; }); return o; }
    function dropOps(sig) { st.ops = st.ops.filter(function (x) { return !same(x, sig); }); }

    Store.onUser(function (u) {
        st.user = u;
        if (!u || !u.google) { $('peLogin').hidden = false; lock(true); msg('🔐 로그인한 선생님만 고칠 수 있어요. 구글 로그인을 해 주세요.'); return; }
        lock(false);
        $('peLogin').hidden = true;
        if (EMBED) { window.parent.postMessage({ type: 'pe-ready', page: PAGE }, location.origin); return; }
        Store.call('lab:', { action: 'pageEditGet', page: PAGE }).then(function (r) {
            if (r && r.ok) {
                Object.assign(IMGS, r.imgs || {});
                if (!st.dirty) { st.ops = r.ops || []; redraw(); watch(function () { return st.ops; }); }
                msg(r.ops && r.ops.length ? '✏️ 내가 고친 것을 불러왔어요. 이 선생님 수업으로 연 학생 화면에 쓰여요.' : '고친 것이 없어요. 글을 눌러 고쳐 보세요. 💾 저장하면 내 수업 학생 화면에 쓰여요.');
            } else msg('⚠ 내가 고친 것을 읽지 못했어요: ' + ((r && r.error) || ''));
        });
    });
    // 로그인한 선생님만 고침 (2026-12-11 선생님 "로그인 된 상태에서만 편집할 수 있게"): 로그인 전에는 고치기 단추를 감추고 글을 눌러도 팝업 없음
    function canEdit() { return !!(st.user && st.user.google); }
    function lock(on) {
        ['peAI', 'pePhone', 'peUndo', 'peSave', 'peReset'].forEach(function (id) { $(id).hidden = on; });
        document.documentElement.classList.toggle('pe-locked', on);
    }
    lock(true);
    $('peLogin').addEventListener('click', function () { Store.signInGoogle().catch(function (e) { msg('⚠ 로그인하지 못했어요: ' + (e && e.message || e)); }); });

    // ---------- 눌러서 고치기 ----------
    var hoverEl = null;
    function pickable(t) {
        if (!t || !t.closest || inUi(t) || t === document.body) return null;
        var m = mediaOf(t); if (m) return m;
        var el = t.closest(EDIT_SEL);
        if (el && !inUi(el) && norm(el.textContent)) return el;
        return null;
    }
    // 누른 곳이 그림이면 그 그림 (SVG 안 선·글을 눌러도 바깥 SVG, 바꿔 넣은 그림이면 원래 요소)
    function mediaOf(t) {
        var m = t.closest('img, svg');
        if (!m) return null;
        for (var up = m.parentElement && m.parentElement.closest('svg'); up; up = up.parentElement && up.parentElement.closest('svg')) m = up;
        if (m.__peFor) return m.__peFor;
        if (!mediaKey(m)) return null;
        var r = m.getBoundingClientRect();
        return r.width >= 60 && r.height >= 40 ? m : null;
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
        '<div class="pe-imgrow" id="peImgRow" hidden><label class="pe-btn good pe-file">🖼 다른 그림으로 바꾸기<input type="file" id="peImgIn" accept="image/png,image/jpeg,image/webp"></label>' +
        '<span class="pe-note" id="peImgMsg">사진·PNG·JPEG·WebP · 선생님 기기에서 줄여 올려요 (300KB 아래)</span></div>' +
        '<div class="pe-row"><button type="button" class="good" data-act="text">✅ 이 글로 바꾸기</button><button type="button" data-act="hide" id="peHideOne">🙈 이 글 숨기기</button>' +
        '<button type="button" data-act="hidebox" id="peHideBox">🙈 둘러싼 칸 숨기기</button><button type="button" data-act="show" id="peShow" hidden>👁 다시 보이기</button>' +
        '<button type="button" class="secondary" data-act="undo" id="peOne" hidden>↩ 이 곳 원래대로</button></div>' +
        '<p class="pe-note">바꾼 것은 이 선생님 수업으로 연 학생 화면(🎬 발표 보기 포함)에 쓰여요. 측정·계산은 바뀌지 않아요.</p>';
    document.body.appendChild(pop);
    var cur = null;
    function boxOf(el) { var b = el.parentElement && el.parentElement.closest(BOX_SEL); return b && b !== document.body && !inUi(b) ? b : null; }
    function openPop(el) {
        cur = el;
        var media = isMedia(el), sig = sigOf(el), ok = !media && textOk(el), box = boxOf(el), hidBy = el.closest('[data-pe-hide]');
        $('pePopTitle').textContent = media ? '🖼 이 그림 바꾸기' : '✏️ 이 글 고치기';
        $('peWas').textContent = media ? '원래 그림: ' + (el.getAttribute('aria-label') || el.getAttribute('alt') || sig.of).slice(0, 120) : '원래 글: ' + sig.of;
        $('peText').value = media ? '' : norm(el.textContent); $('peText').disabled = !ok;
        $('peText').closest('label').hidden = media;
        $('peNoText').hidden = ok || media;
        $('peImgRow').hidden = !media; $('peImgIn').value = ''; $('peImgMsg').textContent = '사진·PNG·JPEG·WebP · 선생님 기기에서 줄여 올려요 (300KB 아래)';
        $('peHideOne').textContent = media ? '🙈 이 그림 숨기기' : '🙈 이 글 숨기기';
        pop.querySelector('[data-act="text"]').hidden = media;
        pop.querySelector('[data-act="text"]').disabled = !ok;
        $('peHideBox').hidden = !box || !!hidBy;
        $('peShow').hidden = !hidBy;
        $('peOne').hidden = !st.ops.some(function (x) { return same(x, sig); });
        if (typeof pop.showModal === 'function') pop.showModal(); else pop.setAttribute('open', '');
        if (box) box.classList.add('pe-boxmark');
        (ok ? $('peText') : media ? $('peImgIn') : pop.querySelector('[data-act="hide"]')).focus();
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

    // 🖼 그림 고르기 → 줄이기 → 내 계정에 올리기 → 고친 목록에 { img: id }
    $('peImgIn').addEventListener('change', function () {
        var f = $('peImgIn').files && $('peImgIn').files[0], el = cur; if (!f || !el) return;
        $('peImgMsg').textContent = '⏳ 그림을 줄여 올리는 중…';
        shrink(f).then(function (o) {
            return Store.call('lab:', { action: 'pageImgSave', page: PAGE, data: o.data }).then(function (r) {
                if (!r || !r.ok) throw new Error((r && r.error) || '올리지 못했어요.');
                IMGS[r.id] = o.data;
                var sig = sigOf(el);
                snapshot(); st.ops = st.ops.filter(function (x) { return !(same(x, sig) && x.img); }); st.ops.push(Object.assign({}, sig, { img: r.id }));
                setDirty(true); closePop(); redraw();
                msg('🖼 그림을 바꿨어요. 💾 저장해야 학생 화면에 쓰여요.');
            });
        }).catch(function (e) { $('peImgMsg').textContent = '⚠ ' + (e && e.message || e); });
    });
    // 그림 줄이기 (📖 수업 자료 편집과 같은 방법): 캔버스로 다시 그려 긴 변 1280px, WebP → JPEG, 품질을 낮추며 300KB 아래로
    function shrink(file) {
        return new Promise(function (res, rej) {
            if (!/^image\/(png|jpeg|webp)$/.test(file.type)) { rej(new Error('사진·PNG·JPEG·WebP 그림만 올릴 수 있어요.')); return; }
            var url = URL.createObjectURL(file), im = new Image();
            im.onload = function () {
                URL.revokeObjectURL(url);
                var side = 1280, out = null;
                for (var round = 0; round < 4 && !out; round++, side = Math.round(side * 0.75)) {
                    var sc = Math.min(1, side / Math.max(im.naturalWidth, im.naturalHeight)), w = Math.max(1, Math.round(im.naturalWidth * sc)), h = Math.max(1, Math.round(im.naturalHeight * sc));
                    var cv = document.createElement('canvas'); cv.width = w; cv.height = h;
                    var g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.drawImage(im, 0, 0, w, h);
                    var types = ['image/webp', 'image/jpeg'];
                    for (var t = 0; t < types.length && !out; t++) for (var q = 0.85; q >= 0.4 && !out; q -= 0.15) {
                        var d = cv.toDataURL(types[t], q);
                        if (d.indexOf('data:' + types[t]) === 0 && d.length <= 400000) out = { data: d, w: w, h: h };
                    }
                }
                if (out) res(out); else rej(new Error('그림을 300KB 아래로 줄이지 못했어요.'));
            };
            im.onerror = function () { URL.revokeObjectURL(url); rej(new Error('그림을 읽지 못했어요.')); };
            im.src = url;
        });
    }

    $('peUndo').addEventListener('click', function () { if (!st.undo.length) return; restore(st.undo.pop()); setDirty(true); redraw(); msg('↶ 되돌렸어요.'); });
    $('peSave').addEventListener('click', function () {
        if (!st.user || !st.user.google) { msg('🔐 먼저 구글 로그인을 해 주세요.'); $('peLogin').focus(); return; }
        $('peSave').disabled = true; msg('⏳ 저장하는 중…');
        var jobs = [Store.call('lab:', { action: 'pageEditSave', page: PAGE, ops: st.ops }).then(function (r) { return { what: '이 페이지', ok: !!(r && r.ok), error: r && r.error }; })];
        if (hooks.save) jobs = jobs.concat(hooks.save());   // 💬 AI 채팅이 고친 다른 페이지·설명 장·사이트 전체
        Promise.all(jobs).then(function (rs) {
            $('peSave').disabled = false;
            var bad = rs.filter(function (x) { return !x.ok; });
            if (!bad.length) { setDirty(false); msg('✅ 저장했어요' + (rs.length > 1 ? ' (' + rs.map(function (x) { return x.what; }).join(' · ') + ')' : '') + '. 내 수업으로 여는 학생 화면에 쓰여요 (열려 있는 화면은 새로 고치면 보여요).'); }
            else msg('⚠ 저장하지 못한 곳: ' + bad.map(function (x) { return x.what + (x.error ? ' (' + x.error + ')' : ''); }).join(' · '));
        });
    });
    $('peReset').addEventListener('click', function () {
        if (!st.ops.length || !confirm('이 페이지에서 고친 것을 모두 지우고 원래대로 할까요? (저장해야 학생 화면에도 원래대로 보여요)')) return;
        snapshot(); st.ops = []; setDirty(true); redraw(); msg('↩ 모두 원래대로 했어요. 💾 저장하면 학생 화면도 원래대로.');
    });

    // ---------- 📱 학생 화면 보기 (2026-12-14 선생님 "학생 화면도 수정할 수 있게"): 폰 크기 칸에 같은 페이지를 폰 화면으로 열고 거기서 눌러 고침 ----------
    // 칸 안 페이지(?pembed=1)는 띠 없이 글 누르기만 하고 고친 목록을 이 편집 화면에 보냄 → 여기서 저장·되돌리기. 같은 사이트끼리만 주고받음
    var phone = document.createElement('dialog');
    phone.className = 'pe-ui pe-pop pe-phone'; phone.setAttribute('aria-labelledby', 'pePhoneTitle');
    phone.innerHTML = '<div class="pe-head"><h2 id="pePhoneTitle">📱 학생 화면 (폰)</h2><button type="button" class="pe-x" data-act="close" aria-label="닫기">✕</button></div>' +
        '<p class="pe-note">학생 폰에 보이는 모습이에요. 글을 누르면 여기서도 고칠 수 있어요. 💾 저장은 아래 띠에서.</p><div class="pe-phone-frame"><iframe id="pePhoneFrame" title="학생 폰 화면"></iframe></div>';
    document.body.appendChild(phone);
    function phoneWin() { var f = $('pePhoneFrame'); return phone.open && f && f.contentWindow; }
    function phonePost() { var w = phoneWin(); if (w) w.postMessage({ type: 'pe-ops', ops: st.ops, words: st.ext.words, imgs: usedImgs() }, location.origin); }
    hooks.redraw.push(phonePost);
    $('pePhone').addEventListener('click', function () {
        if (!canEdit()) return;
        var url = location.pathname + Q.replace(/([?&])(device|pembed)=[^&#]*&?/g, '$1').replace(/[?&]$/, '');
        url += (url.indexOf('?') < 0 ? '?' : '&') + 'device=phone&pembed=1' + location.hash;
        $('pePhoneFrame').src = url;
        if (typeof phone.showModal === 'function') phone.showModal(); else phone.setAttribute('open', '');
    });
    phone.addEventListener('click', function (e) { if (e.target === phone || e.target.closest('[data-act="close"]')) { if (phone.close) phone.close(); else phone.removeAttribute('open'); } });
    phone.addEventListener('close', function () { $('pePhoneFrame').src = 'about:blank'; });
    window.addEventListener('message', function (e) {
        if (e.origin !== location.origin || !e.data || typeof e.data !== 'object') return;
        var d = e.data;
        if (EMBED && e.source === window.parent && d.type === 'pe-ops') {   // 칸 안: 부모가 준 목록대로 그림
            if (d.imgs && typeof d.imgs === 'object') Object.assign(IMGS, d.imgs);
            st.ops = Array.isArray(d.ops) ? d.ops : []; resetAll(); applyAll(st.ops); watch(function () { return st.ops; });
            if (window.SiteEdit && Array.isArray(d.words)) window.SiteEdit.set({ words: d.words, pages: {} });
            return;
        }
        var f = $('pePhoneFrame');
        if (!EMBED && f && e.source === f.contentWindow) {
            if (d.type === 'pe-ready') phonePost();
            else if (d.type === 'pe-change' && Array.isArray(d.ops)) { if (d.imgs && typeof d.imgs === 'object') Object.assign(IMGS, d.imgs); snapshot(); st.ops = d.ops.slice(0, 300); setDirty(true); redraw(); msg('📱 학생 화면에서 고쳤어요. 💾 저장해야 학생 화면에 쓰여요.'); }
        }
    });

    // ---------- 💬 AI 채팅 (js/edit-chat.js 가 이 도구들을 씀) ----------
    PageEdit._ed = { st: st, hooks: hooks, $: $, msg: msg, setDirty: setDirty, redraw: redraw, snapshot: snapshot, setOp: setOp, sigOf: sigOf, find: find,
        textOk: textOk, collectAll: collectAll, canEdit: canEdit, norm: norm, esc: esc, TAGN: TAGN, MAX: MAX, PAGE: PAGE, base: ME.replace(/page-edit\.js.*$/, '') };
    if (!EMBED) {
        var sc = document.createElement('script'); sc.src = PageEdit._ed.base + 'edit-chat.js'; document.head.appendChild(sc);
        $('peAI').addEventListener('click', function () {
            if (!canEdit()) return;
            if (window.EditChat) window.EditChat.open(); else msg('⏳ AI 채팅을 불러오는 중이에요. 잠시 뒤 다시 눌러 주세요.');
        });
    }
    drawCount();
})();
