/* 💬 AI 채팅으로 고치기 (2026-12-14 선생님 "편집모드에서 채팅창에 편집 내용을 적거나 사진으로 넘기고 ai가 페이지 일관성을 유지하면서 고치도록",
   "수정 모드는 페이지 수정과 실험내 수정, 전역 수정 세가지", "고친 내용을 ai가 접근할 수 있게 해서 다른 영역에서도 반영할건지 선택할 수 있게")
   - js/page-edit.js 편집 화면(?pedit=1)이 불러옴. 띠의 '💬 AI 채팅' → 오른쪽(폰은 아래) 채팅 칸.
   - 범위 세 가지: 📄 이 페이지 · 🧪 이 실험 전체(이 페이지 + 같은 실험 다른 페이지 + 📖 설명 장) · 🌐 사이트 전체(모든 페이지 낱말 바꾸기, 사이트 관리 교사만)
   - AI 에게 보내는 것: 범위 안 글 목록(숨은 단계 글도), 선생님이 고친 기록, 용어 사전 '쓰지 않는 말', 지난 대화 몇 개, 올린 화면 사진. 학생 이름·자료는 안 보냄.
   - AI 답 = 고칠 곳(✅ 골라 둠) + 💡 다른 곳에도(골라 두지 않음) → 전 ↔ 후를 보고 고른 것만 적용 → ↶ 되돌리기 → 💾 저장(띠)에서 함께 저장.
   - 키는 선생님 브라우저에만 (🤖 보고서 AI 와 같은 자리). 저장: 이 페이지·다른 페이지 pageEdits, 설명 장 lessonEdits, 사이트 전체 siteEdits/site */
