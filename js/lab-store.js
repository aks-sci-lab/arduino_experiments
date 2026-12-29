/* 실험실 저장소 — Firebase(Firestore) 로 수업 연결·조 공유·폰→노트북 전송 (2026-11-18, Apps Script 대신)
   브라우저·Node 공용. 예전 서버(Apps Script, 2026-11-20 지움)가 하던 요청을 같은 모양으로 받아 Firestore 에 저장한다.
   그래서 실험 페이지(js/class-share.js·pendulum-*·planck-*)는 거의 고치지 않고, 요청이 가는 곳만 바뀐다.

   주소 대신 '공간(space)': 'lab:<공간 id>'
     c… 24자  수업 하나 (교사가 만들 때 무작위, 학생 QR·링크의 ?s= 에 담김 → 남이 맞히기 어려움)
     p… 24자  수업 없이 노트북↔폰 짝 (노트북이 무작위로 만들어 폰 QR 에 담음)
     ''       조 코드만 넣어 쓰는 경우 → 공간 = 'g' + 조 코드 (사람이 코드를 그대로 옮겨 적어야 해서 맞히기 쉬움)
   Firestore 모양 (규칙: firestore.rules 의 lab… 부분)
     labSpaces/{공간}/items/{실험~조~id}   측정 한 줄 (진자·플랑크·공용 모두)
     labSpaces/{공간}/raw/{같은 id}         진자 원본(목록에서 빼려고 따로)
     labClasses/{공간}                      수업 (주인 = 교사 uid)
     labClasses/{공간}/progress/{조-번호}   학생 진행 (하트비트, 그 자리의 📱 폰 측정 화면은 {조-번호-p}, uid = 쓴 기기)
     labClassCodes/{수업 코드}              학생이 메인 화면에서 수업 코드만 넣었을 때 공간 찾기
     devlog/{실험~id}                       개발 데이터 (선생님 기기)
     lessonEdits/{교사 uid}/exps/{실험}     선생님이 고친 수업 설명 자료 (그 교사만 읽고 씀, 교사 자료라 expireAt 없음 — projects/lesson-editor.html)
     lessonEdits/{교사 uid}/imgs/{그림 id}  그 자료에 바꿔 넣은 그림 하나 (줄인 data URL, 본인만, expireAt 없음)
     labClasses/{공간}/aiAsk/{a…}           보고서 AI 질문 하나 (학생 익명 uid 가 만들고, 켜 둔 교사 화면이 답을 씀 — 키는 교사 브라우저에만, js/report-ai.js)
     labClasses/{공간}/reports/{조코드~uid} 학생 보고서 글 (기기마다 하나, 최종 제출 뒤에는 학생이 못 고침)
     labClasses/{공간}/aiDesk/status        교사 화면 AI 켜짐 신호 (학생 화면이 '선생님 화면 켜짐'을 보여 줌)
     labClasses/{공간}/answers/{장key~조-번호}  📱 응답 물음의 답 하나 (학생 기기마다, 교사가 띄운 물음에만 — 발표 보기 프로젝터 모음)
     labClasses/{공간}/teams/{조 번호}       '팀 이름으로 입장' 수업(mode 'team', 가족 행사 — 필름통 로켓)의 팀 하나: 이름·그 팀 폰(익명 uid)
                                            팀 이름을 정하면 빈 조 자리 하나를 차지하고, 그 뒤로는 그 조 코드로 저장한다 (조 방식 수업은 그대로)
   모든 문서에 expireAt = 만든 때 + 183일 (학기 끝 자동 삭제: TTL 정책 + .github/workflows/firestore-cleanup.yml)

   쓰는 법(브라우저): LabStore.call('lab:<공간>', { action: 'save', … }) → Promise<응답>
   시험: 페이지에 window.LAB_STORE_FAKE_URL 이 있으면 Firestore 대신 그 주소로 { body, auth } 를 보낸다
         (tests/fake-lab-store.cjs 가 같은 core 를 메모리 DB 로 돌림) */
