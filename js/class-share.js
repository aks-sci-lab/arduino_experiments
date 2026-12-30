/* 수업 참여 · 조 공유 공통 부품 (모든 실험 페이지용, 교사·학생 구글 로그인 없이)
   - '🏫 수업 참여' 띠: 주소에 ?c=수업코드 가 있으면 조·번호(이름 없음)를 고르게 하고, 그 조의 조 코드를 정한다
   - '👥 조 공유' 칸: 조 코드 → 📤 선생님께 보내기 · 📥 불러오기(몇 초마다 자동) · (있으면) 📂 CSV 불러오기
   - 하트비트: 단계를 바꿀 때·보낼 때·3분마다 선생님 화면에 보고 있는 단계·잰 점 수·보냄 여부
   저장소는 사이트의 Firebase(Firestore, js/lab-store.js — 2026-11-18 Apps Script 대신). 학생은 화면에 안 보이는 익명 로그인.
   같은 조의 새 측정은 실시간으로 들어온다(몇 초마다 확인도 하지만 읽기 횟수는 늘지 않음). 사용법: docs/class-share.md
   필요한 파일(이 순서로): js/pendulum-config.js, js/pendulum-cloud.js, js/lab-store.js, js/class-cloud.js, js/class-share.js, css/class-share.css

   const share = ClassShare.init({
       exp: 'idealgas',                       // 실험 이름 (js/class-cloud.js 의 EXPS)
       barMount: '#class-bar',                // 수업 참여 띠를 넣을 곳 (없으면 첫 h1 바로 뒤)
       shareMount: '#share',                  // 조 공유 칸을 넣을 곳 (없으면 띠만)
       getItems: () => [{ id, title, n, summary, data }],   // 이 노트북이 직접 잰 것 (보낼 것)
       onIncoming: (items) => true|false,     // 같은 조 다른 노트북이 보낸 것 → 표에 합치고 바뀌었으면 true
       getStep: () => 'data', getPoints: () => 12,
       ...선택: onGroup(code), pollWhen(), csvImport(files), incomingCount(), clearIncoming(), store, send, pull
       팀 이름 수업(수업 mode 'team', 가족 행사): onClass(info, me) — 수업 정보·내 팀이 정해질 때, teamPicker: false — 띠에 팀 이름 칸을 두지 않음(페이지가 share.joinTeam(이름))
   });
   share.stepChanged();   // 단계(탭)를 바꿀 때 */
