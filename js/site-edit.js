/* 🌐 사이트 전체 고치기 — 모든 방문자 화면에 덮어쓰기 (2026-12-14 선생님 "수정 모드는 페이지 수정과 실험내 수정, 전역 수정 세가지")
   - 사이트 관리 교사가 ✏️ 편집 → 💬 AI 채팅(js/edit-chat.js)·글 누르기에서 '🌐 사이트 전체'로 고친 것: Firestore 문서 하나 siteEdits/site
     { words: [{from,to}] = 모든 페이지 글자 바꾸기, pages: { 페이지: ops } = 그 페이지의 글 바꾸기·숨기기 } (js/lab-store.js siteEdit…, 규칙 firestore.rules siteEdits)
   - 이 파일: js/lab-ui.js 가 실험 페이지마다 불러옴 → REST 로 그 문서 하나만 읽음(로그인·Firebase 프로그램 없이, 10분 동안 이 브라우저에 기억) → 글자(textContent)로만 바꿈
   - 사이트 코드는 그대로: 측정·계산·그래프는 못 바꿈. 원래 글을 못 찾으면 그 곳은 건너뜀
   - 시험·내 컴퓨터(127.0.0.1·localhost)에서는 진짜 문서를 읽지 않음 (시험이 window.SITE_EDIT_TEST 로 켤 때만) */
