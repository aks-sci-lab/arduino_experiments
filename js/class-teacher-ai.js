/* 수업 연결 (교사) — ③ 🤖 보고서 AI (2026-11-19, projects/class-teacher.html)
   선생님 개인 API 키(Gemini·Claude·GPT)를 이 브라우저에만 두고, 학생이 보낸 AI 질문(Firestore labClasses/{수업}/aiAsk)을
   이 화면이 차례로 받아 AI 를 불러 답을 쓴다. 키는 Firestore·서버로 절대 보내지 않는다 (기본: 이 탭에서만 기억, 고르면 이 브라우저에 기억).
   - 이 화면이 열려 있고 'AI 답하기'가 켜져 있는 동안 내 수업(최근 12개)의 질문을 3초마다 확인 (Firestore 실시간이라 읽기 비용 거의 없음)
   - 조마다 한도(수업 만들 때 정함, 기본 20): 답한(done) 질문 수로 셈. 넘으면 '한도 넘음'으로 답
   - 1분마다 '선생님 화면 켜짐' 신호(aiDesk/status) → 학생 화면에 🟢
   - 조별 보고서·AI 기록 보기, CSV(보고서·AI 기록)·JSON 내려받기 (프롬프트·답·검증 메모 포함)
   - 🎓 AI 디펜스(2026-12-14, 켜 두면): 최종 제출한 학생이 시작한 디펜스마다 그 보고서·앞 답을 읽고 다음 질문을 만듦(js/assess-defense.js),
     질문 AD.LIM.QN 개에 다 답하면 마침. 점수는 📝 채점(js/class-teacher-grade.js)에서
   계산·요청 모양·프롬프트는 js/report-ai.js 에 있다. */