(function (root, factory) {
    if (typeof module === 'object' && module.exports) module.exports = factory();
    else root.LabStore = factory();
})(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    var VERSION = 'firestore-1';
    var TTL_DAYS = 183;
    var SPACE_RE = /^[cp][a-z0-9]{23}$/;
    var GROUP_RE = /^\d{1,2}-\d{1,2}-\d{4}$/;
    var CLASS_RE = /^\d{1,2}-\d{4}$/;
    var ID_RE = /^[A-Za-z0-9_-]{6,40}$/;
    var DEVICE_RE = /^[A-Za-z0-9_-]{4,20}$/;
    var STEP_RE = /^[a-z0-9_-]{1,20}$/;
    var DATA_MAX = 45000 * 6;        // 자료 글자 수 한도 (예전 셀 6칸과 같게)
    var CELL_MAX = 45000;
    var SUMMARY_KEYS = 20, PLANCK_POINTS = 500;
    var JOIN_DAYS = 2;               // 수업 코드만으로 찾을 수 있는 기간 (규칙도 이 기간 뒤 읽기를 막음 — 코드는 99만 개라 훑기 쉬움). QR·링크는 수업이 지워질 때까지
    /* 실험 목록은 js/class-cloud.js 의 EXPS 한 곳에만 적는다 (리빌딩 2단계 ①, 2026-12-15 — 전에는 여기 GENERIC_EXPS · CLASS_EXPS 에도 따로 적어 새 실험마다 두 파일을 고쳤음).
       브라우저에서는 이 파일이 class-cloud.js 보다 먼저 실리므로 실릴 때가 아니라 쓸 때 읽는다.
       class-cloud.js 를 싣지 않는 페이지(projects/ble-explorer.html)는 수업 · 조 공유를 쓰지 않는다 (페이지 검사: tests/exp-registry.test.cjs) */
    var expTable = null;
    function expList() {
        if (expTable) return expTable;
        var CCl = typeof self !== 'undefined' && self.ClassCloud ? self.ClassCloud : null;
        if (!CCl && typeof module === 'object' && module.exports) { try { CCl = require('./class-cloud.js'); } catch (e) { CCl = null; } }
        if (CCl && CCl.EXPS) expTable = CCl.EXPS;
        return expTable || {};
    }
    function expRow(e) { var t = expList(); return typeof e === 'string' && Object.prototype.hasOwnProperty.call(t, e) ? t[e] : null; }
    var CUSTOM_EXP_RE = /^custom:[A-Za-z0-9_-]{1,40}$/;
    var DEV_EXPS = { heartrate: 1, facehr: 1 };
    // 보고서 AI (js/report-ai.js). 한도는 교사 화면이 셈 (규칙은 크기·필드만)
    var AI = { LIMIT_DEFAULT: 20, LIMIT_MAX: 200, PROMPT: 1500, THINK: 500, RULE: 40000, DRAFT: 6000, CALC: 4000, ANSWER: 8000, VERIFY: 2000, TEXT: 8000, EXTERNAL: 3000, SECTIONS: 12, PASTE_LOG: 40, STALE_MS: 3 * 60000, DESK_MS: 150000 };
    var SECTION_RE = /^[a-z0-9_-]{1,20}$/;
    var ASK_ID_RE = /^a[a-z0-9]{19}$/;
    // '팀 이름으로 입장' (가족 행사): 팀 이름 1~12글자, 같은 수업에서 겹치지 않게. 이 실험의 줄은 그 팀 폰만 쓴다
    var TEAM = { NAME: 12, MAX: 40 };
    var STAGE_ALL = 99;   // 수업 stage 의 '모두 열림'
    // 🎬 설명 화면: 장의 key(학생 화면 답 [data-lesson-answer] 와 짝), 단계 키, 풀이를 연 key 목록 최대 수 (firestore.rules 와 같게)
    var LESSON_KEY_RE = /^[a-z0-9][a-z0-9-]{0,39}$/, STAGE_KEY_RE = /^[a-z0-9_-]{1,20}$/, LESSON_OPEN_MAX = 200;
    var TEAM_EXPS = { rocket: 1 };
    // 📱 응답 물음 (③ 2026-11-23): 교사가 띄운 물음(수업 문서 lesson.q)에 학생 기기마다 답 하나 (labClasses/{수업}/answers/{장 key~자리})
    var RESP = { TEXT: 300, CHOICE: 60, CHOICES: 6, ANSWER: 100, GAP_MS: 2000 };
    var RESP_KEY_RE = /^my-[a-z0-9-]{1,36}$/;
    // 📖 선생님이 고친 수업 자료 (firestore.rules lessonEdits 와 같게): 실험 키·장 자리·새 장 key·장 종류·크기
    var LESSON_EXP_RE = /^[a-z0-9]{1,20}$/, LESSON_REF_RE = /^(k:[a-z0-9][a-z0-9-]{0,39}|s:[a-z0-9_-]{1,20}:\d{1,3})$/, LESSON_NEW_KEY_RE = /^my-[a-z0-9-]{1,36}$/;
    var LESSON_KINDS = ['why', 'concept', 'vars', 'how', 'ask', 'safety'];
    // 내가 바꾼 그림 (lessonEdits/{uid}/imgs/{id}): 선생님 기기에서 줄인 WebP·JPEG·PNG data URL, 300KB(글자로 약 41만 자) 아래, 한 실험 40장
    var LESSON_IMG_REF_RE = /^my-img:i[a-z0-9]{15}$/, LESSON_IMG_ID_RE = /^i[a-z0-9]{15}$/, LESSON_IMG_DATA_RE = /^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+\/=]+$/;
    var LESSON_IMG = { CHARS: 410000, PER_EXP: 40, SIDE: 4000 };
    // 🎯 필름통 로켓 도전 장면 (팀 폰이 얼굴을 캐릭터로 가린 사진·앞뒤 3초 영상, js/film-rocket.js sendScene): 7일 뒤·수업 마치기·지우기 때 지움
    var MEDIA = { PHOTO_CHARS: 220000, VIDEO_CHARS: 900000, DAYS: 7 };   // gif(움직이는 그림, 2026-12-11)도 VIDEO_CHARS 까지
    var MEDIA_RE = { photo: /^data:image\/(jpeg|webp);base64,[A-Za-z0-9+\/=]+$/, video: /^data:video\/(webm|mp4);base64,[A-Za-z0-9+\/=]+$/, gif: /^data:image\/gif;base64,[A-Za-z0-9+\/=]+$/ };
    var LESSON_EDIT = { STAGES: 20, SLIDES: 60, FIELD: { title: 200, body: 6000, ask: 1500, reveal: 6000, note: 3000 }, VAR: 300, KEEP: 8, BYTES: 600000 };
    function cleanTeamName(v) {
        var s = String(v == null ? '' : v);
        if (s.normalize) s = s.normalize('NFC');
        s = s.replace(/[\u0000-\u001f\u007f<>"'`\\|{}]/g, ' ').replace(/\s+/g, ' ').trim();
        var chars = Array.from(s);
        if (chars.length > TEAM.NAME) s = chars.slice(0, TEAM.NAME).join('').trim();
        return s;
    }
    function teamKey(name) { return cleanTeamName(name).toLowerCase().replace(/\s+/g, ''); }
    // 행사 설정 (선생님이 예비 실험으로 정한 값): 이름이 정해진 숫자만, 글은 'pieces' 하나
    var SETUP_NUM = { waterMin: [1, 50], waterMax: [1, 50], waterStep: [1, 20], waterBase: [1, 50],
        tabletMin: [1, 8], tabletMax: [1, 8], tabletBase: [1, 8], tempMin: [0, 60], tempMax: [0, 60], tempStep: [1, 20], tempBase: [0, 60],
        targetTime: [1, 300], tolTime: [0, 60], tolPct: [0, 100], repeats: [1, 10], targetPct: [10, 300] };
    function cleanSetup(v) {
        if (v == null || v === '') return null;
        if (typeof v !== 'object' || Array.isArray(v)) fail('행사 설정 형식이 올바르지 않음.');
        var out = {};
        Object.keys(SETUP_NUM).forEach(function (k) {
            if (v[k] === '' || v[k] == null) return;
            var r = SETUP_NUM[k], n = Number(v[k]);
            if (!isFinite(n) || n < r[0] || n > r[1]) fail('행사 설정 값(' + k + ')이 올바르지 않음.');
            out[k] = Math.round(n * 100) / 100;
        });
        if (v.pieces != null && v.pieces !== '') {
            var ps = String(v.pieces).split(',').filter(function (x, i, a) { return /^(whole|half|quarter|powder)$/.test(x) && a.indexOf(x) === i; });
            if (ps.length) out.pieces = ps.join(',');
        }
        if (v.pieceBase && /^(whole|half|quarter|powder)$/.test(String(v.pieceBase))) out.pieceBase = String(v.pieceBase);
        return out;
    }
    // 수업을 만들 수 있는 실험 = 등록된 실험 모두 + 선생님이 만든 실험
    function isClassExp(e) { return !!expRow(e) || CUSTOM_EXP_RE.test(e); }
    // 공용 저장 형식(rows · labels · summary)으로 측정값을 받는 실험 = 저장 형식이 따로 있는 실험(own: 플랑크 · 진자)도, 측정값이 없는 실험(noData: 교사 연수)도 아닌 것
    function isGenericExp(e) { var x = expRow(e); return !!(x && !x.own && !x.noData) || CUSTOM_EXP_RE.test(e); }
    function genericExps() { var o = {}; Object.keys(expList()).forEach(function (k) { if (isGenericExp(k)) o[k] = 1; }); return o; }

    // ---------- 공간 ----------
    function randomChars(n) {
        var A = 'abcdefghijkmnpqrstuvwxyz23456789', s = '', bytes = null;
        try { if (typeof crypto !== 'undefined' && crypto.getRandomValues) { bytes = new Uint8Array(n); crypto.getRandomValues(bytes); } } catch (e) { bytes = null; }
        if (!bytes) { try { bytes = require('node:crypto').randomBytes(n); } catch (e) { bytes = null; } }
        for (var i = 0; i < n; i++) s += A[(bytes ? bytes[i] : Math.floor(Math.random() * 256)) % 32];
        return s;
    }
    function newSpace(kind) { return (kind === 'p' ? 'p' : 'c') + randomChars(23); }
    function isSpace(s) { return SPACE_RE.test(String(s || '')); }
    function isLabUrl(url) { return /^lab:/.test(String(url || '')); }
    function urlOf(space) { return 'lab:' + (isSpace(space) ? space : ''); }
    function spaceOf(url) { var m = /^lab:([a-z0-9]*)/.exec(String(url || '')); return m && isSpace(m[1]) ? m[1] : ''; }
    function groupSpace(group) { return 'g' + group; }
    // 'lab:공간?action=list&group=…' → { space, params }
    function parseUrl(url) {
        var s = String(url || ''), q = s.indexOf('?'), params = {};
        if (q >= 0) s.slice(q + 1).split('&').forEach(function (kv) { if (!kv) return; var i = kv.indexOf('='); params[decodeURIComponent(i < 0 ? kv : kv.slice(0, i))] = i < 0 ? '' : decodeURIComponent(kv.slice(i + 1).replace(/\+/g, ' ')); });
        return { space: spaceOf(q >= 0 ? s.slice(0, q) : s), params: params };
    }

    // ---------- 값 검사 (예전 Code.gs 와 같은 문구) ----------
    function fail(msg) { var e = new Error(msg); e.userError = true; throw e; }
    function cleanGroup(g) {
        g = String(g == null ? '' : g).replace(/\s+/g, '');
        if (!GROUP_RE.test(g)) fail('조 코드 형식이 올바르지 않음 (예: 2-3-4821).');
        return g;
    }
    function cleanClass(c) {
        c = String(c == null ? '' : c).replace(/\s+/g, '');
        if (!CLASS_RE.test(c)) fail('수업 코드 형식이 올바르지 않음 (예: 2-4821).');
        return c;
    }
    function numIn(v, lo, hi, name, optional) {
        if ((v === '' || v == null) && optional) return '';
        var n = Number(v);
        if (!isFinite(n) || n < lo || n > hi) fail(name + ' 값이 올바르지 않음.');
        return n;
    }
    // 여러 줄 글 (줄바꿈·탭은 남김)
    function block(v, max) { return String(v == null ? '' : v).replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, ' ').slice(0, max); }
    function text(v, max) { return String(v == null ? '' : v).replace(/[\u0000-\u001f]/g, ' ').slice(0, max); }
    function cleanSummary(v) {
        if (v == null || v === '') return {};
        if (typeof v !== 'object' || Array.isArray(v)) fail('요약(summary) 형식이 올바르지 않음.');
        var keys = Object.keys(v);
        if (keys.length > SUMMARY_KEYS) fail('요약(summary) 항목이 너무 많음.');
        var out = {};
        keys.forEach(function (k) {
            // 이름은 30자까지 아무 글자나 (예: '온도(°C)', '최대 a (m/s²)'). '|'·제어 문자, Firestore 가 쓰는 __이름__ 만 막는다
            if (!/^[^|\u0000-\u001f]{1,30}$/.test(k) || !k.trim() || /^__.*__$/.test(k)) fail('요약 이름이 올바르지 않음 (1~30자, | 는 쓸 수 없음).');
            var x = v[k];
            if (typeof x === 'number') { if (!isFinite(x)) fail('요약 값이 올바르지 않음.'); out[k] = x; }
            else if (x == null) out[k] = null;
            else out[k] = String(x).replace(/[\u0000-\u001f]/g, ' ').slice(0, 40);
        });
        return out;
    }
    function cleanPoints(textValue, isIv, name) {
        if (textValue === '' || textValue == null) return '[]';
        var arr;
        try { arr = typeof textValue === 'string' ? JSON.parse(textValue) : textValue; } catch (err) { fail(name + ' 형식이 올바르지 않음.'); }
        if (!Array.isArray(arr) || arr.length > PLANCK_POINTS) fail(name + ' 점 수가 너무 많거나 형식이 올바르지 않음.');
        var out = arr.map(function (p) {
            if (!isIv) return numIn(p, 0, 50, name + ' 전압');
            if (!Array.isArray(p) || p.length < 2 || p.length > 5) fail(name + ' 형식이 올바르지 않음.');
            var row = [numIn(p[0], 0, 50, name + ' 전압'), numIn(p[1], 0, 1000, name + ' 전류')];
            if (p.length > 2) row.push(p[2] == null ? null : numIn(p[2], 0, 50, name + ' 저항 전압'));
            if (p.length > 3) row.push(p[3] == null ? null : numIn(p[3], 0, 1e7, name + ' 저항'));
            if (p.length > 4) row.push(Number(p[4]) === 2 ? 2 : p[4] ? 1 : 0);   // 값의 출처: 1 = 블루투스 센서, 2 = 🧪 연습용 값(실제 측정값 아님, js/planck-cloud.js encodeIv)
            return row;
        });
        var s = JSON.stringify(out);
        if (s.length > CELL_MAX) fail(name + ' 이 너무 큼.');
        return s;
    }
    function splitGroups(n, size) {
        var k = Math.ceil(n / size), base = Math.floor(n / k), extra = n % k, out = [];
        for (var i = 0; i < k; i++) out.push(base + (i < extra ? 1 : 0));
        return out;
    }
    function docKey(exp, group, id) { return (String(exp).replace(/[^A-Za-z0-9_:-]/g, '') + '~' + group + '~' + id).slice(0, 120); }
    function iso(v) { return v instanceof Date ? v.toISOString() : String(v == null ? '' : v); }
    // mode: 띠 문구 ('look' = 👀 앞 화면을 봐요, 'phone' = ✍️ 내 화면에서 해요 — 장의 mode, js/lesson-slides.js)
    function cleanQ(q) {
        if (!q || typeof q !== 'object' || (q.type !== 'pick' && q.type !== 'text')) return null;
        var t = text(q.text, RESP.TEXT).trim(); if (!t) return null;
        var out = { type: q.type, text: t };
        if (q.type === 'pick') {
            var ch = (Array.isArray(q.choices) ? q.choices : []).slice(0, RESP.CHOICES).map(function (c) { return text(c, RESP.CHOICE).trim(); }).filter(Boolean);
            if (ch.length < 2) return null;
            out.choices = ch;
        }
        return out;
    }
    function lessonOut(L) {
        if (!L || typeof L !== 'object') return null;
        var o = { on: L.on === true, stage: String(L.stage || ''), i: Number(L.i) || 0, key: String(L.key || ''), reveal: L.reveal === true, mode: L.mode === 'phone' ? 'phone' : 'look' };
        var q = cleanQ(L.q); if (q && o.on) o.q = q;
        return o;
    }

    /* ---------- 핵심: 요청 하나 처리 (db·auth 는 밖에서) ----------
       db: { get(path, opt) → 자료|null, set(path, data), del(path), query(coll, [[필드, 값]…], opt) → [{ id, data }], now() → Date, stamp() }
           opt.live: 같은 질문을 자주 다시 할 때(몇 초마다 불러오기·진행 보기) — Firestore 쪽은 실시간 듣기로 바꿔 읽기 횟수를 줄인다
           opt.cache: 잘 안 바뀌는 문서(수업 설정)는 한 번만 읽기
       auth: { uid, google: 구글 로그인 여부, admin: 서버 쪽(개발 자료 내보내기)만 } */
    function core(db) {
        var K = { db: db };   // 부분들이 함께 쓰는 자리: db 와 서로 내어 준 함수
        PARTS.forEach(function (part) { part(K); });
        return { handle: K.handle };
    }
    /* 저장소 몸통은 일 종류별 '부분' 함수로 나뉘어 있다 (2026-12-16 리빌딩 2단계 ②, 차례는 맨 아래 PARTS).
       · 부분 안의 함수는 그 부분에서만 보인다. 다른 부분의 함수를 쓰려면 머리 줄에 lend(K, '이름') 으로 빌리고,
         그 함수를 가진 부분은 꼬리 줄 share(K, {…}) 에 내어 준다 (빠뜨리면 tests/store-parts.test.cjs 가 알려 줌)
       · 빌린 함수는 부를 때 K 에서 찾으므로 부분의 차례와 상관없다. 파일 수준 이름(fail · text · 한도 값 …)은 그대로 쓴다 */
    function lend(K, name) { return function () { return K[name].apply(null, arguments); }; }
    function share(K, fns) { Object.keys(fns).forEach(function (n) { K[n] = fns[n]; }); }
    // ── 부분: 기본 (만료 날짜 · 자료 자리) ──
    function partBase(K) {
        var db = K.db;
        function expireAt() { return new Date(db.now().getTime() + TTL_DAYS * 86400000); }
        function itemsPath(space) { return 'labSpaces/' + space + '/items'; }
        function spaceFor(body, group) { return isSpace(body.space) ? body.space : groupSpace(group); }
        share(K, { expireAt: expireAt, itemsPath: itemsPath, spaceFor: spaceFor });
    }

    // ── 부분: 측정값 (진자 · 플랑크 · 공용 저장 형식) ──
    function partMeasure(K) {
        var db = K.db;
        var expireAt = lend(K, 'expireAt'), getOrNull = lend(K, 'getOrNull'), itemsPath = lend(K, 'itemsPath'), needUid = lend(K, 'needUid'),
            spaceFor = lend(K, 'spaceFor');
        // --- 진자 (예전 measurements 시트) ---
        async function saveMeasurement(b) {
            var group = cleanGroup(b.group), id = String(b.id || '');
            if (!ID_RE.test(id)) fail('측정 번호(id)가 올바르지 않음.');
            var raw = Array.isArray(b.raw) ? b.raw : [];
            if (raw.length > 6) fail('원본 데이터가 너무 큼.');
            raw.forEach(function (r) { if (typeof r !== 'string' || r.length > CELL_MAX) fail('원본 데이터 조각이 너무 큼.'); });
            var space = spaceFor(b, group), key = docKey('pendulum', group, id), exp = expireAt();
            var rec = {
                exp: 'pendulum', group: group, id: id,
                L: numIn(b.L, 0.01, 10, '줄 길이 L'), amplitude: numIn(b.amplitude, 0, 90, '진폭', true),
                sensorAxis: text(b.sensorAxis, 10), nPeriods: numIn(b.nPeriods, 1, 500, '주기 수'),
                T_mean: numIn(b.T_mean, 0.05, 30, '주기 T'), T_std: numIn(b.T_std, 0, 30, 'T 표준편차', true),
                note: text(b.note, 200), kind: b.kind === 'acc' ? 'acc' : 'gyro', source: b.source === 'simulation' ? 'simulation' : 'sensor',
                T_sem: numIn(b.T_sem, 0, 30, 'T 표준오차', true), rate: numIn(b.rate, 0, 2000, '샘플 빈도', true),
                device: text(b.device, 20), measuredAt: text(b.measuredAt, 40), rawInfo: text(b.rawInfo, 200),
                hasRaw: raw.some(function (p) { return !!p; }), timestamp: db.stamp(), expireAt: exp
            };
            var old = await db.get(itemsPath(space) + '/' + key);
            if (rec.hasRaw) await db.set('labSpaces/' + space + '/raw/' + key, { group: group, id: id, raw: raw.filter(function (p) { return p; }), expireAt: exp });
            await db.set(itemsPath(space) + '/' + key, rec);
            return { ok: true, id: id, updated: !!old };
        }
        async function listPendulum(space, group) {
            var rows = await db.query(itemsPath(space), [['exp', 'pendulum'], ['group', group]], { live: true });
            var keep = ['timestamp', 'L', 'amplitude', 'sensorAxis', 'nPeriods', 'T_mean', 'T_std', 'note', 'id', 'kind', 'source', 'T_sem', 'rate', 'device', 'measuredAt', 'rawInfo', 'hasRaw'];
            return rows.map(function (r) { var o = { group: group }; keep.forEach(function (k) { var v = r.data[k]; o[k] = v === undefined ? '' : v instanceof Date ? v.toISOString() : v; }); o.hasRaw = !!r.data.hasRaw; return o; });
        }
        async function rawOf(space, group, id) {
            var d = await db.get('labSpaces/' + space + '/raw/' + docKey('pendulum', group, id));
            if (!d) return { ok: false, error: '그 측정을 찾지 못함.' };
            return { ok: true, id: id, raw: (d.raw || []).map(String) };
        }

        // --- LED 플랑크 상수 (예전 planck 시트, 같은 이름의 칸) ---
        async function savePlanck(b) {
            var group = cleanGroup(b.group), id = String(b.id || '');
            if (!ID_RE.test(id)) fail('측정 번호(id)가 올바르지 않음.');
            var device = String(b.device || '');
            if (!DEVICE_RE.test(device)) fail('노트북 번호가 올바르지 않음.');
            var led = String(b.led == null ? '' : b.led).trim();
            if (!led) fail('LED 이름이 없음.');
            var ledKey = String(b.ledKey || '');
            var rec = {
                exp: 'planck', group: group, led: text(led, 40), lambda_nm: numIn(b.lambda, 200, 1100, 'LED 파장'),
                V0_current: numIn(b.v0Current, 0, 10, '문턱 전압(전류 기준)', true), V0_glow: numIn(b.v0Glow, 0, 10, '문턱 전압(빛 기준)', true),
                nIV: numIn(b.nIV, 0, PLANCK_POINTS, '점 수'), nGlow: numIn(b.nGlow, 0, PLANCK_POINTS, '점 수'),
                'h_current_e-34': numIn(b.hCurrent, 0, 100, '플랑크 상수', true), error_pct: numIn(b.errorPct, -10000, 10000, '오차율', true),
                R2: numIn(b.r2, -1, 1, '결정계수', true), 'h_glow_e-34': numIn(b.hGlow, 0, 100, '플랑크 상수(빛 기준)', true),
                device: device, id: id, ledKey: /^[A-Za-z0-9_-]{1,20}$/.test(ledKey) ? ledKey : '',
                curMode: b.curMode === 'current' ? 'current' : 'extrapolate', iMin: numIn(b.iMin, 0, 100, '직선 부분 기준 전류', true),
                sentAt: text(b.sentAt, 40), ivData: cleanPoints(b.iv, true, 'I–V 측정값'), glowData: cleanPoints(b.glow, false, '빛 기준 측정값'),
                timestamp: db.stamp(), expireAt: expireAt()
            };
            var path = itemsPath(spaceFor(b, group)) + '/' + docKey('planck', group, id);
            var old = await db.get(path);
            await db.set(path, rec);
            return { ok: true, id: id, updated: !!old };
        }
        var PLANCK_COLS = ['timestamp', 'led', 'lambda_nm', 'V0_current', 'V0_glow', 'nIV', 'nGlow', 'h_current_e-34', 'error_pct', 'R2', 'h_glow_e-34', 'device', 'id', 'ledKey', 'curMode', 'iMin', 'sentAt', 'ivData', 'glowData'];
        async function listPlanck(space, group) {
            var rows = await db.query(itemsPath(space), [['exp', 'planck'], ['group', group]], { live: true });
            return rows.map(function (r) { var o = { group: group }; PLANCK_COLS.forEach(function (k) { var v = r.data[k]; o[k] = v === undefined ? '' : (v instanceof Date ? v.toISOString() : v); }); return o; });
        }

        // --- 공용 저장 (예전 submissions 시트) ---
        async function saveSubmission(b, auth) {
            var exp = String(b.exp || '');
            if (!isGenericExp(exp)) fail('알 수 없는 실험임.');
            var group = cleanGroup(b.group), id = String(b.id || '');
            // 팀 이름 수업의 실험(필름통 로켓): 그 팀 자리를 잡은 폰만 그 팀 줄을 쓴다 (규칙도 같은 것을 확인)
            var owner = '';
            if (TEAM_EXPS[exp]) {
                needUid(auth);
                if (!isSpace(b.space)) fail('선생님 QR 로 들어온 팀만 보낼 수 있음.');
                var t = await getOrNull('labClasses/' + b.space + '/teams/' + Number(group.split('-')[1]));
                if (!t || t.uid !== auth.uid) fail('이 팀의 폰이 아님. 처음 팀 이름을 정한 폰에서 보내기.');
                owner = auth.uid;
            }
            if (!ID_RE.test(id)) fail('측정 번호(id)가 올바르지 않음.');
            var device = String(b.device || '');
            if (!DEVICE_RE.test(device)) fail('노트북 번호가 올바르지 않음.');
            var data = b.data == null ? '' : String(b.data);
            if (data.length > DATA_MAX) fail('보낸 자료가 너무 큼 (' + DATA_MAX + '자까지).');
            var rec = {
                exp: exp, group: group, id: id, device: device,
                title: text(String(b.title == null ? '' : b.title).trim() || '측정', 60),
                n: numIn(b.n, 0, 100000, '점 수'), summary: cleanSummary(b.summary), sentAt: text(b.sentAt, 40), data: data,
                timestamp: db.stamp(), expireAt: expireAt()
            };
            if (owner) rec.uid = owner;
            var path = itemsPath(spaceFor(b, group)) + '/' + docKey(exp, group, id);
            var old = await db.get(path);
            await db.set(path, rec);
            return { ok: true, id: id, updated: !!old };
        }
        async function listSubmissions(space, exp, group) {
            var rows = await db.query(itemsPath(space), [['exp', exp], ['group', group]], { live: true });
            return rows.map(function (r) {
                var d = r.data;
                return { exp: exp, group: group, id: String(d.id), device: String(d.device || ''), title: String(d.title || ''), n: Number(d.n) || 0,
                    summary: d.summary && typeof d.summary === 'object' ? d.summary : {}, sentAt: String(d.sentAt || ''), timestamp: iso(d.timestamp), data: String(d.data || '') };
            });
        }
        share(K, { listPendulum: listPendulum, listPlanck: listPlanck, listSubmissions: listSubmissions, rawOf: rawOf, saveMeasurement: saveMeasurement,
            savePlanck: savePlanck, saveSubmission: saveSubmission });
    }

    // ── 부분: 수업 (찾기 · 팀 · 단계 · 설명 장 · 마침) ──
    function partClass(K) {
        var db = K.db;
        var classExpire = lend(K, 'classExpire'), getOrNull = lend(K, 'getOrNull'), itemsPath = lend(K, 'itemsPath'), mediaClear = lend(K, 'mediaClear'),
            needUid = lend(K, 'needUid'), ownedClass = lend(K, 'ownedClass'), teachClass = lend(K, 'teachClass');
        // --- 수업 ---
        async function findClass(body, cached) {
            var space = isSpace(body.space) ? body.space : '';
            var code = body['class'] != null && body['class'] !== '' ? cleanClass(body['class']) : '';
            if (!space) {
                if (!code) fail('수업 코드 형식이 올바르지 않음 (예: 2-4821).');
                var look = await getOrNull('labClassCodes/' + code);   // 찾기 기간이 지나면 규칙이 막음 → 못 찾음
                if (!look || !isSpace(look.space) || (look.joinUntil && new Date(look.joinUntil) < db.now())) return null;
                space = look.space;
            }
            var c = await db.get('labClasses/' + space, { cache: cached });
            if (!c || (code && c.classCode !== code)) return null;
            return Object.assign({ space: space }, c);
        }
        function aiLimitOf(c) { var n = Number(c && c.aiLimit); return c && c.aiLimit != null && isFinite(n) ? n : AI.LIMIT_DEFAULT; }   // 예전 수업(칸 없음)은 기본 20
        function aiSeatOf(c) { var n = Number(c && c.aiSeat); return c && c.aiSeat != null && isFinite(n) && n > 0 ? n : 0; }   // 학생(기기) 한 명 한도, 0 = 따로 없음(조 한도만)
        function publicClass(c) {
            return { ok: true, classCode: c.classCode, space: c.space, ban: c.ban, nStudents: c.nStudents, groupSize: c.groupSize, exp: c.exp,
                groups: c.groups || [], aiLimit: aiLimitOf(c), aiSeat: aiSeatOf(c), created: iso(c.createdAt), expireAt: iso(c.expireAt), mode: c.mode === 'team' ? 'team' : '', setup: c.setup || null,
                flow: c.flow === 'hd' ? 'hd' : '',   // 진행 방법: 'hd' = 가설연역 6단계, '' = 7단계(예전 수업 포함)
                stage: c.stage == null || !isFinite(Number(c.stage)) ? null : Number(c.stage),
                done: c.done === true, doneAt: c.done === true && c.doneAt ? iso(c.doneAt) : '',
                // 🎬 발표 보기 설명 화면 (없으면 이 수업은 설명 화면을 안 씀 → 학생 화면 답 가리기 없음)
                lesson: lessonOut(c.lesson), lessonOpen: Array.isArray(c.lessonOpen) ? c.lessonOpen.slice(0, LESSON_OPEN_MAX) : [] };
        }
        // ----- 팀 이름으로 입장 (mode 'team') -----
        async function teamList(c, live) {
            return (await db.query('labClasses/' + c.space + '/teams', [], live ? { live: true } : undefined)).map(function (r) { return { jo: Number(r.id), name: String(r.data.name || ''), key: String(r.data.key || ''), uid: String(r.data.uid || ''), at: iso(r.data.createdAt) }; })
                .filter(function (t) { return t.jo >= 1; }).sort(function (a, x) { return a.jo - x.jo; });
        }
        async function teamJoin(b, auth) {
            needUid(auth);
            var c = await findClass(b, false);
            if (!c) fail('그 수업을 찾지 못함. 선생님이 보여 준 QR 을 다시 찍기.');
            if (c.mode !== 'team') fail('이 수업은 팀 이름으로 들어가는 수업이 아님.');
            var name = cleanTeamName(b.name), key = teamKey(name);
            if (!key) fail('팀 이름을 넣기 (12글자까지).');
            var device = String(b.device || '');
            for (var round = 0; round < 3; round++) {
                var teams = await teamList(c);
                var mine = teams.filter(function (t) { return t.uid === auth.uid; })[0];
                if (mine) {   // 이 폰은 이미 팀이 있음 → 그 팀으로 (새로고침·다시 들어오기)
                    var g0 = (c.groups || []).filter(function (x) { return Number(x.jo) === mine.jo; })[0];
                    return { ok: true, again: true, jo: mine.jo, num: 1, name: mine.name, group: g0 ? g0.code : '' };
                }
                var same = teams.filter(function (t) { return t.key === key; })[0];
                if (same && same.uid === '') {
                    // 🔁 선생님이 이 팀 자리를 풀어 둠 (폰을 바꿨거나 기억을 잃은 팀, 6차 상 1) → 같은 이름으로 들어온 이 폰이 그 자리(조 번호)를 이어 받음
                    var gs = (c.groups || []).filter(function (x) { return Number(x.jo) === same.jo; })[0];
                    try { await db.update('labClasses/' + c.space + '/teams/' + same.jo, { uid: auth.uid, device: DEVICE_RE.test(device) ? device : '' }); }
                    catch (e) { if (!/permission|insufficient/i.test(String(e && (e.code || '') + (e.message || '')))) throw e; continue; }   // 같은 순간 다른 폰이 잡음
                    return { ok: true, takeover: true, jo: same.jo, num: 1, name: same.name, group: gs ? gs.code : '', prev: gs ? await lastTeamItem(c, gs.code) : null };
                }
                if (same) { var er = new Error('같은 이름의 팀이 벌써 있음. 우리 팀이 맞으면 선생님께 팀 이름을 말하기 — 선생님이 팀 자리를 이 폰으로 넘겨 줄 수 있음. 다른 팀이면 다른 이름을 정하기 (예: 이름 뒤에 숫자).'); er.userError = true; er.sameName = true; throw er; }
                var used = {}; teams.forEach(function (t) { used[t.jo] = 1; });
                var g = (c.groups || []).filter(function (x) { return !used[Number(x.jo)]; })[0];
                if (!g) fail('팀 자리가 다 참 (' + (c.groups || []).length + '팀). 선생님께 알리기.');
                try {
                    await db.set('labClasses/' + c.space + '/teams/' + g.jo, { name: name, key: key, uid: auth.uid, device: DEVICE_RE.test(device) ? device : '', createdAt: db.stamp(), expireAt: classExpire(c) }, { create: true });
                    return { ok: true, jo: Number(g.jo), num: 1, name: name, group: g.code };
                } catch (e) {
                    if (!(e && (e.exists || /permission|insufficient|already/i.test(String(e.code || '') + String(e.message || ''))))) throw e;   // 같은 순간 다른 팀이 그 자리를 잡음 → 다시
                }
            }
            fail('팀 자리를 잡지 못함. 다시 누르기.');
        }
        // 그 팀의 가장 최근 팀 줄 (자리를 넘겨 받은 새 폰이 점수·측정을 이어 가도록 — 같은 수업 공간의 줄은 학생도 읽을 수 있음)
        async function lastTeamItem(c, group) {
            var rows = await db.query(itemsPath(c.space), [['exp', c.exp], ['group', group]]), best = null;
            rows.forEach(function (r) { if (r.data && Number(r.data.n) && (!best || String(r.data.sentAt) > String(best.sentAt))) best = r.data; });
            return best ? { data: String(best.data || ''), sentAt: String(best.sentAt || '') } : null;
        }
        // 교사: 팀 자리를 새 폰에 넘기기 (6차 상 1) — 그 팀 자리의 폰(uid)만 풀고 이름·조 번호는 그대로. 같은 이름으로 들어오는 폰이 이어 받음
        async function teamRelease(b, auth) {
            var c = await ownedClass(b, auth);
            if (c.mode !== 'team') fail('팀 이름 수업이 아님.');
            var jo = Math.round(Number(b.jo));
            if (!(jo >= 1 && jo <= (c.groups || []).length)) fail('팀 번호가 올바르지 않음.');
            var t = await db.get('labClasses/' + c.space + '/teams/' + jo);
            if (!t) fail('아직 그 자리에 들어온 팀이 없음.');
            await db.update('labClasses/' + c.space + '/teams/' + jo, { uid: '', device: '' });
            return { ok: true, jo: jo, name: String(t.name || '') };
        }
        // 수업 정보 다시 받기 (선생님이 행사 설정을 고친 뒤: 저장해 둔 것을 쓰지 않고 새로 읽음)
        async function classInfo(b) {
            var c = await findClass(b, false);
            if (!c) return { ok: false, error: '그 수업을 찾지 못함.' };
            return publicClass(c);
        }
        // 교사: 학생에게 열 단계 수 (1 = 첫 단계만, 99 = 모두). 학생 화면은 수업 문서를 실시간으로 듣고 잠금·이동 (js/class-share.js)
        async function classStage(b, auth) {
            var c = await teachClass(b, auth);
            var st = numIn(b.stage, 1, STAGE_ALL, '열 단계');
            if (st % 1) fail('열 단계는 정수로 넣기.');
            await db.update('labClasses/' + c.space, { stage: st });
            return { ok: true, stage: st };
        }
        /* 교사: 🎬 발표 보기의 설명 장 상태 (js/class-teacher.js). 학생 화면(js/class-share.js)이 수업 문서를 듣고
           lesson.on 이면 '👀 앞 화면을 봐요' 띠, lessonOpen 에 없는 key 의 답([data-lesson-answer])은 가림. 장을 넘길 때마다 한 번 씀 */
        async function classLesson(b, auth) {
            var c = await teachClass(b, auth);
            var L = b.lesson && typeof b.lesson === 'object' ? b.lesson : {};
            var i = Math.round(Number(L.i));
            var lesson = { on: L.on === true, stage: STAGE_KEY_RE.test(String(L.stage || '')) ? String(L.stage) : '', i: isFinite(i) && i >= 0 && i < 200 ? i : 0,
                key: LESSON_KEY_RE.test(String(L.key || '')) ? String(L.key) : '', reveal: L.reveal === true, mode: L.mode === 'phone' ? 'phone' : 'look', at: db.stamp() };
            // 띄운 장이 응답 물음이면 물음 글·고를 답 (정답은 넣지 않음 — 학생에게 미리 보이지 않게)
            var q = cleanQ(L.q);
            if (q && lesson.on && RESP_KEY_RE.test(lesson.key)) lesson.q = q;
            var fresh = await db.get('labClasses/' + c.space, { cache: false }) || c;
            var open = Array.isArray(fresh.lessonOpen) ? fresh.lessonOpen.slice(0, LESSON_OPEN_MAX) : [];
            var add = (Array.isArray(b.open) ? b.open : []).map(String).filter(function (k, j, arr) { return LESSON_KEY_RE.test(k) && open.indexOf(k) < 0 && arr.indexOf(k) === j; });
            var up = { lesson: lesson };
            if (add.length) { open = open.concat(add).slice(0, LESSON_OPEN_MAX); up.lessonOpen = open; }
            else if (!Array.isArray(fresh.lessonOpen)) up.lessonOpen = open;
            await db.update('labClasses/' + c.space, up);
            return { ok: true, lesson: lessonOut(lesson), lessonOpen: open };
        }
        // 교사: '✅ 수업 마치기' 표시 (저절로 판단하지 않음, 되돌릴 수 있음). 학생 화면은 그대로 둠
        // 마치면 도전 장면(사진·영상)은 바로 지움 (2026-11-23 선생님 결정 '수업이 끝나면 지워져요' — 되돌려도 돌아오지 않음)
        async function classDone(b, auth) {
            var c = await teachClass(b, auth);
            var done = b.done === true || b.done === 'true';
            await db.update('labClasses/' + c.space, { done: done, doneAt: done ? db.stamp() : null });
            var gone = done && !c.viaBoard ? await mediaClear(c) : 0;   // 📺 전자칠판은 사진·영상을 못 읽음 → 정리 작업(7일)이 지움
            return { ok: true, done: done, mediaDeleted: gone };
        }
        share(K, { aiLimitOf: aiLimitOf, aiSeatOf: aiSeatOf, classDone: classDone, classInfo: classInfo, classLesson: classLesson, classStage: classStage,
            findClass: findClass, publicClass: publicClass, teamJoin: teamJoin, teamList: teamList, teamRelease: teamRelease });
    }
    // ── 부분: 도전 장면 사진 · 영상 ──
    function partMedia(K) {
        var db = K.db;
        var findClass = lend(K, 'findClass'), getOrNull = lend(K, 'getOrNull'), needUid = lend(K, 'needUid'), ownedClass = lend(K, 'ownedClass');
        /* ---------- 🎯 도전 장면 (필름통 로켓 팀 수업): labClasses/{수업}/media/{조}~{t1|t2}~{photo|video} ----------
           그 팀 자리(teams/{조})를 잡은 폰만 쓰고 고침(다시 도전하면 덮어씀), 주인 교사만 읽고 지움(규칙). 결과판은 누를 때만 하나씩 읽음 */
        function mediaPath(c, jo, part, kind) { return 'labClasses/' + c.space + '/media/' + jo + '~' + part + '~' + kind; }
        function mediaArgs(b) {
            var jo = numIn(b.jo, 1, 99, '팀'), part = String(b.part || ''), kind = String(b.kind || '');
            if (jo % 1 || !/^t[12]$/.test(part) || !/^(photo|video|gif)$/.test(kind)) fail('도전 장면 번호가 올바르지 않음.');
            return { jo: jo, part: part, kind: kind };
        }
        async function mediaSave(b, auth) {
            needUid(auth);
            var c = await findClass(b, false);   // 저장해 둔 것 말고 새로 (방금 수업을 마쳤는지)
            if (!c) fail('그 수업을 찾지 못함.');
            if (c.mode !== 'team') fail('도전 장면은 팀 이름으로 들어가는 수업에서만 보냄.');
            if (c.done) fail('수업이 끝나 도전 장면을 받지 않음.');
            var a = mediaArgs(b), data = String(b.data || '');
            var team = await getOrNull('labClasses/' + c.space + '/teams/' + a.jo);
            if (!team || team.uid !== auth.uid) fail('우리 팀 폰에서만 보낼 수 있음.');
            if (!MEDIA_RE[a.kind].test(data)) fail(a.kind === 'photo' ? '사진은 JPEG·WebP 만 보냄.' : a.kind === 'gif' ? '움직이는 그림은 GIF 만 보냄.' : '영상은 WebM·MP4 만 보냄.');
            if (data.length > (a.kind === 'photo' ? MEDIA.PHOTO_CHARS : MEDIA.VIDEO_CHARS)) fail('도전 장면이 너무 큼.');
            await db.set(mediaPath(c, a.jo, a.part, a.kind), { jo: a.jo, part: a.part, kind: a.kind, data: data, masked: true, uid: auth.uid, at: db.stamp(),
                expireAt: new Date(db.now().getTime() + MEDIA.DAYS * 86400000) });
            return { ok: true };
        }
        async function mediaGet(b, auth) {
            var c = await ownedClass(b, auth), a = mediaArgs(b);
            var d = await getOrNull(mediaPath(c, a.jo, a.part, a.kind));
            if (!d) return { ok: true, media: null };
            return { ok: true, media: { jo: a.jo, part: a.part, kind: a.kind, data: String(d.data || ''), at: iso(d.at) } };
        }
        async function mediaClear(c) {
            var rows = await db.query('labClasses/' + c.space + '/media', []);
            for (var i = 0; i < rows.length; i++) await db.del('labClasses/' + c.space + '/media/' + rows[i].id);
            return rows.length;
        }
        share(K, { mediaClear: mediaClear, mediaGet: mediaGet, mediaSave: mediaSave });
    }
    // ── 부분: 설명 장 응답 ──
    function partAnswers(K) {
        var db = K.db;
        var classExpire = lend(K, 'classExpire'), needUid = lend(K, 'needUid'), seatOf = lend(K, 'seatOf'), teachClass = lend(K, 'teachClass');
        /* ---------- 📱 응답 물음 (③): 학생 기기마다 띄운 물음의 답 하나. 그 물음을 띄운 동안만 쓰고(규칙도 확인), 같은 문서를 고쳐 씀(2초에 한 번까지) ---------- */
        function answerPath(c, key, jo, num, phone) { return 'labClasses/' + c.space + '/answers/' + key + '~' + jo + '-' + num + (phone ? '-p' : ''); }
        async function answerSave(b, auth) {
            needUid(auth);
            var s = await seatOf(b), c = await db.get('labClasses/' + s.c.space, { cache: false }) || s.c;
            var key = String(b.key || ''), L = c.lesson || {}, q = cleanQ(L.q);
            if (!RESP_KEY_RE.test(key) || !L.on || L.key !== key || !q) fail('선생님이 지금 띄운 물음이 아님. 앞 화면 보기.');
            var doc = { key: key, jo: s.jo, num: s.num, uid: auth.uid, at: db.stamp(), expireAt: classExpire(s.c) };
            if (q.type === 'pick') {
                var ch = Math.round(Number(b.choice));
                if (!(ch >= 0 && ch < q.choices.length)) fail('고를 답이 올바르지 않음.');
                doc.choice = ch;
            } else {
                var t = text(String(b.text == null ? '' : b.text).trim(), RESP.ANSWER).trim();
                if (!t) fail('답을 적기.');
                doc.text = t;
            }
            var path = answerPath(s.c, key, s.jo, s.num, !!b.phone), old = null;
            try { old = await db.get(path); } catch (e) { old = null; }   // 다른 기기가 쓴 문서는 규칙이 읽기를 막음 → 쓰기에서도 막힘
            if (old && old.uid && old.uid !== auth.uid) fail('이 자리는 다른 기기가 답함. 조·번호를 확인하기.');
            if (old && old.at instanceof Date && db.now().getTime() - old.at.getTime() < RESP.GAP_MS) fail('조금 뒤에 다시 누르기.');
            await db.set(path, doc);
            return { ok: true };
        }
        async function answerMine(b, auth) {
            needUid(auth);
            var s = await seatOf(b), key = String(b.key || '');
            if (!RESP_KEY_RE.test(key)) fail('물음 번호가 올바르지 않음.');
            var d = null; try { d = await db.get(answerPath(s.c, key, s.jo, s.num, !!b.phone)); } catch (e) { d = null; }
            if (!d || d.uid !== auth.uid) return { ok: true, answer: null };
            return { ok: true, answer: d.choice != null ? { choice: d.choice } : { text: String(d.text || '') } };
        }
        // 교사: 한 물음의 답 모두 (발표 보기 프로젝터 모음, 실시간 — Firestore 는 듣고 있는 동안 읽기 한 번씩)
        async function answerList(b, auth) {
            var c = await teachClass(b, auth), key = String(b.key || '');
            if (!RESP_KEY_RE.test(key)) fail('물음 번호가 올바르지 않음.');
            var rows = await db.query('labClasses/' + c.space + '/answers', [['key', key]], { live: true });
            return { ok: true, answers: rows.map(function (r) { var x = r.data; return { seat: String(r.id).split('~')[1] || '', jo: Number(x.jo), num: Number(x.num), choice: x.choice == null ? null : Number(x.choice), text: x.text == null ? null : String(x.text), at: iso(x.at) }; })
                .sort(function (a, z) { return a.jo - z.jo || a.num - z.num || a.seat.localeCompare(z.seat); }) };
        }
        share(K, { answerList: answerList, answerMine: answerMine, answerSave: answerSave });
    }
    // ── 부분: 편집 자료 (설명 장 · 그림 · 페이지 글 · 사이트 낱말) ──
    function partEdits(K) {
        var db = K.db;
        var boardOf = lend(K, 'boardOf'), findClass = lend(K, 'findClass'), getOrNull = lend(K, 'getOrNull');
        /* ---------- 📖 선생님이 고친 수업 자료 (projects/lesson-editor.html, 그리는 쪽 js/lesson-slides.js applyEdit) ----------
           lessonEdits/{교사 uid}/exps/{실험}: 그 교사 본인만 읽고 씀(규칙), 학생은 읽지 않음. 교사 자료라 expireAt 없음(정리 작업 대상 아님).
           여기서는 모양·길이만 거름 — 화면에 그릴 때 js/lesson-slides.js 가 허용 태그만 남김(규칙으로 바로 쓴 글도 그렇게) */
        function needGoogle(auth) { if (!auth || !auth.google || !auth.uid) fail('선생님 구글 로그인이 필요함.'); }
        function lessonEditPath(auth, exp) { return 'lessonEdits/' + auth.uid + '/exps/' + exp; }
        function lessonExp(b) { var e = String(b.exp || ''); if (!LESSON_EXP_RE.test(e)) fail('실험 이름이 올바르지 않음.'); return e; }
        function cleanLessonEntry(x) {
            if (!x || typeof x !== 'object') return null;
            var o = {};
            var fields = function (src, dst) {
                Object.keys(LESSON_EDIT.FIELD).forEach(function (f) { if (typeof src[f] === 'string') dst[f] = block(src[f], LESSON_EDIT.FIELD[f]); });
                // 그림: 'my-img:<id>'(내 계정 그림 문서) 또는 ''(빼기, 기본 장만)
                ['img', 'revealImg'].forEach(function (f) { if (typeof src[f] === 'string' && (LESSON_IMG_REF_RE.test(src[f]) || (src[f] === '' && dst !== o))) dst[f] = src[f]; });
                if (src.vars && typeof src.vars === 'object') {
                    dst.vars = { change: text(src.vars.change, LESSON_EDIT.VAR), measure: text(src.vars.measure, LESSON_EDIT.VAR), predict: text(src.vars.predict, LESSON_EDIT.VAR),
                        keep: (Array.isArray(src.vars.keep) ? src.vars.keep : []).slice(0, LESSON_EDIT.KEEP).map(function (k) { return text(k, LESSON_EDIT.VAR); }) };
                }
            };
            if (x.add != null) {
                if (!LESSON_NEW_KEY_RE.test(String(x.add)) || LESSON_KINDS.indexOf(String(x.kind)) < 0) return null;
                o.add = String(x.add); o.kind = String(x.kind); fields(x, o);
                if (x.hide === true) o.hide = true;   // 새 장도 숨겨 둠 (2026-12-11)
                // 📱 응답 물음 (③): 고르기(답 2~6개·정답 번호 또는 -1) / 짧은 글
                var r = x.resp;
                if (r && typeof r === 'object' && (r.type === 'pick' || r.type === 'text')) {
                    o.resp = { type: r.type };
                    if (r.type === 'pick') {
                        var ch = (Array.isArray(r.choices) ? r.choices : []).slice(0, RESP.CHOICES).map(function (c) { return text(c, RESP.CHOICE).trim(); }).filter(Boolean);
                        var an = Math.round(Number(r.answer));
                        if (ch.length >= 2) { o.resp.choices = ch; o.resp.answer = an >= 0 && an < ch.length ? an : -1; } else delete o.resp;
                    }
                }
                return o;
            }
            if (!LESSON_REF_RE.test(String(x.ref || ''))) return null;
            o.ref = String(x.ref);
            if (x.of != null) o.of = text(x.of, LESSON_EDIT.FIELD.title);
            if (x.hide === true) o.hide = true;
            if (x.set && typeof x.set === 'object') { o.set = {}; fields(x.set, o.set); if (!Object.keys(o.set).length) delete o.set; }
            return o;
        }
        // 📺 전자칠판: 연결한 선생님이 고친 자료를 씀 (규칙도 그 선생님 자료 읽기만 허락)
        async function editAuth(auth) {
            if (auth && auth.google) return auth;
            var bd = await boardOf(auth);
            if (!bd || !bd.owner) fail('선생님 구글 로그인이 필요함.');
            return { uid: String(bd.owner), google: true, viaBoard: true };
        }
        async function lessonEditGet(b, auth) {
            auth = await editAuth(auth);
            var d = await db.get(lessonEditPath(auth, lessonExp(b)));
            return { ok: true, edit: d ? { v: 1, exp: d.exp, stages: d.stages || {}, updatedAt: iso(d.updatedAt) } : null };
        }
        async function lessonEditSave(b, auth) {
            needGoogle(auth);
            var exp = lessonExp(b), e = b.edit && typeof b.edit === 'object' ? b.edit : null;
            if (!e || !e.stages || typeof e.stages !== 'object' || Array.isArray(e.stages)) fail('고친 자료 모양이 올바르지 않음.');
            var stages = {}, keys = Object.keys(e.stages);
            if (keys.length > LESSON_EDIT.STAGES) fail('단계가 너무 많음.');
            keys.forEach(function (sk) {
                if (!STAGE_KEY_RE.test(sk) || !Array.isArray(e.stages[sk])) return;
                if (e.stages[sk].length > LESSON_EDIT.SLIDES) fail('한 단계의 장은 ' + LESSON_EDIT.SLIDES + '장까지임.');
                stages[sk] = e.stages[sk].map(cleanLessonEntry).filter(Boolean);
            });
            if (JSON.stringify(stages).length > LESSON_EDIT.BYTES) fail('고친 자료가 너무 큼. 긴 글을 줄이기.');
            await db.set(lessonEditPath(auth, exp), { v: 1, exp: exp, stages: stages, updatedAt: db.stamp() });
            // 저장한 자료에서 더 쓰지 않는 그림은 지움 (올리고 저장하지 않은 그림·바꾼 그림의 옛 것)
            var used = refsOf(stages), imgs = await db.query(lessonImgColl(auth), [['exp', exp]]), gone = 0;
            for (var i = 0; i < imgs.length; i++) if (!used[imgs[i].id]) { await db.del(lessonImgColl(auth) + '/' + imgs[i].id); gone++; }
            return { ok: true, imagesRemoved: gone };
        }
        async function lessonEditReset(b, auth) {
            needGoogle(auth);
            var exp = lessonExp(b);
            await db.del(lessonEditPath(auth, exp));
            // 그 실험에 올린 그림도 함께 지움
            var imgs = await db.query(lessonImgColl(auth), [['exp', exp]]);
            for (var i = 0; i < imgs.length; i++) await db.del(lessonImgColl(auth) + '/' + imgs[i].id);
            return { ok: true, images: imgs.length };
        }
        // ---------- 내가 바꾼 그림 ----------
        function lessonImgColl(auth) { return 'lessonEdits/' + auth.uid + '/imgs'; }
        function refsOf(stages) {
            var ids = {};
            Object.keys(stages || {}).forEach(function (k) { (stages[k] || []).forEach(function (x) {
                [x, x && x.set].forEach(function (o) { if (o) ['img', 'revealImg'].forEach(function (f) { if (LESSON_IMG_REF_RE.test(String(o[f] || ''))) ids[o[f].slice(7)] = 1; }); });
            }); });
            return ids;
        }
        async function lessonImgSave(b, auth) {
            needGoogle(auth);
            var exp = lessonExp(b), data = String(b.data || '');
            if (!LESSON_IMG_DATA_RE.test(data)) fail('그림은 WebP·JPEG·PNG 만 올릴 수 있음.');
            if (data.length > LESSON_IMG.CHARS) fail('그림이 너무 큼 (300KB 아래로 줄이기).');
            var w = Math.round(Number(b.w)), h = Math.round(Number(b.h));
            if (!(w >= 1 && w <= LESSON_IMG.SIDE && h >= 1 && h <= LESSON_IMG.SIDE)) fail('그림 크기가 올바르지 않음.');
            var have = await db.query(lessonImgColl(auth), [['exp', exp]]);
            if (have.length >= LESSON_IMG.PER_EXP) fail('한 실험에 그림은 ' + LESSON_IMG.PER_EXP + '장까지임. 안 쓰는 그림은 저장할 때 저절로 지워짐.');
            var id = 'i' + randomChars(15);
            await db.set(lessonImgColl(auth) + '/' + id, { exp: exp, data: data, w: w, h: h, createdAt: db.stamp() });
            return { ok: true, id: id, ref: 'my-img:' + id };
        }
        async function lessonImgGet(b, auth) {
            auth = await editAuth(auth);
            var id = String(b.id || '');
            if (!LESSON_IMG_ID_RE.test(id)) fail('그림 번호가 올바르지 않음.');
            var d = await db.get(lessonImgColl(auth) + '/' + id);
            if (!d) return { ok: false, error: '그 그림을 찾지 못함.' };
            return { ok: true, id: id, data: String(d.data || ''), w: d.w, h: d.h, exp: d.exp };
        }
        // ---------- ✏️ 실험 페이지 글 고치기 (2026-12-09 선생님 "웹페이지를 직접 편집할 수 있는 기능도", js/page-edit.js) ----------
        // 선생님 계정 pageEdits/{uid}/pages/{page} 에 페이지마다 하나: 글 바꾸기·칸 숨기기 목록(ops). 그 선생님 수업(?c=)으로 연 학생 화면이 덮어씀.
        // 사이트 코드는 그대로 — 측정·계산은 바꾸지 않고 글자(textContent)와 숨기기만. 학생 화면은 글자로만 넣음(HTML 아님)
        var PAGE_KEY_RE = /^[a-z0-9-]{1,40}$/, PAGE_TAG_RE = /^[a-z][a-z0-9]{0,10}$/, PAGE_NEAR_RE = /^[A-Za-z][\w-]{0,60}$/, PAGE_OPS = 200, PAGE_TEXT = 400;
        function pageKey(b) { var k = String(b.page || ''); if (!PAGE_KEY_RE.test(k)) fail('페이지 이름이 올바르지 않음.'); return k; }
        function pageEditPath(uid, page) { return 'pageEdits/' + uid + '/pages/' + page; }
        function cleanPageOp(x, withImg) {
            if (!x || typeof x !== 'object') return null;
            var of = String(x.of == null ? '' : x.of).replace(/\s+/g, ' ').trim().slice(0, PAGE_TEXT), tag = String(x.tag || '');
            if (!of || !PAGE_TAG_RE.test(tag)) return null;
            var o = { of: of, tag: tag, near: PAGE_NEAR_RE.test(String(x.near || '')) ? String(x.near) : '', n: Math.max(0, Math.min(50, Math.round(Number(x.n)) || 0)) };
            if (x.hide === true) o.hide = true;
            else if (withImg === true && PAGE_IMG_ID_RE.test(String(x.img || ''))) o.img = String(x.img);   // 🖼 그림 바꾸기 (사이트 전체 목록에는 없음)
            else if (typeof x.text === 'string') { o.text = x.text.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').slice(0, PAGE_TEXT); if (!o.text.trim()) return null; }
            else return null;
            return o;
        }
        function cleanPageOps(list) {
            if (!Array.isArray(list)) fail('고친 내용 모양이 올바르지 않음.');
            if (list.length > PAGE_OPS) fail('한 페이지에 고친 곳은 ' + PAGE_OPS + '곳까지임.');
            return list.map(pageOpImg).filter(Boolean);
        }
        function pageOpImg(x) { return cleanPageOp(x, true); }
        // ---------- 🖼 실험 페이지 그림 바꾸기 (2026-12-15 선생님 '편집 3차'): 그림 하나 = pageEdits/{uid}/imgs/{id} { page, data, createdAt } ----------
        // 선생님 기기에서 줄인 WebP·JPEG·PNG data URL(300KB 아래), 글 목록(ops)에는 { img: id } 만. 학생 화면은 수업 주인 선생님 그림을 하나씩 읽음
        var PAGE_IMG_ID_RE = /^p[a-z0-9]{15}$/, PAGE_IMG_PER = 20;
        function pageImgColl(uid) { return 'pageEdits/' + uid + '/imgs'; }
        function pageImgIds(ops) { var ids = {}; (ops || []).forEach(function (o) { if (o && o.img) ids[o.img] = 1; }); return Object.keys(ids).slice(0, PAGE_IMG_PER); }
        async function pageImgsFor(uid, page, ops) {
            var out = {}, ids = pageImgIds(ops);
            for (var i = 0; i < ids.length; i++) {
                var d = await getOrNull(pageImgColl(uid) + '/' + ids[i]);
                if (d && d.page === page && LESSON_IMG_DATA_RE.test(String(d.data || ''))) out[ids[i]] = String(d.data);
            }
            return out;
        }
        async function pageImgSave(b, auth) {
            needGoogle(auth);
            var page = pageKey(b), data = String(b.data || '');
            if (!LESSON_IMG_DATA_RE.test(data)) fail('그림은 WebP·JPEG·PNG 만 올릴 수 있음.');
            if (data.length > LESSON_IMG.CHARS) fail('그림이 너무 큼 (300KB 아래로 줄이기).');
            var have = await db.query(pageImgColl(auth.uid), [['page', page]]);
            if (have.length >= PAGE_IMG_PER) fail('한 페이지에 그림은 ' + PAGE_IMG_PER + '장까지임. 안 쓰는 그림은 저장할 때 저절로 지워짐.');
            var id = 'p' + randomChars(15);
            await db.set(pageImgColl(auth.uid) + '/' + id, { page: page, data: data, createdAt: db.stamp() });
            return { ok: true, id: id };
        }
        // 저장·되돌리기 때 이 페이지에서 안 쓰는 그림 지우기
        async function pageImgClean(uid, page, ops) {
            var used = {}; pageImgIds(ops).forEach(function (id) { used[id] = 1; });
            var have = await db.query(pageImgColl(uid), [['page', page]]);
            for (var i = 0; i < have.length; i++) if (!used[have[i].id]) await db.del(pageImgColl(uid) + '/' + have[i].id);
        }
        async function pageEditGet(b, auth) {
            needGoogle(auth);
            var page = pageKey(b), d = await db.get(pageEditPath(auth.uid, page));
            var ops = d && Array.isArray(d.ops) ? d.ops.map(pageOpImg).filter(Boolean) : [];
            return { ok: true, ops: ops, imgs: await pageImgsFor(auth.uid, page, ops), updatedAt: d ? iso(d.updatedAt) : '' };
        }
        async function pageEditSave(b, auth) {
            needGoogle(auth);
            var page = pageKey(b), ops = cleanPageOps(b.ops);
            if (!ops.length) await db.del(pageEditPath(auth.uid, page));
            else await db.set(pageEditPath(auth.uid, page), { v: 1, page: page, ops: ops, updatedAt: db.stamp() });
            await pageImgClean(auth.uid, page, ops);
            return { ok: true, ops: ops.length };
        }
        async function pageEditReset(b, auth) {
            needGoogle(auth);
            var page = pageKey(b);
            await db.del(pageEditPath(auth.uid, page));
            await pageImgClean(auth.uid, page, []);
            return { ok: true };
        }
        async function pageEditList(b, auth) {
            needGoogle(auth);
            var rows = await db.query('pageEdits/' + auth.uid + '/pages', []);
            return { ok: true, edits: rows.map(function (r) { return { page: r.id, n: Array.isArray(r.data.ops) ? r.data.ops.length : 0, updatedAt: iso(r.data.updatedAt) }; }) };
        }
        // ---------- 🌐 사이트 전체 고치기 (2026-12-14 선생님 "전역 수정", js/edit-chat.js · js/site-edit.js) ----------
        // 문서 하나 siteEdits/site = { words: [{from,to}] (모든 페이지 글자 바꾸기), pages: { 페이지: ops } }. 누구나 읽고(js/site-edit.js 가 REST 로),
        // 쓰기는 사이트 관리 교사만(규칙 isTeacher). 교사 자료라 expireAt 없음
        var SITE_WORDS = 100, SITE_WORD = 60, SITE_PAGES = 60;
        function cleanSiteWords(list) {
            if (!Array.isArray(list)) return [];
            return list.slice(0, SITE_WORDS).map(function (w) {
                if (!w || typeof w !== 'object') return null;
                var from = String(w.from == null ? '' : w.from).replace(/\s+/g, ' ').trim().slice(0, SITE_WORD), to = String(w.to == null ? '' : w.to).replace(/[\u0000-\u001f]/g, ' ').slice(0, SITE_WORD);
                return from.length >= 2 && from !== to ? { from: from, to: to } : null;
            }).filter(Boolean);
        }
        function cleanSitePages(pages) {
            var out = {};
            if (!pages || typeof pages !== 'object' || Array.isArray(pages)) return out;
            Object.keys(pages).slice(0, SITE_PAGES).forEach(function (k) {
                if (!PAGE_KEY_RE.test(k) || !Array.isArray(pages[k])) return;
                var ops = pages[k].slice(0, PAGE_OPS).map(cleanPageOp).filter(Boolean);
                if (ops.length) out[k] = ops;
            });
            return out;
        }
        async function siteEditGet() {
            var d = await getOrNull('siteEdits/site');
            return { ok: true, words: cleanSiteWords(d && d.words), pages: cleanSitePages(d && d.pages), updatedAt: d ? iso(d.updatedAt) : '' };
        }
        async function siteEditSave(b, auth) {
            needGoogle(auth);
            if (auth.teacher === false) fail('사이트 관리 교사 계정만 사이트 전체를 고칠 수 있음.');
            var words = cleanSiteWords(b.words), pages = cleanSitePages(b.pages);
            if (!words.length && !Object.keys(pages).length) { await db.del('siteEdits/site'); return { ok: true, words: 0, pages: 0 }; }
            await db.set('siteEdits/site', { v: 1, words: words, pages: pages, updatedAt: db.stamp() });
            return { ok: true, words: words.length, pages: Object.keys(pages).length };
        }
        // 학생 화면: 이 수업을 만든 선생님이 이 페이지를 고쳐 뒀으면 그 목록 (없으면 빈 목록)
        async function pageEditForClass(b) {
            var page = pageKey(b), c = await findClass(b, true);
            if (!c || !c.owner) return { ok: true, ops: [] };
            var d = await getOrNull(pageEditPath(c.owner, page));
            var ops = d && Array.isArray(d.ops) ? d.ops.map(pageOpImg).filter(Boolean) : [];
            return { ok: true, ops: ops, imgs: await pageImgsFor(c.owner, page, ops) };
        }
        // 어느 실험에 고친 자료가 있는지 (편집 화면의 실험 고르기 카드에 '✏️ 고침' 표시)
        async function lessonEditList(b, auth) {
            needGoogle(auth);
            var rows = await db.query('lessonEdits/' + auth.uid + '/exps', []);
            return { ok: true, edits: rows.map(function (r) { return { exp: r.id, updatedAt: iso(r.data.updatedAt) }; }) };
        }
        share(K, { lessonEditGet: lessonEditGet, lessonEditList: lessonEditList, lessonEditReset: lessonEditReset, lessonEditSave: lessonEditSave,
            lessonImgGet: lessonImgGet, lessonImgSave: lessonImgSave, needGoogle: needGoogle, pageEditForClass: pageEditForClass, pageEditGet: pageEditGet,
            pageEditList: pageEditList, pageEditReset: pageEditReset, pageEditSave: pageEditSave, pageImgSave: pageImgSave, siteEditGet: siteEditGet,
            siteEditSave: siteEditSave });
    }
    // ── 부분: 평가 계획서 ──
    function partAssess(K) {
        var db = K.db;
        var needGoogle = lend(K, 'needGoogle');
        // ---------- 📝 평가 계획서·채점 기준표 (선생님 구글 계정에 실험·방법마다 하나, 본인만) ----------
        // 내용 모양은 화면(js/assess-plan.js normalize)이 맞추고, 여기서는 JSON 글 크기만 봄. 교사 자료라 expireAt 없음
        var ASSESS_ID_RE = /^[a-z0-9]{1,20}(-hd)?$/, ASSESS_CHARS = 60000;
        function assessId(b) { var e = String(b.id || ''); if (!ASSESS_ID_RE.test(e)) fail('평가 계획서 이름이 올바르지 않음.'); return e; }
        function assessPath(auth, id) { return 'assessPlans/' + auth.uid + '/plans/' + id; }
        async function assessPlanGet(b, auth) {
            needGoogle(auth);
            var d = await db.get(assessPath(auth, assessId(b)));
            var plan = null;
            if (d) { try { plan = JSON.parse(String(d.plan || 'null')); } catch (e) { plan = null; } }
            return { ok: true, plan: plan, updatedAt: d ? iso(d.updatedAt) : '' };
        }
        async function assessPlanSave(b, auth) {
            needGoogle(auth);
            var id = assessId(b);
            if (!b.plan || typeof b.plan !== 'object' || Array.isArray(b.plan)) fail('평가 계획서 모양이 올바르지 않음.');
            var json = JSON.stringify(b.plan);
            if (json.length > ASSESS_CHARS) fail('평가 계획서가 너무 긺. 설명을 조금 줄이기.');
            await db.set(assessPath(auth, id), { v: 1, id: id, plan: json, updatedAt: db.stamp() });
            return { ok: true };
        }
        async function assessPlanReset(b, auth) { needGoogle(auth); await db.del(assessPath(auth, assessId(b))); return { ok: true }; }
        async function assessPlanList(b, auth) {
            needGoogle(auth);
            var rows = await db.query('assessPlans/' + auth.uid + '/plans', []);
            return { ok: true, plans: rows.map(function (r) { return { id: r.id, updatedAt: iso(r.data.updatedAt) }; }) };
        }
        share(K, { assessPlanGet: assessPlanGet, assessPlanList: assessPlanList, assessPlanReset: assessPlanReset, assessPlanSave: assessPlanSave });
    }
    // ── 부분: 수업 흐름 점검 코멘트 ──
    function partFlowNotes(K) {
        var db = K.db;
        var getOrNull = lend(K, 'getOrNull'), needGoogle = lend(K, 'needGoogle');
        /* ---------- 💬 수업 흐름 점검 코멘트 (2026-12-24 선생님 '학생 화면 노트북 화면도 모두 코멘트 달아서 수정할 거야', '점검기능에 통합', 'cli로 연동') ----------
           선생님 구글 계정에 코멘트마다 문서 하나 flowNotes/{uid}/notes/{id} = { v, exp, data(JSON 글: 장 · 화면 · 자리 · 코멘트), state 'open'|'fixed', reply, createdAt, updatedAt }. 교사 자료라 expireAt 없음
           PC 의 Claude Code(tools/flow-notes.cjs)는 전자칠판 연결과 같은 6자리 번호(labBoardPairs)를 받아 보이고, 선생님이 점검 화면에서 그 번호로 승인 → flowLinks/{PC uid} = { owner, code, createdAt, expireAt(180일) }.
           연결된 PC 는 그 선생님 코멘트를 읽고 '고침' 표시만 할 수 있음 (글 · 자리는 못 바꾸고 다른 자료는 못 봄 — firestore.rules) */
        var NOTE_ID_RE = /^n[a-z0-9]{15}$/, NOTE_EXP_RE = /^[a-z0-9]{1,20}$/, NOTE = { TEXT: 1000, DATA: 6000, MAX: 300, DAYS: 180, PAIR_MS: 10 * 60000 };
        function notePath(auth, id) { return 'flowNotes/' + auth.uid + '/notes' + (id ? '/' + id : ''); }
        function noteId(b) { var id = String(b.id || ''); if (!NOTE_ID_RE.test(id)) fail('코멘트 번호가 올바르지 않음.'); return id; }
        function noteOut(id, d) {
            var o = {}; try { o = JSON.parse(String(d.data || '{}')) || {}; } catch (e) { o = {}; }
            return { id: id, exp: String(d.exp || ''), note: o, state: d.state === 'fixed' ? 'fixed' : 'open', reply: String(d.reply || ''), createdAt: iso(d.createdAt), updatedAt: iso(d.updatedAt) };
        }
        async function flowNoteList(b, auth) {
            needGoogle(auth);
            var exp = String(b.exp || ''), rows = await db.query(notePath(auth), exp ? [['exp', exp]] : []);
            return { ok: true, notes: rows.map(function (r) { return noteOut(r.id, r.data); }).sort(function (a, z) { return String(a.createdAt).localeCompare(String(z.createdAt)); }) };
        }
        // 새로 달기(id 없음) · 고치기(id 있음 — 고치면 다시 '고칠 것'으로)
        async function flowNoteSave(b, auth) {
            needGoogle(auth);
            var exp = String(b.exp || ''), n = b.note;
            if (!NOTE_EXP_RE.test(exp)) fail('알 수 없는 실험임.');
            if (!n || typeof n !== 'object' || Array.isArray(n)) fail('코멘트 모양이 올바르지 않음.');
            if (!String(n.text || '').trim()) fail('코멘트를 쓰기.');
            if (String(n.text).length > NOTE.TEXT) fail('코멘트는 ' + NOTE.TEXT + '자까지임.');
            var data = JSON.stringify(n);
            if (data.length > NOTE.DATA) fail('코멘트가 너무 긺.');
            var id = b.id ? noteId(b) : '', old = id ? await getOrNull(notePath(auth, id)) : null;
            if (id && !old) fail('그 코멘트를 찾지 못함. 이미 지웠을 수 있음.');
            if (!id) {
                if ((await db.query(notePath(auth), [['exp', exp]])).length >= NOTE.MAX) fail('이 실험에 코멘트가 ' + NOTE.MAX + '개 있음. 고친 코멘트를 지운 뒤 달기.');
                id = 'n' + randomChars(15);
            }
            if (old) await db.update(notePath(auth, id), { data: data, state: 'open', reply: '', updatedAt: db.stamp() });
            else await db.set(notePath(auth, id), { v: 1, exp: exp, data: data, state: 'open', reply: '', createdAt: db.stamp(), updatedAt: db.stamp() });
            return { ok: true, id: id };
        }
        async function flowNoteDelete(b, auth) { needGoogle(auth); await db.del(notePath(auth, noteId(b))); return { ok: true }; }
        // PC 연결: 번호로 승인 · 목록 · 끊기
        async function flowPcLink(b, auth) {
            needGoogle(auth);
            var code = String(b.code || '').replace(/\s/g, '');
            if (!/^[0-9]{6}$/.test(code)) fail('PC 에 보이는 6자리 번호를 넣기.');
            var p = await getOrNull('labBoardPairs/' + code);
            if (!p || !p.uid || !(new Date(p.createdAt).getTime() > db.now().getTime() - NOTE.PAIR_MS)) fail('그 번호를 찾지 못함. 10분이 지났으면 PC 에서 번호를 다시 받기.');
            await db.set('flowLinks/' + p.uid, { owner: auth.uid, code: code, createdAt: db.stamp(), expireAt: new Date(db.now().getTime() + NOTE.DAYS * 86400000) }, { create: true });
            return { ok: true, pc: String(p.uid) };
        }
        async function flowPcList(b, auth) {
            needGoogle(auth);
            var now = db.now(), rows = await db.query('flowLinks', [['owner', auth.uid]]);
            return { ok: true, pcs: rows.filter(function (r) { return new Date(r.data.expireAt) > now; }).map(function (r) { return { pc: r.id, at: iso(r.data.createdAt), until: iso(r.data.expireAt) }; }) };
        }
        async function flowPcEnd(b, auth) {
            needGoogle(auth);
            var pc = String(b.pc || ''), d = /^[A-Za-z0-9_-]{1,128}$/.test(pc) ? await getOrNull('flowLinks/' + pc) : null;
            if (d && d.owner === auth.uid) await db.del('flowLinks/' + pc);
            return { ok: true };
        }
        share(K, { flowNoteDelete: flowNoteDelete, flowNoteList: flowNoteList, flowNoteSave: flowNoteSave, flowPcEnd: flowPcEnd, flowPcLink: flowPcLink, flowPcList: flowPcList });
    }
    // ── 부분: 수업 만들기 · 입장 ──
    function partClassMake(K) {
        var db = K.db;
        var expireAt = lend(K, 'expireAt'), findClass = lend(K, 'findClass'), ownedClass = lend(K, 'ownedClass'), publicClass = lend(K, 'publicClass'), deleteClass = lend(K, 'deleteClass');
        // 교사: 행사 설정만 고치기 (예비 실험 값·목표)
        async function classSetup(b, auth) {
            var c = await ownedClass(b, auth);
            var setup = cleanSetup(b.setup) || {};
            if (c.setup && c.setup.visits) setup.visits = c.setup.visits;   // 함께 만든 수업(아래 createClass)은 행사 설정을 고쳐도 그대로
            await db.update('labClasses/' + c.space, { setup: setup });
            return { ok: true, setup: setup };
        }
        async function createClass(b, auth) {
            if (!auth || !auth.google) fail('선생님 구글 로그인이 필요함.');
            var team = b.mode === 'team';
            var ban = numIn(b.ban, 1, 99, '반'), n = numIn(team ? b.nTeams : b.nStudents, 1, team ? TEAM.MAX : 60, team ? '팀 수' : '학생 수'), size = team ? 1 : numIn(b.groupSize, 1, 10, '조별 인원');
            if (ban % 1 || n % 1 || size % 1) fail('반·학생 수·조별 인원은 정수로 넣기.');
            var exp = String(b.exp || '');
            if (!isClassExp(exp)) fail('이 실험은 아직 수업 연결을 쓸 수 없음.');
            if (team && !TEAM_EXPS[exp]) fail('이 실험은 팀 이름으로 입장할 수 없음.');
            if (!team && TEAM_EXPS[exp]) fail('이 실험은 \u2018팀 이름으로 입장\u2019 수업으로만 만들 수 있음.');
            var setup = cleanSetup(b.setup);
            var aiLimit = b.aiLimit === '' || b.aiLimit == null ? AI.LIMIT_DEFAULT : numIn(b.aiLimit, 0, AI.LIMIT_MAX, 'AI 질문 한도');
            if (aiLimit % 1) fail('AI 질문 한도는 정수로 넣기.');
            var aiSeat = b.aiSeat === '' || b.aiSeat == null ? 0 : numIn(b.aiSeat, 0, AI.LIMIT_MAX, '학생 한 명 AI 질문 한도');
            if (aiSeat % 1) fail('학생 한 명 AI 질문 한도는 정수로 넣기.');
            // 함께 만드는 수업 (실험 등록의 visits — 교사 연수: 로켓 · 플랑크): 먼저 만들고, 그 코드 · 공간을 이 수업 문서의 setup.visits 에 적어 둠
            //  → 참가자는 이 수업 코드 하나로 그 수업까지 들어감. 인원 · 조는 같게(팀 이름 수업은 팀 수 = 조 수). 중간에 실패하면 만든 것을 지움
            var made = [];
            try {
                for (var vexp of (expRow(exp) || {}).visits || []) {
                    var v = await createClass(TEAM_EXPS[vexp] ? { exp: vexp, ban: ban, mode: 'team', nTeams: splitGroups(n, size).length } : { exp: vexp, ban: ban, nStudents: n, groupSize: size, aiLimit: aiLimit, aiSeat: aiSeat }, auth);
                    made.push(v);
                }
                var main = await createOne();
                if (made.length) main.also = made;
                return main;
            } catch (e) {
                for (var m of made) { try { await deleteClass({ space: m.space }, auth); } catch (e2) { /* 못 지운 것은 수업 목록에서 지움 */ } }
                throw e;
            }
            async function createOne() {
                // 아직 쓰이는(찾기 기간이 남은) 코드와 겹치지 않는 4자리
                var code = '';
                for (var t = 0; t < 30 && !code; t++) {
                    var c = ban + '-' + ('000' + Math.floor(Math.random() * 10000)).slice(-4);
                    // 찾기 기간이 지난 코드는 규칙이 읽기를 막음(permission-denied) → 비어 있는 것으로 보고 다시 씀(규칙이 덮어쓰기 허용)
                    var old = await getOrNull('labClassCodes/' + c);
                    if (!old || (old.joinUntil && new Date(old.joinUntil) < db.now())) code = c;
                }
                if (!code) fail('수업 코드를 만들지 못함. 다시 누르기.');
                var four = code.split('-')[1], space = newSpace('c'), now = db.now(), exp2 = expireAt();
                var groups = splitGroups(n, size).map(function (k, i) { return { jo: i + 1, code: ban + '-' + (i + 1) + '-' + four, size: k }; });
                var rec = { owner: auth.uid, classCode: code, ban: ban, nStudents: n, groupSize: size, exp: exp, groups: groups, aiLimit: aiLimit, createdAt: now, expireAt: exp2 };
                if (aiSeat > 0 && !team) rec.aiSeat = aiSeat;
                if (team) rec.mode = 'team';
                if (setup) rec.setup = setup;
                if (made.length) { rec.setup = rec.setup || {}; rec.setup.visits = {}; made.forEach(function (x) { rec.setup.visits[x.exp] = { c: x.classCode, s: x.space }; }); }
                if (b.flow != null && b.flow !== '' && b.flow !== 'report' && b.flow !== 'hd') fail('진행 방법은 7단계 또는 가설연역만 고를 수 있음.');
                if (b.flow === 'hd') { if (team) fail('팀 이름 수업은 가설연역으로 만들 수 없음.'); rec.flow = 'hd'; }   // 만든 뒤에는 바꾸지 않음 (규칙)
                rec.stage = b.stage == null || b.stage === '' ? 1 : numIn(b.stage, 1, STAGE_ALL, '열 단계');   // 학생이 볼 수 있는 단계 수 (교사 화면 '▶ 다음 단계 열기'). 예전 수업은 칸이 없음 = 모두 열림
                await db.set('labClasses/' + space, rec);
                await db.set('labClassCodes/' + code, { space: space, owner: auth.uid, joinUntil: new Date(now.getTime() + JOIN_DAYS * 86400000), expireAt: exp2 });
                return publicClass(Object.assign({ space: space }, rec));
            }
        }
        async function getOrNull(path, opt) {
            try { return await db.get(path, opt); }
            catch (e) { if (/permission|insufficient/i.test(String(e && (e.code || '') + (e.message || '')))) return null; throw e; }
        }
        // 수업 코드 다시 열기 (주인만): 코드로 찾기를 지금부터 JOIN_DAYS 동안 다시 허용
        async function reopenCode(b, auth) {
            var c = await ownedClass(b, auth);
            var cur = await getOrNull('labClassCodes/' + c.classCode);
            if (cur && cur.space !== c.space) fail('이 수업 코드(' + c.classCode + ')는 지금 다른 수업이 쓰고 있음. 학생에게 QR·링크로 들어오라고 하기.');
            var until = new Date(db.now().getTime() + JOIN_DAYS * 86400000);
            await db.set('labClassCodes/' + c.classCode, { space: c.space, owner: auth.uid, joinUntil: until, expireAt: c.expireAt instanceof Date ? c.expireAt : expireAt() });
            return { ok: true, classCode: c.classCode, joinUntil: until.toISOString() };
        }
        async function joinInfo(b) {
            var c = await findClass(b, true);
            if (!c) return { ok: false, error: '그 수업 코드를 찾지 못함. 선생님이 보여 준 코드나 QR 을 다시 확인하기.' };
            return publicClass(c);
        }
        share(K, { classSetup: classSetup, createClass: createClass, getOrNull: getOrNull, joinInfo: joinInfo, reopenCode: reopenCode });
    }
    // ── 부분: 학생 자리 ──
    function partSeats(K) {
        var db = K.db;
        var expireAt = lend(K, 'expireAt'), findClass = lend(K, 'findClass');
        // 학생 자리 문서: 노트북(또는 수업 QR 로 연 폰·태블릿)은 '조-번호', 그 자리의 📱 폰 측정 화면(폰 QR)은 '조-번호-p' 에 따로
        //  (2026-11-21: 같은 문서를 번갈아 덮어써 단계·점 수·제출 표시가 마지막에 쓴 쪽으로 바뀌던 것). uid = 쓴 기기(익명 로그인) — 옮길 때 자기 것만 지움
        function seatPath(c, jo, num, phone) { return 'labClasses/' + c.space + '/progress/' + jo + '-' + num + (phone ? '-p' : ''); }
        async function seatOf(b) {
            var c = await findClass(b, true);
            if (!c) fail('그 수업 코드를 찾지 못함.');
            var jo = numIn(b.jo, 1, 99, '조'), num = numIn(b.num, 1, 10, '번호');
            var g = (c.groups || []).filter(function (x) { return Number(x.jo) === jo; })[0];
            if (!g || num % 1 || num > Number(g.size)) fail('이 수업에 없는 조·번호임.');
            return { c: c, jo: jo, num: num, g: g };
        }
        async function heartbeat(b, auth) {
            var s = await seatOf(b), c = s.c;
            var step = String(b.step || ''), device = String(b.device || '');
            var doc = {
                jo: s.jo, num: s.num, group: s.g.code, step: STEP_RE.test(step) ? step : '', points: numIn(b.points, 0, 100000, '측정 점 수', true),
                submitted: !!b.submitted, device: DEVICE_RE.test(device) ? device : '', lastSeen: db.stamp(), expireAt: c.expireAt instanceof Date ? c.expireAt : expireAt()
            };
            if (b.note != null && String(b.note) !== '') doc.note = text(b.note, 40);
            if (Number(b.rep) === 1 || Number(b.rep) === 2) doc.rep = Number(b.rep);   // 📝 보고서 1 쓰는 중 · 2 최종 제출
            if (auth && auth.uid) doc.uid = String(auth.uid);
            await db.set(seatPath(c, s.jo, s.num, !!b.phone), doc);
            return { ok: true };
        }
        // 조·번호를 바꾼 기기: 옛 자리 문서를 지움. 그 사이 다른 기기가 그 자리를 쓰고 있으면(uid 가 다름) 그대로 둠 — 규칙도 자기 uid 문서만 지우게 함
        async function leaveSeat(b, auth) {
            var s = await seatOf(b), path = seatPath(s.c, s.jo, s.num, !!b.phone), d;
            try { d = await db.get(path); } catch (e) { d = undefined; }   // 학생은 진행 문서를 읽을 수 없음(규칙) → 지우기 시도만, 규칙이 가림
            if (d === null) return { ok: true, removed: false };
            if (d && (!auth || !auth.uid || d.uid !== auth.uid)) return { ok: true, removed: false, kept: true };
            try { await db.del(path); } catch (e) { return { ok: true, removed: false, kept: true }; }
            return { ok: true, removed: true };
        }
        // 교사 화면용: 한 자리의 노트북 문서와 📱 폰 문서를 한 학생으로 합침 (점 수는 큰 쪽, 제출은 한 번이라도, 마지막 활동은 늦은 쪽)
        function mergeSeats(rows) {
            var by = {}, order = [];
            rows.forEach(function (r) {
                var x = r.data, phone = /-p$/.test(String(r.id || '')), key = Number(x.jo) + '-' + Number(x.num);
                var one = { jo: Number(x.jo), num: Number(x.num), step: String(x.step || ''), points: x.points === '' || x.points == null ? null : Number(x.points),
                    submitted: !!x.submitted, lastSeen: iso(x.lastSeen), device: String(x.device || ''), note: String(x.note || ''), rep: Number(x.rep) || 0 };
                if (!by[key]) { by[key] = { main: null, phone: null }; order.push(key); }
                by[key][phone ? 'phone' : 'main'] = one;
            });
            return order.map(function (k) {
                var m = by[k].main, p = by[k].phone;
                if (!p) return m;
                if (!m) return p;
                var pts = [m.points, p.points].filter(function (v) { return v != null; });
                return { jo: m.jo, num: m.num, step: m.step, points: pts.length ? Math.max.apply(null, pts) : null, submitted: m.submitted || p.submitted,
                    lastSeen: String(p.lastSeen) > String(m.lastSeen) ? p.lastSeen : m.lastSeen, device: m.device, note: m.note, rep: Math.max(m.rep || 0, p.rep || 0),
                    phone: { step: p.step, points: p.points, submitted: p.submitted, lastSeen: p.lastSeen, device: p.device } };
            });
        }
        async function ownedClass(b, auth) {
            if (!auth || !auth.google) fail('선생님 구글 로그인이 필요함.');
            var c = await findClass(b, true);
            if (!c) fail('그 수업을 찾지 못함.');
            if (c.owner !== auth.uid) fail('이 수업을 만든 선생님만 볼 수 있음.');
            return c;
        }
        share(K, { heartbeat: heartbeat, leaveSeat: leaveSeat, mergeSeats: mergeSeats, ownedClass: ownedClass, seatOf: seatOf });
    }
    // ── 부분: 전자칠판 연결 ──
    function partBoard(K) {
        var db = K.db;
        var findClass = lend(K, 'findClass'), getOrNull = lend(K, 'getOrNull'), needGoogle = lend(K, 'needGoogle'), needUid = lend(K, 'needUid'),
            ownedClass = lend(K, 'ownedClass'), publicClass = lend(K, 'publicClass');
        /* ---------- 📺 전자칠판 연결 (2026-12-11 선생님 "교사용 입장시 로그인 안하고도 인증번호로 입장", "전자칠판에서 로그인하기 번거로워") ----------
           ① 전자칠판(로그인 없음 = 익명): 6자리 번호를 받아 labBoardPairs/{번호} = { uid: 전자칠판 } (10분 안에만 씀)
           ② 선생님 폰(구글 로그인): QR 을 찍거나 번호를 넣고 수업을 고름 → labBoards/{전자칠판 uid} = { owner, space, until(최대 8시간) }
           ③ 전자칠판: 자기 labBoards 문서를 보고 그 수업 하나만 엶 — 발표 보기·진행 상황·단계 열기·수업 마치기만 (만들기·지우기·내려받기·보고서·AI 는 막음, 규칙도 같게)
           번호를 맞혀도 선생님 폰이 승인해야 열리므로 번호만으로는 아무것도 못 봄 */
        var BOARD = { PAIR_MS: 10 * 60000, HOURS: 8 };
        function boardPairPath(code) { return 'labBoardPairs/' + code; }
        function boardPath(uid) { return 'labBoards/' + uid; }
        async function boardOf(auth) {
            if (!auth || !auth.uid) return null;
            var d = await getOrNull(boardPath(auth.uid));
            if (!d || !isSpace(d.space) || !(new Date(d.until) > db.now())) return null;
            return d;
        }
        // 연결된 수업과 함께 만든 수업(교사 연수의 로켓 · 플랑크, setup.visits): 같은 선생님 것일 때만 그 전자칠판이 함께 봄 (규칙 isBoardVisit 과 같게)
        async function boardVisit(bd, ok) {
            var home = await findClass({ space: bd.space }, true), vs = (home && home.setup && home.setup.visits) || {};
            var k = Object.keys(vs).filter(function (e) { return vs[e] && isSpace(vs[e].s) && ok(e, vs[e].s); })[0];
            var c = k ? await findClass({ space: vs[k].s }, false) : null;
            return c && c.owner === bd.owner ? c : null;
        }
        // 주인 교사 또는 그 수업에 연결된 전자칠판 (발표 보기·진행 상황에 쓰는 요청만)
        async function teachClass(b, auth) {
            if (auth && auth.google) return ownedClass(b, auth);
            var bd = await boardOf(auth);
            if (!bd) fail('선생님 구글 로그인이 필요함.');
            var other = isSpace(b.space) && b.space !== bd.space;
            var c = other ? await boardVisit(bd, function (e, s) { return s === b.space; }) : await findClass({ space: bd.space }, true);
            if (other && !c) fail('이 전자칠판에 연결된 수업이 아님.');
            if (!c) fail('그 수업을 찾지 못함.');
            c.viaBoard = true;
            return c;
        }
        async function boardStart(b, auth) {
            needUid(auth);
            if (auth.google) fail('전자칠판 연결은 로그인하지 않은 화면에서 하기.');
            for (var t = 0; t < 6; t++) {
                var code = String(Math.floor(100000 + Math.random() * 900000));
                try {
                    await db.set(boardPairPath(code), { uid: auth.uid, createdAt: db.stamp(), expireAt: new Date(db.now().getTime() + 86400000) }, { create: true });
                    return { ok: true, code: code, until: new Date(db.now().getTime() + BOARD.PAIR_MS).toISOString() };
                } catch (e) { if (!(e && e.exists) && !/permission|insufficient|exists/i.test(String(e && (e.code || '') + (e.message || '')))) throw e; }
            }
            fail('번호를 만들지 못함. 잠시 뒤 다시 누르기.');
        }
        // 전자칠판: 지금 연결된 수업 (없으면 board: null)
        async function boardMine(b, auth) {
            needUid(auth);
            var bd = await boardOf(auth);
            if (!bd) return { ok: true, board: null };
            var c = b.visit ? await boardVisit(bd, function (e) { return e === String(b.visit); }) : await findClass({ space: bd.space }, false);
            if (!c) return { ok: true, board: null };
            if (/^[0-9]{6}$/.test(String(b.code || ''))) { try { await db.del(boardPairPath(String(b.code))); } catch (e) { /* 이미 지워짐 */ } }   // 연결됐으면 번호는 바로 지움
            var out = publicClass(c);
            out.board = { space: c.space, until: iso(bd.until) };
            return out;
        }
        // 선생님: 전자칠판 번호 + 수업 → 그 전자칠판을 이 수업에 연결 (같은 선생님이 이미 연결한 전자칠판은 번호 없이 다른 수업으로 바꿈: b.board = 전자칠판 uid)
        async function boardLink(b, auth) {
            needGoogle(auth);
            var c = await ownedClass(b, auth), code = String(b.code || ''), uid = String(b.board || ''), old = null;
            if (uid) {
                if (!/^[A-Za-z0-9_-]{1,128}$/.test(uid)) fail('전자칠판 정보가 올바르지 않음.');
                old = await getOrNull(boardPath(uid));
                if (!old || old.owner !== auth.uid) fail('그 전자칠판을 찾지 못함. 전자칠판에서 번호를 다시 받기.');
                code = String(old.code || '');
            } else {
                if (!/^[0-9]{6}$/.test(code)) fail('전자칠판에 보이는 6자리 번호를 넣기.');
                var p = await getOrNull(boardPairPath(code));
                if (!p || !p.uid || !(new Date(p.createdAt).getTime() > db.now().getTime() - BOARD.PAIR_MS)) fail('그 번호를 찾지 못함. 전자칠판에 보이는 번호를 다시 확인하기 (10분이 지나면 새 번호).');
                uid = String(p.uid);
                old = await getOrNull(boardPath(uid));
                if (old && old.owner !== auth.uid) fail('그 전자칠판은 다른 선생님 수업에 연결돼 있음. 전자칠판에서 ‘연결 끊기’ 뒤 새 번호를 받기.');
            }
            var until = new Date(db.now().getTime() + BOARD.HOURS * 3600000);
            try { await db.set(boardPath(uid), { owner: auth.uid, space: c.space, code: code, until: until, createdAt: db.stamp(), expireAt: new Date(until.getTime() + 86400000) }); }
            catch (e) { if (/permission|insufficient/i.test(String(e && (e.code || '') + (e.message || '')))) fail('그 전자칠판에 연결하지 못함. 전자칠판에서 ‘연결 끊기’ 뒤 새 번호를 받기.'); throw e; }
            return { ok: true, board: uid, space: c.space, classCode: c.classCode, until: until.toISOString() };
        }
        // 선생님: 내 수업에 연결된 전자칠판 목록 (끊기·다른 수업으로)
        async function boardList(b, auth) {
            needGoogle(auth);
            var now = db.now(), rows = await db.query('labBoards', [['owner', auth.uid]]);
            return { ok: true, boards: rows.filter(function (r) { return new Date(r.data.until) > now; }).map(function (r) { return { board: r.id, space: String(r.data.space || ''), until: iso(r.data.until), at: iso(r.data.createdAt) }; })
                .sort(function (a, z) { return String(z.at).localeCompare(String(a.at)); }) };
        }
        // 끊기: 전자칠판 자신(b.board 없음) 또는 연결한 선생님(b.board = 전자칠판 uid). 전자칠판은 받아 둔 번호도 지움
        async function boardEnd(b, auth) {
            needUid(auth);
            var uid = b.board ? String(b.board) : auth.uid;
            if (!/^[A-Za-z0-9_-]{1,128}$/.test(uid)) fail('전자칠판 정보가 올바르지 않음.');
            if (uid !== auth.uid) {
                needGoogle(auth);
                var d = await getOrNull(boardPath(uid));
                if (d && d.owner !== auth.uid) fail('내가 연결한 전자칠판만 끊을 수 있음.');
            }
            await db.del(boardPath(uid));
            if (uid === auth.uid && /^[0-9]{6}$/.test(String(b.code || ''))) { try { await db.del(boardPairPath(String(b.code))); } catch (e) { /* 이미 지워짐 */ } }
            return { ok: true };
        }
        share(K, { boardEnd: boardEnd, boardLink: boardLink, boardList: boardList, boardMine: boardMine, boardOf: boardOf, boardStart: boardStart, teachClass: teachClass });
    }
    // ── 부분: 진행 보기 · 내보내기 · 수업 지우기 ──
    function partClassView(K) {
        var db = K.db;
        var getOrNull = lend(K, 'getOrNull'), itemsPath = lend(K, 'itemsPath'), mergeSeats = lend(K, 'mergeSeats'), ownedClass = lend(K, 'ownedClass'),
            publicClass = lend(K, 'publicClass'), teachClass = lend(K, 'teachClass'), teamList = lend(K, 'teamList');
        async function classItems(c, live) { return db.query(itemsPath(c.space), [['exp', c.exp === 'pendulum' || c.exp === 'planck' || isGenericExp(c.exp) ? c.exp : '-']], { live: live }); }
        async function classStatus(b, auth) {
            var c = await teachClass(b, auth);
            var prog = await db.query('labClasses/' + c.space + '/progress', [], { live: true });
            var students = mergeSeats(prog);
            var subs = {}, devs = {};
            (c.groups || []).forEach(function (g) { subs[g.code] = { code: g.code, jo: g.jo, rows: 0, labels: [], leds: [], devices: 0, lastSent: '', hCurrent: '', errorPct: '', summary: null }; });
            (await classItems(c, true)).forEach(function (r) {
                var d = r.data, s = subs[d.group];
                if (!s) return;
                if (c.exp === 'planck') {
                    if (!(Number(d.nIV) + Number(d.nGlow))) return;
                    s.rows++; s.leds.push(String(d.led)); s.labels.push(String(d.led));
                    (devs[d.group] = devs[d.group] || {})[String(d.device)] = true;
                    if (String(d.sentAt) >= s.lastSent) { s.lastSent = String(d.sentAt); if (d['h_current_e-34'] !== '') { s.hCurrent = Number(d['h_current_e-34']); s.errorPct = d.error_pct === '' ? '' : Number(d.error_pct); } }
                } else if (c.exp === 'pendulum') {
                    s.rows++; s.labels.push('L ' + d.L + ' m');
                    (devs[d.group] = devs[d.group] || {})[String(d.device || 'phone')] = true;
                    var at = String(d.measuredAt || '');
                    if (at >= s.lastSent) { s.lastSent = at; s.summary = { L: Number(d.L), T: Number(d.T_mean) }; }
                } else {
                    if (!Number(d.n)) return;
                    s.rows++; s.labels.push(String(d.title));
                    (devs[d.group] = devs[d.group] || {})[String(d.device)] = true;
                    if (String(d.sentAt) >= s.lastSent) { s.lastSent = String(d.sentAt); s.summary = d.summary || {}; }
                }
            });
            Object.keys(devs).forEach(function (gc) { subs[gc].devices = Object.keys(devs[gc]).length; });
            var out = publicClass(c);
            if (c.mode === 'team') out.teams = (await teamList(c, true)).map(function (t) { var o = { jo: t.jo, name: t.name, at: t.at }; if (!t.uid) o.free = true; return o; });   // free = 선생님이 자리를 풀어 새 폰을 기다림
            out.now = db.now().toISOString();
            out.students = students;
            out.submissions = (c.groups || []).map(function (g) { return subs[g.code]; });
            return out;
        }
        // 교사: 내려받기용 모든 줄 (자료 포함). b.live === true 면 실시간 캐시 재사용(응답 장 폴링용)
        async function classExport(b, auth) {
            var live = b.live === true || b.live === 'true';
            var c = await teachClass(b, auth);   // 📺 전자칠판도 발표 보기 모음·플랑크 조별 표에 씀 (측정 줄은 공간 id 를 아는 기기면 읽는 자료 — 내려받기 단추는 전자칠판 화면에 없음)
            var rows = (await classItems(c, live)).map(function (r) { var o = {}; Object.keys(r.data).forEach(function (k) { o[k] = r.data[k] instanceof Date ? r.data[k].toISOString() : r.data[k]; }); return o; });
            if (c.exp === 'pendulum' && !live) {
                for (var i = 0; i < rows.length; i++) {
                    if (!rows[i].hasRaw) continue;
                    var raw = await db.get('labSpaces/' + c.space + '/raw/' + docKey('pendulum', rows[i].group, rows[i].id));
                    if (raw) rows[i].raw = (raw.raw || []).join('');
                }
            }
            var out = publicClass(c);
            if (c.mode === 'team') out.teams = (await teamList(c, live)).map(function (t) { return { jo: t.jo, name: t.name }; });
            out.items = rows.filter(function (d) { return c.exp === 'planck' ? Number(d.nIV) + Number(d.nGlow) > 0 : c.exp === 'pendulum' ? true : Number(d.n) > 0; });
            return out;
        }
        async function myClasses(b, auth) {
            if (!auth || !auth.google) fail('선생님 구글 로그인이 필요함.');
            var rows = await db.query('labClasses', [['owner', auth.uid]]);
            var list = rows.map(function (r) { return publicClass(Object.assign({ space: r.id }, r.data)); });
            list.sort(function (a, c) { return String(c.created).localeCompare(String(a.created)); });
            return { ok: true, classes: list };
        }
        async function deleteClass(b, auth) {
            var c = await ownedClass(b, auth);
            var paths = [];
            (await db.query('labClasses/' + c.space + '/progress', [])).forEach(function (r) { paths.push('labClasses/' + c.space + '/progress/' + r.id); });
            (await db.query(itemsPath(c.space), [])).forEach(function (r) { paths.push(itemsPath(c.space) + '/' + r.id); });
            (await db.query('labSpaces/' + c.space + '/raw', [])).forEach(function (r) { paths.push('labSpaces/' + c.space + '/raw/' + r.id); });
            for (var sub of ['aiAsk', 'reports', 'aiDesk', 'teams', 'answers', 'media', 'grades', 'defense']) (await db.query('labClasses/' + c.space + '/' + sub, [])).forEach(function (r) { paths.push('labClasses/' + c.space + '/' + sub + '/' + r.id); });
            for (var i = 0; i < paths.length; i++) await db.del(paths[i]);
            // 수업 코드 찾기 문서: 2일이 지난 것도 주인은 읽음(규칙). 다른 선생님이 그 코드를 다시 쓰고 있으면 못 읽어도 그대로 둠
            var look = await getOrNull('labClassCodes/' + c.classCode);
            if (look && look.space === c.space) await db.del('labClassCodes/' + c.classCode);
            await db.del('labClasses/' + c.space);
            return { ok: true, deleted: paths.length };
        }
        share(K, { classExport: classExport, classStatus: classStatus, deleteClass: deleteClass, myClasses: myClasses });
    }

    // ── 부분: 개발용 자료 ──
    function partDev(K) {
        var db = K.db;
        var expireAt = lend(K, 'expireAt');
        // --- 개발 데이터 (선생님 기기만: 규칙이 roles/{uid}.isTeacher 를 확인) ---
        async function devSave(b, auth) {
            if (!auth || !auth.google) fail('개발 데이터는 선생님 구글 로그인 기기에서만 보낼 수 있음.');
            var exp = String(b.exp || '');
            if (!DEV_EXPS[exp]) fail('개발 데이터를 받지 않는 실험임.');
            var id = String(b.id || '');
            if (!ID_RE.test(id)) fail('측정 번호(id)가 올바르지 않음.');
            var device = String(b.device || '');
            if (!DEVICE_RE.test(device)) fail('기기 번호가 올바르지 않음.');
            var data = b.data == null ? '' : (typeof b.data === 'string' ? b.data : JSON.stringify(b.data));
            if (data.length > DATA_MAX) fail('보낸 자료가 너무 큼 (' + DATA_MAX + '자까지).');
            var path = 'devlog/' + exp + '~' + id, old = await db.get(path);
            await db.set(path, { exp: exp, id: id, measuredAt: text(b.measuredAt, 40), device: device, summary: cleanSummary(b.summary), data: data, owner: auth.uid, timestamp: db.stamp(), expireAt: expireAt() });
            return { ok: true, id: id, updated: !!old };
        }
        // 서버 쪽(GitHub Actions·시험)만: since 뒤에 저장된 것을 시각 순으로 40개씩
        async function devExport(b, auth) {
            if (!auth || !auth.admin) fail('관리자만 내보낼 수 있음.');
            var since = b.since ? Date.parse(String(b.since)) : 0;
            if (b.since && !isFinite(since)) fail('since 시각이 올바르지 않음.');
            var list = (await db.query('devlog', [])).map(function (r) { var t = r.data.timestamp; return { d: r.data, ms: t instanceof Date ? t.getTime() : Date.parse(String(t)) || 0 }; })
                .filter(function (x) { return x.ms > since; }).sort(function (a, c) { return a.ms - c.ms; });
            var page = list.slice(0, 40);
            while (page.length < list.length && list[page.length].ms === page[page.length - 1].ms) page.push(list[page.length]);
            return { ok: true, more: list.length > page.length, items: page.map(function (x) {
                return { timestamp: new Date(x.ms).toISOString(), exp: x.d.exp, id: x.d.id, measuredAt: iso(x.d.measuredAt), device: x.d.device, summary: x.d.summary || {}, data: String(x.d.data || '') };
            }) };
        }
        share(K, { devExport: devExport, devSave: devSave });
    }

    // ── 부분: 보고서 AI 질문 ──
    function partAi(K) {
        var db = K.db;
        var aiLimitOf = lend(K, 'aiLimitOf'), aiSeatOf = lend(K, 'aiSeatOf'), expireAt = lend(K, 'expireAt'), findClass = lend(K, 'findClass'),
            getOrNull = lend(K, 'getOrNull'), ownedClass = lend(K, 'ownedClass');
        // --- 보고서 AI · 보고서 글 (js/report-ai.js) ---
        function classPath(c, sub) { return 'labClasses/' + c.space + '/' + sub; }
        function needUid(auth) { if (!auth || !auth.uid) fail('로그인 정보가 없음. 페이지를 새로고침하기.'); }
        function classExpire(c) { return c.expireAt instanceof Date ? c.expireAt : expireAt(); }
        async function joinedClass(b) {
            var c = await findClass(b, true);
            if (!c) fail('그 수업을 찾지 못함. 선생님이 준 QR·링크로 다시 들어오기.');
            return c;
        }
        function groupIn(c, group) {
            var g = (c.groups || []).filter(function (x) { return x.code === group; })[0];
            if (!g) fail('이 수업에 없는 조 코드임. 위 🏫 수업 참여에서 조·번호를 다시 고르기.');
            return g;
        }
        function publicAsk(id, d, full) {
            var o = { id: id, group: String(d.group || ''), jo: Number(d.jo) || 0, exp: String(d.exp || ''), section: String(d.section || ''), sectionName: String(d.sectionName || ''),
                prompt: String(d.prompt || ''), think: String(d.think || ''), attach: Array.isArray(d.attach) ? d.attach.map(String) : [], status: String(d.status || 'wait'),
                answer: String(d.answer || ''), error: String(d.error || ''), provider: String(d.provider || ''), model: String(d.model || ''),
                used: d.used == null ? null : Number(d.used), limit: d.limit == null ? null : Number(d.limit), verify: String(d.verify || ''),
                createdAt: iso(d.createdAt), answeredAt: iso(d.answeredAt || ''), busyAt: iso(d.busyAt || ''), device: String(d.device || '') };
            if (full) { o.draft = String(d.draft || ''); o.calc = String(d.calc || ''); o.uid = String(d.uid || ''); }   // uid: 교사 화면이 기기별 상한을 셈
            return o;
        }
        function byTime(a, b) { return String(a.createdAt).localeCompare(String(b.createdAt)) || String(a.id).localeCompare(String(b.id)); }
        // 학생: 질문 하나 만들기 (답 칸은 비움 — 규칙도 막음)
        async function aiAsk(b, auth) {
            needUid(auth);
            var c = await joinedClass(b), group = cleanGroup(b.group), g = groupIn(c, group);
            if (!aiLimitOf(c)) fail('이 수업은 선생님이 AI 질문을 끔 (한도 0).');
            var section = String(b.section || '');
            if (!SECTION_RE.test(section)) fail('보고서 항목이 올바르지 않음.');
            var prompt = block(b.prompt, AI.PROMPT + 1).trim();
            if (!prompt) fail('AI 에게 물을 내용(프롬프트)을 먼저 쓰기.');
            if (prompt.length > AI.PROMPT) fail('프롬프트가 너무 긺 (' + AI.PROMPT + '자까지).');
            var attach = (Array.isArray(b.attach) ? b.attach : []).map(String).filter(function (x, i, a) { return (x === 'draft' || x === 'calc') && a.indexOf(x) === i; });
            var draft = attach.indexOf('draft') >= 0 ? block(b.draft, AI.DRAFT) : '', calc = attach.indexOf('calc') >= 0 ? block(b.calc, AI.CALC) : '';
            var device = String(b.device || ''), id = 'a' + randomChars(19), think = block(b.think, AI.THINK).trim();
            await db.set(classPath(c, 'aiAsk') + '/' + id, Object.assign(think ? { think: think } : {}, {
                uid: auth.uid, group: group, jo: Number(g.jo), exp: text(c.exp, 60), section: section, sectionName: text(b.sectionName, 40),
                prompt: prompt, attach: attach, draft: draft, calc: calc, device: DEVICE_RE.test(device) ? device : '', status: 'wait',
                createdAt: db.stamp(), expireAt: classExpire(c)
            }));
            return { ok: true, id: id };
        }
        // 학생: 내가(이 기기의 익명 uid) 만든 질문과 답 + 선생님 화면이 켜져 있는지
        async function aiMine(b, auth) {
            needUid(auth);
            var c = await joinedClass(b);
            var rows = await db.query(classPath(c, 'aiAsk'), [['uid', auth.uid]], { live: true });
            var desk = await getOrNull(classPath(c, 'aiDesk') + '/status', { live: true });
            return { ok: true, limit: aiLimitOf(c), seat: aiSeatOf(c), rule: await ruleOf(c), now: db.now().toISOString(), desk: deskInfo(desk),
                asks: rows.map(function (r) { return publicAsk(r.id, r.data, false); }).sort(byTime) };
        }
        function deskInfo(d) {
            if (!d) return { on: false, seenAt: '', fresh: false };
            var seen = d.seenAt instanceof Date ? d.seenAt.getTime() : Date.parse(String(d.seenAt || ''));
            return { on: !!d.on, seenAt: iso(d.seenAt), provider: String(d.provider || ''), model: String(d.model || ''), fresh: !!d.on && isFinite(seen) && db.now().getTime() - seen < AI.DESK_MS, defense: !!d.defense };
        }
        async function aiVerify(b, auth) {
            needUid(auth);
            var c = await joinedClass(b), id = String(b.id || '');
            if (!ASK_ID_RE.test(id)) fail('질문 번호가 올바르지 않음.');
            var path = classPath(c, 'aiAsk') + '/' + id, d = await getOrNull(path);
            if (!d || d.uid !== auth.uid) fail('그 질문을 찾지 못함.');
            await db.update(path, { verify: block(b.verify, AI.VERIFY) });
            return { ok: true };
        }
        // 교사: 이 수업의 모든 질문 (진행 보기·AI 답하기)
        async function aiList(b, auth) {
            var c = await ownedClass(b, auth);
            var rows = await db.query(classPath(c, 'aiAsk'), [], { live: true });
            return { ok: true, space: c.space, classCode: c.classCode, limit: aiLimitOf(c), seat: aiSeatOf(c), rule: await ruleOf(c), groups: c.groups || [], asks: rows.map(function (r) { return publicAsk(r.id, r.data, true); }).sort(byTime) };
        }
        // 교사: 답하기 전에 '답하는 중'으로 잡기 (교사 화면 두 개가 같은 질문을 두 번 부르지 않게)
        async function aiClaim(b, auth) {
            var c = await ownedClass(b, auth), id = String(b.id || '');
            if (!ASK_ID_RE.test(id)) fail('질문 번호가 올바르지 않음.');
            var path = classPath(c, 'aiAsk') + '/' + id, d = await db.get(path);
            if (!d) fail('그 질문을 찾지 못함.');
            var busyMs = d.busyAt instanceof Date ? d.busyAt.getTime() : Date.parse(String(d.busyAt || ''));
            if (d.status !== 'wait' && !(d.status === 'busy' && isFinite(busyMs) && db.now().getTime() - busyMs > AI.STALE_MS)) return { ok: false, taken: true, error: '이미 다른 화면이 답하는 중임.' };
            try { await db.update(path, { status: 'busy', busyAt: db.stamp() }); }
            catch (e) { return { ok: false, taken: true, error: friendlyError(e) }; }
            return { ok: true };
        }
        async function aiAnswer(b, auth) {
            var c = await ownedClass(b, auth), id = String(b.id || '');
            if (!ASK_ID_RE.test(id)) fail('질문 번호가 올바르지 않음.');
            var status = String(b.status || '');
            if (['done', 'reject', 'error', 'limit', 'wait'].indexOf(status) < 0) fail('답 상태가 올바르지 않음.');
            var path = classPath(c, 'aiAsk') + '/' + id;
            if (!(await db.get(path))) fail('그 질문을 찾지 못함.');
            if (status === 'wait') { await db.update(path, { status: 'wait' }); return { ok: true }; }   // 키·한도 문제로 못 답함 → 다시 기다리게
            var up = { status: status, answer: block(b.answer, AI.ANSWER), error: text(b.error, 300), provider: text(b.provider, 20), model: text(b.model, 60),
                answeredAt: db.stamp(), used: numIn(b.used, 0, 100000, '사용 횟수', true) || 0, limit: numIn(b.limit, 0, AI.LIMIT_MAX, '한도', true) || 0 };
            await db.update(path, up);
            return { ok: true };
        }
        // 이 수업의 학생 AI 규칙 · 평가 기준 (js/assess-plan.js classRule 모양). 학생도 읽음. 없으면 null = 2026-12-29 전에 만든 수업
        async function ruleOf(c) {
            var d = await getOrNull(classPath(c, 'aiDesk') + '/rule', { live: true });
            if (!d) return null;
            try { var o = JSON.parse(String(d.data || 'null')); return o && typeof o === 'object' ? o : null; } catch (e) { return null; }
        }
        async function aiRuleSave(b, auth) {
            var c = await ownedClass(b, auth);
            if (!b.rule || typeof b.rule !== 'object' || Array.isArray(b.rule)) fail('AI 규칙 모양이 올바르지 않음.');
            var json = JSON.stringify(b.rule);
            if (json.length > AI.RULE) fail('평가 기준 글이 너무 긺. 수준 설명을 조금 줄이기.');
            await db.set(classPath(c, 'aiDesk') + '/rule', { data: json, updatedAt: db.stamp(), expireAt: classExpire(c) });
            return { ok: true };
        }
        // 교사: AI 켜짐 신호 (1분마다). 학생 화면은 2분 30초 안에 신호가 있으면 '선생님 화면 켜짐'
        async function aiDeskBeat(b, auth) {
            var c = await ownedClass(b, auth);
            await db.set(classPath(c, 'aiDesk') + '/status', { on: !!b.on, defense: !!b.on && !!b.defense, provider: text(b.provider, 20), model: text(b.model, 60), seenAt: db.stamp(), expireAt: classExpire(c) });
            return { ok: true };
        }
        share(K, { aiAnswer: aiAnswer, aiAsk: aiAsk, aiClaim: aiClaim, aiDeskBeat: aiDeskBeat, aiList: aiList, aiMine: aiMine, aiRuleSave: aiRuleSave, aiVerify: aiVerify,
            classExpire: classExpire, classPath: classPath, deskInfo: deskInfo, groupIn: groupIn, joinedClass: joinedClass, needUid: needUid });
    }
    // ── 부분: 보고서 글 ──
    function partReport(K) {
        var db = K.db;
        var classExpire = lend(K, 'classExpire'), classPath = lend(K, 'classPath'), getOrNull = lend(K, 'getOrNull'), groupIn = lend(K, 'groupIn'),
            joinedClass = lend(K, 'joinedClass'), needUid = lend(K, 'needUid'), ownedClass = lend(K, 'ownedClass');
        // 학생: 보고서 글 저장 (기기마다 하나: 조코드~uid). submit 이면 최종 제출 — 그 뒤로는 학생이 못 고침
        function cleanSections(v) {
            var out = {};
            if (v == null) return out;
            if (typeof v !== 'object' || Array.isArray(v)) fail('보고서 형식이 올바르지 않음.');
            var keys = Object.keys(v);
            if (keys.length > AI.SECTIONS) fail('보고서 항목이 너무 많음.');
            keys.forEach(function (k) { if (!SECTION_RE.test(k)) fail('보고서 항목 이름이 올바르지 않음.'); out[k] = block(v[k], AI.TEXT); });
            return out;
        }
        // 붙여넣기 기록 (학생 화면 js/report-ai.js 가 셈): { n: 붙여넣기 시도, big: 한꺼번에 많이 들어온 입력, log: [{ t, w: 칸, k: 'paste'|'big', n: 글자 수 }] }
        function cleanPaste(v) {
            var o = v && typeof v === 'object' && !Array.isArray(v) ? v : {};
            var log = (Array.isArray(o.log) ? o.log : []).slice(-AI.PASTE_LOG).map(function (x) {
                x = x && typeof x === 'object' ? x : {};
                return { t: text(x.t, 30), w: text(x.w, 40), k: x.k === 'big' ? 'big' : 'paste', n: Math.max(0, Math.min(100000, Math.floor(Number(x.n) || 0))) };
            });
            var cnt = function (k) { var n = Math.floor(Number(o[k]) || 0); return Math.max(0, Math.min(10000, n)); };
            return { n: cnt('n'), big: cnt('big'), log: log };
        }
        async function reportSave(b, auth) {
            needUid(auth);
            var c = await joinedClass(b), group = cleanGroup(b.group), g = groupIn(c, group);
            var path = classPath(c, 'reports') + '/' + group + '~' + auth.uid, old = await getOrNull(path);
            if (old && old.submitted) fail('이미 최종 제출함. 고치려면 선생님께 다시 열어 달라고 하기.');
            var ex = b.external && typeof b.external === 'object' ? b.external : {}, device = String(b.device || '');
            var num = Math.floor(Number(b.num)); num = num >= 1 && num <= 99 ? num : 0;   // 조 안 번호 — 한 학생이 기기를 바꿔도 교사 표에서 한 줄로 (2026-12-09 가상 수업)
            var rec = { uid: auth.uid, group: group, jo: Number(g.jo), num: num, exp: text(c.exp, 60), device: DEVICE_RE.test(device) ? device : '', sections: cleanSections(b.sections),
                external: { prompt: block(ex.prompt, AI.EXTERNAL), adopted: block(ex.adopted, AI.EXTERNAL), verify: block(ex.verify, AI.EXTERNAL) },
                paste: cleanPaste(b.paste), submitted: !!b.submit, updatedAt: db.stamp(), expireAt: classExpire(c) };
            if (b.submit) rec.submittedAt = db.stamp();
            await db.set(path, rec);
            return { ok: true, submitted: rec.submitted, updated: !!old };
        }
        function publicReport(id, d) {
            return { id: id, group: String(d.group || ''), jo: Number(d.jo) || 0, num: Number(d.num) || 0, exp: String(d.exp || ''), device: String(d.device || ''),
                sections: d.sections && typeof d.sections === 'object' ? d.sections : {}, external: d.external && typeof d.external === 'object' ? d.external : {},
                paste: d.paste && typeof d.paste === 'object' ? { n: Number(d.paste.n) || 0, big: Number(d.paste.big) || 0, log: Array.isArray(d.paste.log) ? d.paste.log : [] } : { n: 0, big: 0, log: [] },
                submitted: !!d.submitted, submittedAt: iso(d.submittedAt || ''), updatedAt: iso(d.updatedAt) };
        }
        async function reportGet(b, auth) {
            needUid(auth);
            var c = await joinedClass(b), group = cleanGroup(b.group);
            var path = classPath(c, 'reports') + '/' + group + '~' + auth.uid, d = await getOrNull(path);
            if (!d || d.uid !== auth.uid) return { ok: true, report: null };
            return { ok: true, report: publicReport(group + '~' + auth.uid, d) };
        }
        async function reportList(b, auth) {
            var c = await ownedClass(b, auth);
            var rows = await db.query(classPath(c, 'reports'), [], { live: true });
            return { ok: true, reports: rows.map(function (r) { return publicReport(r.id, r.data); }).sort(function (a, x) { return a.jo - x.jo || a.updatedAt.localeCompare(x.updatedAt); }) };
        }
        // 교사: 최종 제출한 보고서를 학생이 다시 고칠 수 있게
        async function reportReopen(b, auth) {
            var c = await ownedClass(b, auth), id = String(b.id || '');
            if (!/^\d{1,2}-\d{1,2}-\d{4}~[A-Za-z0-9_-]{1,128}$/.test(id)) fail('보고서 번호가 올바르지 않음.');
            var path = classPath(c, 'reports') + '/' + id;
            if (!(await db.get(path))) fail('그 보고서를 찾지 못함.');
            await db.update(path, { submitted: false });
            return { ok: true };
        }
        share(K, { reportGet: reportGet, reportList: reportList, reportReopen: reportReopen, reportSave: reportSave });
    }

    // ── 부분: AI 디펜스 ──
    function partDefense(K) {
        var db = K.db;
        var classExpire = lend(K, 'classExpire'), classPath = lend(K, 'classPath'), deskInfo = lend(K, 'deskInfo'), getOrNull = lend(K, 'getOrNull'),
            groupIn = lend(K, 'groupIn'), joinedClass = lend(K, 'joinedClass'), needUid = lend(K, 'needUid'), ownedClass = lend(K, 'ownedClass');
        // ---------- 🎓 AI 디펜스 (2026-12-14, js/report-defense.js · js/class-teacher-ai.js · js/assess-defense.js) ----------
        // 보고서(조코드~uid)마다 하나: labClasses/{공간}/defense/{조코드~uid}. 질문(qs)은 수업 주인 교사 화면만, 답(as)은 그 학생 기기만 씀.
        // 점수는 여기 없음 — 📝 보고서 채점(grades, 교사만)에서. 상태: wait(질문 기다림) → busy(교사 화면이 만드는 중) → ask(학생 답 기다림) → … → done
        var DEF = { QN: 5, Q: 400, A: 1500, END: 300 };
        var DEF_ID_RE = /^\d{1,2}-\d{1,2}-\d{4}~[A-Za-z0-9_-]{1,128}$/;
        function publicDefense(id, d, full) {
            d = d || {};
            var o = { id: id, group: String(d.group || ''), jo: Number(d.jo) || 0, num: Number(d.num) || 0, exp: String(d.exp || ''), status: String(d.status || 'wait'),
                qs: Array.isArray(d.qs) ? d.qs.map(String) : [], as: Array.isArray(d.as) ? d.as.map(String) : [], how: String(d.how || ''), paste: Number(d.paste) || 0,
                end: String(d.end || ''), error: String(d.error || ''), createdAt: iso(d.createdAt), updatedAt: iso(d.updatedAt), busyAt: iso(d.busyAt || '') };
            if (full) o.uid = String(d.uid || '');
            return o;
        }
        // 학생: 최종 제출한 보고서로 디펜스 시작 (이미 있으면 그대로)
        async function defenseStart(b, auth) {
            needUid(auth);
            var c = await joinedClass(b), group = cleanGroup(b.group), g = groupIn(c, group), id = group + '~' + auth.uid;
            var rep = await getOrNull(classPath(c, 'reports') + '/' + id);
            if (!rep || !rep.submitted) fail('보고서를 최종 제출한 뒤에 디펜스를 할 수 있음.');
            var path = classPath(c, 'defense') + '/' + id, old = await getOrNull(path);
            if (old) return { ok: true, defense: publicDefense(id, old, false) };
            var num = Math.floor(Number(rep.num)); num = num >= 1 && num <= 99 ? num : 0;
            await db.set(path, { uid: auth.uid, group: group, jo: Number(g.jo), num: num, exp: text(c.exp, 60), status: 'wait', qs: [], as: [], how: '', paste: 0,
                createdAt: db.stamp(), updatedAt: db.stamp(), expireAt: classExpire(c) });
            return { ok: true, defense: publicDefense(id, await db.get(path), false) };
        }
        // 학생: 내 디펜스 + 선생님 화면이 디펜스를 받는지
        async function defenseMine(b, auth) {
            needUid(auth);
            var c = await joinedClass(b), group = cleanGroup(b.group), id = group + '~' + auth.uid;
            var d = await getOrNull(classPath(c, 'defense') + '/' + id, { live: true });
            var desk = await getOrNull(classPath(c, 'aiDesk') + '/status', { live: true });
            return { ok: true, now: db.now().toISOString(), desk: deskInfo(desk), defense: d && d.uid === auth.uid ? publicDefense(id, d, false) : null };
        }
        // 학생: 지금 질문에 답 (how: 's' 말로 · 't' 써서, paste: 이 디펜스에서 막은 붙여넣기 시도 수)
        async function defenseAnswer(b, auth) {
            needUid(auth);
            var c = await joinedClass(b), group = cleanGroup(b.group), id = group + '~' + auth.uid;
            var path = classPath(c, 'defense') + '/' + id, d = await getOrNull(path);
            if (!d || d.uid !== auth.uid) fail('디펜스를 찾지 못함. 다시 시작하기.');
            if (d.status !== 'ask') fail('지금은 답할 차례가 아님. 다음 질문을 기다리기.');
            var a = block(b.answer, DEF.A + 1).trim();
            if (!a) fail('답을 말하거나 쓰기.');
            if (a.length > DEF.A) fail('답이 너무 긺 (' + DEF.A + '자까지).');
            var qs = Array.isArray(d.qs) ? d.qs : [], as = (Array.isArray(d.as) ? d.as : []).slice(0, qs.length);
            while (as.length < qs.length) as.push('');
            as[qs.length - 1] = a;
            var how = String(d.how || '').slice(0, qs.length - 1); while (how.length < qs.length - 1) how += 't';
            how += b.how === 's' ? 's' : 't';
            var paste = Math.max(Number(d.paste) || 0, Math.min(1000, Math.floor(Number(b.paste) || 0)));
            await db.update(path, { as: as, how: how, paste: paste, status: 'wait', updatedAt: db.stamp() });
            return { ok: true };
        }
        // 교사: 이 수업의 디펜스 모두
        async function defenseList(b, auth) {
            var c = await ownedClass(b, auth);
            var rows = await db.query(classPath(c, 'defense'), [], { live: true });
            return { ok: true, qn: DEF.QN, defenses: rows.map(function (r) { return publicDefense(r.id, r.data, true); }).sort(function (a, x) { return a.jo - x.jo || a.num - x.num || a.createdAt.localeCompare(x.createdAt); }) };
        }
        // 교사: 질문 만들기 전에 잡기 (교사 화면 두 개가 같은 질문을 두 번 만들지 않게)
        async function defenseClaim(b, auth) {
            var c = await ownedClass(b, auth), id = String(b.id || '');
            if (!DEF_ID_RE.test(id)) fail('디펜스 번호가 올바르지 않음.');
            var path = classPath(c, 'defense') + '/' + id, d = await db.get(path);
            if (!d) fail('그 디펜스를 찾지 못함.');
            var busyMs = d.busyAt instanceof Date ? d.busyAt.getTime() : Date.parse(String(d.busyAt || ''));
            if (d.status !== 'wait' && !(d.status === 'busy' && isFinite(busyMs) && db.now().getTime() - busyMs > AI.STALE_MS)) return { ok: false, taken: true, error: '이미 다른 화면이 질문을 만드는 중임.' };
            try { await db.update(path, { status: 'busy', busyAt: db.stamp(), updatedAt: db.stamp() }); }
            catch (e) { return { ok: false, taken: true, error: friendlyError(e) }; }
            return { ok: true };
        }
        // 교사: 다음 질문 쓰기 · 마치기 · 다시 기다리게 · 오류
        async function defenseNext(b, auth) {
            var c = await ownedClass(b, auth), id = String(b.id || '');
            if (!DEF_ID_RE.test(id)) fail('디펜스 번호가 올바르지 않음.');
            var path = classPath(c, 'defense') + '/' + id, d = await db.get(path);
            if (!d) fail('그 디펜스를 찾지 못함.');
            var qs = Array.isArray(d.qs) ? d.qs.slice() : [];
            if (b.status === 'wait') { await db.update(path, { status: 'wait', updatedAt: db.stamp() }); return { ok: true }; }
            if (b.status === 'error') { await db.update(path, { status: 'error', error: text(b.error, 300), updatedAt: db.stamp() }); return { ok: true }; }
            if (b.done) { await db.update(path, { status: 'done', end: text(b.end, DEF.END), error: '', updatedAt: db.stamp() }); return { ok: true }; }
            var q = text(b.q, DEF.Q).trim();
            if (!q) fail('질문이 비어 있음.');
            if (qs.length >= DEF.QN) fail('질문은 ' + DEF.QN + '개까지임.');
            qs.push(q);
            await db.update(path, { qs: qs, status: 'ask', error: '', updatedAt: db.stamp() });
            return { ok: true, n: qs.length };
        }
        // 교사: 디펜스 지우기 (학생이 처음부터 다시 하게)
        async function defenseReset(b, auth) {
            var c = await ownedClass(b, auth), id = String(b.id || '');
            if (!DEF_ID_RE.test(id)) fail('디펜스 번호가 올바르지 않음.');
            await db.del(classPath(c, 'defense') + '/' + id);
            return { ok: true };
        }
        share(K, { defenseAnswer: defenseAnswer, defenseClaim: defenseClaim, defenseList: defenseList, defenseMine: defenseMine, defenseNext: defenseNext,
            defenseReset: defenseReset, defenseStart: defenseStart });
    }

    // ── 부분: 보고서 채점 ──
    function partGrade(K) {
        var db = K.db;
        var classExpire = lend(K, 'classExpire'), classPath = lend(K, 'classPath'), ownedClass = lend(K, 'ownedClass');
        // ---------- 📝 보고서 채점 (2026-12-14, js/class-teacher-grade.js) — 수업 주인 교사만 읽고 씀 ----------
        // 보고서 하나(조코드~uid)마다 채점 문서 하나. 내용은 JSON 글(data, 30000자 안, 모양은 js/assess-grade.js), 학생은 못 읽음
        var GRADE_ID_RE = /^\d{1,2}-\d{1,2}-\d{4}~[A-Za-z0-9_-]{1,128}$/;
        async function gradeList(b, auth) {
            var c = await ownedClass(b, auth);
            var rows = await db.query(classPath(c, 'grades'), []);
            return { ok: true, grades: rows.map(function (r) { var d = r.data;
                return { id: r.id, group: String(d.group || ''), jo: Number(d.jo) || 0, num: Number(d.num) || 0, status: d.status === 'done' ? 'done' : 'ai',
                    total: Number(d.total) || 0, max: Number(d.max) || 0, data: String(d.data || ''), updatedAt: iso(d.updatedAt) }; }) };
        }
        async function gradeSave(b, auth) {
            var c = await ownedClass(b, auth), id = String(b.id || '');
            if (!GRADE_ID_RE.test(id)) fail('보고서 번호가 올바르지 않음.');
            var data = String(b.data == null ? '' : b.data);
            if (!data || data.length > 30000) fail('채점 내용이 너무 긺.');
            var num = Math.floor(Number(b.num)); num = num >= 1 && num <= 99 ? num : 0;
            var n = function (v) { v = Number(v); return isFinite(v) ? Math.max(0, Math.min(1000, Math.round(v * 10) / 10)) : 0; };
            await db.set(classPath(c, 'grades') + '/' + id, { group: id.split('~')[0], jo: Math.max(0, Math.min(99, Math.floor(Number(b.jo) || 0))), num: num,
                status: b.status === 'done' ? 'done' : 'ai', total: n(b.total), max: n(b.max), data: data, updatedAt: db.stamp(), expireAt: classExpire(c) });
            return { ok: true };
        }
        share(K, { gradeList: gradeList, gradeSave: gradeSave });
    }

    // ── 부분: 무선 센서 도구 ──
    function partBle(K) {
        var db = K.db;
        var needGoogle = lend(K, 'needGoogle');
        // ---------- 교사 등록 공용 무선 센서 도구 (Firestore bleSensors/{id}, 읽기 전체·쓰기 교사만) ----------
        var BLE_SENSOR_ID_RE = /^[a-z0-9_-]{2,40}$/;
        var BLE_EXP_RE = /^[a-z0-9_-]{1,30}$/;
        async function bleSensorList() {
            var rows = await db.query('bleSensors', []);
            var sensors = rows.map(function (r) {
                return {
                    id: r.id,
                    name: String(r.data.name || ''),
                    json: String(r.data.json || ''),
                    experiments: Array.isArray(r.data.experiments) ? r.data.experiments.slice(0, 20) : [],
                    updatedAt: iso(r.data.updatedAt || '')
                };
            }).sort(function (a, b) { return String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')); });
            return { ok: true, sensors: sensors };
        }
        async function bleSensorSave(b, auth) {
            needGoogle(auth);
            if (auth.teacher === false) fail('사이트 관리 교사 계정으로 로그인해야 공용 센서 도구를 등록할 수 있음.');
            var id = String(b.id || '').trim().toLowerCase();
            if (!BLE_SENSOR_ID_RE.test(id)) fail('센서 도구 ID 형식이 올바르지 않음.');
            var name = String(b.name || '').trim().slice(0, 60);
            if (!name) fail('센서 이름을 넣기.');
            var json = typeof b.json === 'string' ? b.json : JSON.stringify(b.json || {});
            if (json.length < 2 || json.length > 40000) fail('센서 규칙 크기가 한도(40KB)를 넘음.');
            try { JSON.parse(json); } catch (e) { fail('센서 규칙 JSON 형식이 올바르지 않음.'); }
            var exps = [];
            (Array.isArray(b.experiments) ? b.experiments : []).forEach(function (x) {
                var s = String(x || '').trim().toLowerCase();
                if (BLE_EXP_RE.test(s) && exps.indexOf(s) < 0) exps.push(s);
            });
            await db.set('bleSensors/' + id, {
                name: name,
                json: json,
                experiments: exps.slice(0, 20),
                updatedAt: db.stamp(),
                updatedBy: auth.uid
            });
            return { ok: true, id: id, name: name, experiments: exps.slice(0, 20) };
        }
        async function bleSensorDelete(b, auth) {
            needGoogle(auth);
            if (auth.teacher === false) fail('사이트 관리 교사 계정으로 로그인해야 삭제할 수 있음.');
            var id = String(b.id || '').trim().toLowerCase();
            if (!BLE_SENSOR_ID_RE.test(id)) fail('센서 도구 ID 형식이 올바르지 않음.');
            await db.del('bleSensors/' + id);
            return { ok: true, id: id };
        }
        share(K, { bleSensorDelete: bleSensorDelete, bleSensorList: bleSensorList, bleSensorSave: bleSensorSave });
    }

    // ── 부분: 요청 나누기 (action → 함수) ──
    function partHandle(K) {
        var aiAnswer = lend(K, 'aiAnswer'), aiAsk = lend(K, 'aiAsk'), aiClaim = lend(K, 'aiClaim'), aiDeskBeat = lend(K, 'aiDeskBeat'), aiList = lend(K, 'aiList'),
            aiMine = lend(K, 'aiMine'), aiRuleSave = lend(K, 'aiRuleSave'), aiVerify = lend(K, 'aiVerify'), answerList = lend(K, 'answerList'), answerMine = lend(K, 'answerMine'),
            flowNoteDelete = lend(K, 'flowNoteDelete'), flowNoteList = lend(K, 'flowNoteList'), flowNoteSave = lend(K, 'flowNoteSave'), flowPcEnd = lend(K, 'flowPcEnd'), flowPcLink = lend(K, 'flowPcLink'), flowPcList = lend(K, 'flowPcList'),
            answerSave = lend(K, 'answerSave'), assessPlanGet = lend(K, 'assessPlanGet'), assessPlanList = lend(K, 'assessPlanList'),
            assessPlanReset = lend(K, 'assessPlanReset'), assessPlanSave = lend(K, 'assessPlanSave'), bleSensorDelete = lend(K, 'bleSensorDelete'),
            bleSensorList = lend(K, 'bleSensorList'), bleSensorSave = lend(K, 'bleSensorSave'), boardEnd = lend(K, 'boardEnd'), boardLink = lend(K, 'boardLink'),
            boardList = lend(K, 'boardList'), boardMine = lend(K, 'boardMine'), boardStart = lend(K, 'boardStart'), classDone = lend(K, 'classDone'),
            classExport = lend(K, 'classExport'), classInfo = lend(K, 'classInfo'), classLesson = lend(K, 'classLesson'), classSetup = lend(K, 'classSetup'),
            classStage = lend(K, 'classStage'), classStatus = lend(K, 'classStatus'), createClass = lend(K, 'createClass'), defenseAnswer = lend(K, 'defenseAnswer'),
            defenseClaim = lend(K, 'defenseClaim'), defenseList = lend(K, 'defenseList'), defenseMine = lend(K, 'defenseMine'), defenseNext = lend(K, 'defenseNext'),
            defenseReset = lend(K, 'defenseReset'), defenseStart = lend(K, 'defenseStart'), deleteClass = lend(K, 'deleteClass'), devExport = lend(K, 'devExport'),
            devSave = lend(K, 'devSave'), gradeList = lend(K, 'gradeList'), gradeSave = lend(K, 'gradeSave'), heartbeat = lend(K, 'heartbeat'),
            joinInfo = lend(K, 'joinInfo'), leaveSeat = lend(K, 'leaveSeat'), lessonEditGet = lend(K, 'lessonEditGet'), lessonEditList = lend(K, 'lessonEditList'),
            lessonEditReset = lend(K, 'lessonEditReset'), lessonEditSave = lend(K, 'lessonEditSave'), lessonImgGet = lend(K, 'lessonImgGet'),
            lessonImgSave = lend(K, 'lessonImgSave'), listPendulum = lend(K, 'listPendulum'), listPlanck = lend(K, 'listPlanck'),
            listSubmissions = lend(K, 'listSubmissions'), mediaGet = lend(K, 'mediaGet'), mediaSave = lend(K, 'mediaSave'), myClasses = lend(K, 'myClasses'),
            pageEditForClass = lend(K, 'pageEditForClass'), pageEditGet = lend(K, 'pageEditGet'), pageEditList = lend(K, 'pageEditList'),
            pageEditReset = lend(K, 'pageEditReset'), pageEditSave = lend(K, 'pageEditSave'), pageImgSave = lend(K, 'pageImgSave'), rawOf = lend(K, 'rawOf'),
            reopenCode = lend(K, 'reopenCode'), reportGet = lend(K, 'reportGet'), reportList = lend(K, 'reportList'), reportReopen = lend(K, 'reportReopen'),
            reportSave = lend(K, 'reportSave'), saveMeasurement = lend(K, 'saveMeasurement'), savePlanck = lend(K, 'savePlanck'),
            saveSubmission = lend(K, 'saveSubmission'), siteEditGet = lend(K, 'siteEditGet'), siteEditSave = lend(K, 'siteEditSave'), spaceFor = lend(K, 'spaceFor'),
            teamJoin = lend(K, 'teamJoin'), teamRelease = lend(K, 'teamRelease');
        async function handle(body, auth) {
            body = body || {};
            try {
                var a = body.action, exp = body.exp == null ? '' : String(body.exp);
                if (a === 'ping') return { ok: true, version: VERSION, store: 'firestore' };
                if (a === 'save') {
                    if (exp === 'planck') return await savePlanck(body);
                    if (exp && exp !== 'pendulum') return await saveSubmission(body, auth);
                    return await saveMeasurement(body);
                }
                if (a === 'list' || a === 'raw') {
                    var group = cleanGroup(body.group), space = spaceFor(body, group);
                    if (a === 'raw') {
                        if (!ID_RE.test(String(body.id || ''))) fail('측정 번호(id)가 올바르지 않음.');
                        return await rawOf(space, group, String(body.id));
                    }
                    if (exp === 'planck') return { ok: true, group: group, items: await listPlanck(space, group) };
                    if (exp && exp !== 'pendulum') {
                        if (!isGenericExp(exp)) fail('알 수 없는 실험임.');
                        return { ok: true, group: group, exp: exp, items: await listSubmissions(space, exp, group) };
                    }
                    return { ok: true, group: group, items: await listPendulum(space, group) };
                }
                if (a === 'createClass') return await createClass(body, auth);
                if (a === 'joinInfo') return await joinInfo(body);
                if (a === 'heartbeat') return await heartbeat(body, auth);
                if (a === 'leaveSeat') return await leaveSeat(body, auth);
                if (a === 'teamJoin') return await teamJoin(body, auth);
                if (a === 'teamRelease') return await teamRelease(body, auth);
                if (a === 'classInfo') return await classInfo(body);
                if (a === 'classSetup') return await classSetup(body, auth);
                if (a === 'classStage') return await classStage(body, auth);
                if (a === 'classDone') return await classDone(body, auth);
                if (a === 'classLesson') return await classLesson(body, auth);
                if (a === 'lessonEditGet') return await lessonEditGet(body, auth);
                if (a === 'lessonEditSave') return await lessonEditSave(body, auth);
                if (a === 'lessonEditReset') return await lessonEditReset(body, auth);
                if (a === 'lessonEditList') return await lessonEditList(body, auth);
                if (a === 'assessPlanGet') return await assessPlanGet(body, auth);
                if (a === 'assessPlanSave') return await assessPlanSave(body, auth);
                if (a === 'assessPlanReset') return await assessPlanReset(body, auth);
                if (a === 'assessPlanList') return await assessPlanList(body, auth);
                if (a === 'flowNoteDelete') return await flowNoteDelete(body, auth);
                if (a === 'flowNoteList') return await flowNoteList(body, auth);
                if (a === 'flowNoteSave') return await flowNoteSave(body, auth);
                if (a === 'flowPcEnd') return await flowPcEnd(body, auth);
                if (a === 'flowPcLink') return await flowPcLink(body, auth);
                if (a === 'flowPcList') return await flowPcList(body, auth);
                if (a === 'pageEditGet') return await pageEditGet(body, auth);
                if (a === 'siteEditGet') return await siteEditGet(body, auth);
                if (a === 'siteEditSave') return await siteEditSave(body, auth);
                if (a === 'pageEditSave') return await pageEditSave(body, auth);
                if (a === 'pageEditReset') return await pageEditReset(body, auth);
                if (a === 'pageEditList') return await pageEditList(body, auth);
                if (a === 'pageImgSave') return await pageImgSave(body, auth);
                if (a === 'pageEditForClass') return await pageEditForClass(body);
                if (a === 'answerSave') return await answerSave(body, auth);
                if (a === 'mediaSave') return await mediaSave(body, auth);
                if (a === 'mediaGet') return await mediaGet(body, auth);
                if (a === 'answerMine') return await answerMine(body, auth);
                if (a === 'answerList') return await answerList(body, auth);
                if (a === 'lessonImgSave') return await lessonImgSave(body, auth);
                if (a === 'lessonImgGet') return await lessonImgGet(body, auth);
                if (a === 'classStatus') return await classStatus(body, auth);
                if (a === 'boardStart') return await boardStart(body, auth);
                if (a === 'boardMine') return await boardMine(body, auth);
                if (a === 'boardLink') return await boardLink(body, auth);
                if (a === 'boardList') return await boardList(body, auth);
                if (a === 'boardEnd') return await boardEnd(body, auth);
                if (a === 'classExport') return await classExport(body, auth);
                if (a === 'myClasses') return await myClasses(body, auth);
                if (a === 'deleteClass') return await deleteClass(body, auth);
                if (a === 'reopenCode') return await reopenCode(body, auth);
                if (a === 'devSave') return await devSave(body, auth);
                if (a === 'aiAsk') return await aiAsk(body, auth);
                if (a === 'aiMine') return await aiMine(body, auth);
                if (a === 'aiVerify') return await aiVerify(body, auth);
                if (a === 'aiList') return await aiList(body, auth);
                if (a === 'aiClaim') return await aiClaim(body, auth);
                if (a === 'aiAnswer') return await aiAnswer(body, auth);
                if (a === 'aiRuleSave') return await aiRuleSave(body, auth);
                if (a === 'aiDeskBeat') return await aiDeskBeat(body, auth);
                if (a === 'reportSave') return await reportSave(body, auth);
                if (a === 'reportGet') return await reportGet(body, auth);
                if (a === 'reportList') return await reportList(body, auth);
                if (a === 'gradeList') return await gradeList(body, auth);
                if (a === 'defenseStart') return await defenseStart(body, auth);
                if (a === 'defenseMine') return await defenseMine(body, auth);
                if (a === 'defenseAnswer') return await defenseAnswer(body, auth);
                if (a === 'defenseList') return await defenseList(body, auth);
                if (a === 'defenseClaim') return await defenseClaim(body, auth);
                if (a === 'defenseNext') return await defenseNext(body, auth);
                if (a === 'defenseReset') return await defenseReset(body, auth);
                if (a === 'gradeSave') return await gradeSave(body, auth);
                if (a === 'reportReopen') return await reportReopen(body, auth);
                if (a === 'devExport') return await devExport(body, auth);
                if (a === 'bleSensorList') return await bleSensorList();
                if (a === 'bleSensorSave') return await bleSensorSave(body, auth);
                if (a === 'bleSensorDelete') return await bleSensorDelete(body, auth);
                fail('알 수 없는 요청임.');
            } catch (err) {
                if (err && err.userError) return err.sameName ? { ok: false, error: err.message, sameName: true } : { ok: false, error: err.message };
                return isNetworkError(err) ? { ok: false, error: friendlyError(err), network: true } : { ok: false, error: friendlyError(err) };
            }
        }
        share(K, { handle: handle });
    }
    var PARTS = [partBase, partMeasure, partClass, partMedia, partAnswers, partEdits, partAssess, partFlowNotes, partClassMake, partSeats, partBoard, partClassView, partDev, partAi, partReport, partDefense, partGrade, partBle, partHandle];
    /* 진짜 인터넷 문제인지 (시간 초과·오프라인·fetch 실패·도구를 못 불러옴). 로그인 꺼짐·권한·한도 오류는 아님
       → network: true 는 이때만 붙인다 (필름통 로켓 등은 이때만 '폰에 저장하고 나중에 보내기', 아니면 진짜 이유를 보여 줌) */
    function isNetworkError(err) {
        var code = String(err && err.code || ''), msg = String(err && err.message || err);
        if (/operation-not-allowed|admin-restricted|permission-denied|insufficient permissions|resource-exhausted|quota|unauthenticated/i.test(code + msg)) return false;
        return /auth\/network-request-failed|unavailable|deadline-exceeded|offline|failed to fetch|load failed|networkerror|network ?error|시간 초과|불러오지 못함/i.test(code + ' ' + msg);
    }
    function friendlyError(err) {
        var code = String(err && err.code || ''), msg = String(err && err.message || err);
        if (/operation-not-allowed|admin-restricted/i.test(code + msg)) return '익명 로그인이 꺼져 있음. 선생님: Firebase 콘솔 → Authentication → 로그인 방법 → 익명 사용.';
        if (/permission-denied|insufficient permissions/i.test(code + msg)) return '저장소가 요청을 막음 (권한 없음). 링크·QR 을 다시 확인하거나 선생님께 알리기.';
        if (isNetworkError(err) || /unavailable|network|offline/i.test(code + msg)) return '인터넷에 연결하지 못함 (' + msg.slice(0, 80) + ').';
        if (/resource-exhausted|quota/i.test(code + msg)) return '오늘 저장소 사용 한도를 넘음. 선생님께 알리기.';
        return msg.slice(0, 200);
    }

    // ---------- 메모리 DB (Node 시험·가짜 서버) ----------
    function memoryDb(opts) {
        opts = opts || {};
        var docs = new Map();
        var clock = opts.now || function () { return new Date(); };
        function clone(v) { return v instanceof Date ? new Date(v.getTime()) : Array.isArray(v) ? v.map(clone) : v && typeof v === 'object' ? Object.keys(v).reduce(function (o, k) { o[k] = clone(v[k]); return o; }, {}) : v; }
        return {
            docs: docs,
            now: function () { return clock(); },
            stamp: function () { return clock(); },
            get: function (path) { return Promise.resolve(docs.has(path) ? clone(docs.get(path)) : null); },
            // opt.create: 이미 있으면 실패 (Firestore 는 규칙이 팀 자리 덮어쓰기를 막아 같은 결과)
            set: function (path, data, opt) {
                if (opt && opt.create && docs.has(path)) { var e = new Error('already exists'); e.exists = true; return Promise.reject(e); }
                docs.set(path, clone(data)); return Promise.resolve();
            },
            update: function (path, data) {
                if (!docs.has(path)) return Promise.reject(Object.assign(new Error('없는 문서: ' + path), { code: 'not-found' }));
                docs.set(path, Object.assign(docs.get(path), clone(data))); return Promise.resolve();
            },
            del: function (path) { docs.delete(path); return Promise.resolve(); },
            query: function (coll, filters) {
                var pre = coll + '/', out = [];
                docs.forEach(function (d, p) {
                    if (p.indexOf(pre) !== 0 || p.slice(pre.length).indexOf('/') >= 0) return;
                    if ((filters || []).every(function (f) { return d[f[0]] === f[1]; })) out.push({ id: p.slice(pre.length), data: clone(d) });
                });
                return Promise.resolve(out);
            },
            dump: function (prefix) { var o = {}; docs.forEach(function (d, p) { if (!prefix || p.indexOf(prefix) === 0) o[p] = clone(d); }); return o; }
        };
    }

    // ---------- 브라우저: Firebase 불러오기·익명 로그인·Firestore 어댑터 ----------
    var FB_VER = '9.22.2';
    var FB_CONFIG = {   // 사이트 공개 웹 설정 (index.html·js/phone-accel-cloud.js 와 같음)
        apiKey: 'AIzaSyCYVme6ZP-iyspRmHTtuUSsKXe7K_D0vJQ',
        authDomain: 'web-experiment-f9b24.firebaseapp.com',
        projectId: 'web-experiment-f9b24',
        storageBucket: 'web-experiment-f9b24.firebasestorage.app',
        messagingSenderId: '718758606428',
        appId: '1:718758606428:web:e11ed8d0b64a471ee65899'
    };
    function loadScript(src) {
        return new Promise(function (res, rej) {
            var s = document.createElement('script');
            s.src = src; s.onload = res; s.onerror = function () { rej(new Error('불러오지 못함: ' + src)); };
            document.head.appendChild(s);
        });
    }
    var fbReady = null, APP_NAME = 'lab-store';
    function firebaseReady() {
        if (fbReady) return fbReady;
        fbReady = (async function () {
            var base = 'https://www.gstatic.com/firebasejs/' + FB_VER + '/';
            if (typeof firebase === 'undefined' || !firebase.initializeApp) await loadScript(base + 'firebase-app-compat.js');
            if (!firebase.auth) await loadScript(base + 'firebase-auth-compat.js');
            if (!firebase.firestore) await loadScript(base + 'firebase-firestore-compat.js');
            // 따로 이름 붙인 앱: 페이지가 스스로 Firebase 를 켜도(구글 로그인 제출 등) 겹치지 않게
            var app = firebase.apps.filter(function (a) { return a.name === APP_NAME; })[0];
            if (!app) {
                app = firebase.initializeApp(FB_CONFIG, APP_NAME);
                // 학교 와이파이·통신사 망이 실시간 연결(스트리밍)을 모아 두었다 늦게 넘기면 폰이 장 넘김을 못 받음 → 그런 망이면 저절로 '롱 폴링'으로 (2026-12-12)
                try { app.firestore().settings({ experimentalAutoDetectLongPolling: true, merge: true }); } catch (e) { /* 이미 켜진 앱 */ }
            }
            return { auth: function () { return app.auth(); }, firestore: function () { return app.firestore(); }, raw: firebase };
        })();
        fbReady.catch(function () { fbReady = null; });
        return fbReady;
    }
    function waitUser(fb) {
        var a = fb.auth();
        return new Promise(function (res) { var off = a.onAuthStateChanged(function (u) { off(); res(u); }); });
    }
    var teacherCache = {};
    // ✏️ 이 브라우저에 선생님(구글)이 로그인해 있다는 표시 (2026-12-11): js/lab-ui.js 가 실험 페이지에 ✏️ 편집 단추를 보일지 정할 때만 씀.
    // 저장소를 불러오지 않는 학생 화면이 Firebase 없이 알 수 있게 — 표시일 뿐 권한이 아님(편집 화면이 로그인을 다시 확인하고, 저장은 규칙이 막음)
    function markTeacher(on) { try { if (on) localStorage.setItem('lab:teacher', '1'); else localStorage.removeItem('lab:teacher'); } catch (e) { /* 무시 */ } }
    function userInfo(fb, u) {
        if (!u) return null;
        var google = !u.isAnonymous && (u.providerData || []).some(function (p) { return p && p.providerId === 'google.com'; });
        markTeacher(google);
        return { uid: u.uid, google: google, anonymous: !!u.isAnonymous, email: u.email || '', name: u.displayName || '' };
    }
    // 지금 사용자 (없으면 화면에 안 보이는 익명 로그인)
    async function ensureUser() {
        if (DEMO_ON) return Object.assign({}, DEMO_TEACHER);
        if (fakeUrl()) {
            // 시험: 익명 로그인이 꺼진 Firebase 흉내 (window.LAB_STORE_FAKE_AUTH_ERROR = 'auth/admin-restricted-operation')
            if (window.LAB_STORE_FAKE_AUTH_ERROR) { var ae = new Error('Firebase: Error (' + window.LAB_STORE_FAKE_AUTH_ERROR + ').'); ae.code = String(window.LAB_STORE_FAKE_AUTH_ERROR); throw ae; }
            return fakeUser();
        }
        var fb = await firebaseReady();
        var u = fb.auth().currentUser || await waitUser(fb);
        if (!u) u = (await fb.auth().signInAnonymously()).user;
        return userInfo(fb, u);
    }
    async function signInGoogle() {
        if (DEMO_ON) return Object.assign({}, DEMO_TEACHER);
        if (fakeUrl()) { var t = { uid: 'teacher-1', google: true, email: 'teacher@example.com', name: '시험 선생님', teacher: true }; setFakeUser(t); markTeacher(true); notify(t); return t; }
        var fb = await firebaseReady();
        var p = new fb.raw.auth.GoogleAuthProvider();
        await fb.auth().signInWithPopup(p);
        var info = userInfo(fb, fb.auth().currentUser); notify(info); return info;
    }
    async function signOut() {
        if (DEMO_ON) return;
        if (fakeUrl()) { setFakeUser(null); markTeacher(false); notify(null); return; }
        var fb = await firebaseReady(); await fb.auth().signOut(); markTeacher(false); notify(null);
    }
    async function currentUser() {
        if (DEMO_ON) return Object.assign({}, DEMO_TEACHER);
        if (fakeUrl()) { var f = readFakeUser(); return f && f.google ? f : f; }
        var fb = await firebaseReady();
        return userInfo(fb, fb.auth().currentUser || await waitUser(fb));
    }
    // 사이트 관리 교사인지 — 개발 데이터 수집에 씀
    async function isTeacher() {
        if (DEMO_ON) return false;   // 개발 메뉴(사이트 관리)는 진짜 로그인에서만
        var u = await currentUser();
        if (!u || !u.google) return false;
        if (fakeUrl()) return !!u.teacher;
        if (teacherCache[u.uid] != null) return teacherCache[u.uid];
        // 규칙(firestore.rules isTeacher)이 교사에게만 devlog 읽기를 허락하므로, 한 개 읽어 보기로 확인
        try { var fb = await firebaseReady(); await fb.firestore().collection('devlog').limit(1).get(); teacherCache[u.uid] = true; }
        catch (e) { teacherCache[u.uid] = false; }
        return teacherCache[u.uid];
    }
    var userListeners = [];
    function onUser(cb) {
        userListeners.push(cb);
        if (DEMO_ON) { setTimeout(function () { cb(Object.assign({}, DEMO_TEACHER)); }, 0); return; }
        if (fakeUrl()) { setTimeout(function () { var f = readFakeUser(); if (f) markTeacher(!!f.google); cb(f); }, 0); return; }
        firebaseReady().then(function (fb) { fb.auth().onAuthStateChanged(function (u) { cb(userInfo(fb, u)); }); }, function () { cb(null); });
    }
    function notify(u) { if (fakeUrl()) userListeners.forEach(function (cb) { try { cb(u); } catch (e) { /* 무시 */ } }); }

    // Firestore 어댑터: live 질문·문서는 실시간 듣기로 한 번 붙여 두고 그 뒤로는 받아 둔 것을 돌려준다 (몇 초마다 불러와도 읽기 횟수가 늘지 않음)
    function firestoreDb(fb) {
        var fs = fb.firestore(), live = {}, liveDocs = {}, cacheDocs = {}, LIVE_MAX = 30, DOC_MAX = 20, order = [], docOrder = [];   // 30: 교사 화면이 수업 여러 개의 AI 질문을 함께 들음
        function conv(v) {
            if (v && typeof v.toDate === 'function') return v.toDate();
            if (Array.isArray(v)) return v.map(conv);
            if (v && typeof v === 'object') return Object.keys(v).reduce(function (o, k) { o[k] = conv(v[k]); return o; }, {});
            return v;
        }
        function q(coll, filters) { var r = fs.collection(coll); (filters || []).forEach(function (f) { r = r.where(f[0], '==', f[1]); }); return r; }
        function rows(snap) { return snap.docs.map(function (d) { return { id: d.id, data: conv(d.data({ serverTimestamps: 'estimate' })) }; }); }
        function liveQuery(coll, filters) {
            var key = coll + '|' + JSON.stringify(filters || []), L = live[key];
            if (L) { L.used = Date.now(); return L.ready.then(function () { return L.rows; }); }
            L = live[key] = { rows: [], cbs: [], used: Date.now() };
            L.ready = new Promise(function (res, rej) {
                var first = true;
                L.off = q(coll, filters).onSnapshot(function (snap) {
                    L.rows = rows(snap);
                    if (first) { first = false; res(); } else L.cbs.forEach(function (cb) { try { cb(); } catch (e) { /* 무시 */ } });
                }, function (err) { delete live[key]; if (first) { first = false; rej(err); } });
            });
            order.push(key);
            while (order.length > LIVE_MAX) { var old = order.shift(); if (live[old] && old !== key) { try { live[old].off(); } catch (e) { /* 무시 */ } delete live[old]; } }
            return L.ready.then(function () { return L.rows; });
        }
        function liveDoc(path) {
            var L = liveDocs[path];
            if (L) { L.used = Date.now(); return L.ready.then(function () { return L.data; }); }
            L = liveDocs[path] = { data: null, used: Date.now() };
            L.ready = new Promise(function (res, rej) {
                var first = true;
                L.off = fs.doc(path).onSnapshot(function (d) {
                    L.data = d.exists ? conv(d.data({ serverTimestamps: 'estimate' })) : null;
                    if (first) { first = false; res(); }
                }, function (err) { delete liveDocs[path]; if (first) { first = false; rej(err); } });
            });
            docOrder.push(path);
            while (docOrder.length > DOC_MAX) { var old = docOrder.shift(); if (liveDocs[old] && old !== path) { try { liveDocs[old].off(); } catch (e) { /* 무시 */ } delete liveDocs[old]; } }
            return L.ready.then(function () { return L.data; });
        }
        return {
            now: function () { return new Date(); },
            stamp: function () { return fb.raw.firestore.FieldValue.serverTimestamp(); },
            get: function (path, opt) {
                if (opt && opt.live) return liveDoc(path);
                if (opt && opt.cache && cacheDocs[path]) return cacheDocs[path];
                var p = fs.doc(path).get().then(function (d) { return d.exists ? conv(d.data()) : null; });
                if (opt && opt.cache) { cacheDocs[path] = p; p.then(function (v) { if (!v) delete cacheDocs[path]; }, function () { delete cacheDocs[path]; }); }
                return p;
            },
            set: function (path, data) { return fs.doc(path).set(data); },
            update: function (path, data) { return fs.doc(path).update(data); },
            del: function (path) { return fs.doc(path).delete(); },
            query: function (coll, filters, opt) { return opt && opt.live ? liveQuery(coll, filters) : q(coll, filters).get().then(rows); },
            subscribeDoc: function (path, cb) {
                return fs.doc(path).onSnapshot(function (d) { cb(d.exists ? conv(d.data()) : null); }, function () { /* 끊기면 다음에 다시 */ });
            },
            // 실시간 연결 다시 잇기: 폰 화면이 꺼졌다 켜지면(잠금·다른 앱) 듣던 연결이 소식 없이 멈춰 있을 수 있음 (2026-12-12 '새로고침 안 하면 안 넘어감').
            // 네트워크를 껐다 켜면 Firestore 가 듣던 것을 모두 새로 붙이고 그동안 바뀐 것을 한 번에 알려 줌 (읽기는 바뀐 문서만큼)
            restart: function () { return fs.disableNetwork().then(function () { return fs.enableNetwork(); }); },
            subscribe: function (coll, filters, cb) {
                var key = coll + '|' + JSON.stringify(filters || []);
                return liveQuery(coll, filters).then(function () { var L = live[key]; if (!L) return function () {}; L.cbs.push(cb); return function () { L.cbs = L.cbs.filter(function (x) { return x !== cb; }); }; });
            }
        };
    }
    var browserCore = null, browserDb = null;
    async function getCore() {
        if (browserCore) return browserCore;
        var fb = await firebaseReady();
        browserDb = firestoreDb(fb);
        browserCore = core(browserDb);
        return browserCore;
    }

    // ---------- 🧪 개발자 모드 (2026-12-09 선생님 "개발자모드 만들어서 선생님 발표보기 볼수있게해") ----------
    /* 교사 화면을 class-teacher.html?demo=1 로 열면: 구글 로그인 없이 '예시 선생님'으로, 예시 수업(플랑크·양자점·열평형·로켓·진자)만 보임.
       모든 자료는 이 브라우저 탭의 메모리에만 (Firebase 를 아예 불러오지 않음 → 진짜 수업·학생 자료를 읽거나 쓸 수 없음, 새로고침하면 처음으로).
       발표 보기 안 학생 화면(iframe)은 부모 창이 개발자 모드면 같은 메모리 저장소를 씀. 응답 물음을 띄우면 예시 학생 답이 몇 초에 걸쳐 들어옴 */
    var DEMO_TEACHER = { uid: 'demo-teacher', google: true, anonymous: false, email: '', name: '예시 선생님 (개발자 모드)' };
    function demoParent() {
        try { var P = typeof window !== 'undefined' && window.parent && window.parent !== window ? window.parent.LabStore : null; return P && P.demo && P.demo.on ? P : null; }
        catch (e) { return null; }   // 다른 사이트 틀 안
    }
    var DEMO_ON = (function () {
        if (typeof window === 'undefined' || typeof location === 'undefined') return false;
        if (window.LAB_STORE_DEMO === true) return true;
        // 주소의 ?demo=1 은 교사 화면에서만 (실험 페이지는 개발자 모드 교사 화면의 틀 안일 때만)
        try { if (/class-teacher\.html$/.test(location.pathname) && /(?:^|[?&])demo=1(?:&|$)/.test(String(location.search || '').slice(1))) return true; } catch (e) { /* 무시 */ }
        return !!demoParent();
    })();
    function demoOn() { return DEMO_ON; }
    var demoState = null;
    function demoPad(s) { return ('cdemo' + s + '000000000000000000000000').slice(0, 24); }
    /* 예시 수업 목록 = 수업 실험 목록(js/class-cloud.js EXPS)에서 저절로: 단계를 하나씩 여는 실험(보고서 실험·행사형·연수)마다 하나.
       새 실험은 여기에 줄을 더하지 않는다 (리빌딩 0단계 ③, 2026-12-10 — 여러 대화가 이 목록 같은 자리에 한 줄씩 더해 번번이 충돌했음).
       DEMO_SET 은 2026-12-09 까지 손으로 넣은 수업의 반·인원·조 크기·코드와 순서를 그대로 지키려는 것. 새 실험은 기본값(18명 · 3명씩, 팀 실험은 6팀)으로 뒤에 붙는다 */
    var DEMO_SET = [
        { exp: 'planck', ban: 2, n: 24, size: 3, code: '2-0001' },
        { exp: 'qdot', ban: 3, n: 18, size: 3, code: '3-0002' },
        { exp: 'thermal', ban: 1, n: 18, size: 3, code: '1-0003' },
        { exp: 'malus', ban: 2, n: 18, size: 2, code: '2-0005' },
        { exp: 'rocket', ban: 1, n: 6, size: 1, code: '1-0004', team: true },
        { exp: 'eminduction', ban: 2, n: 18, size: 3, code: '2-0016' },
        { exp: 'freefall', ban: 1, n: 18, size: 3, code: '1-0005' },
        { exp: 'idealgas', ban: 2, n: 16, size: 2, code: '2-0006' },
        { exp: 'pendulum', ban: 2, n: 18, size: 3, code: '2-0007' },
        { exp: 'training', ban: 1, n: 24, size: 4, code: '1-0009' },
        { exp: 'vrocket', ban: 3, n: 18, size: 3, code: '3-0008' }
    ];
    function demoClasses(CCl) {
        var out = DEMO_SET.slice(), has = {}, used = {};
        if (!CCl || !CCl.EXPS || !CCl.gateSteps) return out;   // 실험 목록을 못 읽는 곳(계산 시험 등)에서는 손으로 넣은 것만
        out = out.filter(function (d) { return !!CCl.EXPS[d.exp]; });
        out.forEach(function (d) { has[d.exp] = 1; used[d.code] = 1; });
        var k = 0;
        Object.keys(CCl.EXPS).forEach(function (exp) {
            if (has[exp] || !CCl.gateSteps(exp)) return;   // 한 화면 실험(단계를 열지 않음)은 예시 수업 없음
            var ban = 1 + k % 3, code;
            do { k++; code = ban + '-' + ('0000' + (100 + k)).slice(-4); } while (used[code]);
            used[code] = 1;
            out.push(CCl.EXPS[exp].team ? { exp: exp, ban: ban, n: 6, size: 1, code: code, team: true } : { exp: exp, ban: ban, n: 18, size: 3, code: code });
        });
        return out;
    }
    var DEMO_TEAMS = ['번개', '별똥별', '우주선', '해바라기', '돌고래', '무지개'];
    var DEMO_TEXTS = ['빛의 색이 달라서', '에너지가 다르니까', '전압이 높아야 켜짐', '파장이 짧을수록 큼', '잘 모르겠음', '측정할 때 손이 떨림', '온도 때문에', '그래프가 직선이라서'];
    function demoSeed(db) {
        var now = db.now(), until = new Date(now.getTime() + TTL_DAYS * 86400000), CCl = typeof window !== 'undefined' ? window.ClassCloud : null;
        demoClasses(CCl).forEach(function (d, k) {
            var space = demoPad(d.exp), four = d.code.split('-')[1];
            var groups = splitGroups(d.n, d.size).map(function (m, i) { return { jo: i + 1, code: d.ban + '-' + (i + 1) + '-' + four, size: m }; });
            var rec = { owner: DEMO_TEACHER.uid, classCode: d.code, ban: d.ban, nStudents: d.n, groupSize: d.size, exp: d.exp, groups: groups, aiLimit: AI.LIMIT_DEFAULT,
                createdAt: new Date(now.getTime() - (k + 1) * 60000), expireAt: until, stage: 1 };
            if (d.team) rec.mode = 'team';
            // 함께 만드는 수업(교사 연수의 로켓 · 플랑크)은 그 실험의 예시 수업으로
            var visits = ((CCl && CCl.EXPS[d.exp]) || {}).visits;
            if (visits) { rec.setup = { visits: {} }; demoClasses(CCl).forEach(function (x) { if (visits.indexOf(x.exp) >= 0) rec.setup.visits[x.exp] = { c: x.code, s: demoPad(x.exp) }; }); }
            db.docs.set('labClasses/' + space, rec);
            db.docs.set('labClassCodes/' + d.code, { space: space, owner: DEMO_TEACHER.uid, joinUntil: until, expireAt: until });
            var gate = CCl && CCl.gateSteps ? CCl.gateSteps(d.exp) : null, first = gate && gate[0] ? gate[0] : '';
            groups.forEach(function (g) {
                if (d.team) {
                    db.docs.set('labClasses/' + space + '/teams/' + g.jo, { name: DEMO_TEAMS[(g.jo - 1) % DEMO_TEAMS.length], key: teamKey(DEMO_TEAMS[(g.jo - 1) % DEMO_TEAMS.length]), uid: 'demo-team-' + g.jo, device: 'demo' + g.jo, createdAt: now, expireAt: until });
                }
                for (var num = 1; num <= g.size; num++) {
                    db.docs.set('labClasses/' + space + '/progress/' + g.jo + '-' + num, { jo: g.jo, num: num, group: g.code, step: d.team ? 'enter' : first, points: 0, submitted: false,
                        device: 'demo' + g.jo + num, lastSeen: now, expireAt: until, uid: 'demo-st-' + g.jo + '-' + num });
                }
            });
        });
    }
    // 응답 물음을 띄우면 예시 학생 답이 조금씩 들어옴 (자리마다 하나, 이미 답한 자리는 건너뜀)
    function demoAnswers(db, space, lesson) {
        var c = db.docs.get('labClasses/' + space), q = lesson && lesson.q;
        if (!c || !q || !lesson.on) return;
        var seats = [];
        (c.groups || []).forEach(function (g) { for (var n = 1; n <= Number(g.size || 1); n++) seats.push({ jo: g.jo, num: n }); });
        seats = seats.filter(function (s) { return Math.random() < 0.85; });
        seats.forEach(function (s, i) {
            setTimeout(function () {
                var cur = (db.docs.get('labClasses/' + space) || {}).lesson || {};
                if (!cur.on || cur.key !== lesson.key) return;   // 선생님이 다른 장으로 넘어감
                var path = 'labClasses/' + space + '/answers/' + lesson.key + '~' + s.jo + '-' + s.num;
                if (db.docs.has(path)) return;
                var doc = { key: lesson.key, jo: s.jo, num: s.num, uid: 'demo-st-' + s.jo + '-' + s.num, at: db.stamp(), expireAt: c.expireAt };
                if (q.type === 'pick') { var k = q.choices.length, r = Math.random(); doc.choice = r < 0.5 ? 0 : Math.floor(Math.random() * k); }
                else doc.text = DEMO_TEXTS[Math.floor(Math.random() * DEMO_TEXTS.length)];
                db.docs.set(path, doc);
            }, 600 + i * 350);
        });
    }
    function demoInit() { if (!demoState) { var db = memoryDb(); demoSeed(db); demoState = { db: db, core: core(db) }; } return demoState; }
    /* 개발자 모드 수업 문서 듣기 (2026-12-21 수업 흐름 점검): 메모리 저장소에는 실시간 알림이 없어 학생 화면이 몇 초마다 확인하느라
       칠판보다 늦게 따라왔음 → 0.1초마다 메모리 문서를 보고 바뀌었을 때만 알림. 진짜 Firebase 는 아래 watchClassDoc 그대로 */
    function demoWatchDoc(url, cb) {
        var P = demoParent();
        if (P) return P.demo.watchDoc ? P.demo.watchDoc(url, cb) : null;
        var space = spaceOf(url); if (!space) return null;
        var st = demoInit(), last = '', t = 0;
        var tick = function () {
            var d = st.db.docs.get('labClasses/' + space); if (!d) return;
            var o = { stage: d.stage == null ? null : Number(d.stage), setup: d.setup || null, done: d.done === true,
                lesson: lessonOut(d.lesson), lessonOpen: Array.isArray(d.lessonOpen) ? d.lessonOpen.slice(0, LESSON_OPEN_MAX) : [] };
            var sig = JSON.stringify(o); if (sig === last) return; last = sig;
            try { cb(o); } catch (e) { clearInterval(t); }   // 듣던 학생 화면(틀)이 닫힘
        };
        t = setInterval(tick, 100); setTimeout(tick, 0);   // 개발자 모드 수업 문서 듣기: 0.1초마다 (메모리라 가벼움)
        return function () { clearInterval(t); };
    }
    function demoHandle(body, auth) {
        var P = demoParent();
        if (P) return P.demo.handle(body, auth);
        var st = demoInit();
        // 예시 수업에서는 수업 만들기·지우기·개발 자료·센서 등록을 받지 않음 (보기용)
        var a = String(body && body.action || '');
        if (/^(createClass|deleteClass|devSave|devExport|bleSensorSave|bleSensorDelete|lessonEditSave|lessonEditReset|lessonImgSave|pageImgSave|assessPlanSave|assessPlanReset|pageEditSave|pageEditReset|siteEditSave|gradeSave|aiRuleSave|flowNoteSave|flowNoteDelete|flowPcLink|flowPcEnd)$/.test(a))
            return Promise.resolve({ ok: false, error: '🧪 개발자 모드에서는 보기만 할 수 있음 (만들기·저장·지우기는 진짜 화면에서).' });
        return st.core.handle(body, auth).then(function (r) {
            if (a === 'classLesson' && r && r.ok && r.lesson && r.lesson.q) demoAnswers(st.db, body.space || '', r.lesson);
            return r;
        });
    }

    // ---------- 시험용 가짜 서버로 보내기 ----------
    function fakeUrl() { return typeof window !== 'undefined' && window.LAB_STORE_FAKE_URL ? String(window.LAB_STORE_FAKE_URL) : ''; }
    var FAKE_USER_KEY = 'lab-store:fake-user';
    function readFakeUser() { try { return JSON.parse(localStorage.getItem(FAKE_USER_KEY) || 'null'); } catch (e) { return null; } }
    function setFakeUser(u) { try { if (u) localStorage.setItem(FAKE_USER_KEY, JSON.stringify(u)); else localStorage.removeItem(FAKE_USER_KEY); } catch (e) { /* 무시 */ } }
    function fakeUser() {
        var u = readFakeUser();
        if (!u) { u = { uid: 'anon-' + randomChars(10), google: false, anonymous: true }; setFakeUser(u); }
        return u;
    }

    /* 요청 하나: url = 'lab:공간' (뒤에 ?action=… 이 붙어 있으면 그 값도), body = 보낼 내용(없으면 주소의 값) */
    async function call(url, body, ms) {
        var p = parseUrl(url), b = Object.assign({}, p.params, body || {});
        if (p.space && !b.space) b.space = p.space;
        delete b._;
        var run = (async function () {
            var auth = await ensureUser();
            if (DEMO_ON) return demoHandle(b, auth);
            if (fakeUrl()) {
                var res = await fetch(fakeUrl(), { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ body: b, auth: auth }) });
                return res.json();
            }
            return (await getCore()).handle(b, auth);
        })();
        return withTimeout(run, ms || 20000).catch(function (e) { var o = { ok: false, error: friendlyError(e) }; if (isNetworkError(e)) o.network = true; return o; });
    }
    function withTimeout(p, ms) {
        return new Promise(function (res, rej) {
            var t = setTimeout(function () { rej(new Error('시간 초과 — 인터넷 연결을 확인하기')); }, ms);
            p.then(function (v) { clearTimeout(t); res(v); }, function (e) { clearTimeout(t); rej(e); });
        });
    }
    /* 실시간: 같은 조의 새 측정이 들어오면 cb() (Firestore 일 때만. 가짜 서버면 null → 몇 초마다 불러오기가 대신함) */
    async function watch(url, exp, group, cb) {
        if (DEMO_ON) return null;
        if (fakeUrl() || !GROUP_RE.test(String(group || ''))) return null;
        try {
            var space = spaceOf(url) || groupSpace(group);
            await getCore();
            return await browserDb.subscribe('labSpaces/' + space + '/items', [['exp', exp && exp !== 'pendulum' ? exp : 'pendulum'], ['group', group]], cb);
        } catch (e) { return null; }
    }
    /* 수업 문서(열린 단계·행사 설정·설명 장·응답 물음)를 실시간으로: cb({ stage, setup, lesson, lessonOpen }) — 가짜 서버면 null */
    async function watchClassDoc(url, cb) {
        if (DEMO_ON) return demoWatchDoc(url, cb);
        if (fakeUrl()) return null;
        try {
            var space = spaceOf(url); if (!space) return null;
            await getCore();
            return browserDb.subscribeDoc ? browserDb.subscribeDoc('labClasses/' + space, function (d) {
                if (d) cb({ stage: d.stage == null ? null : Number(d.stage), setup: d.setup || null, done: d.done === true,
                    lesson: lessonOut(d.lesson),
                    lessonOpen: Array.isArray(d.lessonOpen) ? d.lessonOpen.slice(0, LESSON_OPEN_MAX) : [] });
            }) : null;
        } catch (e) { return null; }
    }
    /* 수업 문서를 실시간 연결과 따로 한 번 읽기 (Firestore REST, 규칙 그대로): 실시간 듣기가 멈춰 있어도 지금 장을 알 수 있게.
       class-share 가 화면이 다시 켜질 때·20초마다(보이는 동안) 부름. 반환 모양은 watchClassDoc 의 cb 와 같음, 못 읽으면 null */
    function restVal(v) {
        if (!v || typeof v !== 'object') return null;
        if ('stringValue' in v) return v.stringValue;
        if ('integerValue' in v) return Number(v.integerValue);
        if ('doubleValue' in v) return Number(v.doubleValue);
        if ('booleanValue' in v) return !!v.booleanValue;
        if ('timestampValue' in v) return new Date(v.timestampValue);
        if ('mapValue' in v) { var f = (v.mapValue && v.mapValue.fields) || {}; return Object.keys(f).reduce(function (o, k) { o[k] = restVal(f[k]); return o; }, {}); }
        if ('arrayValue' in v) return ((v.arrayValue && v.arrayValue.values) || []).map(restVal);
        return null;
    }
    var REST_BASE = 'https://firestore.googleapis.com/v1/projects/' + FB_CONFIG.projectId + '/databases/(default)/documents/';
    async function classDocNow(url) {
        if (DEMO_ON || fakeUrl()) return null;
        try {
            var space = spaceOf(url); if (!space) return null;
            var fb = await firebaseReady(), u = fb.auth().currentUser || await waitUser(fb);
            if (!u) return null;
            var tok = await u.getIdToken();
            var res = await withTimeout(fetch(REST_BASE + 'labClasses/' + space, { headers: { Authorization: 'Bearer ' + tok }, cache: 'no-store' }), 10000);
            if (!res.ok) return null;
            return classDocFromRest(await res.json());
        } catch (e) { return null; }
    }
    function classDocFromRest(json) {
        var d = restVal({ mapValue: { fields: (json || {}).fields || {} } });
        return { stage: d.stage == null ? null : Number(d.stage), setup: d.setup || null, done: d.done === true, lesson: lessonOut(d.lesson),
            lessonOpen: Array.isArray(d.lessonOpen) ? d.lessonOpen.slice(0, LESSON_OPEN_MAX).map(String) : [] };
    }
    /* 폰 화면이 다시 켜졌을 때 class-share 가 부름: 실시간 연결을 다시 이음 (Firestore 를 아직 안 켰거나 가짜 서버면 아무 일 없음) */
    async function liveRestart() {
        if (DEMO_ON || fakeUrl() || !browserDb || !browserDb.restart) return false;
        try { await browserDb.restart(); return true; } catch (e) { return false; }
    }
    async function watchClass(url, classCode, cb) {
        if (DEMO_ON) return null;
        if (fakeUrl()) return null;
        try {
            var space = spaceOf(url); if (!space) return null;
            await getCore();
            return await browserDb.subscribe('labClasses/' + space + '/progress', [], cb);
        } catch (e) { return null; }
    }

    // ---------- 교사 화면: 내려받기 CSV (엑셀에서 한글이 안 깨지게 UTF-8 BOM) ----------
    var BASE_COLS = [['jo', '조'], ['group', '조 코드'], ['device', '보낸 기기'], ['id', '회차 번호'], ['title', '회차 이름'], ['n', '점 수'], ['sentAt', '보낸 시각']];
    var PEND_COLS = [['L', '줄 길이 L (m)'], ['amplitude', '진폭 (°)'], ['T_mean', '주기 T 평균 (s)'], ['T_std', 'T 표준편차 (s)'], ['T_sem', 'T 표준오차 (s)'], ['nPeriods', '주기 수'], ['kind', '센서 (gyro 회전 속도 / acc 가속도)'], ['sensorAxis', '축'], ['rate', '기록 빈도 (Hz)'], ['source', '자료 (sensor 측정 / simulation)'], ['note', '메모'], ['rawInfo', '원본 정보']];
    var PLANCK_CSV = [['led', 'LED'], ['lambda_nm', '파장 λ (nm)'], ['V0_current', '문턱 전압 V₀ 전류 기준 (V)'], ['V0_glow', '문턱 전압 V₀ 빛 기준 (V)'], ['nIV', 'I–V 점 수'], ['nGlow', '빛 기준 점 수'], ['h_current_e-34', 'h 전류 기준 (×10⁻³⁴ J·s)'], ['error_pct', '오차율 (%)'], ['R2', '결정계수 R²'], ['h_glow_e-34', 'h 빛 기준 (×10⁻³⁴ J·s)'], ['curMode', '문턱 전압 방법'], ['iMin', '직선 기준 전류 (mA)']];
    var EXCEL_CELL = 32000;
    function csvCell(v) {
        if (v == null) return '';
        var s = typeof v === 'object' ? JSON.stringify(v) : String(v);
        if (/^[=+\-@]/.test(s) && !/^-?\d/.test(s)) s = "'" + s;   // 엑셀이 수식으로 읽지 않게
        return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
    }
    function bigCell(s, label) { s = String(s == null ? '' : s); return s.length > EXCEL_CELL ? '(너무 큼 ' + s.length + '자 — 전체 자료(JSON)로 받기)' : s; }
    /* exp: 실험, items: classExport 의 items, groups: 수업의 조 목록 → { csv, rows }
       한 줄 = 한 회차. 맨 위 한 줄은 열 이름(단위 포함). summary 는 실험이 정한 이름 그대로 열이 된다 */
    function toCsv(exp, items, groups) {
        var joOf = {}, teamOf = {}, hasTeam = false;
        (groups || []).forEach(function (g) { joOf[g.code] = g.jo; if (g.team) { teamOf[g.code] = g.team; hasTeam = true; } });   // 팀 이름 수업: groups 에 team 을 붙여 주면 '팀 이름' 열
        var cols = BASE_COLS.slice(), extra = exp === 'pendulum' ? PEND_COLS : exp === 'planck' ? PLANCK_CSV : [];
        cols = cols.concat(extra);
        if (hasTeam) cols.splice(1, 0, ['team', '팀 이름']);
        var sumKeys = [];
        (items || []).forEach(function (d) { Object.keys(d.summary || {}).forEach(function (k) { if (sumKeys.indexOf(k) < 0) sumKeys.push(k); }); });
        var dataCol = exp === 'pendulum' ? ['raw', '원본 (압축, 진자 분석 화면에서 읽음)'] : exp === 'planck' ? null : ['data', '자료 (JSON)'];
        var head = cols.map(function (c) { return c[1]; }).concat(sumKeys.map(function (k) { return '요약: ' + k; }));
        if (exp === 'planck') head.push('I–V 측정값 [V, I(mA), …] (JSON)', '빛 기준 전압 (JSON)');
        if (dataCol) head.push(dataCol[1]);
        var sorted = (items || []).slice().sort(function (a, b) { return (joOf[a.group] || 0) - (joOf[b.group] || 0) || String(a.sentAt || a.measuredAt || '').localeCompare(String(b.sentAt || b.measuredAt || '')); });
        var lines = [head.map(csvCell).join(',')];
        sorted.forEach(function (d) {
            var row = cols.map(function (c) {
                if (c[0] === 'jo') return joOf[d.group] || '';
                if (c[0] === 'team') return teamOf[d.group] || '';
                if (c[0] === 'title' && exp === 'pendulum') return 'L ' + d.L + ' m';
                if (c[0] === 'title' && exp === 'planck') return d.led;
                if (c[0] === 'n' && exp === 'pendulum') return d.nPeriods;
                if (c[0] === 'n' && exp === 'planck') return Number(d.nIV || 0) + Number(d.nGlow || 0);
                if (c[0] === 'sentAt') return d.sentAt || d.measuredAt || d.timestamp || '';
                return d[c[0]];
            });
            sumKeys.forEach(function (k) { row.push(d.summary ? d.summary[k] : ''); });
            if (exp === 'planck') row.push(bigCell(d.ivData), bigCell(d.glowData));
            if (dataCol) row.push(bigCell(d[dataCol[0]]));
            lines.push(row.map(csvCell).join(','));
        });
        return { csv: '﻿' + lines.join('\r\n') + '\r\n', rows: sorted.length };
    }

    /* 보고서 AI 기록 CSV: 한 줄 = 질문 하나(웹앱 안) 또는 보고서 하나의 외부 AI 기록. 프롬프트·답·검증 메모 포함 */
    var AI_STATUS = { wait: '기다리는 중', busy: '답하는 중', done: '답함', error: '오류', limit: '한도 넘음', reject: '되물음' };
    function aiCsv(asks, reports, groups) {
        var joOf = {}; (groups || []).forEach(function (g) { joOf[g.code] = g.jo; });
        var head = ['조', '조 코드', '어디서', '보고서 항목', '시각', '프롬프트', '함께 보낸 참고 자료', '보낸 내 초안', '보낸 계산 결과', 'AI 답 (외부: 채택한 부분)', '검증·수정 메모', '상태', 'AI 회사', '모델', '조 사용 횟수', '한도', '질문 전에 쓴 내 생각'];
        var rows = [];
        (asks || []).forEach(function (q) {
            rows.push([joOf[q.group] || q.jo || '', q.group, '웹앱 안', q.sectionName || q.section, q.createdAt, q.prompt,
                (q.attach || []).map(function (x) { return x === 'draft' ? '내 초안' : x === 'calc' ? '계산 결과' : x; }).join('·') || '없음',
                q.draft || '', q.calc || '', q.status === 'done' || q.status === 'reject' ? q.answer : q.error || q.answer, q.verify, AI_STATUS[q.status] || q.status, q.provider, q.model, q.used == null ? '' : q.used, q.limit == null ? '' : q.limit, q.think || '']);
        });
        (reports || []).forEach(function (r) {
            var e = r.external || {};
            if (!(e.prompt || e.adopted || e.verify)) return;
            rows.push([joOf[r.group] || r.jo || '', r.group, '외부 AI (학생이 적음)', '', r.updatedAt, e.prompt || '', '', '', '', e.adopted || '', e.verify || '', '', '', '', '', '', '']);
        });
        rows.sort(function (a, b) { return (Number(a[0]) || 0) - (Number(b[0]) || 0) || String(a[4]).localeCompare(String(b[4])); });
        return { csv: '\ufeff' + [head].concat(rows).map(function (r) { return r.map(csvCell).join(','); }).join('\r\n') + '\r\n', rows: rows.length };
    }
    /* 보고서 CSV: 한 줄 = 보고서 하나(기기 하나). sections: [{ key, name }] (없으면 들어온 항목 이름 그대로) */
    function reportCsv(reports, groups, sections) {
        var joOf = {}; (groups || []).forEach(function (g) { joOf[g.code] = g.jo; });
        var secs = (sections || []).slice();
        (reports || []).forEach(function (r) { Object.keys(r.sections || {}).forEach(function (k) { if (!secs.some(function (x) { return x.key === k; })) secs.push({ key: k, name: k }); }); });
        var head = ['조', '조 코드', '기기', '최종 제출', '제출 시각', '마지막 저장', '붙여넣기 시도', '한꺼번에 많이 입력'].concat(secs.map(function (x) { return x.name; }), ['외부 AI: 내가 쓴 프롬프트', '외부 AI: 채택한 부분', '외부 AI: 검증·고친 점']);
        var sorted = (reports || []).slice().sort(function (a, b) { return (joOf[a.group] || a.jo || 0) - (joOf[b.group] || b.jo || 0); });
        var lines = [head.map(csvCell).join(',')];
        sorted.forEach(function (r) {
            var e = r.external || {};
            lines.push([joOf[r.group] || r.jo || '', r.group, r.device, r.submitted ? '제출' : '쓰는 중', r.submittedAt, r.updatedAt, (r.paste || {}).n || 0, (r.paste || {}).big || 0].concat(
                secs.map(function (x) { return (r.sections || {})[x.key] || ''; }), [e.prompt || '', e.adopted || '', e.verify || '']).map(csvCell).join(','));
        });
        return { csv: '\ufeff' + lines.join('\r\n') + '\r\n', rows: sorted.length };
    }

    var api = {
        AI: AI, aiCsv: aiCsv, reportCsv: reportCsv,
        VERSION: VERSION, TTL_DAYS: TTL_DAYS, SPACE_RE: SPACE_RE, JOIN_DAYS: JOIN_DAYS,
        demo: { on: DEMO_ON, handle: demoHandle, watchDoc: demoWatchDoc, user: DEMO_TEACHER, classes: demoClasses },
        core: core, memoryDb: memoryDb, firestoreDb: firestoreDb, lessonOut: lessonOut, call: call, watch: watch, watchClass: watchClass, watchClassDoc: watchClassDoc, liveRestart: liveRestart, classDocNow: classDocNow, classDocFromRest: classDocFromRest, STAGE_ALL: STAGE_ALL,
        newSpace: newSpace, isSpace: isSpace, isLabUrl: isLabUrl, urlOf: urlOf, spaceOf: spaceOf, groupSpace: groupSpace, parseUrl: parseUrl, docKey: docKey,
        ensureUser: ensureUser, currentUser: currentUser, signInGoogle: signInGoogle, signOut: signOut, onUser: onUser, isTeacher: isTeacher,
        cleanTeamName: cleanTeamName, teamKey: teamKey, cleanSetup: cleanSetup, TEAM: TEAM,
        friendlyError: friendlyError, isNetworkError: isNetworkError,
        toCsv: toCsv, csvCell: csvCell, isClassExp: isClassExp, isGenericExp: isGenericExp
    };
    // 예전 이름: 공용 저장 실험 목록 — 읽을 때마다 실험 목록(EXPS)에서 만든다
    Object.defineProperty(api, 'GENERIC_EXPS', { enumerable: true, get: genericExps });
    return api;
});