(function (root, factory) {
    if (typeof module === 'object' && module.exports) module.exports = factory();
    else root.ClassShare = factory();
})(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    var DEVICE_RE = /^[A-Za-z0-9_-]{4,20}$/;
    var ID_RE = /^[A-Za-z0-9_-]{6,40}$/;
    var DATA_MAX = 45000 * 6;

    // 노트북은 'n…', 폰(📱 폰 연결로 연 화면)은 'p…' 로 시작한다 (교사 화면·다른 노트북이 폰을 알아보게)
    function newDeviceId(random, prefix) {
        var R = typeof random === 'function' ? random : Math.random, s = prefix === 'p' ? 'p' : 'n';
        for (var i = 0; i < 6; i++) s += 'abcdefghijkmnpqrstuvwxyz23456789'[Math.floor(R() * 32)];
        return s;
    }
    // 📱 노트북·폰 짝 공간 번호 (p + 23자). 이 번호가 곧 자료를 지키는 열쇠라(아는 기기만 읽음) crypto.getRandomValues 를 먼저 쓴다
    //  (js/lab-store.js 의 randomChars 와 같은 글자). random 을 주면(시험) 그것으로, crypto 가 없을 때만 Math.random
    function newPairSpace(random) {
        var A = 'abcdefghijkmnpqrstuvwxyz23456789', s = 'p', bytes = null;
        if (typeof random !== 'function') {
            try { if (typeof crypto !== 'undefined' && crypto.getRandomValues) { bytes = new Uint8Array(23); crypto.getRandomValues(bytes); } } catch (e) { bytes = null; }
        }
        var R = typeof random === 'function' ? random : Math.random;
        for (var i = 0; i < 23; i++) s += A[bytes ? bytes[i] % 32 : Math.floor(R() * 32)];
        return s;
    }
    function isPhoneDevice(device) { return /^p/.test(String(device || '')); }
    function deviceLabel(device) { return (isPhoneDevice(device) ? '📱 폰 ' : '노트북 ') + String(device || '').slice(-4).toUpperCase(); }
    /* 📱 폰 연결: 폰 주소의 값 읽기 (?role=phone&group=조코드[&c=수업&jo=조&num=번호]) → { group, jo, num } 또는 null */
    function readPhoneParams(search) {
        var q = String(search || '');
        if (!/[?&]role=phone(?:&|#|$)/.test(q)) return null;
        var get = function (k) { var m = new RegExp('[?&]' + k + '=([^&#]*)').exec(q); return m ? decodeURIComponent(m[1]) : ''; };
        var g = get('group').replace(/\s+/g, '');
        if (!/^\d{1,2}-\d{1,2}-\d{4}$/.test(g)) return null;
        var jo = Number(get('jo')), num = Number(get('num'));
        return { group: g, jo: jo >= 1 && jo <= 99 && jo % 1 === 0 ? jo : 0, num: num >= 1 && num <= 10 && num % 1 === 0 ? num : 0 };
    }
    /* 폰 주소 만들기: base(폰 페이지 주소) 의 다른 값은 그대로 두고 role·group·s·c·jo·num 을 새로 붙인다 */
    function phoneUrl(base, o) {
        var u = new URL(base);
        ['role', 'group', 's', 'c', 'jo', 'num'].forEach(function (k) { u.searchParams.delete(k); });
        u.searchParams.set('role', 'phone');
        u.searchParams.set('group', o.group);
        if (o.scriptId) u.searchParams.set('s', o.scriptId);
        if (o.classCode) { u.searchParams.set('c', o.classCode); if (o.jo && o.num) { u.searchParams.set('jo', String(o.jo)); u.searchParams.set('num', String(o.num)); } }
        u.hash = '';
        return u.href;
    }
    // 시트 한 줄의 id: 노트북 번호 + 실험이 정한 id (서버 규칙 ^[A-Za-z0-9_-]{6,40}$)
    function rowId(device, itemId) {
        var x = String(itemId == null ? '' : itemId).replace(/[^A-Za-z0-9_-]/g, '');
        var s = (String(device) + '-' + (x || 'item')).slice(0, 40);
        return ID_RE.test(s) ? s : null;
    }
    function fixState(st) {
        st = Object.assign({ group: '', ban: '', jo: '', device: '', auto: true, sent: [], space: '' }, st || {});
        if (!/^p[a-z0-9]{23}$/.test(String(st.space || ''))) st.space = '';   // 노트북↔폰 짝 공간 (수업 없이 📱 폰 연결할 때 이 노트북이 만듦)
        if (!DEVICE_RE.test(st.device)) st.device = newDeviceId();
        if (!Array.isArray(st.sent)) st.sent = [];
        st.auto = st.auto !== false;
        return st;
    }

    /* 보낼 내용 (공용 저장): items → 서버 save 요청들. 예전에 보냈는데 지금 없는 id 는 빈 줄(n 0)로 보내 시트를 고친다
       돌려주는 값: { payloads } 또는 { error } */
    function buildPayloads(o) {
        if (!o.isGroupCode(o.group)) return { error: '조 코드를 먼저 정하기 (예: 2-3-4821).' };
        if (!DEVICE_RE.test(String(o.device || ''))) return { error: '노트북 번호가 없음. 페이지를 새로고침하기.' };
        var now = o.now || new Date().toISOString(), seen = {}, list = [];
        var only = Array.isArray(o.only) ? o.only.map(String) : null;   // 폰 회차 고르기: 고른 id 만 보냄 (안 고른 것은 시트에 그대로 둠)
        (o.items || []).forEach(function (it) {
            var id = rowId(o.device, it.id);
            if (!id || seen[id]) return;
            seen[id] = true;
            if (only && only.indexOf(String(it.id)) < 0) return;
            var data = it.data === undefined ? '' : (typeof it.data === 'string' ? it.data : JSON.stringify(it.data));
            if (data.length > DATA_MAX) data = '';   // 너무 크면 자료는 빼고 요약만 (화면에서 CSV 안내)
            list.push({ action: 'save', exp: o.exp, id: id, group: o.group, device: o.device, title: String(it.title || '측정').slice(0, 60),
                n: Math.max(0, Math.round(Number(it.n) || 0)), summary: it.summary || {}, data: data, sentAt: now, tooBig: data === '' && it.data !== undefined && it.data !== '' });
        });
        (o.sent || []).forEach(function (id) {
            if (!seen[id] && String(id).indexOf(o.device + '-') === 0) list.push({ action: 'save', exp: o.exp, id: id, group: o.group, device: o.device, title: '(지움)', n: 0, summary: {}, data: '', sentAt: now });
        });
        if (!list.length) return { error: '이 기기에서 보낼 측정값이 없음.' };
        return { payloads: list };
    }
    // 서버 목록 → 다른 노트북이 보낸 것 (내 노트북 것·지운 줄은 뺀다). data 는 JSON 으로 풀어 줌
    function incomingFrom(items, myDevice) {
        return (items || []).filter(function (x) { return x && String(x.device) !== String(myDevice) && Number(x.n) > 0; }).map(function (x) {
            var data = x.data;
            if (typeof data === 'string') { try { data = data ? JSON.parse(data) : null; } catch (e) { /* 글자 그대로 */ } }
            var dev = String(x.device);
            return { id: String(x.id).indexOf(dev + '-') === 0 ? String(x.id).slice(dev.length + 1) : String(x.id), rowId: String(x.id), device: dev,
                from: deviceLabel(dev), title: String(x.title || ''), n: Number(x.n) || 0, summary: x.summary || {}, data: data, sentAt: String(x.sentAt || x.timestamp || '') };
        });
    }

    // ---------- 화면 ----------
    function init(opts) {
        opts = opts || {};
        if (typeof document === 'undefined') throw new Error('ClassShare.init 은 브라우저에서만');
        var PCF = window.PendulumCloud, CC = window.ClassCloud, CFG = window.PENDULUM_CONFIG || {};
        if (!PCF || !CC) throw new Error('js/pendulum-cloud.js 와 js/class-cloud.js 를 먼저 불러오기.');
        var exp = String(opts.exp || '');
        var info = CC.expInfo(exp) || { name: exp };
        var $q = function (sel) { return typeof sel === 'string' ? document.querySelector(sel) : sel; };
        var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
        // opts.words: 참여 화면 안내 글 가운데 몇 줄을 그 페이지가 바꿈(2026-12-22 교사 연수 — 참여자가 어른). 없는 것은 아래 기본 글 그대로.
        //   페이지 코드가 적는 글만 받음(사용자 입력 아님). done · bandPhone · bandLook 은 <b> 를 쓸 수 있음
        var WORDS = {
            barNote: '· 측정값은 조원·선생님과 자동으로 나눔',
            done: '🏁 <b>수업이 끝남</b> — 쓴 것은 저장돼 있음. 선생님 안내를 기다리기',
            lockTitle: '🔒 선생님이 열면 넘어감', opened: '▶ 선생님이 다음 단계를 엶', locked: '🔒 아직 잠겨 있음 — 선생님이 열면 저절로 넘어감',
            ansHide: '🔒 선생님 설명 뒤에 열림',
            bandPhone: '✍️ <b>내 화면에서 하기</b> — 다 하면 앞 화면 보기', bandLook: '👀 <b>앞 화면 보기</b> — 선생님이 설명 중임', bandBlank: '👀 <b>앞 화면 보기</b>',
            respLabel: '내 답 (100자까지)', respLock: '🔒 풀이가 열려 답을 더 바꿀 수 없음', respSent: '✅ 보냄 — 바꾸고 싶으면 다시 골라도 됨', respHint: '답을 고르면 바로 선생님 화면에 모임 (이름은 나오지 않음)', respHintText: '보내면 바로 선생님 화면에 모임 (이름은 나오지 않음)',
            respEmpty: '답을 적기', respFail: '보내지 못함. 다시 누르기'
        };
        function word(k) { var w = opts.words; return w && typeof w[k] === 'string' && w[k] ? w[k] : WORDS[k]; }
        var LS = null; try { LS = window.localStorage; } catch (e) { LS = null; }
        var KEY = 'class-share:' + exp;
        // 📱 폰으로 연 화면이면(?role=phone) 조 코드·수업 자리를 주소에서 받고, 노트북 화면의 저장과 섞이지 않게 따로 저장한다
        var PHONE = readPhoneParams(location.search);
        // 🎬 발표용 (교사 화면 '발표 보기' 의 iframe, ?present=1): 수업 문서만 읽어 단계 잠금을 학생과 같게.
        //  익명 로그인으로 자리 잡기·하트비트·조 공유·폰 QR·이 기기 저장 없음 ('들어온 학생' 수가 늘지 않음)
        var PRESENT = !PHONE && !!(window.LabUI && window.LabUI.present);
        var role = PHONE ? 'phone' : PRESENT ? 'present' : 'laptop';
        if (PHONE) KEY += ':phone';
        var CLASS = CC.readClassParam(location.search);
        // 🧍 수업 없이 연 화면 (2026-11-20 선생님 결정 "교사가 만든 큐알이나 사이트로 접속하지 않은 경우에는 조별 활동 필요없음"):
        //  주소에 ?c=수업코드 가 없고 폰 화면도 아니면 '👥 조 공유' 칸·선생님께 보내기 단추를 숨긴다.
        //  📱 폰 → 노트북 보내기(share.phoneCard 의 짝 QR)는 그대로. <html class="cs-solo"> 이 붙어
        //  페이지는 .cs-hide-solo(숨김)·.cs-show-solo(이때만 보임)로 조·선생님 안내를 바꾼다. 개발 페이지는 opts.solo: false 로 예전처럼
        var SOLO = !CLASS && !PHONE && !PRESENT && opts.solo !== false;
        try { document.documentElement.classList.toggle('cs-solo', SOLO); } catch (e) { /* 무시 */ }
        var store = PRESENT ? { load: function () { return null; }, save: function () { /* 발표용은 저장 안 함 */ } } : (!PHONE && opts.store) || {
            load: function () { try { return JSON.parse((LS && LS.getItem(KEY)) || 'null'); } catch (e) { return null; } },
            save: function (o) { try { LS.setItem(KEY, JSON.stringify(o)); } catch (e) { /* 저장 불가 */ } }
        };
        var st = fixState(store.load());
        // 예전에 수업 없이 조 코드를 만들어 기억해 둔 기기: 그 조 코드(남과 같이 쓰는 조 코드 공간)는 잊는다. 폰 짝 공간이면 그대로. 측정 자료는 페이지가 따로 저장하므로 지우지 않음
        if (SOLO && st.group && !st.space) { st.group = ''; st.sent = []; st.auto = false; }
        if (!st.runs || typeof st.runs !== 'object') st.runs = {};   // 폰 회차 목록: { 실험 id: { sel, memo, at, sig } }
        var PICK = !!PHONE && !opts.autoSendOnSave && !opts.phoneAutoSend;   // phoneAutoSend: 폰만 바로 보내기                  // 폰은 기본으로 '회차를 골라 보내기'
        if (PHONE) {
            if (!isPhoneDevice(st.device)) st.device = newDeviceId(null, 'p');
            if (st.group !== PHONE.group) { st.group = PHONE.group; st.sent = []; }
            st.auto = false;   // 폰은 측정해서 보내기만 (불러오기는 노트북이)
        }
        function saveSt() { store.save(st); }
        saveSt();
        // 폰 목록에서 한 번 잰 것을 부르는 말: 보통 '회차', 탄소 양자점은 '시료' (2026-12-28)
        var NOUN = opts.itemNoun || '회차';
        function J(w, a, b) { var c = String(w).charCodeAt(String(w).length - 1) - 0xAC00; return c >= 0 && c < 11172 && c % 28 ? a : b; }
        // 물음 팝업: 공통 부품을 불러 둔 화면은 그것으로, 아니면 브라우저 기본 창으로
        function sure(title, text, ok, danger) {
            if (window.LabKit && window.LabKit.confirm) return window.LabKit.confirm(title, { text: text, ok: ok, danger: !!danger });
            return Promise.resolve(window.confirm(title + (text ? '\n' + text : '')));
        }
        function askCopy(url) {
            if (window.LabKit && window.LabKit.ask) window.LabKit.ask('아래 주소를 복사하기', { value: url }); else window.prompt('아래 주소를 복사하기.', url);
        }
        // 저장 공간: 링크의 ?s= (수업·폰 QR) > 수업 코드로 찾은 수업 공간 > 이 노트북이 만든 폰 짝 공간 > 조 코드 공간 (js/lab-store.js)
        var LINK = PCF.resolveServer(location.search);
        var SERVER = {};
        function srv() {
            var clsSpace = cls && cls.info && cls.info.space && cls.info.exp === exp ? cls.info.space : '';
            var sp = LINK.from === 'link' ? LINK.id : clsSpace || st.space || '';
            SERVER.url = 'lab:' + sp; SERVER.id = sp || null; SERVER.from = LINK.from === 'link' || clsSpace ? 'link' : sp ? 'pair' : LINK.from;
            return SERVER;
        }
        srv();
        var pollSec = function () { return Math.max(3, Number(CFG.pollSeconds) || 5) * (run.fails >= 3 ? 3 : 1); };
        var run = { busy: false, pulling: false, lastOk: null, fails: 0, timer: null, seen: null };
        var timeText = function (d) { return d ? d.toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) : ''; };
        var groupOk = function () { return PCF.isGroupCode(st.group); };
        var els = {};

        // ----- 조 공유 칸 -----
        var mount = opts.shareMount && !PRESENT ? $q(opts.shareMount) : null;
        var soloBox = null;   // 수업 없이 연 화면: 조 공유 칸 대신 (있으면) CSV 불러오기·불러온 값 지우기만
        if (mount && SOLO) {
            if (opts.csvImport || opts.clearIncoming) {
                mount.innerHTML = '<div class="cs-card cs-solo-box"><div class="cs-row">' +
                    (opts.csvImport ? '<label class="cs-btn secondary cs-file">📂 CSV 불러오기<input type="file" id="cs-csv" accept=".csv,text/csv" multiple hidden></label>' : '') +
                    (opts.clearIncoming ? '<button type="button" id="cs-clear" class="cs-btn danger">불러온 값 지우기</button>' : '') + '</div>' +
                    '<div id="cs-status" class="cs-note" role="status" aria-live="polite"></div>' +
                    '<p class="cs-note">다른 기기에서 저장한 ' + esc(opts.csvHint || '이 페이지의 CSV') + ' 파일을 불러와 함께 볼 수 있음. 선생님 QR 로 들어오면 같은 조와 자동으로 나눔.</p></div>';
                soloBox = mount;
                ['csv', 'clear', 'status'].forEach(function (k) { els[k] = document.getElementById('cs-' + k); });
            } else { mount.hidden = true; mount.innerHTML = ''; }
            mount = null;
        }
        if (mount) {
            mount.innerHTML =
                '<details class="cs-card cs-share" id="cs-share"><summary>👥 조 공유: 선생님께 보내기 · 다른 노트북에서 불러오기 <span class="cs-note" id="cs-sum"></span></summary>' +
                '<p class="cs-note">같은 조 노트북 여러 대가 같은 <b>조 코드</b>를 넣으면, 한 노트북이 보낸 측정값을 다른 노트북에서 불러와 합침. 수업으로 들어왔으면 선생님 화면에서도 보임. 이름·학번은 보내지 않음.</p>' +
                '<div class="cs-row"><label>반 <input type="number" id="cs-ban" min="1" max="99" inputmode="numeric" class="cs-in cs-num"></label>' +
                '<label>조 <input type="number" id="cs-jo" min="1" max="99" inputmode="numeric" class="cs-in cs-num"></label>' +
                '<button type="button" id="cs-make" class="cs-btn secondary">🎲 새 조 코드 만들기</button></div>' +
                '<div class="cs-row"><label>조 코드 <input type="text" id="cs-group" placeholder="예: 2-3-4821" inputmode="numeric" autocomplete="off" class="cs-in cs-code"></label>' +
                '<span class="cs-note">같은 조의 다른 노트북에는 이 코드를 그대로 넣기.</span></div>' +
                '<div class="cs-row"><button type="button" id="cs-send" class="cs-btn good">📤 선생님께 보내기</button>' +
                '<button type="button" id="cs-pull" class="cs-btn secondary">📥 불러오기</button>' +
                '<label class="cs-check"><input type="checkbox" id="cs-auto"> 새 측정 자동으로 불러오기</label></div>' +
                '<div id="cs-status" class="cs-note" role="status" aria-live="polite"></div>' +
                '<div class="cs-row" id="cs-extra">' +
                (opts.phone && !PHONE ? '<button type="button" id="cs-phone" class="cs-btn">📱 폰으로 측정하기</button>' : '') +
                (opts.csvImport ? '<label class="cs-btn secondary cs-file">📂 CSV 불러오기<input type="file" id="cs-csv" accept=".csv,text/csv" multiple hidden></label>' : '') +
                (opts.clearIncoming ? '<button type="button" id="cs-clear" class="cs-btn danger">불러온 값 지우기</button>' : '') + '</div>' +
                '<p class="cs-note">이 ' + devWord() + '에서 직접 잰 값만 보내므로, 값을 잰 기기마다 한 번씩 보내기. 다시 보내면 같은 줄을 고쳐 씀.<br>' +
                '학교 인터넷에서 보내기가 안 되면: ' + esc(opts.csvHint || '이 페이지의 CSV 저장') + ' 파일을 다른 노트북으로 옮기고, 선생님께는 CSV 파일로 내기.</p>' +
                '<p class="cs-note" id="cs-server"></p></details>';
            ['share', 'sum', 'ban', 'jo', 'make', 'group', 'send', 'pull', 'auto', 'status', 'csv', 'clear', 'server', 'phone'].forEach(function (k) { els[k] = document.getElementById('cs-' + k); });
            if (!groupOk() && !PHONE) els.share.open = true;
            if (PHONE) els.share.open = false;   // 폰 화면은 측정에 집중 (조 공유 칸은 접어 둠)
        }
        function setStatus(html, err) { if (!els.status) return; els.status.innerHTML = html; els.status.classList.toggle('cs-err', !!err); }
        function incoming() { return typeof opts.incomingCount === 'function' ? opts.incomingCount() : 0; }
        function render() {
            if (cardEl && !PHONE) renderCard();
            if (auto) auto.draw();
            if (SOLO) (opts.sendButtons || []).forEach(function (b) { b = $q(b); if (b) b.hidden = true; });
            if (soloBox && els.clear) els.clear.disabled = !incoming();
            if (!mount) { schedule(); return; }
            if (document.activeElement !== els.group) els.group.value = st.group;
            if (document.activeElement !== els.ban) els.ban.value = st.ban;
            if (document.activeElement !== els.jo) els.jo.value = st.jo;
            els.auto.checked = st.auto;
            var ok = groupOk();
            els.send.disabled = els.pull.disabled = !ok || run.busy;
            (opts.sendButtons || []).forEach(function (b) { b = $q(b); if (b) { b.disabled = run.busy; if (SOLO) b.hidden = true; } });
            var ext = incoming();
            if (els.clear) els.clear.disabled = !ext;
            els.sum.textContent = ok ? '— 조 ' + st.group + (ext ? ' · 불러온 값 ' + ext + '개' : '') : '— 조 코드 없음';
            srv();
            els.server.textContent = (SERVER.from === 'legacy' ? '⚠ 예전 선생님 시트(Apps Script) 링크임. 이제 사이트 저장소를 쓰기 — 선생님께 새 QR 을 받기. ' : '') +
                '저장: ' + (CLASS && SERVER.from === 'link' ? '이 수업 공간' : SERVER.from === 'link' ? '링크로 받은 공간' : SERVER.from === 'pair' ? '이 노트북·폰 짝 공간' : '조 코드 공간 (같은 조 코드를 넣은 기기끼리)') +
                ' · 학기 끝(6개월 뒤)에 저절로 지워짐 · 이 기기: ' + deviceLabel(st.device);
            if (!ok && !els.status.textContent) setStatus('반·조를 넣고 <b>🎲 새 조 코드 만들기</b>를 누르거나, 같은 조 노트북의 조 코드를 넣기.');
            schedule();
        }
        function setGroup(code, quiet, pairSpace) {
            var g = PCF.normalizeGroup(code);
            // 같은 코드로 다시 정해지면(칸에서 다른 곳을 누를 때 등) 아무것도 바꾸지 않음 — 안내 글이 지워져 화면이 움직이면 누르려던 단추를 놓친다
            if (g === st.group && !quiet) { render(); return; }
            if (g !== st.group) { st.group = g; st.sent = []; st.space = pairSpace || ''; srv(); }
            if (PCF.isGroupCode(g)) { var p = PCF.groupParts(g); st.ban = String(p.ban); st.jo = String(p.jo); }
            saveSt();
            if (!quiet) setStatus('');
            if (typeof opts.onGroup === 'function' && PCF.isGroupCode(g)) opts.onGroup(g);
            render();
            if (groupOk() && st.auto) pull(true);
        }
        if (mount) {
            els.group.addEventListener('change', function (e) { setGroup(e.target.value); });
            els.group.addEventListener('input', function (e) { var g = PCF.normalizeGroup(e.target.value); if (PCF.isGroupCode(g) && g !== st.group) setGroup(g); });
            els.ban.addEventListener('input', function (e) { st.ban = e.target.value; saveSt(); });
            els.jo.addEventListener('input', function (e) { st.jo = e.target.value; saveSt(); });
            els.make.addEventListener('click', async function () {
                var code = PCF.makeGroupCode(st.ban, st.jo);
                if (!code) { setStatus('반과 조를 1~99 사이 숫자로 넣기.', true); return; }
                if (groupOk() && st.group !== code && !await sure('지금 조 코드(' + st.group + ')를 새 코드로 바꿀까?', '같은 조의 다른 노트북에도 새 코드를 넣어야 함.', '바꾸기')) return;
                setGroup(code);
                setStatus('조 코드 <b>' + esc(code) + '</b> 를 만듦. 같은 조의 다른 노트북에 이 코드를 넣기.');
            });
            els.auto.addEventListener('change', function (e) { st.auto = e.target.checked; saveSt(); render(); if (st.auto) pull(true); });
            els.send.addEventListener('click', function () { send(); });
            els.pull.addEventListener('click', function () { pull(false); });
        }
        if (mount || soloBox) {
            if (els.csv) els.csv.addEventListener('change', async function (e) {
                var files = Array.prototype.slice.call(e.target.files || []);
                e.target.value = '';
                var r = await opts.csvImport(files);
                if (r) setStatus(r.html || '', !!r.error);
                render();
            });
            if (els.clear) els.clear.addEventListener('click', async function () {
                var n = incoming();
                if (!n || !await sure('다른 노트북·CSV 에서 불러온 값 ' + n + '개를 이 ' + devWord() + '에서 지울까?', '이 ' + devWord() + '에서 잰 값과 보낸 기록은 그대로임.' + (st.auto && !SOLO ? '\n자동 불러오기는 끔.' : ''), '지우기', true)) return;
                opts.clearIncoming();
                if (!SOLO) st.auto = false;   // 수업 없이 연 화면은 폰에서 오는 측정을 계속 받음
                saveSt(); render();
                setStatus(SOLO ? '불러온 값을 지움.' : '불러온 값을 지움. 다시 합치려면 📥 불러오기를 누르기.');
            });
        }

        // ----- 보내기 -----
        function defaultSend(ctx) {
            var b = buildPayloads({ exp: exp, group: ctx.group, device: ctx.device, items: myItems(), sent: ctx.sent, only: ctx.only, isGroupCode: PCF.isGroupCode });
            if (b.error) return Promise.resolve({ ok: false, error: b.error });
            var done = 0, ids = [], cleared = [], big = b.payloads.filter(function (p) { return p.tooBig; }).length;
            return b.payloads.reduce(function (pr, pl) {
                return pr.then(function (prev) {
                    if (prev && !prev.ok) return prev;
                    ctx.progress(done + 1, b.payloads.length);
                    var body = Object.assign({}, pl); delete body.tooBig;
                    return PCF.save(ctx.url, body).then(function (r) { if (r.ok) { done++; if (pl.n > 0) ids.push(pl.id); else cleared.push(pl.id); } return r; });
                });
            }, Promise.resolve(null)).then(function (last) {
                return last && !last.ok ? { ok: false, error: last.error, network: !!last.network, done: done, ids: ids, cleared: cleared } : { ok: true, done: done, ids: ids, cleared: cleared, note: big ? '자료가 너무 커서 ' + big + '개는 요약만 보냄 (CSV 로 내기).' : '' };
            });
        }
        // 이 기기가 잰 것 (폰 회차 메모는 제목 뒤에 붙여 보냄)
        function myItems() {
            var items = opts.getItems ? (opts.getItems() || []) : [];
            return items.map(function (it) {
                var m = it && st.runs[String(it.id)] && st.runs[String(it.id)].memo;
                return m ? Object.assign({}, it, { title: String(it.title || '측정') + ' · ' + m }) : it;
            });
        }
        async function send(statusEl, only) {
            var show = function (html, err) {
                setStatus(html, err); if (statusEl) $q(statusEl).innerHTML = html;
                if (els.pmsg) { els.pmsg.innerHTML = html; els.pmsg.classList.toggle('cs-err', !!err); els.presend.hidden = !err || PICK; }
            };
            if (!groupOk()) { show('⚠ 먼저 조 코드를 정하기' + (mount ? ' (👥 조 공유).' : '.'), true); return { ok: false }; }
            if (run.busy) { show('📤 이미 보내는 중임. 끝나면 결과가 여기에 나옴.'); return { ok: false, busy: true }; }
            run.busy = true; var before = auto ? auto.now() : null; render();
            // 불러오기가 도는 중이면 (조 코드를 넣은 직후 등) 끝날 때까지 기다렸다가 이어서 보낸다
            if (run.pulling && run.pullDone) { show('📥 불러오는 중이라, 끝나면 바로 보냄…'); await run.pullDone; }
            var ctx = { url: srv().url, group: st.group, device: st.device, sent: st.sent.slice(), exp: exp, only: only || null,
                progress: function (i, n) { show('📤 보내는 중… (' + i + '/' + n + ')'); } };
            var r = await (opts.send || defaultSend)(ctx);
            run.busy = false; run.sentAt = Date.now();
            (r.ids || []).forEach(function (id) { if (st.sent.indexOf(id) < 0) st.sent.push(id); });
            (r.cleared || []).forEach(function (id) { var k = st.sent.indexOf(id); if (k >= 0) st.sent.splice(k, 1); });   // 지운 줄은 한 번 비우면 끝
            if (PHONE) markSent(r.ids || []);
            if (r.ok && r.done === 0 && !(r.ids || []).length) { /* 아무것도 안 보냄 */ }
            saveSt();
            if (!r.ok) show('⚠ ' + (r.done ? '일부만 보냄 (' + r.done + '개). ' : '보내지 못함: ') + esc(r.error) + '<br>다시 눌러 보고, 계속 안 되면 ' + esc(opts.csvHint || 'CSV 저장') + ' 파일을 선생님께 내기.', true);
            else { show('✅ ' + (PHONE ? '노트북으로 보냄' : '보냄') + ': ' + esc(r.label || ('측정 ' + (r.ids || []).length + '개')) + ' (' + timeText(new Date()) + '). ' +
                (PHONE ? '노트북 화면에 몇 초 안에 나타남.' : '같은 조의 다른 노트북에서 📥 불러오기를 누르면 합쳐짐.') + (r.note ? '<br>' + esc(r.note) : '')); beat(true); }
            if (r.ok && auto) auto.mark(before, only);
            render(); if (PICK) renderRuns();
            return r;
        }

        // ----- 저절로 보내기 (수업 노트북·태블릿, opts.autoSend) -----
        // 2026-12-28: 실험마다 따로 만들던 것을 여기 하나로. 재거나 지우거나 고치면 조금 뒤(delay) 바뀐 것만 선생님께 보내고,
        // 화면의 [data-cs-sent] 자리마다 '✅ 선생님께 보냄' 한 줄을 적는다. 폰 · 발표 화면 · 수업 없이 연 화면에서는 하지 않음.
        //   opts.autoSend = { delay: ms, items: () => [{ id, sig }], what: () => '측정 3개' }   items 가 없으면 getItems 의 내용으로 봄
        // 이 화면을 열기 전부터 있던 값은 저절로 보내지 않는다(여럿이 쓰는 기기에 남은 지난 시간 값일 수 있음) → '📤 보내기' 단추
        var auto = opts.autoSend && CLASS && !PHONE && !PRESENT ? (function () {
            var o = opts.autoSend, seen = JSON.stringify(now()), timer = null, err = '';
            function now() {
                var m = {};
                (o.items ? o.items() : myItems().filter(function (it) { return Number(it.n) > 0; }).map(function (it) { return { id: it.id, sig: itemSig(it) }; }))
                    .forEach(function (x) { m[String(x.id)] = String(x.sig); });
                return m;
            }
            function book() {   // 이 조 · 이 저장 공간에 마지막으로 보낸 것 (새로고침해도 남음)
                var key = st.group + '|' + (srv().id || '');
                if (!st.autoSent || st.autoSent.key !== key) st.autoSent = { key: key, at: 0, sigs: {} };
                return st.autoSent;
            }
            function diff(m) {
                var s = book().sigs;
                return { changed: Object.keys(m).filter(function (id) { return s[id] !== m[id]; }), gone: Object.keys(s).filter(function (id) { return !(id in m); }) };
            }
            function draw() {
                var els2 = document.querySelectorAll('[data-cs-sent]'); if (!els2.length) return;
                var m = now(), d = diff(m), b = book(), n = Object.keys(m).length, on = !!(n || b.at), k = 'busy';
                // more: 좁은 화면의 머리 한 줄에서는 뺌 (css/class-share.css) — 제목 줄이 옆으로 넘치지 않게
                var more = function (t) { return '<span class="cs-sent-more">' + t + '</span>'; }, html = '📤 ' + more('선생님께 ') + '보내는 중…';
                if (!timer && !run.busy) {
                    if (d.changed.length || d.gone.length) {
                        k = 'no';
                        html = '⚠ ' + more('아직 선생님께 못 보냄' + (!groupOk() ? ' — ' : err ? ' — ' + esc(err) : '')) + (!groupOk() ? '조·번호를 먼저 고르기' : ' <button type="button" class="cs-btn" data-cs-resend>📤 보내기</button>');
                    } else { k = 'ok'; html = '✅ ' + more('선생님께 ') + '보냄' + (o.what && n ? more(' · ' + esc(o.what())) : ''); }
                }
                Array.prototype.forEach.call(els2, function (e) { e.hidden = !on; e.dataset.csSent = on ? k : ''; if (e.innerHTML !== html) e.innerHTML = html; });
            }
            function flush() {
                timer = null;
                if (run.busy) { queue(1500); return; }
                var d = diff(now());
                if (!groupOk() || !(d.changed.length || d.gone.length)) { draw(); return; }
                send(null, d.changed).then(function (r) {
                    err = r.ok || r.busy ? '' : String(r.error || '인터넷 연결을 확인하기');
                    if (r.busy) queue(1500); else draw();
                }, function () { run.busy = false; err = '인터넷 연결을 확인하기'; draw(); });
                draw();
            }
            function queue(ms) { clearTimeout(timer); timer = setTimeout(flush, ms); draw(); }
            function check() {
                var s = JSON.stringify(now());
                if (s === seen) { draw(); return; }
                seen = s; err = '';
                if (groupOk()) queue(o.delay == null ? 1500 : o.delay); else draw();
            }
            document.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('[data-cs-resend]')) queue(0); });
            return { now: now, check: check, draw: draw, mark: function (m, only) {
                var b = book(); b.at = Date.now();
                Object.keys(b.sigs).forEach(function (id) { if (!(id in m)) delete b.sigs[id]; });
                Object.keys(m).forEach(function (id) { if (!only || only.indexOf(id) >= 0) b.sigs[id] = m[id]; });
                saveSt();
            } };
        })() : null;

        // ----- 불러오기 -----
        function defaultPull(ctx) {
            return PCF.list(ctx.url + (ctx.url.indexOf('?') >= 0 ? '&' : '?') + 'exp=' + encodeURIComponent(exp), ctx.group).then(function (r) {
                if (!r.ok) return r;
                var items = incomingFrom(r.items, ctx.device);
                var changed = opts.onIncoming ? !!opts.onIncoming(items) : false;
                var others = {}; items.forEach(function (x) { others[x.device] = 1; });
                // 폰에서 새로 들어온 측정 세기 (처음 불러올 때는 세지 않음)
                var keys = items.map(function (x) { return x.rowId; }), phoneNew = 0;   // 새 측정만 (다시 보낸 측정은 세지 않음)
                if (run.seen) items.forEach(function (x, i) { if (isPhoneDevice(x.device) && !run.seen[keys[i]]) phoneNew++; });
                run.seen = {}; keys.forEach(function (k) { run.seen[k] = 1; });
                var phoneAll = items.filter(function (x) { return isPhoneDevice(x.device); }).length;
                return { ok: true, changed: changed, others: Object.keys(others).length, points: items.reduce(function (n, x) { return n + x.n; }, 0), phoneNew: phoneNew, phoneAll: phoneAll };
            });
        }
        async function pull(quiet) {
            if (!groupOk() || run.pulling) return;
            if (run.busy && quiet) { schedule(); return; }   // 보내는 중에는 자동 불러오기를 미룸
            run.pulling = true;
            if (!quiet) setStatus('📥 불러오는 중…');
            var group = st.group, finish;
            run.pullDone = new Promise(function (res) { finish = res; });
            var r;
            try { r = await (opts.pull || defaultPull)({ url: srv().url, group: group, device: st.device, exp: exp }); }
            catch (e) { r = { ok: false, error: String(e && e.message || e) }; }
            run.pulling = false; finish();
            if (group !== st.group) return;
            // 보내기 결과를 막 보여 준 참이면(10초 안) 자동 불러오기가 그 글을 덮지 않게
            var keepMsg = quiet && (run.busy || (run.sentAt && Date.now() - run.sentAt < 10000));
            if (!r.ok) {
                run.fails++;
                if (!keepMsg) setStatus('⚠ 불러오지 못함: ' + esc(r.error) + (run.lastOk ? ' (마지막 성공 ' + timeText(run.lastOk) + ')' : '') + '<br>계속 안 되면 CSV 파일로 주고받기.', true);
                schedule();
                return;
            }
            run.fails = 0; run.lastOk = new Date();
            liveWatch(group);
            if (r.phoneNew) { notifyPhone(r.phoneNew); }
            else if (r.phoneAll) { var cst0 = document.getElementById('cs-cardst'); if (cst0 && /기다리는 중/.test(cst0.textContent)) cst0.innerHTML = '✅ 폰에서 받은 측정 <b>' + r.phoneAll + '개</b> — 더 보내면 저절로 들어옴'; }
            if (!keepMsg || r.changed) setStatus((r.phoneNew ? '🆕 폰에서 새 측정 ' + r.phoneNew + '개가 들어옴' : r.changed ? '🆕 다른 노트북의 값을 합침' : '🟢 연결됨') + ' · 같은 조의 다른 노트북 ' + (r.others || 0) + '대, 불러온 값 ' + (r.points || 0) + '개' +
                (r.newItems ? ', 새 항목 ' + r.newItems + '개' : '') + ' <span class="cs-note">(마지막 확인 ' + timeText(run.lastOk) + (st.auto ? ', ' + pollSec() + '초마다 확인' : '') + ')</span>');
            render();
        }
        // 실시간: 같은 조에 새 측정이 들어오면 바로 불러오기 (Firestore 일 때. 몇 초마다 확인은 그대로 두되 받아 둔 것을 읽어 비용 없음)
        var liveKey = '', liveOff = null;
        function liveWatch(group) {
            var key = srv().url + '|' + group;
            if (!st.auto || key === liveKey) return;
            if (liveOff) { try { liveOff(); } catch (e) { /* 무시 */ } liveOff = null; }
            liveKey = key;
            PCF.labStore().then(function (L) { return L.watch(SERVER.url, opts.watchExp || exp, group, function () { if (st.auto && group === st.group && !document.hidden) pull(true); }); })
                .then(function (off) { if (liveKey === key) liveOff = off; else if (off) off(); }, function () { /* 몇 초마다 확인으로 */ });
        }
        function schedule() {
            clearTimeout(run.timer); run.timer = null;
            if ((!mount && !cardEl) || !st.auto || !groupOk()) return;
            run.timer = setTimeout(function () {
                var when = typeof opts.pollWhen === 'function' ? opts.pollWhen() : true;
                if (!document.hidden && when) pull(true); else schedule();
            }, pollSec() * 1000);
        }

        // ----- 수업 참여 띠 (?c=) -----
        var cls = { info: null, me: null, lastBeat: 0, timer: null, pending: null };
        var ME_KEY = 'class-share:me:' + CLASS;
        var bar = null;
        function loadMe() {
            var d = null;
            try { d = JSON.parse((LS && LS.getItem(ME_KEY)) || 'null'); } catch (e) { d = null; }
            if (!d && opts.legacyMeKey) { try { d = JSON.parse((LS && LS.getItem(opts.legacyMeKey)) || 'null'); } catch (e) { d = null; } }
            return d && d.c === CLASS && d.jo && d.num ? d : null;
        }
        function saveMe() { try { if (cls.me) LS.setItem(ME_KEY, JSON.stringify(cls.me)); else LS.removeItem(ME_KEY); } catch (e) { /* 저장 불가 */ } }
        function beat(force) {
            if (!CLASS || !cls.me || !cls.info) return;
            var now = Date.now(), wait = 5000 - (now - cls.lastBeat);
            // 탭을 빨리 넘길 때 너무 자주 보내지 않게: 5초 안이면 조금 뒤에 마지막 단계로 한 번만
            if (!force && wait > 0) { if (!cls.pending) cls.pending = setTimeout(function () { cls.pending = null; beat(true); }, wait); return; }
            clearTimeout(cls.pending); cls.pending = null;
            cls.lastBeat = now;
            var submitted = typeof opts.getSubmitted === 'function' ? !!opts.getSubmitted() : st.sent.length > 0;
            var stepNow = opts.getStep ? String(opts.getStep() || '') : '';
            if (PHONE) stepNow = ('phone-' + (stepNow || 'live')).slice(0, 20);   // 교사 화면에 📱 로 보임
            CC.heartbeat(srv().url, { classCode: CLASS, jo: cls.me.jo, num: cls.me.num, step: stepNow,
                points: opts.getPoints ? opts.getPoints() : '', submitted: submitted, device: st.device, phone: !!PHONE,
                // opts.getNote: 교사 📋 진행 상황 학생 칸에 보일 한 줄(40자) — 측정 점 수로 나타낼 수 없는 활동(연수 3부 부탁 글·규칙 카드)
                note: typeof opts.getNote === 'function' ? String(opts.getNote() || '') : undefined,
                rep: cls.rep || undefined })   // 📝 보고서 1 쓰는 중 · 2 최종 제출 (js/report-ai.js 가 setReport)
                .then(function (r) { barMsg(r.ok ? '' : '⚠ 선생님께 진행 상황을 보내지 못함: ' + esc(r.error)); });
        }
        // 🪑 조·번호를 고르기 전에는 고르는 화면만 (2026-12-24 선생님 '시작할때는 조 선택 화면만 보이게')
        //  참여 띠가 화면 전체를 덮고 나머지는 보이지도 눌리지도 않게(css html.cs-choose). 고르면 원래 자리의 띠로 돌아감. 페이지는 그대로 있어 잰 값은 남음.
        //  덮지 않는 때: 자리를 기억하는 기기 · 📱 폰 측정 화면 · 발표용 · 수업을 못 찾음 · 다른 실험의 수업 · 끝난 수업 · 팀 이름 화면을 스스로 그리는 행사형(teamPicker: false)
        //  수업 정보를 기다리는 동안에도 덮되(본문이 잠깐 비쳤다 사라지지 않게), 8초가 넘으면 걷음 — 인터넷이 느려도 측정은 할 수 있게
        function chooseOnly() {
            var i = cls.info;
            var on = !!(CLASS && bar && !PHONE && !PRESENT && opts.teamPicker !== false && !cls.me && !cls.failed && (i ? i.exp === exp && !i.done : !cls.slow && !loadMe()));
            try { document.documentElement.classList.toggle('cs-choose', on); } catch (e) { /* 무시 */ }
            if (els.cask) { els.cask.hidden = !(on && i); els.cask.textContent = i && i.mode === 'team' ? '팀 이름을 적기' : '조와 번호를 고르기'; }
        }
        /* 🏫 들어온 뒤에는 수업 띠를 작은 단추 하나로 (2026-12-28 선생님 '줄이기'): '🏫 2반 · 1조 1번 ▾' → 누르면 팝업에 띠 내용 그대로(조·번호 바꾸기 · 📱 폰으로 측정하기 · 조 코드).
           자리: 실험 틀(js/kit/frame.js)은 제목 줄, 그 밖의 페이지는 띠가 있던 자리 한 줄. 알릴 말(⚠)이 있으면 단추에 ⚠ 표시.
           띠 그대로인 때: 자리를 고르기 전 · 다른 실험의 수업 · 수업을 못 찾음 · 팀 이름 수업 · 팝업 부품(js/kit/popup.js)이 없는 페이지 */
        var chip = { el: null, home: null, pop: null };
        function chipDraw() {
            if (!bar) return;
            var i = cls.info, me = cls.me;
            var on = !!(i && me && !PRESENT && i.exp === exp && i.mode !== 'team' && window.LabKit && window.LabKit.popup);
            if (!on && chip.pop) chipClose();
            bar.classList.toggle('cs-off', on);
            if (on && !chip.el) {
                chip.el = document.createElement('button'); chip.el.type = 'button'; chip.el.className = 'cs-chip'; chip.el.setAttribute('aria-haspopup', 'dialog');
                chip.el.addEventListener('click', chipOpen);
                var seat = bar.closest('.kit-lab') && document.querySelector('.kit-head-seat');
                if (seat) seat.appendChild(chip.el); else bar.insertAdjacentElement('beforebegin', chip.el);
            }
            if (!chip.el) return;
            chip.el.hidden = !on;
            if (!on) return;
            var warn = /⚠/.test(els.cmsg.textContent), who = me.jo + '조 ' + me.num + '번';
            chip.el.classList.toggle('warn', warn);
            chip.el.innerHTML = (warn ? '⚠' : '🏫') + ' <span class="cs-chip-ban">' + esc(i.ban) + '반 ·</span> <b>' + esc(who) + '</b>';
            chip.el.setAttribute('aria-label', '수업 참여: ' + i.ban + '반 ' + who + (warn ? ' — 확인할 것 있음' : '') + ' (누르면 자세히)');
        }
        function chipOpen() {
            if (chip.pop) return;
            if (gateSt.toast) gateSt.toast.hidden = true;   // '참여함' 알림은 팝업에 같은 내용이 있으니 바로 내림 (폰에서 팝업 글 · 단추를 가리지 않게)
            chip.home = document.createComment('cs-bar'); bar.parentNode.insertBefore(chip.home, bar);
            var box = document.createElement('div'); box.className = 'cs-bar-pop'; box.appendChild(bar);
            chip.pop = window.LabKit.popup({ title: '🏫 수업 참여', body: box, actions: [{ label: '닫기', value: null }] });
            chip.pop.then(chipHome);
        }
        // 띠를 제자리로 (팝업이 닫히는 순간 · 고르는 화면을 띄우기 전)
        function chipHome() { if (chip.home) { chip.home.replaceWith(bar); chip.home = null; } chip.pop = null; }
        function chipClose() { var p = chip.pop; if (!p) return; chipHome(); p.close(null); }
        function barMsg(html) { els.cmsg.innerHTML = html; chipDraw(); }
        function renderBar() { barFill(); chipDraw(); }
        function barFill() {
            chooseOnly();
            if (cardEl) renderCard();
            if (!bar) return;
            var i = cls.info, me = cls.me;
            if (!i) return;
            var e = CC.expInfo(i.exp), wrong = i.exp !== exp;
            els.cinfo.innerHTML = '<b>🏫 ' + esc(i.ban) + '반 수업</b> <span class="cs-note">수업 코드 ' + esc(i.classCode) + (e ? ' · ' + esc(e.name) : '') + '</span>';
            if (wrong) {
                var url = e ? new URL('../' + e.page, location.href) : null;
                if (url) { url.searchParams.set('c', CLASS); if (SERVER.id && SERVER.from === 'link') url.searchParams.set('s', SERVER.id); }
                els.cpick.hidden = true; els.cjoined.hidden = true;
                els.cmsg.innerHTML = '⚠ 이 수업은 <b>' + esc(e ? e.name : i.exp) + '</b> 수업임.' + (url ? ' <a href="' + esc(url.href) + '">그 실험 페이지로 가기 →</a>' : '');
                return;
            }
            if (i.mode === 'team') {   // 팀 이름으로 입장 (조·번호 고르기 없음)
                els.cpick.hidden = true; els.cjoined.hidden = !me; els.cteam.hidden = !!me || opts.teamPicker === false;
                if (els.cchange) els.cchange.hidden = true;
                if (els.cphone) els.cphone.hidden = true;
                if (me) els.cme.innerHTML = '팀: <b>' + esc(me.team || (me.jo + '팀')) + '</b> <span class="cs-note">· 결과는 선생님 화면에 모임</span>';
                return;
            }
            els.cteam.hidden = true;
            els.cpick.hidden = !!me; els.cjoined.hidden = !me;
            if (me) {
                var g = CC.groupFor(i, me.jo);
                els.cme.innerHTML = '나: <b>' + esc(me.jo) + '조 ' + esc(me.num) + '번</b>' + (PHONE ? ' 📱' : '') + ' <span class="cs-note">· 조 코드 ' + esc(g ? g.code : '') + ' ' + esc(word('barNote')) + '</span>';
                if (els.cphone) els.cphone.hidden = !opts.phone || !!PHONE;
                if (els.cchange) els.cchange.hidden = !!PHONE;
                return;
            }
            els.cjo.innerHTML = '<option value="">조 고르기</option>' + i.groups.map(function (g) { return '<option value="' + g.jo + '">' + g.jo + '조 (' + g.size + '명)</option>'; }).join('');
            fillNums();
        }
        function fillNums() {
            var g = cls.info && CC.groupFor(cls.info, els.cjo.value);
            els.cnum.innerHTML = g ? Array.from({ length: g.size }, function (_, k) { return '<option value="' + (k + 1) + '">' + (k + 1) + '번</option>'; }).join('') : '<option value="">–</option>';
            els.cjoin.disabled = !g;
        }
        function applyMe() {
            var g = CC.groupFor(cls.info, cls.me.jo);
            if (!g) return;
            respCard(cls.info.lesson);   // 물음이 떠 있을 때 자리를 고른 기기도 바로 답 칸이 뜨게 (예전에는 다음 확인까지 최대 20초)
            if (!PHONE) st.auto = true;
            // 태블릿: 수업으로 들어오면 조 코드는 저절로 — 조 공유 칸은 접어 측정 칸을 첫 화면에 (2026-12-09 플랑크 가상 수업)
            if (els.share && window.LabUI && LabUI.device && (LabUI.device() || {}).kind === 'tablet') els.share.open = false;
            if (st.group !== g.code) setGroup(g.code, true);
            else { saveSt(); if (typeof opts.onGroup === 'function') opts.onGroup(g.code); render(); if (mount) pull(true); }
            beat(true);
            clearInterval(cls.timer);
            // 폰은 측정·보내기 때만 신호 (노트북의 신호와 번갈아 덮어쓰지 않게). 무료 한도를 아끼려고 3분마다 (5분 넘게 없으면 '쉬는 중')
            // opts.beatEvery: 신호 간격(ms, 30초 이상). 행사형(필름통 로켓)은 1분 — 교사 화면 🔌 끊김을 빨리 알게
            if (!PHONE) cls.timer = setInterval(function () { if (!document.hidden) beat(true); }, Math.max(30000, Number(opts.beatEvery) || 180000));
            // 폰 화면을 껐다 켜거나 다른 앱에서 돌아오면 바로 한 번 (잠든 동안 3분 신호를 놓쳐 '쉬는 중'으로 보이지 않게)
            if (!cls.visHook) { cls.visHook = true; document.addEventListener('visibilitychange', function () { if (!document.hidden && cls.me) beat(false); }); }
        }
        function tellClass() { doneMark(); if (typeof opts.onClass === 'function') { try { opts.onClass(cls.info, cls.me); } catch (e) { /* 실험 쪽 오류 */ } } }
        // 🏁 수업 마치기(수업 문서 done) — 모든 실험 학생 화면 맨 위에 같은 띠 (2026-12-09 전체 기능 가상 수업: 보고서 실험·비타민 로켓·연수에 끝 표시가 없고 👀 띠가 남음)
        // 행사형(필름통 로켓)은 결과 카드에 제 띠가 있어 opts.doneBand: false
        function doneMark() {
            chooseOnly();   // 수업을 찾지 못했거나 끝났으면 고르는 화면을 걷음
            var on = !!(CLASS && !PRESENT && cls.info && cls.info.done && opts.doneBand !== false);
            try { document.documentElement.classList.toggle('cs-done', !!(CLASS && !PRESENT && cls.info && cls.info.done)); } catch (e) { /* 무시 */ }
            var el = document.getElementById('cs-done-band');
            if (!on) { if (el) el.hidden = true; return; }
            if (!el) {
                el = document.createElement('p'); el.id = 'cs-done-band'; el.className = 'cs-done-band'; el.setAttribute('role', 'status');
                el.innerHTML = word('done');
                document.body.insertBefore(el, document.body.firstChild);
            }
            el.hidden = false;
            if (look.band) { look.band.hidden = true; try { document.documentElement.classList.remove('cs-look', 'cs-blank'); } catch (e) { /* 무시 */ } bandFit(); }
        }
        async function startClass() {
            if (PRESENT) return cls.info ? Object.assign({ ok: true }, cls.info) : { ok: false, error: '발표용 화면' };
            if (cls.starting) return cls.starting;
            cls.starting = (async function () {
                var r = await CC.joinInfo(srv().url, CLASS);
                if (!r.ok) {
                    els.cinfo.innerHTML = '<b>🏫 수업 참여</b>';
                    els.cmsg.innerHTML = '⚠ ' + esc(r.error) + '<br>수업 없이 측정은 그대로 할 수 있음' + (mount ? '. 조 공유에 조 코드를 직접 넣어도 됨.' : '.');
                    cls.failed = r; tellClass();
                    return r;
                }
                cls.failed = null;
                startedClass(r);
                return r;
            })();
            try { return await cls.starting; } finally { cls.starting = null; }
        }
        function startedClass(r) {
            cls.info = r;
            cls.me = r.exp === exp ? loadMe() : null;
            // 폰 주소에 조·번호가 있으면 그대로 (묻지 않음)
            if (PHONE && PHONE.jo && PHONE.num && r.exp === exp && CC.groupFor(r, PHONE.jo) && CC.groupFor(r, PHONE.jo).code === PHONE.group) { cls.me = { c: CLASS, jo: PHONE.jo, num: PHONE.num }; saveMe(); }
            if (cls.me && !CC.groupFor(r, cls.me.jo)) cls.me = null;
            if (r.mode === 'team' && cls.me && Number(cls.me.num) !== 1) cls.me = null;
            renderBar();
            if (cls.me) applyMe();
            tellClass();
            startGate();
        }

        // ----- 선생님이 여는 단계 (교사 화면 '▶ 다음 단계 열기') -----
        // 7단계 실험: nav.steps / nav.tabs 의 열리지 않은 단계 단추를 🔒 로 잠그고, 열린 단계가 늘면 그 단계로 저절로 옮김
        // 다른 모양의 페이지(필름통 로켓)는 opts.onStage(열린 단계 목록 또는 null(모두), { moved, info }) 로 스스로 처리 (gateDom: false)
        // 잠그지 않는 경우: 📱 폰 측정 화면, 수업 없이 연 화면, 예전 수업(stage 없음), 한 화면 실험
        // 수업의 진행 방법(flow: 'hd' 가설연역 / 없음 7단계)에 따라 단계 목록이 달라짐 → 그때그때 계산
        function flowNow() { return cls.info && cls.info.exp === exp ? cls.info.flow : ''; }
        function gate() { return CC.gateSteps ? CC.gateSteps(exp, flowNow()) : null; }
        var GATE = gate();
        // 학생 화면의 단계 부품(LabUI.initSteps({ flows: true }))을 수업 방법으로 고정 (수업 없이 연 화면은 학생이 고름)
        function applyFlow() {
            if (!cls.info || cls.info.exp !== exp || !window.LabUI || !LabUI.setFlow || !(CC.canFlow && CC.canFlow(exp))) return;   // 선생님이 만든 실험은 만들 때 고른 방법 그대로
            LabUI.setFlow(cls.info.flow === 'hd' ? 'hd' : 'report', { lock: true });
            GATE = gate();
        }
        var gateSt = { on: false, prev: undefined, bypass: false, toast: null, timer: null, off: null };
        function openSteps() {
            if (!GATE || PHONE || !cls.info || cls.info.exp !== exp) return null;
            var si = CC.stageInfo(exp, cls.info.stage, flowNow());
            return si && !si.all ? si.keys : null;
        }
        function stepButtons() { return Array.prototype.slice.call(document.querySelectorAll('nav.steps button[data-step], nav.tabs button[data-tab]')); }
        function stepKey(el) {
            var k = el.getAttribute('data-step') || el.getAttribute('data-tab') || el.getAttribute('data-go') || '';
            // 가설연역이면 패널 안 단추의 7단계 키(data-go="data")를 그 단계 키(perform)로
            var sp = window.LabUI && LabUI.steps && LabUI.steps();
            return sp && sp.stepOf && sp.stepOf(k) || k;
        }
        function isLocked(key) { var o = openSteps(); return !!(o && GATE.indexOf(key) >= 0 && o.indexOf(key) < 0); }
        function currentStep() { var b = stepButtons().filter(function (x) { return x.getAttribute('aria-selected') === 'true'; })[0]; return b ? stepKey(b) : ''; }
        function goStep(key) {
            var b = stepButtons().filter(function (x) { return stepKey(x) === key; })[0];
            if (!b) return;
            gateSt.bypass = true; try { b.click(); } finally { gateSt.bypass = false; }
        }
        function gateToast(text, ms) {
            if (!gateSt.toast) { gateSt.toast = document.createElement('div'); gateSt.toast.className = 'cs-toast'; gateSt.toast.setAttribute('role', 'status'); document.body.appendChild(gateSt.toast); }
            gateSt.toast.textContent = text; gateSt.toast.hidden = false;
            clearTimeout(gateSt.timer); gateSt.timer = setTimeout(function () { gateSt.toast.hidden = true; }, ms || 2500);
        }
        /* 이 기기가 이 수업에서 마지막으로 맞춘 '열린 단계 수'를 기억 → 화면을 열 때 수업보다 뒤처져 있으면 따라잡음 (2026-12-23 '새로 고치거나 늦게 들어오면 1단계')
           - 기억한 수와 같음(새로 고침): 그대로 — 단계 부품이 저장해 둔 '하던 단계'에 섬. 앞 단계를 다시 보던 학생도 제자리
           - 지금이 더 큼(꺼 둔 사이 선생님이 단계를 엶): 켜 있던 화면과 같게, 새로 열린 첫 단계로
           - 기억이 없음(늦게 들어온 기기): 수업의 지금 단계로. '모두 열림'은 지금이 어느 단계인지 알 수 없으므로 선생님이 띄운 설명 장의 단계로, 그것도 없으면 그대로
           주소에 #step-5 처럼 단계를 적어 연 화면은 그 단계 그대로 */
        var SEEN_KEY = KEY + ':stage';
        function seenOn() { return !!(CLASS && LS && !PHONE && !PRESENT && GATE && opts.gateDom !== false && cls.info && cls.info.exp === exp && cls.info.stage != null); }
        function seenSave() {
            if (!seenOn()) return;
            try { LS.setItem(SEEN_KEY, JSON.stringify({ c: CLASS, n: CC.stageInfo(exp, cls.info.stage, flowNow()).n })); } catch (e) { /* 저장 불가: 무시 */ }
        }
        /* 새로 열린 단계 가운데 갈 곳: 선생님이 지금 띄운 설명 장의 단계 → (하나씩 여는 수업) 가장 뒤에 연 단계 → ('모두 열림'이면) 새로 열린 첫 단계.
           꺼 두거나 놓친 사이 단계가 둘 넘게 열렸을 때 앞 단계에 남지 않게 (2026-12-25 수업 조사) */
        function openedTo(si, wasN, L) {
            if (L && L.on && si.keys.indexOf(L.stage) >= wasN && si.keys.indexOf(L.stage) < si.n) return L.stage;
            return si.all ? si.keys[wasN] : si.cur;
        }
        function catchUp() {
            if (!seenOn() || cls.info.done || /^#step-\d$/.test(location.hash)) return null;
            var was = null; try { was = JSON.parse(LS.getItem(SEEN_KEY) || 'null'); } catch (e) { was = null; }
            var si = CC.stageInfo(exp, cls.info.stage, flowNow());
            if (was && was.c === CLASS && was.n > 0) return si.n > was.n ? { to: openedTo(si, was.n, cls.info.lesson), from: si.keys[was.n - 1] } : null;
            var L = cls.info.lesson, to = !si.all ? si.cur : L && si.keys.indexOf(L.stage) >= 0 ? L.stage : '';
            return to && to !== currentStep() ? { to: to, from: currentStep(), quiet: true } : null;
        }
        function applyGate(moved) {
            var open = openSteps();
            if (typeof opts.onStage === 'function') { try { opts.onStage(open, { moved: moved, info: cls.info }); } catch (e) { /* 실험 쪽 오류 */ } }
            if (opts.gateDom === false) return;
            stepButtons().forEach(function (b) {
                var lock = isLocked(stepKey(b));
                b.classList.toggle('cs-locked', lock);
                if (lock) { b.setAttribute('aria-disabled', 'true'); b.title = word('lockTitle'); } else { b.removeAttribute('aria-disabled'); if (b.title === word('lockTitle')) b.removeAttribute('title'); }
            });
            var cur = currentStep();
            if (moved && moved.to) { goStep(moved.to); if (!moved.quiet) gateToast(word('opened')); }
            else if (cur && isLocked(cur) && open) goStep(open[open.length - 1]);   // 잠긴 단계에 있으면(주소 #step-5 등) 열린 마지막 단계로
            seenSave();
            hideAnswers();   // 발표 보기 시작 전: 뒤 단계를 열면 앞 단계 답이 보임
            followGo();
            placeGo();   // 기다리던 설명 장의 자리가 이제 열린 단계면
        }
        // 잠긴 단계로 가는 누름·화살표를 막음 (페이지의 단추 처리보다 먼저)
        document.addEventListener('click', function (e) {
            if (gateSt.bypass || !GATE) return;
            var t = e.target.closest && e.target.closest('nav.steps button[data-step], nav.tabs button[data-tab], [data-go]');
            if (!t || !isLocked(stepKey(t))) return;
            e.preventDefault(); e.stopImmediatePropagation();
            gateToast(word('locked'));
        }, true);
        document.addEventListener('keydown', function (e) {
            if (!GATE || (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft')) return;
            if (!e.target.closest || !e.target.closest('nav.steps, nav.tabs')) return;
            var keys = stepButtons().map(stepKey), i = keys.indexOf(currentStep()), j = i + (e.key === 'ArrowRight' ? 1 : -1);
            if (j >= 0 && j < keys.length && isLocked(keys[j])) { e.preventDefault(); e.stopImmediatePropagation(); gateToast(word('locked')); }
        }, true);
        // ----- 👀 선생님 설명 화면 (교사 🎬 발표 보기의 설명 장, 2026-11-21 선생님 "👀 앞을 봐요 + 답 가리기") -----
        // 수업 문서 lesson.on 이면 위에 '👀 앞 화면을 봐요' 띠 + <html class="cs-look">. 앞 화면을 보는 장이면 화면을 비움(cs-blank, 아래 bandDraw).
        // 이 수업이 설명 화면을 한 번이라도 썼으면(lesson 칸이 있으면) 학생 화면의 [data-lesson-answer="key"] 는 key 가 lessonOpen 에 들어올 때까지 가림.
        // 🎬 발표 보기를 아직 시작하지 않은 수업도 가림 (2026-12-28 선생님 '가림' — 먼저 들어온 학생이 답을 미리 봄): 그 답이 있는 단계보다 뒤 단계를 열면(설명 없이 진행하는 수업) 저절로 보임.
        // '모두 열림' 수업 · 마친 수업 · 수업 없이 연 화면 · 발표용(iframe) 은 그대로 다 보임
        var look = { used: false, on: false, open: [], band: null, obs: null, raf: 0, key: '', reveal: false, stage: '' };
        // 발표 보기 시작 전에 가릴지: 열린 단계 수(n). 0 이면 가리지 않음
        function preLesson() {
            if (look.used || PRESENT || !CLASS || !GATE || !cls.info || cls.info.exp !== exp || cls.info.done) return 0;
            var si = CC.stageInfo(exp, cls.info.stage, flowNow());
            return si && !si.all ? si.n : 0;
        }
        function answerHidden(el, pre) {
            if (look.used) return look.open.indexOf(el.getAttribute('data-lesson-answer')) < 0;
            // 단계 칸이 없는 화면(행사형)의 답은 첫 단계 것으로 봄
            return pre > 0 && Math.max(0, GATE.indexOf(placeStep(el))) >= pre - 1;
        }
        function hideAnswers() {
            look.raf = 0;
            var pre = preLesson();
            // 화면을 새로 그려도(행사형은 화면마다 다시 그림) 답 가리기가 이어지게
            if ((look.used || pre) && !look.obs && window.MutationObserver) {
                look.obs = new MutationObserver(function () { if (!look.raf) look.raf = (window.requestAnimationFrame || setTimeout)(hideAnswers); });
                look.obs.observe(document.body, { childList: true, subtree: true });
            }
            Array.prototype.forEach.call(document.querySelectorAll('[data-lesson-answer]'), function (el) {
                var hide = answerHidden(el, pre);
                if (el.classList.contains('cs-ans-hide') !== hide) el.classList.toggle('cs-ans-hide', hide);
                if (hide) el.setAttribute('aria-label', word('ansHide')); else if (el.getAttribute('aria-label') === word('ansHide')) el.removeAttribute('aria-label');
            });
        }
        // 띠 높이만큼 단계 탭·두 칸 오른쪽(그래프)을 아래로 붙임 (css/lab-base.css --cs-band-h, 띠가 결과 줄을 가리지 않게)
        // 2026-12-09 전자기 유도 가상 수업 '✍️ 띠가 안내 한 줄을 가림': 띠·단계 탭 높이를 늘 다시 재고(화면 돌림·글자 줄바꿈),
        // 탭·경고로 넘어갈 때 그 높이만큼 띄워 멈추고(scroll-padding, --cs-cover-h), ✍️ 내 화면에서 하는 장은 내려 읽는 동안 띠를 얇게
        function bandFit() {
            if (!look.band) return;
            var root = document.documentElement, nav = document.querySelector('nav.steps');
            var bh = look.on && !look.band.hidden && !root.classList.contains('cs-blank') ? look.band.offsetHeight : 0, nh = nav && nav.offsetParent !== null ? nav.offsetHeight : 0;
            // 띠 밑에 붙은 답 칸(cs-at)도 위를 가리는 높이에 넣음
            try { root.style.setProperty('--cs-band-top', bh + 'px'); } catch (e) { /* 무시 */ }
            if (rsp.el && !rsp.el.hidden && root.classList.contains('cs-at') && !root.classList.contains('cs-blank') && getComputedStyle(rsp.el).position === 'sticky') bh += rsp.el.offsetHeight;
            try { root.style.setProperty('--cs-band-h', bh + 'px'); root.style.setProperty('--cs-cover-h', (bh + nh) + 'px'); } catch (e) { /* 무시 */ }
            if (!look.fitOn) {
                look.fitOn = true;
                if (window.ResizeObserver) { var ro = new ResizeObserver(function () { bandFit(); }); ro.observe(look.band); if (nav) ro.observe(nav); look.ro = ro; }
                else window.addEventListener('resize', bandFit);
                window.addEventListener('scroll', bandSlim, { passive: true });
            }
            bandSlim();
        }
        function bandSlim() {
            if (!look.band) return;
            var y = window.scrollY || 0, slim = look.band.classList.contains('slim');
            // 띠가 얇아지면 글이 조금 올라오므로 켜고 끄는 높이를 다르게(깜빡임 없이)
            var want = look.on && look.mode === 'phone' && (slim ? y > 40 : y > 140);
            if (want !== slim) look.band.classList.toggle('slim', want);
        }
        // 👀 앞 화면을 보는 장에서는 학생 화면을 비움 — '앞 화면을 봐요' 한마디만 (2026-12-23 선생님 '앞을 보라고 할때는 화면에 아무것도 표시 안되게')
        //  띠가 화면 전체를 덮고 나머지는 보이지도 눌리지도 않게(css html.cs-blank). 페이지는 그대로 있어 쓰던 글·측정값·보던 자리는 남음.
        //  조·번호를 아직 안 고른 화면은 고를 수 있어야 하므로 예전처럼 띠만. 대기 화면을 스스로 그리는 행사형(필름통 로켓)은 opts.lookBlank: false
        function bandDraw() {
            if (!look.band) return;
            var blank = look.on && look.mode === 'look' && !look.band.hidden && opts.lookBlank !== false && !!(cls.me || PRESENT);
            var was = look.blank, y = look.y;
            if (blank && !was) look.y = window.scrollY || 0;
            look.blank = blank;
            try { document.documentElement.classList.toggle('cs-blank', blank); } catch (e) { /* 무시 */ }
            // 장의 mode: 'phone' = 물음을 내 화면(폰·노트북)에서 하는 장 → '✍️ 내 화면에서 해요'(기기 상관없이 같은 문구), 그 밖 = '👀 앞 화면을 봐요'
            var h = word(look.mode === 'phone' ? 'bandPhone' : blank ? 'bandBlank' : 'bandLook');
            if (look.html !== h) { look.html = h; look.band.innerHTML = h; }
            look.band.classList.toggle('phone', look.mode === 'phone');
            bandFit();
            if (was && !blank) { try { window.scrollTo(0, y); } catch (e) { /* 무시 */ } }   // 띠가 자리를 비웠다 돌아오며 밀린 만큼 되돌림 (보던 자리 그대로)
        }
        function applyLesson(d, pushed) {
            if ((PRESENT && !pushed) || !CLASS || !d) return;
            var before = JSON.stringify([look.used, look.open, look.on, look.mode, look.key, look.reveal, look.stage]);
            look.used = !!d.lesson; look.on = !!(d.lesson && d.lesson.on) && !(cls.info && cls.info.done); look.mode = d.lesson && d.lesson.mode === 'phone' ? 'phone' : 'look';
            // 지금 띄운 장 (2026-11-23 행사형 '폰은 응답만': 실험 페이지가 그 장의 답 칸·측정만 보이게)
            look.key = d.lesson && look.on ? String(d.lesson.key || '') : ''; look.reveal = !!(d.lesson && look.on && d.lesson.reveal); look.stage = d.lesson && look.on ? String(d.lesson.stage || '') : '';
            look.open = Array.isArray(d.lessonOpen) ? d.lessonOpen.map(String) : [];
            if (cls.info) { cls.info.lesson = d.lesson || null; cls.info.lessonOpen = look.open; }
            try { document.documentElement.classList.toggle('cs-look', look.on); } catch (e) { /* 무시 */ }
            if (look.on && !look.band) {
                look.band = document.createElement('div'); look.band.className = 'cs-look-band'; look.band.setAttribute('role', 'status'); look.band.setAttribute('aria-live', 'polite');
                document.body.insertBefore(look.band, document.body.firstChild);
            }
            if (look.band) {
                look.band.hidden = !look.on;
                bandDraw();
            }
            hideAnswers();
            respCard(d.lesson);
            if (look.stage !== look.told) { look.told = look.stage; if (look.stage) stageTell(); }
            followSet();
            placeSet(); bandFit();
            // 실험 페이지가 스스로 가리는 것(행사형 점수 퀴즈의 ⭕·점수)은 opts.onLesson 으로 알림
            if (before !== JSON.stringify([look.used, look.open, look.on, look.mode, look.key, look.reveal, look.stage]) && typeof opts.onLesson === 'function') { try { opts.onLesson({ used: look.used, on: look.on, mode: look.mode, open: look.open.slice(), key: look.key, reveal: look.reveal, stage: look.stage }); } catch (e) { /* 실험 쪽 오류 */ } }
        }
        /* 설명 장이 말하는 자리로 (2026-12-24 실제 화면 점검 '작은 탭이 달라요 · 말하는 그래프가 화면 아래에 있어요'):
           ✍️ 내 화면에서 하는 장(mode 'phone')의 key 와 짝인 자리 [data-lesson-at~="key"] 가 페이지에 있으면, 장이 바뀔 때 한 번만
           그 단계로 가서 → 그 자리가 든 작은 탭(고르기 단추면 그것)을 열고 → 띠 · 단계 탭 · 답 칸 바로 아래에 보이게 내림. 그 뒤로는 학생이 자유롭게 움직임.
           · 아직 잠긴 단계면 기다렸다가 단계가 열릴 때(applyGate) · 글을 쓰는 중이면 손을 멈춘 뒤에 · 📱 폰 측정 화면은 하지 않음 · 짝인 자리가 없는 장은 예전 그대로
           · 답 칸이 함께 뜨는 장이면 <html class="cs-at"> → 답 칸을 띠 밑에 붙여 그래프와 함께 보이게 (css) */
        var place = { key: '', done: true, typed: 0, timer: null };
        document.addEventListener('input', function (e) { if (e.isTrusted) place.typed = Date.now(); }, true);
        function placeEls(key) { return key && /^[a-z0-9-]+$/.test(key) ? Array.prototype.slice.call(document.querySelectorAll('[data-lesson-at~="' + key + '"]')) : []; }
        function placeStep(el) { var p = el.closest('.step-panel[data-step]'); return p ? stepKey(p) : ''; }
        function placeSet() {
            var key = look.on && look.mode === 'phone' && !PHONE && opts.gateDom !== false && (cls.me || PRESENT) ? look.key : '';
            if (key && !placeEls(key).length) key = '';
            try { document.documentElement.classList.toggle('cs-at', !!key); } catch (e) { /* 무시 */ }
            if (key === place.key) return;
            place.key = key; place.done = !key;
            if (key) placeLater(0);
        }
        // 선생님이 띄운 장의 단계가 바뀜 → 칸이 스스로 맞춤 (결론 단계면 보고서의 결론 탭, js/report-ai.js). 새로 고친 · 늦게 들어온 화면도 계속 따라온 화면과 같게
        function stageTell() {
            var go = function () { try { document.dispatchEvent(new CustomEvent('lesson-place', { detail: { key: 'stage-' + look.stage } })); } catch (e) { /* 무시 */ } };
            if (document.readyState === 'complete') go(); else window.addEventListener('load', function () { setTimeout(go, 0); }, { once: true });
        }
        /* 선생님이 설명 장을 다른 단계로 넘기면 학생 화면도 그 단계로 (2026-12-28 선생님 '따라감' — 앞 단계로 되돌아가도, 2026-12-11 '늘 같은 흐름').
           단계가 바뀔 때 한 번만 → 그 뒤로는 학생이 자유롭게 움직임. 화면을 처음 연 때는 catchUp 이 맡음. 잠긴 단계면 열릴 때(applyGate) · 글을 쓰는 중이면 손을 멈춘 뒤에 */
        var follow = { stage: null, go: '', timer: null };
        function followSet() {
            if (!look.stage || PRESENT || PHONE || opts.gateDom === false || !GATE || !cls.me) return;   // 발표용은 교사 화면이 직접 옮김
            if (follow.stage === look.stage) return;
            var first = follow.stage === null;
            follow.stage = look.stage;
            if (first) return;
            follow.go = look.stage; followGo();
        }
        function followGo() {
            clearTimeout(follow.timer);
            if (!follow.go || GATE.indexOf(follow.go) < 0 || isLocked(follow.go)) return;
            var wait = place.typed + 3000 - Date.now();
            if (wait > 0) { follow.timer = setTimeout(followGo, wait); return; }
            var to = follow.go; follow.go = '';
            if (currentStep() !== to) goStep(to);
        }
        function placeLater(ms) { clearTimeout(place.timer); place.timer = setTimeout(placeGo, ms); }
        function placeGo() {
            if (place.done || !place.key) return;
            // 새로 고친 화면: 작은 탭은 문서를 다 읽은 뒤에 만들어지므로(js/lab-ui.js autoSubtabs) 그때까지 기다림
            if (document.readyState === 'loading') { document.addEventListener('DOMContentLoaded', function () { placeLater(0); }, { once: true }); return; }
            var els = placeEls(place.key), step = els.length ? placeStep(els[0]) : '';
            if (!els.length || (step && isLocked(step))) return;   // 단계가 열리면 applyGate 가 다시 부름
            var wait = PRESENT ? 0 : place.typed + 3000 - Date.now();
            if (wait > 0) { placeLater(wait); return; }
            if (step && currentStep() !== step) { goStep(step); if (currentStep() !== step) { place.done = true; return; } }
            els.forEach(function (el) {
                for (var box = el.closest('.tab-panel[data-tab]'); box; box = box.parentElement && box.parentElement.closest('.tab-panel[data-tab]')) {
                    var tab = Array.prototype.filter.call(box.parentElement.querySelectorAll('nav button[data-tab]'), function (b) { return b.dataset.tab === box.dataset.tab; })[0];
                    if (tab && tab.getAttribute('aria-selected') !== 'true') tab.click();
                }
                if (el.matches('input[type="radio"]') && !el.checked) el.click();
            });
            place.done = true;
            try { document.dispatchEvent(new CustomEvent('lesson-place', { detail: { key: place.key } })); } catch (e) { /* 무시 */ }   // 칸이 스스로 더 맞출 것(보고서의 결론 탭 — js/report-ai.js)
            placeScroll(els);
        }
        // 그 자리의 윗부분(300 ~ 400px)이 이미 보이면 그대로, 아니면 붙어 있는 것들 바로 아래로
        function placeScroll(els) {
            bandFit();
            var el = els.filter(function (x) { return x.getClientRects().length; }).pop(); if (!el) return;
            // 붙어 있는 것들의 높이 (발표용은 화면을 키우고 줄이므로(zoom) 변수 대신 실제로 잼)
            var stuck = function (x) { return x && x.getClientRects().length ? x.getBoundingClientRect().height : 0; }, resp = rsp.el && !rsp.el.hidden ? rsp.el : null;
            if (resp && getComputedStyle(resp).position !== 'sticky') return;   // 작은 화면: 답 칸이 흘러가므로 답 칸을 보이는 채로 둠(작은 탭만 맞춤)
            var cover = stuck(look.band) + stuck(resp) + stuck(document.querySelector('nav.steps')), top = el.getBoundingClientRect().top, h = el.getBoundingClientRect().height;
            // 작은 탭 바로 아래면 탭 줄부터 보이게 (어느 탭인지 알 수 있게)
            var panel = el.closest('.tab-panel[data-tab]'), tabs = panel && panel.parentElement.querySelector(':scope > nav'), tt = tabs && tabs.getClientRects().length ? tabs.getBoundingClientRect().top : NaN;
            if (top - tt < 140) { h += top - tt; top = tt; }
            // 화면 아래 붙어 있는 이전 · 다음 줄만큼 빼고, 칸이 다 들어가는 크기면 끝까지 보이게 (QR 아래가 가려지지 않게)
            var foot = Array.prototype.reduce.call(document.querySelectorAll('.step-next'), function (a, x) { var r = x.getBoundingClientRect(), cs = getComputedStyle(x); return r.height && /sticky|fixed/.test(cs.position) ? Math.max(a, r.height) : a; }, 0);
            var room = window.innerHeight - cover - 8 - foot, need = h <= room ? h : 400;
            if (top >= cover && top + Math.max(300, Math.min(h, need)) <= window.innerHeight - foot) return;   // 제목만 짝인 자리는 그 아래 그래프까지 300px
            window.scrollBy(0, top - cover - 8);
        }
        /* 📱 선생님이 만든 응답 물음 (③ 2026-11-23): 교사가 띄운 물음(수업 문서 lesson.q)의 답 칸 — 고르기(2~6개) 또는 짧은 글(100자).
           기기마다 답 하나(labClasses/{수업}/answers/{key~조-번호[-p]}), 다시 고르면 고쳐 씀. 자리를 안 고른 화면은 띄우지 않음. 물음·답 글은 esc
           · 발표용(교사 발표 보기 옆 화면): 학생과 같은 답 칸을 보이되 누를 수 없고 저장소도 부르지 않음 (2026-12-23 선생님 '여전히 안맞아' — 칠판은 물음인데 옆 화면은 답 칸 없이 본문만 보였음)
           · 풀이를 연 물음은 잠금: 답을 더 고르거나 고칠 수 없음 (2026-12-28 선생님 '잠금'). 선생님이 장을 되돌려도 한 번 연 풀이는 잠긴 채
           · opts.respOnly: 답 칸이 뜬 동안 <html class="cs-resp-only"> → 그 페이지가 물음과 상관없는 본문을 숨김 (교사 연수) */
        var rsp = { el: null, key: '', mine: null, busy: false, msg: '', lock: false };
        function respCard(L) {
            var q = L && L.on && !(cls.info && cls.info.done) && L.q && /^my-/.test(String(L.key || '')) ? L.q : null;
            var show = !!q && (PRESENT || !!cls.me);
            if (opts.respOnly) document.documentElement.classList.toggle('cs-resp-only', show);
            if (!show) { if (rsp.el) rsp.el.hidden = true; rsp.key = ''; return; }
            if (!rsp.el) {
                rsp.el = document.createElement('section'); rsp.el.className = 'cs-card cs-resp'; rsp.el.setAttribute('aria-live', 'polite');
                if (look.band && look.band.parentNode) look.band.parentNode.insertBefore(rsp.el, look.band.nextSibling); else document.body.insertBefore(rsp.el, document.body.firstChild);
                if (look.ro) look.ro.observe(rsp.el);
                rsp.el.addEventListener('click', function (e) {
                    var b = e.target.closest('button'); if (!b || rsp.busy) return;
                    if (b.hasAttribute('data-ch')) respSend({ choice: Number(b.getAttribute('data-ch')) });
                    else if (b.hasAttribute('data-send')) { var t = rsp.el.querySelector('textarea'); respSend({ text: t ? t.value : '' }); }
                });
            }
            var first = rsp.key !== L.key || rsp.qsig !== JSON.stringify(q);
            if (first) {
                rsp.key = L.key; rsp.qsig = JSON.stringify(q); rsp.mine = null; rsp.msg = ''; rsp.busy = false;   // 앞 물음을 보내는 중에 넘어와도 새 답 칸은 바로 누를 수 있게
                if (!PRESENT) CC.answerMine(srv().url, { classCode: CLASS, jo: cls.me.jo, num: cls.me.num, phone: !!PHONE, key: L.key })
                    .then(function (r) { if (r && r.ok && r.answer && rsp.key === L.key) { rsp.mine = r.answer; respDraw(q); } });
                try { window.scrollTo(0, 0); } catch (e) { /* 무시 */ }
            }
            rsp.el.hidden = false;
            rsp.q = q;
            var lock = !!L.reveal || look.open.indexOf(String(L.key)) >= 0, relock = rsp.lock !== lock;
            rsp.lock = lock;
            if (relock) rsp.msg = '';
            // 같은 물음이면 다시 그리지 않음: 20초 확인·수업 문서 소식마다 새로 그리면 쓰던 한글이 깨지고 커서가 끝으로 감 (2026-12-22 연수 가상 수업)
            if (first || relock) respDraw(q, first);
        }
        function respDraw(q, fresh) {
            var off = rsp.busy || PRESENT || rsp.lock ? ' disabled' : '';
            var m = rsp.mine, h = '<h2 class="cs-resp-q">📱 ' + esc(q.text) + '</h2>';
            if (q.type === 'pick') {
                h += '<div class="cs-resp-choices">' + q.choices.map(function (c, i) {
                    var on = m && m.choice === i;
                    return '<button type="button" data-ch="' + i + '" aria-pressed="' + !!on + '"' + off + '><b>' + 'ABCDEF'[i] + '</b> ' + esc(c) + (on ? ' ✔' : '') + '</button>';
                }).join('') + '</div>';
            } else {
                var keep = rsp.el.querySelector('textarea');
                var val = keep && !fresh ? keep.value : (m && m.text) || '';
                h += '<label class="cs-resp-tl">' + esc(word('respLabel')) + '<textarea maxlength="100" rows="2"' + (PRESENT || rsp.lock ? ' disabled' : '') + '>' + esc(val) + '</textarea></label>' +
                    '<button type="button" class="cs-btn" data-send="1"' + off + '>' + (m ? '✏️ 고쳐 보내기' : '📤 보내기') + '</button>';
            }
            h += '<p class="cs-note" role="status">' + esc(rsp.msg || word(rsp.lock ? 'respLock' : m ? 'respSent' : q.type === 'text' ? 'respHintText' : 'respHint')) + '</p>';
            var focus = document.activeElement && rsp.el.contains(document.activeElement) && document.activeElement.tagName === 'TEXTAREA';
            rsp.el.innerHTML = h;
            if (focus) { var ta = rsp.el.querySelector('textarea'); if (ta) { ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); } }
        }
        function respSend(a) {
            if (!rsp.key || !cls.me || rsp.lock) return;
            if (a.text != null && !String(a.text).trim()) { rsp.msg = word('respEmpty'); respDraw(rsp.q); return; }
            var key = rsp.key;
            rsp.busy = true; rsp.msg = '⏳ 보내는 중…'; respDraw(rsp.q);
            CC.answerSave(srv().url, Object.assign({ classCode: CLASS, jo: cls.me.jo, num: cls.me.num, phone: !!PHONE, key: key }, a)).then(function (r) {
                rsp.busy = false;
                if (rsp.key !== key) return;
                if (r && r.ok) { rsp.mine = a.choice != null ? { choice: a.choice } : { text: String(a.text).trim().slice(0, 100) }; rsp.msg = ''; }
                else rsp.msg = '⚠ ' + ((r && r.error) || word('respFail'));
                respDraw(rsp.q);
            });
        }
        function stageChanged(stage, setup, doc) {
            if (!cls.info) return;
            // ✅ 수업 마치기(수업 문서 done)를 실시간으로 — 예전에는 새로고침해야 알았음 (로켓 가상 수업 G5, 세 번 재현). 👀 띠보다 먼저(끝나면 띠를 걷음)
            var doneNow = doc && typeof doc.done === 'boolean' && !!cls.info.done !== doc.done;
            if (doneNow) cls.info.done = doc.done;
            applyLesson(doc);
            if (doneNow) tellClass();
            if (!gateSt.gate) { cls.info.stage = stage; if (setup && JSON.stringify(setup) !== JSON.stringify(cls.info.setup || null)) { cls.info.setup = setup; tellClass(); } return; }
            if (setup && JSON.stringify(setup) !== JSON.stringify(cls.info.setup || null)) { cls.info.setup = setup; tellClass(); }
            var before = gateSt.prev;
            cls.info.stage = stage;
            if (stage === before) return;
            gateSt.prev = stage;
            var moved = null;
            if (before !== undefined && GATE) {
                var a = CC.stageInfo(exp, before, flowNow()), b = CC.stageInfo(exp, stage, flowNow());
                if (a && b && b.n > a.n) moved = { to: openedTo(b, a.n, doc && doc.lesson || cls.info.lesson), from: a.cur };
            }
            applyGate(moved);
        }
        function startGate() {
            applyFlow();
            if (gateSt.on || !cls.info || cls.info.exp !== exp) return;
            // 단계 잠금은 📱 폰 측정 화면에서는 안 함 — 설명 화면(👀 띠·답 가리기)은 폰에도 (발표용은 applyLesson 이 건너뜀)
            gateSt.gate = !PHONE && !!(GATE || typeof opts.onStage === 'function');
            if (!gateSt.gate && (PRESENT || !CLASS)) return;
            gateSt.on = true;
            if (gateSt.gate) { gateSt.prev = cls.info.stage; applyGate(catchUp()); }
            applyLesson(cls.info);
            var poll = function () {
                clearTimeout(gateSt.poll);
                gateSt.poll = setTimeout(function () {
                    if (document.hidden) return poll();
                    CC.classInfo(srv().url, CLASS).then(function (r) { if (r && r.ok) stageChanged(r.stage, r.setup, r); poll(); });
                }, (gateSt.off ? 120 : Math.max(3, Number(CFG.pollSeconds) || 5)) * 1000);
            };
            // Firestore 는 수업 문서를 실시간으로 (읽기 한 번). 못 들으면(가짜 서버 등) 몇 초마다 확인
            PCF.labStore().then(function (L) { return L.watchClassDoc ? L.watchClassDoc(srv().url, function (d) { stageChanged(d.stage, d.setup, d); }) : null; })
                .then(function (off) { gateSt.off = off || null; if (!off) poll(); }, function () { poll(); });
            // 📱 폰 화면이 꺼졌다 켜지면(잠금·다른 앱에 갔다 옴) 실시간 듣기가 소식 없이 멈춰 있을 수 있음 (2026-12-12 선생님 '폰에서 새로고침 안 하면 화면이 안 넘어가').
            //  다시 보이면 연결을 새로 잇고, 실시간 연결과 따로(REST) 지금 수업 문서를 읽어 맞춤 — 새로고침과 같은 결과.
            //  화면이 켜져 있어도 망에 따라 실시간 소식이 안 올 수 있어서, 보이는 동안 20초마다 한 번 더 확인 (같으면 아무것도 안 바뀜)
            if (PRESENT) return;   // 교사 발표 보기 옆 화면은 교사 화면이 장을 바로 알려 줌
            var wakeAt = 0;
            var recheck = function () {
                return PCF.labStore().then(function (L) { return L && L.classDocNow ? L.classDocNow(srv().url) : null; })
                    .then(function (d) { if (d) stageChanged(d.stage, d.setup, d); }, function () { /* 다음에 다시 */ });
            };
            var wake = function () {
                if (document.hidden) return;
                var now = Date.now(); if (now - wakeAt < 1500) return; wakeAt = now;
                recheck();
                PCF.labStore().then(function (L) { return L && L.liveRestart ? L.liveRestart() : false; }).catch(function () { return false; });
            };
            var backup = function () {
                clearTimeout(gateSt.backup);
                gateSt.backup = setTimeout(function () { if (gateSt.off && !document.hidden) recheck(); backup(); }, 20000);
            };
            backup();
            document.addEventListener('visibilitychange', function () { if (!document.hidden) wake(); });
            window.addEventListener('pageshow', function (e) { if (e.persisted) wake(); });
            window.addEventListener('online', wake);
            if ('onresume' in document) document.addEventListener('resume', wake);
        }
        // 팀 이름으로 입장: 빈 조 자리 하나를 이 이름으로 잡는다 (이 폰은 한 팀만. 이미 팀이 있으면 그 팀으로)
        async function joinTeam(name) {
            if (!CLASS) return { ok: false, error: '선생님 QR 로 들어온 화면이 아님.' };
            if (!cls.info) { var s0 = await startClass(); if (!s0.ok) return s0; }   // network 는 저장소가 진짜 연결 문제일 때만 붙임
            if (cls.info.mode !== 'team') return { ok: false, error: '이 수업은 팀 이름으로 들어가는 수업이 아님.' };
            var r = await CC.joinTeam(srv().url, { classCode: CLASS, name: name, device: st.device });
            if (!r.ok) return r;
            cls.me = { c: CLASS, jo: Number(r.jo), num: 1, team: String(r.name || '') };
            saveMe(); renderBar(); applyMe(); bandDraw(); tellClass();
            els.cmsg.textContent = r.again ? '이 폰은 이미 \u2018' + r.name + '\u2019 팀임. 그 팀으로 이어서 하기.' : '';
            return r;
        }
        if (CLASS && PRESENT) {
            // 나란히 보기 (2026-11-23): 교사 화면이 지금 띄운 장을 바로 알려 줌 → 학생과 같게 👀 띠·답 가리기 (행사형은 opts.onLesson 으로 폰이 보는 화면)
            window.addEventListener('lab-present-lesson', function (e) { if (!e.detail) return; look.pres = true; applyLesson(e.detail, true); });
            // 발표용: 수업 정보만 (joinInfo 는 수업 문서 읽기 — 교사 화면과 같은 사이트라 교사 로그인 그대로)
            CC.joinInfo(srv().url, CLASS).then(function (r) {
                if (!r || !r.ok) { cls.failed = r; tellClass(); return; }
                cls.info = r; cls.me = null; tellClass(); startGate();
            });
        } else if (CLASS) {
            bar = document.createElement('div');
            bar.className = 'cs-card cs-bar';
            bar.innerHTML = '<div id="cs-cinfo"><b>🏫 수업 참여</b> <span class="cs-note">불러오는 중…</span></div>' +
                '<p id="cs-cask" class="cs-ask" hidden></p>' +
                '<div class="cs-row" id="cs-cpick" hidden><label>조 <select id="cs-cjo" class="cs-in"></select></label><label>번호 <select id="cs-cnum" class="cs-in"></select></label>' +
                '<button type="button" id="cs-cjoin" class="cs-btn good">참여하기</button></div>' +
                '<div class="cs-row" id="cs-cteam" hidden><label>팀 이름 <input type="text" id="cs-tname" class="cs-in" maxlength="12" autocomplete="off" placeholder="예: 별빛 가족"></label>' +
                '<button type="button" id="cs-tjoin" class="cs-btn good">입장하기</button></div>' +
                '<div class="cs-row" id="cs-cjoined" hidden><span id="cs-cme"></span><button type="button" id="cs-cchange" class="cs-btn secondary">조·번호 바꾸기</button>' +
                (opts.phone && !PHONE ? '<button type="button" id="cs-cphone" class="cs-btn" hidden>📱 폰으로 측정하기</button>' : '') + '</div>' +
                '<div id="cs-cmsg" class="cs-note" role="status" aria-live="polite"></div>';
            var where = opts.barMount ? $q(opts.barMount) : null;
            if (where) where.appendChild(bar);
            else { var h1 = document.querySelector('h1'); if (h1) h1.insertAdjacentElement('afterend', bar); else document.body.insertBefore(bar, document.body.firstChild); }
            ['cinfo', 'cask', 'cpick', 'cjo', 'cnum', 'cjoin', 'cjoined', 'cme', 'cchange', 'cmsg', 'cphone', 'cteam', 'tname', 'tjoin'].forEach(function (k) { els[k] = document.getElementById('cs-' + k); });
            els.tjoin.addEventListener('click', async function () {
                els.tjoin.disabled = true;
                var r = await joinTeam(els.tname.value);
                els.tjoin.disabled = false;
                if (!r.ok) els.cmsg.innerHTML = '⚠ ' + esc(r.error);
            });
            if (els.cphone) els.cphone.addEventListener('click', function () { chipClose(); openPhone(); });
            els.cjo.addEventListener('change', fillNums);
            els.cjoin.addEventListener('click', function () {
                var jo = Number(els.cjo.value), num = Number(els.cnum.value);
                if (!jo || !num) return;
                cls.me = { c: CLASS, jo: jo, num: num };
                saveMe(); renderBar(); applyMe(); bandDraw();
                // 띠 안에 쓰면 진행 상황 답이 오자마자 지워지며 화면이 움직임 → 떠 있는 알림으로 5초 (2026-12-25)
                gateToast('✅ ' + jo + '조 ' + num + '번으로 참여함', 5000);
            });
            els.cchange.addEventListener('click', async function () {
                if (!await sure('조·번호를 다시 고를까?', '이 기기에서 잰 값은 그대로 남음.', '다시 고르기')) return;
                // 옛 자리 진행 신호를 지워 선생님 화면 '들어온 학생'에 남지 않게 (이 기기가 쓴 것만 — 다른 기기가 그 자리를 쓰면 그대로)
                if (cls.me && cls.info) CC.leaveSeat(srv().url, { classCode: CLASS, jo: cls.me.jo, num: cls.me.num, phone: !!PHONE }).catch(function () { /* 다음 3분 신호가 없으면 '쉬는 중'으로 */ });
                chipClose();
                cls.me = null; clearInterval(cls.timer); clearTimeout(cls.pending); cls.pending = null; saveMe(); renderBar();
            });
            chooseOnly();
            setTimeout(function () { if (!cls.info) { cls.slow = true; chooseOnly(); } }, 8000);
            startClass();
        }

        // ----- 📱 폰 연결 -----
        // 폰 쪽: 맨 위에 '노트북과 연결됨' 띠. 실험이 측정을 저장할 때 share.saved() 를 부르면 바로 보낸다
        if (PHONE) {
            var strip = document.createElement('div');
            strip.className = 'cs-card cs-phone';
            strip.innerHTML = '<div>📱 <b>노트북과 연결됨</b> · 조 <b>' + esc(PHONE.group) + '</b>' + (PHONE.jo && PHONE.num ? ' · ' + PHONE.jo + '조 ' + PHONE.num + '번' : '') +
                '<br><span class="cs-note">' + (PICK ? '여러 번 측정해 저장한 뒤, 보낼 ' + NOUN + J(NOUN, '을', '를') + ' 골라 <b>📤 고른 ' + NOUN + ' 보내기</b>를 누르기.' : '측정을 저장하면 저절로 노트북(과 선생님 화면)으로 보냄.') + '</span></div>' +
                (PICK ? '<div id="cs-runs" class="cs-runs"></div>' +
                    '<div class="cs-row"><button type="button" id="cs-rall" class="cs-btn">☑ 전체 선택</button><button type="button" id="cs-rnone" class="cs-btn">☐ 전체 해제</button>' +
                    '<button type="button" id="cs-rsend" class="cs-btn good">📤 고른 ' + NOUN + ' 보내기</button></div>' : '') +
                '<div id="cs-pmsg" class="cs-note" role="status" aria-live="polite"></div>' +
                '<div class="cs-row"><button type="button" id="cs-presend" class="cs-btn good" hidden>📤 다시 보내기</button></div>';
            var pw = opts.barMount ? $q(opts.barMount) : null;
            if (pw) pw.insertBefore(strip, pw.firstChild);
            else { var h1p = document.querySelector('h1'); if (h1p) h1p.insertAdjacentElement('afterend', strip); else document.body.insertBefore(strip, document.body.firstChild); }
            els.pmsg = document.getElementById('cs-pmsg'); els.presend = document.getElementById('cs-presend');
            els.presend.addEventListener('click', function () { send(); });
            if (PICK) {
                els.runs = document.getElementById('cs-runs'); els.rsend = document.getElementById('cs-rsend');
                document.getElementById('cs-rall').addEventListener('click', function () { setAll(true); });
                document.getElementById('cs-rnone').addEventListener('click', function () { setAll(false); });
                els.rsend.addEventListener('click', function () { sendPicked(); });
                els.runs.addEventListener('change', function (e) {
                    var id = e.target.getAttribute('data-id'); if (id == null || !st.runs[id]) return;
                    if (e.target.type === 'checkbox') st.runs[id].sel = e.target.checked;
                    else st.runs[id].memo = String(e.target.value || '').replace(/[|\u0000-\u001f]/g, ' ').trim().slice(0, 30);
                    saveSt(); renderRuns();
                });
                els.runs.addEventListener('click', async function (e) {
                    var b = e.target.closest('[data-del]'); if (!b) return;
                    var id = b.getAttribute('data-del'), r = st.runs[id];
                    if (!await sure('이 ' + NOUN + J(NOUN, '을', '를') + ' 지울까?', r && r.sig ? '노트북·선생님 화면에서도 빠짐.' : '', '지우기', true)) return;
                    var wasSent = !!(r && r.sig);
                    try { opts.deleteItem(id); } catch (err) { /* 실험 쪽 오류 */ }
                    delete st.runs[id]; saveSt(); renderRuns();
                    if (wasSent && groupOk()) send(null, []);   // 보낸 회차였으면 시트의 그 줄도 비움
                });
                renderRuns();
            }
        }
        // ----- 📱 폰 회차 목록 (여러 번 재고 골라 보내기) -----
        function itemSig(it) {   // 내용이 바뀌었는지 알아보는 짧은 지문
            var s = JSON.stringify([it.title, it.n, it.summary || {}, it.data === undefined ? '' : it.data]), h = 0;
            for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
            return s.length + ':' + h;
        }
        function syncRuns() {   // 실험의 회차와 목록 맞추기: 새 회차는 골라 둔 상태로
            var items = opts.getItems ? (opts.getItems() || []) : [], seen = {};
            items.forEach(function (it) {
                var id = String(it.id); seen[id] = 1;
                if (!st.runs[id]) st.runs[id] = { sel: true, memo: '', at: it.at || new Date().toISOString(), sig: '' };
            });
            Object.keys(st.runs).forEach(function (id) { if (!seen[id]) delete st.runs[id]; });
            return items;
        }
        function markSent(rowIds) {
            (opts.getItems ? (opts.getItems() || []) : []).forEach(function (it) {
                var r = st.runs[String(it.id)];
                if (r && rowIds.indexOf(rowId(st.device, it.id)) >= 0) { r.sig = itemSig(it); r.sel = false; }   // 보낸 것은 고르기 풀기 → 남은 것 = 못 보낸 것
            });
            saveSt();
        }
        function fmtNum(v) { var x = Number(v); return isFinite(x) && typeof v !== 'string' ? (Math.abs(x) >= 100 ? x.toFixed(0) : Math.abs(x) >= 1 ? x.toFixed(2) : x.toPrecision(3)) : String(v); }
        function renderRuns() {
            if (!els.runs) return;
            var items = syncRuns(); saveSt();
            var picked = items.filter(function (it) { return st.runs[String(it.id)].sel; }).length;
            els.rsend.textContent = '📤 고른 ' + NOUN + ' 보내기 (' + picked + '개)';
            els.rsend.disabled = !picked || run.busy;
            if (!items.length) { els.runs.innerHTML = '<p class="cs-note">아직 저장한 ' + NOUN + J(NOUN, '이', '가') + ' 없음. 측정하고 저장하면 여기에 1회, 2회… 로 쌓임 (새로고침해도 남음).</p>'; return; }
            els.runs.innerHTML = items.map(function (it, k) {
                var id = String(it.id), r = st.runs[id];
                var at = new Date(r.at), when = isNaN(at) ? '' : at.toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' });
                var sum = Object.keys(it.summary || {}).slice(0, 3).map(function (k2) { return esc(k2) + ' ' + esc(fmtNum(it.summary[k2])); }).join(' · ');
                var state = !r.sig ? '<span class="cs-rst warn">📤 보내기 전</span>' : r.sig === itemSig(it) ? '<span class="cs-rst ok">✅ 보냄</span>' : '<span class="cs-rst warn">✏️ 바뀜 · 다시 보내기</span>';
                return '<div class="cs-run' + (r.sel ? ' on' : '') + '"><label class="cs-rchk"><input type="checkbox" data-id="' + esc(id) + '"' + (r.sel ? ' checked' : '') + '> <b>' + esc(it.title || ((k + 1) + '회')) + '</b></label> ' + state +
                    '<div class="cs-note">' + esc(when) + (it.n != null ? ' · ' + esc(it.n) + '점' : '') + (sum ? ' · ' + sum : '') + '</div>' +
                    '<div class="cs-row"><input type="text" class="cs-memo" data-id="' + esc(id) + '" maxlength="30" placeholder="메모 (선택, 예: 손에 들고)" value="' + esc(r.memo || '') + '" aria-label="' + esc(it.title || '') + ' 메모">' +
                    (typeof opts.deleteItem === 'function' ? '<button type="button" class="cs-btn" data-del="' + esc(id) + '" aria-label="' + esc(it.title || '') + ' 지우기">🗑</button>' : '') + '</div></div>';
            }).join('');
        }
        function setAll(on) { syncRuns(); Object.keys(st.runs).forEach(function (id) { st.runs[id].sel = on; }); saveSt(); renderRuns(); }
        function sendPicked() {
            syncRuns();
            var ids = Object.keys(st.runs).filter(function (id) { return st.runs[id].sel; });
            if (!ids.length) { els.pmsg.innerHTML = '⚠ 보낼 회차에 체크하기.'; els.pmsg.classList.add('cs-err'); return Promise.resolve({ ok: false }); }
            return send(null, ids);
        }
        if (typeof opts.onRole === 'function') opts.onRole(role);
        // 노트북 쪽: QR 창
        var dlg = null;
        function siteRoot() { var h = location.href.split('#')[0].split('?')[0]; var i = h.indexOf('/projects/'); return i >= 0 ? h.slice(0, i + 1) : h.replace(/[^/]*$/, ''); }
        function phoneLink() {
            var base = opts.phone && typeof opts.phone === 'object' && opts.phone.page ? siteRoot() + String(opts.phone.page).replace(/^\/+/, '') : location.href.split('#')[0];
            return phoneUrl(base, { group: st.group, scriptId: srv().id || '', classCode: CLASS && cls.me ? CLASS : '', jo: cls.me && cls.me.jo, num: cls.me && cls.me.num });
        }
        function ensureQr() {
            if (typeof window.qrcode === 'function') return Promise.resolve(true);
            return new Promise(function (res) {
                var sc = document.createElement('script');
                sc.src = 'https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.min.js';
                sc.onload = function () { res(typeof window.qrcode === 'function'); }; sc.onerror = function () { res(false); };
                document.head.appendChild(sc);
            });
        }
        async function openPhone() {
            if (SOLO) autoGroup();   // 수업 없이 연 화면: 이 노트북·폰 짝 공간을 저절로
            if (!groupOk()) { setStatus('먼저 조 코드를 정하기. 그다음 📱 폰으로 측정하기를 누르면 폰용 QR 이 나옴.', true); if (els.share) els.share.open = true; return; }
            var link = phoneLink();
            if (!dlg) {
                dlg = document.createElement('div');
                dlg.className = 'cs-dlg'; dlg.setAttribute('role', 'dialog'); dlg.setAttribute('aria-label', '폰으로 측정하기 QR');
                dlg.innerHTML = '<div class="cs-dlg-in"><h2>📱 폰으로 측정하기</h2><p class="cs-note">폰 카메라로 QR 을 찍으면 측정 화면이 이 조(<b id="cs-dgroup"></b>)로 열림. 폰에서 측정을 저장하면 몇 초 안에 이 ' + devWord() + '에 들어옴.</p>' +
                    '<div id="cs-qr" class="cs-qr"></div><p class="cs-link"><a id="cs-plink" target="_blank" rel="noopener"></a></p>' +
                    '<div class="cs-row"><button type="button" id="cs-pcopy" class="cs-btn secondary">🔗 주소 복사</button><button type="button" id="cs-pclose" class="cs-btn">닫기</button></div></div>';
                document.body.appendChild(dlg);
                document.getElementById('cs-pclose').addEventListener('click', function () { dlg.hidden = true; });
                document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && dlg) dlg.hidden = true; });
                document.getElementById('cs-pcopy').addEventListener('click', async function () {
                    var b = document.getElementById('cs-pcopy');
                    try { await navigator.clipboard.writeText(document.getElementById('cs-plink').href); b.textContent = '✅ 복사함'; } catch (e) { askCopy(document.getElementById('cs-plink').href); }
                    setTimeout(function () { b.textContent = '🔗 주소 복사'; }, 1500);
                });
            }
            document.getElementById('cs-dgroup').textContent = st.group;
            var a = document.getElementById('cs-plink'); a.href = link; a.textContent = link;
            dlg.hidden = false;
            document.getElementById('cs-pclose').focus();
            var ok = await ensureQr(), box = document.getElementById('cs-qr');
            if (ok) { var qr = window.qrcode(0, 'M'); qr.addData(link); qr.make(); box.innerHTML = qr.createSvgTag({ cellSize: 8, margin: 4, scalable: true }); }
            else box.innerHTML = '<p class="cs-note">QR 을 만드는 도구를 불러오지 못함(인터넷 확인). 아래 주소를 폰에서 열어도 됨.</p>';
            // 폰에서 오는 측정을 받도록 자동 불러오기를 켬
            if (!st.auto) { st.auto = true; saveSt(); }
            render(); pull(true);
        }
        if (els.phone) els.phone.addEventListener('click', function () { openPhone(); });
        // 📱 노트북 화면의 '폰으로 측정해 보내기' 카드 (폰 측정 · 노트북 분석 이원화, docs/ui-rules.md)
        //  share.phoneCard(자리): QR 을 대화창 없이 그 자리에 크게. 조 코드가 없으면 이 노트북용 조 코드를 저절로 만든다
        //  (반·조를 넣어 두었으면 그 반·조로, 없으면 99반 아무 조). 수업(?c=)이면 수업 참여 뒤에 나온다.
        var cardEl = null, cardBusy = false;
        function autoGroup() {
            if (groupOk() || CLASS) return groupOk();
            var code = PCF.makeGroupCode(st.ban, st.jo) || PCF.makeGroupCode(99, 1 + Math.floor(Math.random() * 99));
            // 이 노트북과 폰만 쓰는 짝 공간 (남이 조 코드를 맞혀도 못 봄). 폰 QR 에 담김
            setGroup(code, true, newPairSpace(opts.random));
            return groupOk();
        }
        function renderCard() {
            if (!cardEl || cardBusy) return;
            cardBusy = true;
            try { return drawCard(); } finally { cardBusy = false; }
        }
        function drawCard() {
            if (PHONE) { cardEl.hidden = true; return; }
            cardEl.hidden = false;
            if (CLASS && !cls.me) { cardEl.innerHTML = '<p class="cs-note">위 🏫 수업 참여에서 조·번호를 고르면 폰용 QR 이 나옴.</p>'; return; }
            // 카드가 안 보이면(태블릿·폰에서 .show-on-laptop 등) 조 코드를 저절로 만들지 않음 — 보이게 되면('이 기기' 바꿈) 그때
            if (!cardEl.getClientRects().length) { cardEl.dataset.link = ''; return; }
            if (!autoGroup()) return;
            var link = phoneLink();
            if (cardEl.dataset.link === link && document.getElementById('cs-cardqr')) return;
            cardEl.dataset.link = link;
            cardEl.innerHTML = '<div class="cs-pcard"><div class="cs-qr" id="cs-cardqr"></div><div class="cs-pcard-txt">' +
                '<p><b>폰 카메라로 QR 을 찍기.</b> 폰에서 측정하고 보낼 회차를 골라 📤 보내면 몇 초 안에 이 ' + devWord() + '에 들어옴.</p>' +
                '<p class="cs-note">조 코드 <b>' + esc(st.group) + '</b> · <a target="_blank" rel="noopener" href="' + esc(link) + '">폰 주소</a></p>' +
                '<p class="cs-note" id="cs-cardst">⏳ 폰에서 오는 측정을 기다리는 중</p></div></div>';
            if (!st.auto) { st.auto = true; saveSt(); render(); }
            pull(true);
            ensureQr().then(function (ok) {
                var box = document.getElementById('cs-cardqr');
                if (!box || cardEl.dataset.link !== link) return;
                if (ok) { var qr = window.qrcode(0, 'M'); qr.addData(link); qr.make(); box.innerHTML = qr.createSvgTag({ cellSize: 6, margin: 3, scalable: true }); }
                else box.innerHTML = '<p class="cs-note">QR 도구를 불러오지 못함(인터넷 확인). 위 폰 주소를 폰에서 열어도 됨.</p>';
            });
        }
        function phoneCard(where) {
            // 발표용(옆 학생 화면): 학생 화면과 같은 QR 카드 모양을 그림으로만 — 진짜 QR 은 조마다 다름 (2026-12-24, 예전에는 숨겨서 옆 화면이 비어 보였음)
            if (PRESENT) {
                var pe = typeof where === 'string' ? document.querySelector(where) : where; if (!pe) return null;
                pe.classList.add('cs-card', 'cs-phonecard');
                pe.innerHTML = '<div class="cs-pcard"><div class="cs-qr cs-qr-show" aria-hidden="true">' + QR_SHOW + '</div><div class="cs-pcard-txt"><p><b>폰 카메라로 QR 을 찍기.</b> 폰에서 측정하고 보낼 회차를 골라 📤 보내면 몇 초 안에 이 ' + devWord() + '에 들어옴.</p>' +
                    '<p class="cs-note">여기는 보여 주는 화면임 — QR 은 조마다 달라서 학생 화면에서 찍기.</p></div></div>';
                return null;
            }
            if (!cardEl) window.addEventListener('lab-device', function () { setTimeout(renderCard, 0); });
            cardEl = typeof where === 'string' ? document.querySelector(where) : where;
            // 단계 탭·접기 안에 있어 처음엔 안 보이다가 보이게 되면 그때 그림
            if (cardEl && typeof ResizeObserver === 'function') new ResizeObserver(function () { if (cardEl.getClientRects().length && !cardEl.dataset.link) renderCard(); }).observe(cardEl);
            if (cardEl) cardEl.classList.add('cs-card', 'cs-phonecard');
            renderCard();
            return cardEl;
        }
        // 이 기기를 부르는 말 (2026-12-09 자유낙하 가상 수업: 태블릿에도 '이 노트북에'로 나옴)
        function devWord() { var k = window.LabUI && LabUI.device ? (LabUI.device() || {}).kind : ''; return k === 'tablet' ? '태블릿' : k === 'phone' ? '폰' : '노트북'; }
        function notifyPhone(n) {
            if (typeof opts.onPhoneData === 'function') { try { opts.onPhoneData(n); } catch (e) { /* 무시 */ } }
            var cst = document.getElementById('cs-cardst'); if (cst) cst.innerHTML = '🆕 <b>폰에서 새 측정 ' + n + '개</b>가 들어옴!';
            if (dlg && !dlg.hidden) { var p = dlg.querySelector('.cs-note'); if (p) p.innerHTML = '🆕 <b>폰에서 새 측정 ' + n + '개</b>가 들어옴! 창을 닫고 표를 보기.'; }
        }

        render();
        if (groupOk() && st.auto && !CLASS && mount) pull(true);
        if (groupOk() && typeof opts.onGroup === 'function' && !CLASS) opts.onGroup(st.group);
        var api = {
            send: send, pull: pull, render: render, beat: beat,
            role: function () { return role; }, solo: function () { return SOLO; },
            // 보고서 상황을 교사 📋 진행 상황에 (1 쓰는 중 · 2 최종 제출). 바뀔 때만 신호
            setReport: function (v) { v = v === 2 ? 2 : v ? 1 : 0; if (cls.rep !== v) { cls.rep = v; beat(true); } },
            // 이 수업이 설명 화면을 쓰고, 그 key 의 풀이를 아직 안 열었으면 true (실험 페이지가 답·정답 표시를 미룰 때)
            lessonHidden: function (key) { return (!PRESENT || look.pres) && !!CLASS && look.used && look.open.indexOf(String(key)) < 0; },
            // 이 수업이 설명 화면을 쓰는지 (풀이가 이미 열린 뒤 고른 퀴즈 점수를 낮출 때)
            lessonUsed: function () { return (!PRESENT || look.pres) && !!CLASS && look.used; },
            // 지금 선생님이 띄운 설명 장 { on, key, mode, reveal, stage } (설명 화면을 안 쓰는 수업·수업 없이 연 화면은 on: false)
            lessonNow: function () { var u = (!PRESENT || look.pres) && !!CLASS && look.used; return { on: u && look.on, key: u ? look.key : '', mode: look.mode, reveal: u && look.reveal, stage: u ? look.stage : '' }; }, isPhone: function () { return !!PHONE; }, isPresent: function () { return PRESENT; },
            openPhone: openPhone, phoneLink: phoneLink, phoneCard: phoneCard,
            // 실험이 측정 하나를 저장했을 때 부른다: 폰 화면(또는 autoSendOnSave)이면 바로 보내기
            // 폰은 기본으로 회차 목록에 쌓기만 하고(고른 회차 보내기), autoSendOnSave: true 면 바로 보낸다
            saved: function () {
                beat(false);   // 저장하면 점 수가 바뀜 → 선생님 화면에도 (5초 안이면 조금 뒤 한 번)
                if (PICK) { renderRuns(); els.pmsg.classList.remove('cs-err'); els.pmsg.innerHTML = '💾 저장함. 보낼 ' + NOUN + '에 체크하고 <b>📤 고른 ' + NOUN + ' 보내기</b>를 누르기.'; return Promise.resolve({ ok: true, skipped: true, listed: true }); }
                if (auto) { auto.check(); return Promise.resolve({ ok: true, queued: true }); }
                return (PHONE || opts.autoSendOnSave) && groupOk() ? send() : Promise.resolve({ ok: true, skipped: true });
            },
            sendPicked: function () { return PICK ? sendPicked() : send(); },
            runs: function () { return st.runs; },
            changed: function () { if (auto) auto.check(); },   // 자주 불러도 됨: 내용이 정말 바뀌었을 때만 보냄 (opts.autoSend)
            stepChanged: function () { beat(false); if (auto) auto.check(); },
            setGroup: setGroup,
            group: function () { return st.group; }, device: function () { return st.device; },
            classCode: function () { return CLASS; }, me: function () { return cls.me; },
            // 팀 이름 수업: 수업 정보(행사 설정 포함)·입장·다시 연결(인터넷이 끊겼다가 돌아왔을 때)·선생님 설정 새로 받기
            classInfo: function () { return cls.info; }, classFailed: function () { return cls.failed || null; },
            openSteps: openSteps,   // 선생님이 연 단계 목록 (null = 모두 열림·잠금 없음)
            joinTeam: joinTeam,
            reconnect: function () { return CLASS && !cls.info ? startClass() : Promise.resolve(cls.info ? Object.assign({ ok: true }, cls.info) : { ok: false }); },
            refreshClass: async function () {
                if (!CLASS) return { ok: false };
                var r = await CC.classInfo(srv().url, CLASS);
                if (r.ok && cls.info) { cls.info.setup = r.setup; tellClass(); } else if (r.ok) startedClass(r);
                return r;
            },
            server: function () { return srv(); }, state: function () { return st; }
        };
        EXPORTS.current = api;   // 다른 부품(js/report-ai.js 보고서 AI)이 이 페이지의 수업·조 자리를 알 수 있게
        return api;
    }

    // 발표용 QR 자리 그림 (찍히지 않는 그림: 모서리 네모 셋 + '조마다 다른 QR')
    var QR_SHOW = '<svg viewBox="0 0 100 100"><rect width="100" height="100" fill="#fff"/><g fill="none" stroke="currentColor" stroke-width="5"><rect x="10" y="10" width="22" height="22"/><rect x="68" y="10" width="22" height="22"/><rect x="10" y="68" width="22" height="22"/></g><text x="50" y="48" font-size="10" text-anchor="middle" fill="currentColor">조마다</text><text x="50" y="61" font-size="10" text-anchor="middle" fill="currentColor">다른 QR</text></svg>';
    var EXPORTS = { init: init, QR_SHOW: QR_SHOW, buildPayloads: buildPayloads, incomingFrom: incomingFrom, rowId: rowId, newDeviceId: newDeviceId, deviceLabel: deviceLabel, fixState: fixState,
        isPhoneDevice: isPhoneDevice, newPairSpace: newPairSpace, readPhoneParams: readPhoneParams, phoneUrl: phoneUrl, current: null };
    return EXPORTS;
});