(function () {
    'use strict';
    var RA = window.ReportAI, LS = window.LabStore, CC = window.ClassCloud, AD = window.AssessDefense;
    var $ = function (id) { return document.getElementById(id); };
    var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
    var TICK_MS = 3000, BEAT_MS = 60000, MAX_CLASSES = 12;
    var P = 'report-ai-teacher:';
    var ss = null, ls = null; try { ss = window.sessionStorage; } catch (e) { ss = null; } try { ls = window.localStorage; } catch (e) { ls = null; }
    function get(s, k) { try { return s ? s.getItem(P + k) : null; } catch (e) { return null; } }
    function put(s, k, v) { try { if (!s) return; if (v == null || v === '') s.removeItem(P + k); else s.setItem(P + k, v); } catch (e) { /* 저장 불가 */ } }
    var state = { user: null, classes: [], asks: {}, beats: {}, busy: false, timer: null, view: '', reports: [], viewAsks: [], viewGroup: '', answered: 0, lastErr: '' };

    // ---------- 설정 칸 (회사·모델·키) ----------
    var sel = $('aiProvider');
    sel.innerHTML = Object.keys(RA.PROVIDERS).map(function (k) { return '<option value="' + k + '">' + esc(RA.PROVIDERS[k].name) + '</option>'; }).join('');
    sel.value = get(ls, 'provider') || 'gemini';
    $('aiRemember').checked = get(ls, 'remember') === '1';
    function prov() { return sel.value; }
    function keyNow() { return $('aiKey').value.trim(); }
    var bridgeCtl = null;
    function loadProvider() {
        var p = prov(), info = RA.PROVIDERS[p] || RA.PROVIDERS.gemini, isBridge = !!info.bridge;
        $('aiModel').value = get(ls, 'model:' + p) || info.models[0];
        $('aiModelList').innerHTML = info.models.map(function (m) { return '<option value="' + esc(m) + '">'; }).join('');
        $('aiKey').value = get(ss, 'key:' + p) || get(ls, 'key:' + p) || '';
        $('aiKey').placeholder = info.keyHint;
        $('aiKeyLink').href = info.keyUrl; $('aiKeyLink').textContent = info.keySite + '에서 키 만들기 ↗';
        $('aiTestMsg').textContent = '';
        if ($('aiKeyWrap')) $('aiKeyWrap').hidden = isBridge;
        var bbox = $('aiBridgeBox');
        if (bbox) {
            bbox.hidden = !isBridge;
            if (isBridge && window.AiBridgeUI) {
                if (bridgeCtl) bridgeCtl.destroy();
                bridgeCtl = window.AiBridgeUI.mount(bbox, {
                    getToken: function () { return keyNow(); },
                    setToken: function (tok) {
                        $('aiKey').value = tok || '';
                        put(ss, 'key:bridge', tok || '');
                        put(ls, 'key:bridge', tok || '');
                        state.pauseUntil = 0; state.lastErr = '';
                    },
                    getModel: function () { return $('aiModel').value.trim() || 'claude'; },
                    setModel: function (m) { $('aiModel').value = m; put(ls, 'model:bridge', m); },
                    onChange: function () { renderDesk(); }
                });
            } else if (bridgeCtl) { bridgeCtl.destroy(); bridgeCtl = null; bbox.innerHTML = ''; }
        }
        renderPolicy(p);
        renderDesk();
    }
    // 회사마다 학생 글을 어떻게 다루는지 (2026-12-29 각 회사 약관 · 도움말에서 확인. 바뀔 수 있어 링크를 함께 보임)
    var POLICY = {
        gemini: ['⚠️ Gemini API 약관은 만 18세 미만이 쓰는 앱에 쓰지 못하게 함. 무료 키로 보낸 글은 Google 이 제품 개선에 씀. 학생 질문에는 다른 회사 키를 권함.', 'https://ai.google.dev/gemini-api/terms'],
        claude: ['🔒 API 로 보낸 글은 AI 학습에 쓰지 않음(상업 약관). 학생이 쓰면 AI 임을 알리고 보호 장치를 두어야 함.', 'https://support.claude.com/en/articles/9307344-responsible-use-of-anthropic-s-models-guidelines-for-organizations-serving-minors'],
        gpt: ['🔒 API 로 보낸 글은 따로 동의하지 않으면 AI 학습에 쓰지 않음. 점검용 기록은 최대 30일 보관됨. 만 13세 미만의 개인정보는 보내지 않기.', 'https://developers.openai.com/api/docs/guides/your-data'],
        bridge: ['⚠️ 구독 AI 는 API 가 아니라 개인 계정임. 학습 사용 여부가 계정 설정에 따라 다르므로 학생 질문에는 API 키를 쓰기.', '']
    };
    function renderPolicy(p) {
        var x = POLICY[p], el = $('aiPolicy'); if (!el) return;
        el.innerHTML = x ? esc(x[0]) + (x[1] ? ' <a href="' + x[1] + '" target="_blank" rel="noopener">약관 보기 ↗</a>' : '') : '';
    }
    function saveKey() {
        var p = prov(), k = keyNow(), rem = $('aiRemember').checked;
        put(ls, 'remember', rem ? '1' : '');
        put(ss, 'key:' + p, k);
        put(ls, 'key:' + p, rem ? k : '');
    }
    sel.addEventListener('change', function () { put(ls, 'provider', prov()); loadProvider(); });
    $('aiModel').addEventListener('change', function () { put(ls, 'model:' + prov(), $('aiModel').value.trim()); renderDesk(); });
    $('aiKey').addEventListener('input', function () { saveKey(); state.pauseUntil = 0; state.lastErr = ''; renderDesk(); });
    $('aiRemember').addEventListener('change', async function () {
        if ($('aiRemember').checked) {
            $('aiRemember').checked = false;   // 답하기 전에는 기억하지 않음
            if (!await LabKit.confirm('이 브라우저에 키를 기억할까?', { text: '이 컴퓨터를 다른 사람도 쓰면 키를 볼 수 있음. 교실 공용 컴퓨터라면 끄기.', ok: '기억하기' })) return;
            $('aiRemember').checked = true;
        }
        saveKey();
    });
    $('aiKeyShow').addEventListener('click', function () { var t = $('aiKey'); t.type = t.type === 'password' ? 'text' : 'password'; $('aiKeyShow').textContent = t.type === 'password' ? '👁 보기' : '🙈 숨기기'; });
    $('aiOn').checked = get(ls, 'on') !== '0';
    $('aiOn').addEventListener('change', function () {
        put(ls, 'on', $('aiOn').checked ? '1' : '0');
        Object.keys(state.beats).forEach(function (k) { state.beats[k].at = 0; });   // 바로 켜짐/꺼짐 신호
        state.pauseUntil = 0; renderDesk(); tick();
    });
    $('aiDefense').checked = get(ls, 'defense') === '1';
    $('aiDefense').addEventListener('change', function () {
        put(ls, 'defense', $('aiDefense').checked ? '1' : '0');
        Object.keys(state.beats).forEach(function (k) { state.beats[k].at = 0; });   // 학생 화면에 바로 알림
        renderDesk(); tick();
    });
    function defenseOn() { return !!(AD && $('aiDefense').checked); }
    $('aiTest').addEventListener('click', async function () {
        var m = $('aiTestMsg'), p = prov();
        m.className = 'note'; m.textContent = '⏳ 키를 시험하는 중…';
        var r = await RA.listModels({ provider: p, key: keyNow() });
        if (!r.ok) { m.className = 'note err'; m.textContent = '⚠️ ' + r.error; return; }
        if (r.models.length) $('aiModelList').innerHTML = r.models.map(function (x) { return '<option value="' + esc(x) + '">'; }).join('');
        var model = $('aiModel').value.trim(), has = !r.models.length || r.models.indexOf(model) >= 0;
        var c = await RA.callAI({ provider: p, model: model, key: keyNow(), system: '한 단어로만 답한다.', user: '준비됐으면 "준비"라고만 답해.', timeoutMs: 30000 });
        if (!c.ok) { m.className = 'note err'; m.textContent = '⚠️ 키는 맞지만 ' + model + ' 로 답을 받지 못함: ' + c.error + ' — 모델 이름을 확인하기' + (has ? '.' : ' (이 키로 쓸 수 있는 모델 목록에 없음. 모델 칸에 직접 쓰거나 목록에서 고르기).'); return; }
        m.className = 'note'; m.textContent = '✅ 키가 맞음 — ' + model + ' 가 답함 ("' + c.text.slice(0, 20) + '"). 쓸 수 있는 모델 ' + r.models.length + '개를 모델 칸 목록에 넣음.';
    });

    // ---------- 내 수업 (class-teacher.js 가 알려 줌) ----------
    window.addEventListener('lab-classes', function (e) { state.classes = (e.detail || []).slice(); renderViewSel(); renderDesk(); tick(); });
    LS.onUser(function (u) { state.user = u && u.google ? u : null; renderDesk(); });
    function workClasses() {
        var now = Date.now();
        return state.classes.filter(function (c) { return !c.done && (!c.expireAt || Date.parse(c.expireAt) > now); }).slice(0, MAX_CLASSES);
    }
    function ready() { return !!(state.user && $('aiOn').checked && keyNow() && $('aiModel').value.trim()); }
    function renderDesk() {
        var el = $('aiDeskNow'), n = workClasses().length, p = prov();
        var why = !state.user ? '맨 위에서 구글 로그인을 하면 켜짐.' : !keyNow() ? (p === 'bridge' ? '아래에서 내 컴퓨터 AI 와 연결하면 켜짐.' : 'API 키를 넣으면 켜짐.') : !$('aiModel').value.trim() ? '모델을 고르기.' : !$('aiOn').checked ? '꺼 둠 (학생 질문은 기다림).' : '';
        el.className = 'ct-status ' + (why ? 'warn' : 'ok');
        el.innerHTML = why ? '⏸ AI 답하기 멈춤 — ' + esc(why) :
            '🟢 AI 답하기 켜짐 — ' + esc(RA.PROVIDERS[p].name) + ' · ' + esc($('aiModel').value.trim()) + ' · 내 수업 ' + n + '개의 질문을 받고 있음. <b>이 화면(탭)을 닫으면 멈춤.</b>' +
            (defenseOn() ? '<br>🎓 AI 디펜스 받는 중' + (state.defAsked ? ' — 이번에 만든 디펜스 질문 ' + state.defAsked + '개' : '') : '') +
            (state.answered ? '<br>이번에 답한 질문 ' + state.answered + '개' : '') + (state.lastErr ? '<br><span class="err">마지막 오류: ' + esc(state.lastErr) + '</span>' : '');
    }

    // ---------- 일하기: 질문 받아 차례로 답하기 ----------
    function call(space, body) { return LS.call('lab:' + space, body); }
    function usedOf(asks, group, exceptId) { return asks.filter(function (q) { return q.group === group && q.status === 'done' && q.id !== exceptId; }).length; }
    async function tick() {
        clearTimeout(state.timer);
        try { await work(); } catch (e) { state.lastErr = String(e && e.message || e); }
        state.timer = setTimeout(tick, TICK_MS);
    }
    async function work() {
        if (!state.user || state.busy) return;
        state.busy = true;
        try {
            var list = workClasses(), on = ready(), now = Date.now();
            // 켜짐 신호: 켜져 있을 때만 1분마다 갱신. 꺼져 있을 때는 직전에 켜져 있던 수업만 한 번 '꺼짐'을 알리고 유휴 쓰기를 하지 않음
            for (var i = 0; i < list.length; i++) {
                var c = list[i], b = state.beats[c.space];
                if (on ? (!b || !b.on || now - b.at > BEAT_MS) : (b && b.on)) {
                    var rb = await call(c.space, { action: 'aiDeskBeat', on: on, defense: defenseOn(), provider: prov(), model: $('aiModel').value.trim() });
                    if (rb.ok) state.beats[c.space] = { on: on, at: now };
                }
            }
            if (!on || (state.pauseUntil && now < state.pauseUntil)) return;
            // 기다리는 질문 모으기 (Firestore 는 실시간 목록이라 다시 불러도 비용이 늘지 않음)
            var queue = [];
            for (var j = 0; j < list.length; j++) {
                var r = await call(list[j].space, { action: 'aiList' });
                if (!r.ok) continue;
                state.asks[list[j].space] = r;
                r.asks.forEach(function (q) {
                    var stale = q.status === 'busy' && q.busyAt && now - Date.parse(q.busyAt) > 3 * 60000;
                    if (q.status === 'wait' || stale) queue.push({ c: list[j], r: r, q: q });
                });
            }
            queue.sort(function (a, b) { return String(a.q.createdAt).localeCompare(String(b.q.createdAt)); });
            for (var k = 0; k < queue.length && ready() && !(state.pauseUntil && Date.now() < state.pauseUntil); k++) await answer(queue[k]);
            if (queue.length) { renderDesk(); if (state.view) renderView(); }
            if (defenseOn()) await defenseWork(list);
        } finally { state.busy = false; }
    }
    // 선생님 요금 지키기: 규칙은 조 코드 '모양'만 보므로, 부르기 전에 여기서 세 번 막는다
    //   ① 이 수업에 없는 조 코드(가짜 조 코드를 바꿔 가며 한도를 늘리기) ② 수업 전체 상한 = 조 한도 × 조 수 ③ 한 기기(uid)가 여러 조를 오가며 쓰기
    function guard(x) {
        var q = x.q, limit = x.r.limit, groups = x.r.groups || [], asks = x.r.asks;
        var g = groups.filter(function (k) { return k.code === q.group; })[0];
        if (!g || (q.jo && Number(g.jo) !== Number(q.jo))) return { status: 'error', used: 0, error: '이 수업에 없는 조임. 선생님이 준 QR 로 들어와 🏫 수업 참여에서 조·번호를 다시 고르기.' };
        var done = function (f) { return asks.filter(function (a) { return a.status === 'done' && a.id !== q.id && f(a); }).length; };
        var used = done(function (a) { return a.group === q.group; });
        if (used >= limit) return { status: 'limit', used: used, error: '이 조는 이 수업에서 AI 질문을 ' + limit + '번까지 쓸 수 있는데 다 씀. 이제는 스스로 검토하거나 선생님께 물어보기.' };
        var all = done(function () { return true; });
        if (all >= limit * groups.length) return { status: 'limit', used: used, error: '이 수업 전체의 AI 질문 한도(' + limit * groups.length + '번)를 다 씀.' };
        // 선생님이 정한 '항목마다 횟수' (되물은 질문은 빼고 셈) + 되묻는 답도 항목마다 5번까지 (되묻기도 AI 를 부르므로)
        var per = Number(((x.r.rule || {}).ai || {}).per) || 0, sameSec = function (a) { return a.uid === q.uid && a.section === q.section; };
        if (q.uid && per > 0 && done(sameSec) >= per) return { status: 'limit', used: used, error: '이 항목에서 물을 수 있는 횟수(' + per + '번)를 다 씀. 받은 힌트로 스스로 고쳐 보거나 선생님께 물어보기.' };
        if (q.uid && asks.filter(function (a) { return a.status === 'reject' && a.id !== q.id && sameSec(a); }).length >= RA.LIMITS.rejects) return { status: 'limit', used: used, error: '이 항목에서 되묻는 답을 ' + RA.LIMITS.rejects + '번 받음. 무엇에서 막혔는지 선생님과 이야기하기.' };
        var seat = Number(x.r.seat) || 0;
        if (q.uid && seat > 0 && done(function (a) { return a.uid === q.uid; }) >= seat) return { status: 'limit', used: used, error: '학생 한 명이 쓸 수 있는 AI 질문(' + seat + '번)을 다 씀. 이제는 스스로 검토하거나 선생님께 물어보기.' };
        if (q.uid && done(function (a) { return a.uid === q.uid; }) >= limit) return { status: 'limit', used: used, error: '이 기기에서 쓸 수 있는 AI 질문(' + limit + '번)을 다 씀.' };
        return { ok: true, used: used };
    }
    // AI 에게 알려 줄 실험 이름. 선생님이 만든 실험('custom:<id>')은 공개된 실험 제목을 한 번 읽어 기억 (ClassCloud.checkCustom, 로그인 없이)
    //   학생이 보낸 값이 아니라 선생님이 만든 실험 문서의 제목이라 믿을 수 있음. 못 읽으면(비공개·인터넷) 기본 이름 그대로
    var customTitle = {};
    async function expNameFor(exp) {
        var info = CC && CC.expInfo ? CC.expInfo(exp) : null, base = info ? info.name : String(exp || '');
        var m = /^custom:([A-Za-z0-9_-]{1,40})$/.exec(String(exp || ''));
        if (!m || !CC.checkCustom) return base;
        if (customTitle[m[1]] == null) {
            var r = await CC.checkCustom(m[1]);
            if (r.state === 'unknown') return base;   // 다음 질문 때 다시 해 봄
            customTitle[m[1]] = r.state === 'public' && r.title ? String(r.title).slice(0, 80) : '';
        }
        return customTitle[m[1]] ? customTitle[m[1]] + ' (선생님이 만든 실험)' : base;
    }
    async function answer(x) {
        var c = x.c, q = x.q, limit = x.r.limit, gd = guard(x), used = gd.used;
        if (!gd.ok) {
            await call(c.space, { action: 'aiAnswer', id: q.id, status: gd.status, used: used, limit: limit, error: gd.error });
            q.status = gd.status;
            return;
        }
        var cl = await call(c.space, { action: 'aiClaim', id: q.id });
        if (!cl.ok) return;   // 다른 화면이 잡음
        var prev = x.r.asks.filter(function (a) { return a.status === 'done' && a.uid && a.uid === q.uid && a.section === q.section && a.id !== q.id; });
        // 바로 앞 질문이 되물은 것이면 함께 알림 (고쳐 온 질문을 또 되묻지 않게)
        var last = x.r.asks.filter(function (a) { return (a.status === 'done' || a.status === 'reject') && a.uid && a.uid === q.uid && a.section === q.section && a.id !== q.id && +new Date(a.createdAt) <= +new Date(q.createdAt); }).sort(function (a, b) { return +new Date(b.createdAt) - +new Date(a.createdAt); })[0];
        var pr = RA.buildPrompt(q, await expNameFor(q.exp), { rule: x.r.rule, prev: prev, last: last && last.status === 'reject' ? last : null });
        var res = await RA.callAI({ provider: prov(), model: $('aiModel').value.trim(), key: keyNow(), system: pr.system, user: RA.maskPersonal(pr.user), cache: pr.cache });
        if (res.ok) {
            var rp = RA.parseReply(res.text), rej = rp.kind === 'reject';
            await call(c.space, { action: 'aiAnswer', id: q.id, status: rp.kind, answer: rp.text, provider: prov(), model: $('aiModel').value.trim(), used: used + (rej ? 0 : 1), limit: limit });
            q.status = rp.kind; state.answered++; state.lastErr = '';
        } else if (!res.status || res.status === 401 || res.status === 403 || res.status === 429 || res.status >= 500) {
            // 키·한도·인터넷 문제: 학생 질문은 그대로 기다리게 두고(다시 '기다림'), 30초 쉬었다 다시 — 선생님이 위에서 고치면 이어서 답함
            state.lastErr = res.error; state.pauseUntil = Date.now() + 30000;
            await call(c.space, { action: 'aiAnswer', id: q.id, status: 'wait', used: used, limit: limit });
            q.status = 'wait';
        } else {
            state.lastErr = res.error;
            // 그 질문만의 문제(빈 답·모델 이름 등): 학생에게 알림
            await call(c.space, { action: 'aiAnswer', id: q.id, status: 'error', error: res.error.replace(/\(.*\)$/, '').slice(0, 280), provider: prov(), model: $('aiModel').value.trim(), used: used, limit: limit });
            q.status = 'error';
        }
    }

    // ---------- 🎓 AI 디펜스: 기다리는 디펜스마다 다음 질문 만들기 ----------
    state.defFail = {}; state.defAsked = 0; state.defenses = {};
    async function defenseWork(list) {
        var now = Date.now(), queue = [];
        for (var j = 0; j < list.length; j++) {
            var r = await call(list[j].space, { action: 'defenseList' });
            if (!r.ok) continue;
            state.defenses[list[j].space] = r.defenses;
            r.defenses.forEach(function (d) {
                var stale = d.status === 'busy' && d.busyAt && now - Date.parse(d.busyAt) > 3 * 60000;
                if (d.status === 'wait' || stale) queue.push({ c: list[j], d: d, qn: r.qn || AD.LIM.QN });
            });
        }
        queue.sort(function (a, b) { return String(a.d.updatedAt).localeCompare(String(b.d.updatedAt)); });
        var reps = {};
        for (var k = 0; k < queue.length && ready() && defenseOn() && !(state.pauseUntil && Date.now() < state.pauseUntil); k++) {
            var x = queue[k];
            if (!reps[x.c.space]) { var rr = await call(x.c.space, { action: 'reportList' }); reps[x.c.space] = rr.ok ? rr.reports : []; }
            await defenseAsk(x, reps[x.c.space]);
        }
        if (queue.length) { renderDesk(); if (state.view) renderView(); }
    }
    async function defenseAsk(x, reports) {
        var c = x.c, d = x.d, qn = x.qn;
        var cl = await call(c.space, { action: 'defenseClaim', id: d.id });
        if (!cl.ok) return;
        if (AD.answered(d) >= qn) { await call(c.space, { action: 'defenseNext', id: d.id, done: true, end: AD.END_TEXT }); return; }
        var rep = reports.filter(function (r) { return r.id === d.id; })[0];
        if (!rep || !rep.submitted) { await call(c.space, { action: 'defenseNext', id: d.id, status: 'error', error: '최종 제출한 보고서를 찾지 못함. 선생님께 말하기.' }); return; }
        var ar = state.asks[c.space] || {}, uid = String(d.id).split('~')[1] || '';
        var pr = AD.buildAsk(rep, d, await expNameFor(d.exp), qn, { rule: ar.rule, asks: (ar.asks || []).filter(function (q) { return q.uid && q.uid === uid; }) });
        var res = await RA.callAI({ provider: prov(), model: $('aiModel').value.trim(), key: keyNow(), system: pr.system, user: RA.maskPersonal(pr.user), maxTokens: pr.maxTokens });
        var pq = res.ok ? AD.parseQuestion(res.text) : null;
        if (pq && pq.ok) {
            await call(c.space, { action: 'defenseNext', id: d.id, q: pq.q });
            state.defAsked++; state.lastErr = ''; delete state.defFail[d.id];
            return;
        }
        state.lastErr = res.ok ? pq.error : res.error;
        if (!res.ok && (!res.status || res.status === 401 || res.status === 403 || res.status === 429 || res.status >= 500)) state.pauseUntil = Date.now() + 30000;   // 키·한도·인터넷 → 쉬었다 다시
        else state.defFail[d.id] = (state.defFail[d.id] || 0) + 1;
        if ((state.defFail[d.id] || 0) >= 3) await call(c.space, { action: 'defenseNext', id: d.id, status: 'error', error: 'AI 가 질문을 만들지 못함. 선생님께 말하기.' });
        else await call(c.space, { action: 'defenseNext', id: d.id, status: 'wait' });
    }

    // ---------- 보기: 조별 보고서·AI 기록 ----------
    function renderViewSel() {
        var s = $('aiView');
        if (!state.view || !state.classes.some(function (c) { return c.space === state.view; })) state.view = state.classes[0] ? state.classes[0].space : '';
        s.innerHTML = state.classes.length ? state.classes.map(function (c) {
            var e = CC && CC.expInfo ? CC.expInfo(c.exp) : null;   // 수업 코드만으로는 어느 실험인지 알기 어려움 → 실험 이름을 앞에 (2026-12-22)
            return '<option value="' + esc(c.space) + '"' + (c.space === state.view ? ' selected' : '') + '>' + (e && e.name ? esc(e.name) + ' · ' : '') + esc(c.classCode) + ' (' + esc(c.ban) + '반 · AI ' + esc(c.aiLimit == null ? 20 : c.aiLimit) + '번)</option>';
        }).join('') : '<option value="">만든 수업 없음</option>';
    }
    $('aiView').addEventListener('change', function (e) { state.view = e.target.value; state.viewGroup = ''; loadView(); });
    $('aiViewRefresh').addEventListener('click', function () { loadView(); });
    function viewClass() { return state.classes.filter(function (c) { return c.space === state.view; })[0] || null; }
    async function loadView() {
        var c = viewClass(), m = $('aiViewMsg');
        if (!c) { $('aiGroups').innerHTML = ''; m.textContent = state.user ? '수업이 아직 없음. ‘✨ 실험 골라 새 수업’ 으로 먼저 만들기.' : '구글 로그인을 하기.'; return; }
        m.className = 'note'; m.textContent = '⏳ 불러오는 중…';
        var a = await call(c.space, { action: 'aiList' }), r = await call(c.space, { action: 'reportList' }), df = await call(c.space, { action: 'defenseList' });
        if (!a.ok || !r.ok) { m.className = 'note err'; m.textContent = '⚠️ ' + (a.error || r.error); return; }
        state.viewAsks = a.asks; state.reports = r.reports; state.viewLimit = a.limit; state.viewDef = df.ok ? df.defenses : [];
        m.textContent = '🕘 ' + new Date().toLocaleTimeString('ko-KR') + ' 에 불러옴';
        renderView();
        if (window.ClassRule) ClassRule.show(c, a.rule);
    }
    // 같은 조·같은 번호 학생이 기기를 바꿔 쓴 보고서는 한 묶음으로 (번호가 없는 예전 보고서는 기기마다 따로). 묶음 안은 최근 저장 먼저
    function bySeat(list) {
        var m = {}, order = [];
        list.forEach(function (x) { var k = x.num ? 'n' + x.num : 'd' + x.id; if (!m[k]) { m[k] = []; order.push(k); } m[k].push(x); });
        return order.map(function (k) { return m[k].sort(function (a, b) { return String(b.updatedAt).localeCompare(String(a.updatedAt)); }); })
            .sort(function (a, b) { return (a[0].num || 99) - (b[0].num || 99); });
    }
    // 보고서 항목 이름: problem 은 7단계에서 '나의 생각', 가설연역에서 '탐구 문제' (학생 화면과 같게, docs/GLOSSARY.md)
    function secName(k) { var c = viewClass(); if (k === 'problem' && !(c && c.flow === 'hd')) return '나의 생각'; var s = RA.sectionInfo(k); return s ? s.name : k; }
    function renderView() {
        var c = viewClass(); if (!c) return;
        var asks = state.viewAsks, reps = state.reports, lim = state.viewLimit;
        $('aiGroups').innerHTML = '<table class="ct-detail-table ct-ai-table"><thead><tr><th>조</th><th>AI 질문</th><th>보고서</th><th></th></tr></thead><tbody>' +
            (c.groups || []).map(function (g) {
                var ga = asks.filter(function (q) { return q.group === g.code; }), gr = reps.filter(function (x) { return x.group === g.code; });
                var used = usedOf(ga, g.code), wait = ga.filter(function (q) { return q.status === 'wait' || q.status === 'busy'; }).length;
                return '<tr><td>' + esc(g.jo) + '조</td><td>' + used + ' / ' + esc(lim) + (wait ? ' · ⏳ ' + wait : '') + '</td><td>' +
                    (gr.length ? bySeat(gr).map(function (L) { var pn = 0, sub = L.some(function (x) { pn += (Number((x.paste || {}).n) || 0) + (Number((x.paste || {}).big) || 0); return x.submitted; });
                        return (L[0].num ? L[0].num + '번 ' : '') + (sub ? '✅ 제출' : '✏️ 쓰는 중') + (L.length > 1 ? ' (기기 ' + L.length + '대)' : '') + (pn ? ' · ⚠️📋' + pn : ''); }).join(', ') : '–') + '</td>' +
                    '<td><button class="secondary" data-aig="' + esc(g.code) + '">보기</button></td></tr>';
            }).join('') + '</tbody></table>';
        renderGroup();
    }
    // 붙여넣기 기록 한 줄 (학생 화면이 막고 센 것). 감점은 채점 기준표(평가)에서 셈 — 여기서는 보여 주기만
    function pasteLine(r) {
        var p = r.paste || {}, n = Number(p.n) || 0, big = Number(p.big) || 0;
        if (!n && !big) return '<p class="note">📋 붙여넣기 없음</p>';
        var where = {}; (p.log || []).forEach(function (x) { var w = String(x.w || '').replace(/^prompt:/, '프롬프트 · ').replace(/^external:.*/, '외부 AI 기록'); w = w.replace(/^([a-z0-9_-]+)$/, function (m) { return secName(m); }); where[w] = (where[w] || 0) + 1; });
        return '<p class="ct-ai-paste">⚠️ <b>붙여넣기 시도 ' + n + '번 · 한꺼번에 많이 입력 ' + big + '번</b> <span class="note">(' + esc(Object.keys(where).map(function (w) { return w + ' ' + where[w]; }).join(', ')) + ')</span></p>';
    }
    function renderGroup() {
        var g = state.viewGroup, el = $('aiGroupDetail');
        if (!g) { el.hidden = true; return; }
        var c = viewClass(), gi = (c.groups || []).filter(function (x) { return x.code === g; })[0];
        var asks = state.viewAsks.filter(function (q) { return q.group === g; }), reps = state.reports.filter(function (x) { return x.group === g; });
        el.hidden = false;
        $('aiGroupTitle').textContent = (gi ? gi.jo + '조 ' : '') + '(' + g + ') 보고서·AI 기록';
        $('aiGroupBody').innerHTML =
            (reps.length ? bySeat(reps).reduce(function (a, L) { return a.concat(L.map(function (r, i) { r._other = i > 0; return r; })); }, []).map(function (r) {
                var ex = r.external || {};
                return '<div class="ct-ai-rep"><h3>📝 보고서 — ' + (r.num ? r.num + '번 · ' : '') + (r._other ? '<span class="note">(같은 학생의 앞 기기)</span> ' : '') + '기기 ' + esc(String(r.device || '').slice(-4).toUpperCase() || '?') + ' · ' + (r.submitted ? '✅ 최종 제출 ' + esc(r.submittedAt ? new Date(r.submittedAt).toLocaleString('ko-KR') : '') +
                        ' <button class="secondary" data-reopen-rep="' + esc(r.id) + '">🔓 다시 열기</button>' : '✏️ 쓰는 중 (마지막 저장 ' + esc(r.updatedAt ? new Date(r.updatedAt).toLocaleTimeString('ko-KR') : '') + ')') + '</h3>' +
                    pasteLine(r) + defenseHtml(r.id) + Object.keys(r.sections).map(function (k) { return '<p><b>' + esc(secName(k)) + '</b><br>' + (esc(r.sections[k]).replace(/\n/g, '<br>') || '<span class="note">(비어 있음)</span>') + '</p>'; }).join('') +
                    (ex.prompt || ex.adopted || ex.verify ? '<p><b>외부 AI 기록</b><br>프롬프트: ' + esc(ex.prompt) + '<br>채택: ' + esc(ex.adopted) + '<br>검증·고친 점: ' + esc(ex.verify) + '</p>' : '') + '</div>';
            }).join('') : '<p class="note">아직 보고서를 저장한 기기가 없음.</p>') +
            '<h3>🤖 AI 기록 (' + asks.length + '개)</h3>' +
            (asks.length ? asks.map(function (q) {
                return '<div class="ct-ai-ask"><p><b>[' + esc(q.sectionName || q.section) + ']</b> ' + esc(q.prompt) + (q.status === 'reject' ? ' <b>↩ 되물음</b>' : '') + (q.think ? '<br><span class="note">먼저 쓴 내 생각: ' + esc(q.think) + '</span>' : '') + ' <span class="note">' + esc(new Date(q.createdAt).toLocaleString('ko-KR')) + ' · 함께 보냄: ' +
                    esc((q.attach || []).map(function (x) { return x === 'draft' ? '내 초안' : '계산 결과'; }).join('·') || '없음') + '</span></p>' +
                    (q.draft ? '<details><summary>보낸 내 초안</summary><p>' + esc(q.draft).replace(/\n/g, '<br>') + '</p></details>' : '') +
                    (q.calc ? '<details><summary>보낸 계산 결과</summary><pre>' + esc(q.calc) + '</pre></details>' : '') +
                    '<p class="ct-ai-ans">' + (q.status === 'done' || q.status === 'reject' ? '🤖 ' + esc(q.answer).replace(/\n/g, '<br>') : q.status === 'wait' || q.status === 'busy' ? '⏳ 기다리는 중' : '⚠️ ' + esc(q.error)) + '</p>' +
                    (q.verify ? '<p>✍️ <b>검증·수정 메모</b>: ' + esc(q.verify).replace(/\n/g, '<br>') + '</p>' : '') + '</div>';
            }).join('') : '<p class="note">아직 AI 질문이 없음.</p>');
    }
    // 🎓 디펜스 기록 (보고서 하나에 하나). 점수는 📝 채점에서
    function defenseHtml(rid) {
        var d = (state.viewDef || []).filter(function (x) { return x.id === rid; })[0];
        if (!d) return '';
        var t = AD ? AD.turns(d) : [], st = { wait: '⏳ 질문 기다림', busy: '⏳ 질문 만드는 중', ask: '✍️ 학생이 답하는 중', done: '✅ 마침', error: '⚠️ ' + d.error }[d.status] || d.status;
        return '<details class="ct-ai-def"><summary>🎓 AI 디펜스 — ' + esc(st) + ' · 답 ' + (AD ? AD.answered(d) : 0) + '개' + (d.paste ? ' · ⚠️📋 ' + d.paste : '') + '</summary><ol>' +
            t.map(function (x) { return '<li><b>🤖 ' + esc(x.q) + '</b><br>' + (x.a ? (x.how === 'say' ? '🎤 ' : '⌨️ ') + esc(x.a).replace(/\n/g, '<br>') : '<span class="note">(아직 답 없음)</span>') + '</li>'; }).join('') + '</ol>' +
            '<button class="secondary" data-def-reset="' + esc(d.id) + '">↺ 디펜스 처음부터 다시</button></details>';
    }
    $('aiGroups').addEventListener('click', function (e) {
        var b = e.target.closest('button[data-aig]'); if (!b) return;
        state.viewGroup = b.dataset.aig; renderGroup(); $('aiGroupDetail').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    });
    $('aiGroupBody').addEventListener('click', async function (e) {
        var rs = e.target.closest('button[data-def-reset]');
        if (rs) {
            if (!await LabKit.confirm('이 학생의 디펜스를 처음부터 다시 하게 할까?', { text: '지금까지의 질문·답이 지워짐.', ok: '지우고 다시', danger: true })) return;
            var x = await call(state.view, { action: 'defenseReset', id: rs.dataset.defReset });
            if (!x.ok) { LabKit.info('디펜스 기록을 지우지 못함', { text: x.error }); return; }
            loadView(); return;
        }
        var b = e.target.closest('button[data-reopen-rep]'); if (!b) return;
        if (!await LabKit.confirm('이 보고서를 학생이 다시 고칠 수 있게 열까?', { ok: '다시 열기' })) return;
        var r = await call(state.view, { action: 'reportReopen', id: b.dataset.reopenRep });
        if (!r.ok) { LabKit.info('보고서를 다시 열지 못함', { text: r.error }); return; }
        loadView();
    });
    $('aiCloseGroup').addEventListener('click', function () { state.viewGroup = ''; renderGroup(); });

    // ---------- 내려받기 ----------
    function download(name, text, type) {
        var blob = new Blob([text], { type: type }), a = document.createElement('a');
        a.href = URL.createObjectURL(blob); a.download = name;
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(function () { URL.revokeObjectURL(a.href); }, 5000);
    }
    function base(c, kind) { var d = new Date(), p = function (n) { return String(n).padStart(2, '0'); }; return '수업' + c.classCode + '_' + kind + (state.viewGroup ? '_' + state.viewGroup + '조' : '') + '_' + d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()); }
    function picked() {
        var g = state.viewGroup;
        return { asks: state.viewAsks.filter(function (q) { return !g || q.group === g; }), reports: state.reports.filter(function (r) { return !g || r.group === g; }) };
    }
    async function ensure() { if (!state.viewAsks.length && !state.reports.length) await loadView(); return viewClass(); }
    $('aiCsvRep').addEventListener('click', async function () {
        var c = await ensure(); if (!c) return;
        var x = picked(), keys = [];
        x.reports.forEach(function (r) { Object.keys(r.sections).forEach(function (k) { if (keys.indexOf(k) < 0) keys.push(k); }); });
        var out = LS.reportCsv(x.reports, c.groups, keys.map(function (k) { return { key: k, name: secName(k) }; }));
        download(base(c, '보고서') + '.csv', out.csv, 'text/csv;charset=utf-8');
        $('aiDlMsg').textContent = '✅ 보고서 ' + out.rows + '개를 내려받음' + (state.viewGroup ? ' (이 조만)' : '') + '.';
    });
    $('aiCsvLog').addEventListener('click', async function () {
        var c = await ensure(); if (!c) return;
        var x = picked(), out = LS.aiCsv(x.asks, x.reports, c.groups);
        download(base(c, 'AI기록') + '.csv', out.csv, 'text/csv;charset=utf-8');
        $('aiDlMsg').textContent = '✅ AI 기록 ' + out.rows + '줄을 내려받음 (프롬프트·답·검증 메모 포함).';
    });
    $('aiJson').addEventListener('click', async function () {
        var c = await ensure(); if (!c) return;
        var x = picked();
        download(base(c, '보고서AI') + '.json', JSON.stringify({ classCode: c.classCode, exp: c.exp, groups: c.groups, aiLimit: state.viewLimit, exportedAt: new Date().toISOString(), reports: x.reports, aiAsks: x.asks }, null, 1), 'application/json');
        $('aiDlMsg').textContent = '✅ 보고서 ' + x.reports.length + '개 · AI 기록 ' + x.asks.length + '개를 JSON 으로 내려받음.';
    });

    // 탭을 열면 보기 불러오기
    window.addEventListener('lab-teacher-tab', function (e) { if (e.detail === 'ai') loadView(); });
    // 개발자 모드처럼 수업 목록이 이 파일보다 먼저 정해지면 위 알림(lab-classes)을 놓쳐 '수업 고르기' 칸이 비어 있었음 → 한 번은 직접 받아 옴 (2026-12-22 교사 연수 3교시 점검)
    if (!state.classes.length && window.ClassTeacherHost && ClassTeacherHost.classes) { state.classes = ClassTeacherHost.classes(); if (state.classes.length) { renderViewSel(); renderDesk(); } }
    loadProvider();
    tick();
    window.__teacherAI = { state: state, tick: tick, loadView: loadView };
})();