(function () {
    'use strict';
    var PE = window.PageEdit, ed = PE && PE._ed;
    if (!ed || window.EditChat) return;
    var Store = window.LabStore, RA = window.ReportAI, st = ed.st, $ = ed.$, esc = ed.esc, norm = ed.norm, PAGE = ed.PAGE;
    // 실험 페이지 → 수업 실험 이름 (설명 장 js/lesson-content/<exp>.js), 같은 실험의 다른 페이지 — 실험 목록(js/class-cloud.js EXPS)에서 읽는다 (리빌딩 2단계 ①)
    var CC = window.ClassCloud;
    var EXP = CC && CC.pageExp ? CC.pageExp(PAGE) : '';
    var SIBLINGS = CC && CC.pageSiblings ? CC.pageSiblings(PAGE) : [];
    var FIELDS = ['title', 'body', 'ask', 'reveal', 'note'], FIELD_NAME = { title: '제목', body: '본문', ask: '물음', reveal: '풀이', note: '선생님용' };
    var SCOPES = { page: '📄 이 페이지', exp: '🧪 이 실험 전체', site: '🌐 사이트 전체' };
    var AIP = 'report-ai-teacher:';
    var ss = null, ls = null; try { ss = window.sessionStorage; } catch (e) { ss = null; } try { ls = window.localStorage; } catch (e) { ls = null; }
    function kget(s, k) { try { return s ? s.getItem(AIP + k) : null; } catch (e) { return null; } }
    function kput(s, k, v) { try { if (!s) return; if (v == null || v === '') s.removeItem(AIP + k); else s.setItem(AIP + k, v); } catch (e) { /* 저장 불가 */ } }
    var ext = function () { var x = st.ext; if (!x.touched) x.touched = { pages: {}, lesson: false, words: false }; x.pages = x.pages || {}; x.lesson = x.lesson || {}; return x; };

    var cs = { scope: 'page', admin: false, turns: [], imgs: [], busy: false, glossary: null, others: {}, lesson: null, site: null, plans: [] };

    // ---------- 채팅 칸 ----------
    var box = document.createElement('aside');
    box.className = 'pe-ui pe-chat'; box.hidden = true; box.setAttribute('aria-labelledby', 'peChatTitle');
    box.innerHTML = '<div class="pe-head"><h2 id="peChatTitle">💬 AI 채팅으로 고치기</h2><button type="button" class="pe-x" id="peChatX" aria-label="닫기">✕</button></div>' +
        '<div class="pe-seg" role="radiogroup" aria-label="고칠 범위">' + Object.keys(SCOPES).map(function (k) {
            return '<button type="button" role="radio" data-scope="' + k + '" aria-checked="' + (k === 'page') + '">' + SCOPES[k] + '</button>'; }).join('') + '</div>' +
        '<p class="pe-note" id="peScopeNote"></p>' +
        '<div class="pe-log" id="peLog" aria-live="polite"></div>' +
        '<div class="pe-thumbs" id="peThumbs"></div>' +
        '<div class="pe-input"><button type="button" id="pePhoto" title="화면 사진 올리기" aria-label="화면 사진 올리기">📷</button>' +
        '<input type="file" id="pePhotoIn" accept="image/png,image/jpeg,image/webp" multiple hidden>' +
        '<textarea id="peChatIn" rows="2" maxlength="1500" placeholder="무엇을 고칠까요? 예: 이 단계 안내를 중학생 말로 · 사진 속 빨간 칸 글 바꿔 줘"></textarea>' +
        '<button type="button" class="good" id="peSend" aria-label="보내기">➤</button></div>' +
        '<details id="peAiSet" class="pe-set"><summary id="peAiSum">🔑 AI 설정</summary>' +
        '<label class="pe-field">AI 회사 <select id="peAiProv"></select></label><label class="pe-field">모델 <input type="text" id="peAiModel" autocomplete="off"></label>' +
        '<div id="peAiKeyWrap"><label class="pe-field">API 키 <input type="password" id="peAiKey" autocomplete="off"></label>' +
        '<p class="pe-note">키는 이 브라우저에만 있고 서버·학생에게 가지 않아요. 🤖 보고서 AI 와 같은 키를 써요.</p></div>' +
        '<div id="peAiBridgeBox" hidden></div></details>';
    document.body.appendChild(box);

    if (RA) {
        $('peAiProv').innerHTML = Object.keys(RA.PROVIDERS).map(function (k) { return '<option value="' + k + '">' + esc(RA.PROVIDERS[k].name) + '</option>'; }).join('');
        $('peAiProv').value = kget(ls, 'provider') || 'gemini';
    }
    var peBridgeCtl = null, peBridgeLoading = false;
    function mountPeBridge() {
        var bbox = $('peAiBridgeBox'), p = $('peAiProv').value;
        if (!bbox || (p !== 'bridge' && p !== 'local')) return;
        if (window.AiBridgeUI) {
            if (peBridgeCtl) peBridgeCtl.destroy();
            if (p === 'bridge') {
                peBridgeCtl = window.AiBridgeUI.mount(bbox, {
                    getToken: function () { return $('peAiKey').value.trim(); },
                    setToken: function (tok) { $('peAiKey').value = tok || ''; kput(ss, 'key:bridge', tok || ''); kput(ls, 'key:bridge', tok || ''); },
                    getModel: function () { return $('peAiModel').value.trim() || 'claude'; },
                    setModel: function (m) { $('peAiModel').value = m; kput(ls, 'model:bridge', m); },
                    onChange: function () { aiSum(); }
                });
            } else if (window.AiBridgeUI.mountLocal) {
                peBridgeCtl = window.AiBridgeUI.mountLocal(bbox, {
                    getUrl: function () { return $('peAiKey').value.trim() || RA.cleanLocalUrl(''); },
                    setUrl: function (u) { $('peAiKey').value = u || ''; kput(ss, 'key:local', u || ''); kput(ls, 'key:local', u || ''); },
                    getModel: function () { return $('peAiModel').value.trim() || 'gemma3'; },
                    setModel: function (m) { $('peAiModel').value = m; kput(ls, 'model:local', m); },
                    onChange: function () { aiSum(); }
                });
            }
            return;
        }
        if (peBridgeLoading) return;
        peBridgeLoading = true;
        bbox.innerHTML = '<p class="pe-note">⏳ 내 컴퓨터 AI 연결 화면을 불러오는 중…</p>';
        var sc = document.createElement('script');
        sc.src = ed.base + 'ai-bridge-ui.js';
        sc.onload = function () { peBridgeLoading = false; mountPeBridge(); };
        sc.onerror = function () { peBridgeLoading = false; bbox.innerHTML = '<p class="pe-note">연결 화면을 불러오지 못했어요. 페이지를 새로고침해 주세요.</p>'; };
        document.head.appendChild(sc);
    }
    function aiLoad() {
        if (!RA) return;
        var p = $('peAiProv').value, info = RA.PROVIDERS[p] || RA.PROVIDERS.gemini, isBridge = !!info.bridge, isLocal = !!info.local;
        $('peAiModel').value = kget(ls, 'model:' + p) || info.models[0];
        $('peAiKey').value = kget(ss, 'key:' + p) || kget(ls, 'key:' + p) || (isLocal ? RA.cleanLocalUrl('') : '');
        $('peAiKey').placeholder = info.keyHint;
        $('peAiKeyWrap').hidden = isBridge || isLocal;
        $('peAiBridgeBox').hidden = !(isBridge || isLocal);
        if (isBridge || isLocal) mountPeBridge();
        else if (peBridgeCtl) { peBridgeCtl.destroy(); peBridgeCtl = null; $('peAiBridgeBox').innerHTML = ''; }
        aiSum();
    }
    function aiSum() { var p = $('peAiProv').value, ok = p === 'local' ? RA.validLocalUrl($('peAiKey').value.trim()) : !!$('peAiKey').value.trim(); $('peAiSum').textContent = '🔑 AI 설정 — ' + (ok ? '✅ ' + RA.PROVIDERS[p].name : (p === 'bridge' ? '내 컴퓨터 AI 를 연결해 주세요' : p === 'local' ? '로컬 AI 주소를 확인해 주세요' : '키를 넣어 주세요')); if (!ok) $('peAiSet').open = true; }
    $('peAiProv').addEventListener('change', function () { kput(ls, 'provider', $('peAiProv').value); aiLoad(); });
    $('peAiModel').addEventListener('change', function () { kput(ls, 'model:' + $('peAiProv').value, $('peAiModel').value.trim()); });
    $('peAiKey').addEventListener('input', function () { var p = $('peAiProv').value, k = $('peAiKey').value.trim(); kput(ss, 'key:' + p, k); if (kget(ls, 'remember') === '1') kput(ls, 'key:' + p, k); aiSum(); });

    function scopeNote() {
        var t = { page: '이 페이지 글만 고쳐요 (숨은 단계 글도). 내 수업으로 연 학생 화면에 쓰여요.',
            exp: EXP ? '이 페이지 + 같은 실험의 다른 페이지 + 📖 설명 장(전자칠판)을 함께 맞춰 고쳐요.' : '이 페이지는 설명 장이 있는 실험이 아니라 이 페이지만 고쳐요.',
            site: '모든 페이지·모든 방문자 화면에서 낱말을 바꿔요 (사이트 관리 선생님만).' }[cs.scope];
        $('peScopeNote').textContent = t;
    }
    function setScope(k) {
        if (k === 'site' && !cs.admin) return;
        if (k === 'exp' && !EXP) return;
        cs.scope = k;
        Array.prototype.forEach.call(box.querySelectorAll('[data-scope]'), function (b) { b.setAttribute('aria-checked', String(b.dataset.scope === k)); });
        scopeNote();
    }
    box.querySelector('.pe-seg').addEventListener('click', function (e) { var b = e.target.closest('[data-scope]'); if (b && !b.disabled) setScope(b.dataset.scope); });
    function scopeButtons() {
        var be = box.querySelector('[data-scope="exp"]'), bs = box.querySelector('[data-scope="site"]');
        be.disabled = !EXP; if (!EXP) be.title = '설명 장이 있는 실험 페이지에서 쓸 수 있어요';
        bs.hidden = !cs.admin;
    }
    scopeButtons(); scopeNote();
    if (Store && Store.isTeacher) Promise.resolve(Store.isTeacher()).then(function (v) { cs.admin = !!v; scopeButtons(); }, function () { /* 아님 */ });

    function open() {
        if (!ed.canEdit()) return;
        aiLoad(); box.hidden = false; document.documentElement.classList.add('pe-chat-open');
        if (!$('peLog').children.length) say('ai', '안녕하세요! 고칠 것을 글로 쓰거나 📷 화면 사진을 올려 주세요. 위에서 범위를 골라요. 제가 고친 안을 보여 드리면 ✅ 고른 것만 들어가요.');
        ($('peAiKey').value ? $('peChatIn') : $('peAiKey')).focus();
    }
    function close() { box.hidden = true; document.documentElement.classList.remove('pe-chat-open'); unmark(); }
    $('peChatX').addEventListener('click', close);
    box.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !cs.busy) close(); });
    $('peChatIn').addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); send(); } });
    $('peSend').addEventListener('click', send);

    function say(who, text, extra) {
        var d = document.createElement('div');
        d.className = 'pe-msgb ' + (who === 'me' ? 'me' : 'ai');
        var p = document.createElement('p'); p.textContent = text; d.appendChild(p);
        if (extra) d.appendChild(extra);
        $('peLog').appendChild(d); $('peLog').scrollTop = $('peLog').scrollHeight;
        return d;
    }

    // ---------- 📷 화면 사진 (긴 변 1280px JPEG 로 줄여 AI 에게만, 저장하지 않음) ----------
    $('pePhoto').addEventListener('click', function () { $('pePhotoIn').click(); });
    $('pePhotoIn').addEventListener('change', function () { addFiles($('pePhotoIn').files); $('pePhotoIn').value = ''; });
    $('peChatIn').addEventListener('paste', function (e) {
        var fs = Array.prototype.filter.call((e.clipboardData && e.clipboardData.files) || [], function (f) { return /^image\//.test(f.type); });
        if (fs.length) { e.preventDefault(); addFiles(fs); }
    });
    function addFiles(files) {
        Array.prototype.slice.call(files || [], 0, 4 - cs.imgs.length).forEach(function (f) {
            if (!/^image\/(png|jpeg|webp)$/.test(f.type) || f.size > 15e6) { say('ai', '⚠ PNG·JPEG·WebP 사진만 올릴 수 있어요.'); return; }
            shrink(f).then(function (im) { if (im && cs.imgs.length < 4) { cs.imgs.push(im); thumbs(); } }, function () { say('ai', '⚠ 사진을 읽지 못했어요.'); });
        });
    }
    function shrink(file) {
        return new Promise(function (res, rej) {
            var url = URL.createObjectURL(file), img = new Image();
            img.onload = function () {
                var k = Math.min(1, 1280 / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas');
                c.width = Math.max(1, Math.round(img.naturalWidth * k)); c.height = Math.max(1, Math.round(img.naturalHeight * k));
                c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
                var du = c.toDataURL('image/jpeg', 0.85);
                res({ mime: 'image/jpeg', data: du.slice(du.indexOf(',') + 1), url: du });
            };
            img.onerror = function () { URL.revokeObjectURL(url); rej(new Error('img')); };
            img.src = url;
        });
    }
    function thumbs() {
        $('peThumbs').innerHTML = cs.imgs.map(function (im, i) { return '<span class="pe-thumb"><img alt="올린 사진 ' + (i + 1) + '" src="' + im.url + '"><button type="button" data-rm="' + i + '" aria-label="사진 빼기">✕</button></span>'; }).join('');
    }
    $('peThumbs').addEventListener('click', function (e) { var b = e.target.closest('[data-rm]'); if (b) { cs.imgs.splice(Number(b.dataset.rm), 1); thumbs(); } });

    // ---------- 범위 안 자료 불러오기 ----------
    function loadScript(src) { return new Promise(function (res) { var s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = res; document.head.appendChild(s); }); }
    function glossary() {
        if (cs.glossary != null) return Promise.resolve(cs.glossary);
        var url = ed.base.replace(/js\/$/, '') + 'docs/GLOSSARY.md';
        return fetch(url).then(function (r) { return r.ok ? r.text() : ''; }).then(function (t) {
            var part = (t.split(/^## 3\./m)[1] || '');
            cs.glossary = part.split('\n').filter(function (l) { return /^\|/.test(l) && !/^\|\s*(쓰지 않는 말|---)/.test(l); }).map(function (l) {
                var c = l.split('|').slice(1, -1).map(function (x) { return x.trim(); }); return { word: c[0], use: c[1] };
            }).filter(function (x) { return x.word; }).slice(0, 60);
            return cs.glossary;
        }, function () { cs.glossary = []; return cs.glossary; });
    }
    function loadOther(pg) {
        if (cs.others[pg]) return Promise.resolve(cs.others[pg]);
        var url = location.pathname.replace(/[^/]+$/, pg + '.html');
        return Promise.all([
            fetch(url).then(function (r) { return r.ok ? r.text() : ''; }, function () { return ''; }),
            ext().pages[pg] ? Promise.resolve(null) : Store.call('lab:', { action: 'pageEditGet', page: pg })
        ]).then(function (a) {
            if (!a[0]) return null;
            var doc = new DOMParser().parseFromString(a[0], 'text/html');
            if (a[1] && a[1].ok && !ext().pages[pg]) ext().pages[pg] = a[1].ops || [];
            cs.others[pg] = { doc: doc, items: PE.collectAll(doc, 200), title: norm(doc.title) || pg };
            return cs.others[pg];
        });
    }
    function loadLesson() {
        if (cs.lesson || !EXP) return Promise.resolve(cs.lesson);
        var go = window.LessonSlides ? Promise.resolve() : loadScript(ed.base + 'lesson-slides.js');
        return go.then(function () {
            var LS = window.LessonSlides; if (!LS) return null;
            return Promise.all([LS.loadBase(EXP, ed.base + 'lesson-content/'), Store.call('lab:', { action: 'lessonEditGet', exp: EXP })]).then(function (a) {
                if (!a[0]) return null;
                var R = LS.resolveEdit(a[0], a[1] && a[1].ok ? a[1].edit : null);
                cs.lesson = { def: a[0], R: R };
                return cs.lesson;
            });
        });
    }
    function loadSite() {
        if (cs.site) return Promise.resolve(cs.site);
        return Store.call('lab:', { action: 'siteEditGet' }).then(function (r) {
            cs.site = { words: (r && r.ok && r.words) || [], pages: (r && r.ok && r.pages) || {} };
            return cs.site;
        });
    }
    // 설명 장 목록 (지금 고친 것까지 반영한 글)
    function lessonKey(sk, e) { return sk + '|' + (e.base ? e.ref : e.add); }
    function slideVal(sk, e, f) {
        var x = ext().lesson[lessonKey(sk, e)];
        if (x && x.set && typeof x.set[f] === 'string') return x.set[f];
        if (e.base) return typeof e.set[f] === 'string' ? e.set[f] : (e.base[f] || '');
        return e[f] || '';
    }
    function slideHidden(sk, e) { var x = ext().lesson[lessonKey(sk, e)]; return x && x.hide != null ? x.hide : !!e.hide; }
    function slideList() {
        var L = cs.lesson, out = []; if (!L) return out;
        var LS = window.LessonSlides;
        L.R.stageKeys.forEach(function (sk) {
            (L.R.stages[sk] || []).forEach(function (e) {
                if (slideHidden(sk, e)) return;
                var o = { sk: sk, e: e, vals: {} };
                FIELDS.forEach(function (f) { var v = LS.plain(slideVal(sk, e, f)); if (v) o.vals[f] = v.slice(0, 600); });
                out.push(o);
            });
        });
        return out.slice(0, 120);
    }

    // ---------- 고친 기록 (AI 가 보고 같은 방식으로 다른 곳도 권함) ----------
    function history() {
        var h = [];
        st.ops.slice(-40).forEach(function (op) { h.push('이 페이지 ' + (op.hide ? '숨김: "' + op.of + '"' : op.img ? '그림 바꿈: "' + op.of + '"' : '"' + op.of + '" → "' + op.text + '"')); });
        Object.keys(ext().pages).forEach(function (pg) { (ext().pages[pg] || []).slice(-20).forEach(function (op) { h.push(pg + ' 페이지 ' + (op.hide ? '숨김: "' + op.of + '"' : op.img ? '그림 바꿈: "' + op.of + '"' : '"' + op.of + '" → "' + op.text + '"')); }); });
        Object.keys(ext().lesson).forEach(function (k) { var x = ext().lesson[k]; if (x.hide) h.push('설명 장 숨김 ' + k); Object.keys(x.set || {}).forEach(function (f) { h.push('설명 장 ' + k + ' ' + (FIELD_NAME[f] || f) + ' → "' + String(x.set[f]).replace(/<[^>]*>/g, '').slice(0, 120) + '"'); }); });
        (ext().words || []).forEach(function (w) { h.push('사이트 전체 낱말 "' + w.from + '" → "' + w.to + '"'); });
        return h.slice(-80);
    }

    var SYSTEM = ['너는 한국 중·고등학교 과학 실험 웹앱의 화면 글을 선생님과 채팅하며 고치는 도우미다. 답은 JSON 하나로만 쓴다(설명 글·코드 블록 표시 없이).',
        '일관성: 같은 뜻은 범위 안 모든 곳(페이지 글·설명 장)에서 같은 낱말로 쓴다. [고친 기록]을 보고 선생님이 고친 방식과 맞춘다. 학생 화면과 선생님 설명 장(전자칠판)의 흐름·말이 같아야 한다.',
        '고칠 곳: 목록에 있는 id 만. 선생님이 부탁한 곳은 changes 에, 같은 고침이 필요해 보이는 다른 곳은 also 에(왜 그런지 why 한 줄). 부탁받지 않은 곳을 changes 에 넣지 않는다.',
        '사진이 오면 화면 사진으로 보고 목록에서 그 글을 찾아 고친다. 표시(동그라미·화살표)가 있으면 그곳.',
        '지킬 것: 1) 뜻과 과학 내용은 정확히(가설을 사실처럼, 근사를 정확한 값처럼 쓰지 않음). 2) 단추·칸 이름(tag 가 button, label, summary)은 15자 안. 3) 학생에게 말을 거는 짧은 "~해요" 문장. 4) 용어는 교과서 용어: 측정값이 퍼진 정도는 "흔들림"이 아니라 "오차", 변인은 "조작 변인·종속 변인·통제 변인", 물체의 양은 "질량", 가설은 "지지된다·기각된다". [용어 사전]의 쓰지 않는 말은 쓰지 않는다. 5) 숨기기(hide)는 선생님이 숨겨 달라고 할 때만, 단추·입력 칸 이름은 숨기지 않는다. 6) 페이지 글은 글자만(태그 없이). 설명 장 글은 <b> <br> <ul><li> 만 쓰고 프로젝터 글 한 장 80자 안(선생님용 note 는 길어도 됨). 7) 같은 것을 두 번 묻지 않는다.',
        '답 모양: {"reply":"선생님께 하는 말 1~3문장","changes":[{"id":"p3","text":"새 글"},{"id":"p7","hide":true},{"id":"s4","field":"body","text":"새 글"}],"also":[{"id":"o1-5","text":"새 글","why":"같은 낱말로 맞춤"}],"words":[{"from":"옛 낱말","to":"새 낱말"}]}',
        'id: p = 이 페이지 글, o<번호>-<번호> = 같은 실험 다른 페이지 글, s = 설명 장(field 는 title·body·ask·reveal·note 중 하나, 장 숨기기는 {"id":"s4","hide":true}). words 는 범위가 사이트 전체일 때만: 모든 페이지에서 똑같이 바꿀 낱말(2자 이상).',
        '고칠 것이 없거나 선생님이 물어본 것이면 changes 를 비우고 reply 로 답한다.'].join('\n');

    function send() {
        if (cs.busy) return;
        if (!RA) { say('ai', '⚠ AI 도구를 불러오지 못했어요. 새로 고쳐 보세요.'); return; }
        var text = $('peChatIn').value.trim(), key = $('peAiKey').value.trim();
        if (!text && !cs.imgs.length) { $('peChatIn').focus(); return; }
        if (!key) { say('ai', '🔑 아래 AI 설정에 API 키를 넣어 주세요.'); $('peAiSet').open = true; $('peAiKey').focus(); return; }
        var imgs = cs.imgs.slice(), scope = cs.scope;
        var mine = null;
        if (imgs.length) { mine = document.createElement('div'); mine.className = 'pe-thumbs'; imgs.forEach(function (im) { var i = document.createElement('img'); i.src = im.url; i.alt = '올린 사진'; mine.appendChild(i); }); }
        say('me', (text || '(사진)') + ' · ' + SCOPES[scope], mine);
        $('peChatIn').value = ''; cs.imgs = []; thumbs();
        cs.busy = true; $('peSend').disabled = true;
        var wait = say('ai', '⏳ 범위 안 글을 모으는 중…');
        var page = PE.collectAll(document, 300), others = [], jobs = [glossary()];
        if (scope === 'exp') {
            SIBLINGS.forEach(function (pg) { jobs.push(loadOther(pg).then(function (o) { if (o) others.push({ page: pg, o: o }); })); });
            jobs.push(loadLesson());
        }
        if (scope === 'site') jobs.push(loadSite());
        Promise.all(jobs).then(function () {
            var slides = scope === 'exp' ? slideList() : [];
            var parts = ['[범위] ' + SCOPES[scope] + (scope === 'exp' ? ' — 이 페이지 + 같은 실험 다른 페이지 ' + others.length + '개 + 설명 장 ' + slides.length + '장' : scope === 'site' ? ' — 모든 페이지 낱말 바꾸기(words) + 이 페이지 글' : ''),
                '[페이지] ' + (document.title || PAGE) + ' (' + PAGE + ')',
                '[용어 사전: 쓰지 않는 말 → 대신 쓸 말]\n' + (cs.glossary || []).map(function (g) { return g.word + ' → ' + g.use; }).join('\n'),
                '[고친 기록]\n' + (history().join('\n') || '없음'),
                '[지난 대화]\n' + (cs.turns.slice(-6).map(function (t) { return (t.me ? '선생님: ' : 'AI: ') + t.text; }).join('\n') || '없음'),
                '[선생님 말]\n' + (text || '사진을 보고 고쳐 줘') + (imgs.length ? '\n(화면 사진 ' + imgs.length + '장)' : ''),
                '[이 페이지 글] (onlyHide: true 는 안에 입력 칸이 있어 숨기기만 됨)\n' + JSON.stringify(page.map(function (x, i) { return { id: 'p' + (i + 1), tag: x.sig.tag, text: x.text, onlyHide: !x.ok || undefined }; }))];
            others.forEach(function (x, k) { parts.push('[다른 페이지 ' + x.page + ' 글]\n' + JSON.stringify(x.o.items.map(function (it, i) { return { id: 'o' + (k + 1) + '-' + (i + 1), tag: it.sig.tag, text: it.text, onlyHide: !it.ok || undefined }; }))); });
            if (slides.length) parts.push('[설명 장]\n' + JSON.stringify(slides.map(function (s, i) { return Object.assign({ id: 's' + (i + 1), stage: s.sk }, s.vals); })));
            if (scope === 'site') parts.push('[사이트 전체 낱말 바꾸기 지금]\n' + JSON.stringify(curWords()));
            var user = parts.join('\n\n').slice(0, 90000);
            wait.firstChild.textContent = '⏳ AI 가 고친 안을 쓰는 중… (10~60초)';
            return RA.callAI({ provider: $('peAiProv').value, model: $('peAiModel').value.trim(), key: key, system: SYSTEM, user: user, images: imgs, maxTokens: 6000, timeoutMs: 180000 }).then(function (r) {
                wait.remove();
                cs.turns.push({ me: true, text: (text || '(사진)').slice(0, 400) });
                if (!r.ok) { say('ai', '⚠ ' + r.error); return; }
                var t = String(r.text || ''), a = t.indexOf('{'), b = t.lastIndexOf('}'), j = null;
                try { j = JSON.parse(t.slice(a, b + 1)); } catch (e) { j = null; }
                if (!j || typeof j !== 'object') { say('ai', '⚠ AI 답을 읽지 못했어요. 다시 부탁해 보세요.'); return; }
                var plan = build(j, { page: page, others: others, slides: slides, scope: scope });
                var reply = String(j.reply || j.summary || '').slice(0, 600) || (plan.length ? '고친 안이에요.' : '고칠 곳을 찾지 못했어요.');
                cs.turns.push({ me: false, text: reply.slice(0, 400) });
                say('ai', '🤖 ' + reply, plan.length ? card(plan) : null);
            });
        }).catch(function (e) { wait.remove(); say('ai', '⚠ ' + (e && e.message || e)); }).then(function () { cs.busy = false; $('peSend').disabled = false; });
    }
    function curWords() { return ext().words || (cs.site && cs.site.words) || []; }

    // ---------- AI 답 → 고칠 곳 목록 ----------
    function clip(t) { return String(t == null ? '' : t).replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim().slice(0, ed.MAX); }
    function build(j, ctx) {
        var out = [], seen = {};
        function one(c, also) {
            if (!c || typeof c !== 'object') return;
            var id = String(c.id == null ? '' : c.id), m, p = null;
            if (seen[id + '|' + (c.field || '')]) return;
            if ((m = /^p(\d+)$/.exec(id))) {
                var it = ctx.page[Number(m[1]) - 1]; if (!it) return;
                if (c.hide === true) p = { kind: 'page', it: it, hide: true };
                else if (typeof c.text === 'string' && it.ok) { var nt = clip(c.text); if (nt && nt !== it.text) p = { kind: 'page', it: it, text: nt }; }
            } else if ((m = /^o(\d+)-(\d+)$/.exec(id))) {
                var ot = ctx.others[Number(m[1]) - 1], oi = ot && ot.o.items[Number(m[2]) - 1]; if (!oi) return;
                if (c.hide === true) p = { kind: 'other', pg: ot.page, it: oi, hide: true };
                else if (typeof c.text === 'string' && oi.ok) { var ot2 = clip(c.text); if (ot2 && ot2 !== oi.text) p = { kind: 'other', pg: ot.page, it: oi, text: ot2 }; }
            } else if ((m = /^s(\d+)$/.exec(id))) {
                var sl = ctx.slides[Number(m[1]) - 1]; if (!sl) return;
                if (c.hide === true) p = { kind: 'slide', sl: sl, hide: true };
                else if (FIELDS.indexOf(c.field) >= 0 && typeof c.text === 'string') {
                    var html = window.LessonSlides.sanitize(String(c.text).slice(0, 6000), 6000), plain = window.LessonSlides.plain(html);
                    if (plain && plain !== (sl.vals[c.field] || '')) p = { kind: 'slide', sl: sl, field: c.field, text: html, plain: plain };
                }
            }
            if (!p) return;
            seen[id + '|' + (c.field || '')] = 1;
            p.also = also; p.why = also ? String(c.why || '').slice(0, 200) : '';
            out.push(p);
        }
        (Array.isArray(j.changes) ? j.changes : []).slice(0, 150).forEach(function (c) { one(c, false); });
        (Array.isArray(j.also) ? j.also : []).slice(0, 80).forEach(function (c) { one(c, true); });
        if (ctx.scope === 'site' && Array.isArray(j.words)) j.words.slice(0, 30).forEach(function (w) {
            if (!w || typeof w !== 'object') return;
            var from = String(w.from == null ? '' : w.from).replace(/\s+/g, ' ').trim().slice(0, 60), to = String(w.to == null ? '' : w.to).replace(/\s+/g, ' ').slice(0, 60);
            if (from.length >= 2 && from !== to && to.indexOf(from) < 0) out.push({ kind: 'word', from: from, to: to, also: false });
        });
        return out;
    }
    function where(p) {
        if (p.kind === 'page') return '📄 ' + (ed.TAGN[p.it.sig.tag] || '글');
        if (p.kind === 'other') return '📄 ' + p.pg + ' · ' + (ed.TAGN[p.it.sig.tag] || '글');
        if (p.kind === 'slide') return '📖 설명 장 · ' + (p.sl.vals.title || p.sl.sk).slice(0, 30) + (p.field ? ' · ' + FIELD_NAME[p.field] : '');
        return '🌐 모든 페이지 낱말';
    }
    function warns(p) {
        var w = [], t = p.kind === 'word' ? p.to : p.kind === 'slide' ? p.plain : p.text;
        if (!t) return w;
        (cs.glossary || []).forEach(function (g) { if (g.word && t.indexOf(g.word) >= 0) w.push('⚠ ‘' + g.word + '’ 대신 ‘' + g.use + '’'); });
        if ((p.kind === 'page' || p.kind === 'other') && /^(button|label|summary)$/.test(p.it.sig.tag) && t.length > 20) w.push('⚠ 단추·칸 이름이 길어요 (' + t.length + '자)');
        if (p.kind === 'slide' && p.field !== 'note' && t.length > 80) w.push('⚠ 설명 장 글이 80자를 넘어요 (' + t.length + '자)');
        return w;
    }
    function card(plan) {
        var n = cs.plans.push(plan) - 1, d = document.createElement('div');
        d.className = 'pe-card'; d.dataset.plan = String(n);
        function row(p, i) {
            var before = p.kind === 'word' ? p.from : p.kind === 'slide' ? (p.hide ? (p.sl.vals.title || '') : (p.sl.vals[p.field] || '(빈 칸)')) : p.it.text;
            var after = p.kind === 'word' ? p.to : p.kind === 'slide' ? p.plain : p.text;
            return '<li><label class="pe-pick"><input type="checkbox" data-i="' + i + '"' + (p.also ? '' : ' checked') + '> <span class="pe-tag">' + esc(where(p)) + (p.hide ? ' · 🙈 숨김' : '') + '</span></label>' +
                '<div class="pe-del">' + esc(before) + '</div>' + (p.hide ? '' : '<div class="pe-ins">' + esc(after) + '</div>') +
                (p.why ? '<p class="pe-note">💡 ' + esc(p.why) + '</p>' : '') + warns(p).map(function (w) { return '<p class="pe-warn">' + esc(w) + '</p>'; }).join('') + '</li>';
        }
        var main = plan.map(function (p, i) { return p.also ? '' : row(p, i); }).join(''), also = plan.map(function (p, i) { return p.also ? row(p, i) : ''; }).join('');
        d.innerHTML = (main ? '<ol class="pe-diff">' + main + '</ol>' : '') +
            (also ? '<p class="pe-also">💡 다른 곳에도 같은 고침을 할까요? (고르면 함께 들어가요)</p><ol class="pe-diff">' + also + '</ol>' : '') +
            '<div class="pe-row"><button type="button" class="good" data-go="apply">✅ 고른 것 적용</button><button type="button" class="secondary" data-go="skip">✖ 안 해요</button></div>';
        plan.forEach(function (p) { if (p.kind === 'page' && p.it.el) p.it.el.classList.add('pe-aimark'); });
        d.addEventListener('click', function (e) {
            var b = e.target.closest('[data-go]'); if (!b || d.classList.contains('done')) return;
            if (b.dataset.go === 'apply') {
                var picks = Array.prototype.filter.call(d.querySelectorAll('input[data-i]'), function (c) { return c.checked; }).map(function (c) { return plan[Number(c.dataset.i)]; });
                if (!picks.length) return;
                apply(picks);
                done(d, '✅ ' + picks.length + '곳을 넣었어요. 화면을 확인하고 💾 저장해요 (↶ 되돌리기 가능).');
            } else done(d, '✖ 넣지 않았어요.');
        });
        return d;
    }
    function done(d, t) {
        d.classList.add('done'); Array.prototype.forEach.call(d.querySelectorAll('input, button'), function (x) { x.disabled = true; });
        var p = document.createElement('p'); p.className = 'pe-note'; p.textContent = t; d.appendChild(p); unmark();
        ed.msg(t);
    }
    function unmark() { Array.prototype.forEach.call(document.querySelectorAll('.pe-aimark'), function (e) { e.classList.remove('pe-aimark'); }); }

    // ---------- 적용 (되돌리기는 page-edit.js 의 ↶ 가 ext 까지 함께) ----------
    function putOp(list, op) {
        var same = function (a, b) { return a.tag === b.tag && a.near === b.near && a.of === b.of && (a.n || 0) === (b.n || 0); };
        list = list.filter(function (x) { return !(same(x, op) && !!x.hide === !!op.hide); });
        list.push(op); return list;
    }
    function apply(picks) {
        ed.snapshot();
        var x = ext();
        picks.forEach(function (p) {
            if (p.kind === 'page') ed.setOp(p.hide ? Object.assign({}, p.it.sig, { hide: true }) : Object.assign({}, p.it.sig, { text: p.text }));
            else if (p.kind === 'other') { x.pages[p.pg] = putOp(x.pages[p.pg] || [], p.hide ? Object.assign({}, p.it.sig, { hide: true }) : Object.assign({}, p.it.sig, { text: p.text })); x.touched.pages[p.pg] = true; }
            else if (p.kind === 'slide') {
                var k = lessonKey(p.sl.sk, p.sl.e), o = x.lesson[k] || (x.lesson[k] = { set: {} });
                if (p.hide) o.hide = true; else o.set[p.field] = p.text;
                x.touched.lesson = true;
            } else if (p.kind === 'word') {
                var ws = curWords().filter(function (w) { return w.from !== p.from; }); ws.push({ from: p.from, to: p.to });
                x.words = ws; x.touched.words = true;
            }
        });
        ed.setDirty(true); ed.redraw();
    }
    // 낱말 미리 보기 (저장 전에도 이 화면에)
    ed.hooks.redraw.push(function () {
        var x = ext();
        if (window.SiteEdit && (x.touched.words || cs.preview)) { cs.preview = true; window.SiteEdit.set({ words: x.words || (cs.site && cs.site.words) || [], pages: (cs.site && cs.site.pages) || {} }); }
    });
    ed.hooks.count = function () {
        var x = ext(), a = [], np = Object.keys(x.touched.pages).length, nl = Object.keys(x.lesson).length;
        if (np) a.push('다른 페이지 ' + np);
        if (nl) a.push('설명 장 ' + nl);
        if (x.touched.words) a.push('사이트 낱말 ' + (x.words || []).length);
        return a.join(' · ');
    };
    ed.hooks.save = function () {
        var x = ext(), jobs = [];
        Object.keys(x.touched.pages).forEach(function (pg) {
            jobs.push(Store.call('lab:', { action: 'pageEditSave', page: pg, ops: x.pages[pg] || [] }).then(function (r) { if (r && r.ok) delete x.touched.pages[pg]; return { what: pg + ' 페이지', ok: !!(r && r.ok), error: r && r.error }; }));
        });
        if (Object.keys(x.lesson).length && cs.lesson) {
            var LS = window.LessonSlides, R = JSON.parse(JSON.stringify(cs.lesson.R.stages));
            Object.keys(R).forEach(function (sk) {
                R[sk].forEach(function (e) {
                    var o = x.lesson[lessonKey(sk, e)]; if (!o) return;
                    if (o.hide != null) e.hide = o.hide;
                    Object.keys(o.set || {}).forEach(function (f) { if (e.base) e.set[f] = o.set[f]; else e[f] = o.set[f]; });
                });
            });
            var edit = LS.toEdit(EXP, R);
            jobs.push(Store.call('lab:', { action: 'lessonEditSave', exp: EXP, edit: edit }).then(function (r) {
                if (r && r.ok) { cs.lesson.R = LS.resolveEdit(cs.lesson.def, edit); x.lesson = {}; x.touched.lesson = false; }
                return { what: '설명 장', ok: !!(r && r.ok), error: r && r.error };
            }));
        }
        if (x.touched.words) {
            jobs.push(Store.call('lab:', { action: 'siteEditSave', words: x.words || [], pages: (cs.site && cs.site.pages) || {} }).then(function (r) {
                if (r && r.ok) { x.touched.words = false; if (cs.site) cs.site.words = x.words || []; if (window.SiteEdit) window.SiteEdit.clearCache(); }
                return { what: '사이트 전체', ok: !!(r && r.ok), error: r && r.error };
            }));
        }
        return jobs;
    };

    window.EditChat = { open: open, close: close, setScope: setScope };
})();