(function () {
    'use strict';
    if (window.SiteEdit) return;
    var PAGE = (location.pathname.split('/').pop() || 'index').replace(/\.html$/i, '').toLowerCase() || 'index';
    var URL_DOC = 'https://firestore.googleapis.com/v1/projects/web-experiment-f9b24/databases/(default)/documents/siteEdits/site';
    // 진짜 사이트 주소에서만 읽음 (시험·내 컴퓨터·가짜 주소·🧪 개발자 모드는 읽지 않음, 시험이 window.SITE_EDIT_TEST 로 켤 때만)
    var LOCAL = !/(^|\.)(aks-sci-lab\.web\.app|aks-sci-lab\.firebaseapp\.com|web-experiment-f9b24\.web\.app|web-experiment-f9b24\.firebaseapp\.com)$/.test(location.hostname) || /[?&]demo=1(?:&|#|$)/.test(location.search);
    var KEY = 'site-edit:v1', MAX = 400, KEEP_MS = 10 * 60 * 1000;   // 이 브라우저에 10분 기억 (페이지를 열 때마다 읽으면 무료 읽기 한도를 씀)
    var SKIP = /^(SCRIPT|STYLE|TEXTAREA|INPUT|SELECT|OPTION|NOSCRIPT|CODE|PRE)$/;
    var data = { words: [], pages: {} }, orig = new Map(), live = true, mo = null, moT = 0, busy = false;

    function norm(s) { return String(s == null ? '' : s).replace(/\s+/g, ' ').trim().slice(0, MAX); }
    function inUi(el) { return !!(el && el.closest && el.closest('.pe-ui')); }
    // ---- 글 바꾸기·숨기기 (js/page-edit.js 와 같은 찾기: 태그 + 원래 글 + 가까운 id + 같은 글 중 몇 번째) ----
    function textOf(el) { return el.dataset && el.dataset.seOf != null ? el.dataset.seOf : norm(el.textContent); }
    function find(op) {
        var root = op.near ? document.getElementById(op.near) : document.body;
        if (!root || !/^[a-z][a-z0-9]{0,10}$/.test(op.tag)) return null;
        return Array.prototype.filter.call(root.querySelectorAll(op.tag), function (e) { return !inUi(e) && textOf(e) === op.of; })[op.n || 0] || null;
    }
    function textOk(el) { return Array.prototype.every.call(el.querySelectorAll('*'), function (c) { return /^(B|I|STRONG|EM|SMALL|SUB|SUP|BR|CODE|MARK|U|S|SPAN|KBD|ABBR)$/.test(c.tagName); }); }
    function applyOp(op) {
        var el = find(op); if (!el) return;
        if (op.hide) { el.classList.add('se-hid'); el.dataset.seHide = '1'; return; }
        if (typeof op.text === 'string' && textOk(el) && el.textContent !== op.text) {
            if (el.dataset.seOf == null) { el.dataset.seOf = textOf(el); orig.set(el, el.innerHTML); }
            el.textContent = op.text;
        }
    }
    // ---- 모든 페이지 글자 바꾸기 ----
    function okWords() { return (data.words || []).filter(function (w) { return w && w.from && w.from.length >= 2 && String(w.to).indexOf(w.from) < 0; }); }
    function replaceWords(root) {
        var ws = okWords(); if (!ws.length || !root) return;
        var walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, { acceptNode: function (n) {
            var p = n.parentElement; if (!p || SKIP.test(p.tagName) || inUi(p) || p.isContentEditable) return NodeFilter.FILTER_REJECT;
            return NodeFilter.FILTER_ACCEPT;
        } });
        var list = []; while (walk.nextNode()) list.push(walk.currentNode);
        list.forEach(function (n) {
            var t = n.nodeValue, u = t;
            ws.forEach(function (w) { if (u.indexOf(w.from) >= 0) u = u.split(w.from).join(w.to); });
            if (u !== t) { if (!n.__seOrig) n.__seOrig = t; n.nodeValue = u; }
        });
        // 단추 이름표·placeholder 도
        Array.prototype.forEach.call(root.querySelectorAll ? root.querySelectorAll('[placeholder],[aria-label],[title]') : [], function (el) {
            if (inUi(el)) return;
            ['placeholder', 'aria-label', 'title'].forEach(function (a) {
                var v = el.getAttribute(a); if (!v) return;
                var u = v; ws.forEach(function (w) { if (u.indexOf(w.from) >= 0) u = u.split(w.from).join(w.to); });
                if (u !== v) el.setAttribute(a, u);
            });
        });
    }
    function applyAll() {
        if (!live) return;
        busy = true;
        try { ((data.pages || {})[PAGE] || []).forEach(applyOp); replaceWords(document.body); if (document.title) { var t = document.title, u = t; okWords().forEach(function (w) { u = u.split(w.from).join(w.to); }); if (u !== t) document.title = u; } }
        finally { busy = false; }
    }
    // 편집 화면이 '🌐 사이트 전체'를 고칠 때: 덮어쓴 것을 모두 원래대로 (편집 화면이 직접 그림)
    function reset() {
        orig.forEach(function (html, el) { el.innerHTML = html; delete el.dataset.seOf; });
        orig.clear();
        Array.prototype.forEach.call(document.querySelectorAll('[data-se-hide]'), function (el) { el.classList.remove('se-hid'); delete el.dataset.seHide; });
        var walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, null), n;
        while ((n = walk.nextNode())) if (n.__seOrig != null) { n.nodeValue = n.__seOrig; delete n.__seOrig; }
    }
    function watch() {
        if (mo || typeof MutationObserver !== 'function') return;
        mo = new MutationObserver(function (list) {
            if (busy || !live || list.every(function (m) { return inUi(m.target.nodeType === 1 ? m.target : m.target.parentElement); })) return;
            clearTimeout(moT); moT = setTimeout(applyAll, 200);
        });
        mo.observe(document.body, { childList: true, subtree: true, characterData: true });
    }
    function rest(v) {
        if (!v || typeof v !== 'object') return null;
        if ('stringValue' in v) return v.stringValue;
        if ('integerValue' in v) return Number(v.integerValue);
        if ('booleanValue' in v) return !!v.booleanValue;
        if ('mapValue' in v) { var f = (v.mapValue && v.mapValue.fields) || {}; return Object.keys(f).reduce(function (o, k) { o[k] = rest(f[k]); return o; }, {}); }
        if ('arrayValue' in v) return ((v.arrayValue && v.arrayValue.values) || []).map(rest);
        return null;
    }
    function clean(d) {
        d = d || {};
        return { words: Array.isArray(d.words) ? d.words.filter(function (w) { return w && typeof w.from === 'string' && typeof w.to === 'string'; }).slice(0, 100) : [],
                 pages: d.pages && typeof d.pages === 'object' ? d.pages : {} };
    }
    function load() {
        if (LOCAL && !window.SITE_EDIT_TEST) return Promise.resolve(data);
        try { var c = JSON.parse(localStorage.getItem(KEY) || 'null'); if (c && Date.now() - c.at < KEEP_MS) return Promise.resolve(clean(c.d)); } catch (e) { /* 없음 */ }
        if (typeof fetch !== 'function') return Promise.resolve(data);
        return fetch(URL_DOC, { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
            var d = clean(j && j.fields ? rest({ mapValue: { fields: j.fields } }) : null);
            try { localStorage.setItem(KEY, JSON.stringify({ at: Date.now(), d: d })); } catch (e) { /* 저장 불가 */ }
            return d;
        }, function () { return data; });
    }
    var s = document.createElement('style'); s.textContent = '.se-hid{display:none!important}'; (document.head || document.documentElement).appendChild(s);
    var ready = load().then(function (d) {
        data = d;
        // 고친 것이 없으면 화면 바뀜을 지켜보지 않음 (측정 중 그래프가 자주 바뀌는 페이지가 느려지지 않게)
        var go = function () { applyAll(); if (okWords().length || ((data.pages || {})[PAGE] || []).length) watch(); };
        if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
        return data;
    });
    window.SiteEdit = {
        page: PAGE, ready: ready,
        get: function () { return JSON.parse(JSON.stringify(data)); },
        // 편집 화면이 고친 안을 미리 보일 때 (저장 전)
        set: function (d) { reset(); data = clean(d); applyAll(); watch(); },
        pause: function () { live = false; reset(); }, resume: function () { live = true; applyAll(); },
        clearCache: function () { try { localStorage.removeItem(KEY); } catch (e) { /* 없음 */ } },
        // js/page-edit.js 가 고친 곳을 찾을 때: 이 파일이 낱말을 바꾸기 전 원래 글 / 고친 글에 낱말 바꾸기를 한 모습
        origText: function (el) {
            var out = '', walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, null), n;
            while ((n = walk.nextNode())) out += n.__seOrig != null ? n.__seOrig : n.nodeValue;
            return out;
        },
        words: function (t) { var u = String(t == null ? '' : t); if (!live) return u; okWords().forEach(function (w) { if (u.indexOf(w.from) >= 0) u = u.split(w.from).join(w.to); }); return u; }
    };
})();
