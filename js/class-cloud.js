/* 수업 연결 — 교사·학생 모두 구글 로그인 없이 (브라우저·Node 공용)
   - 수업 코드: 반-4자리 (예: 2-4821). 조 코드는 반-조-같은 4자리 (예: 2-3-4821) → 기존 조 공유가 그대로 동작
   - 저장소는 사이트 Firebase(Firestore, js/lab-store.js — 2026-11-18 Apps Script 대신): createClass·joinInfo·heartbeat·classStatus·myClasses·classExport·deleteClass
     교사는 구글 로그인(수업 주인 = 교사 uid), 학생은 화면에 안 보이는 익명 로그인. 주소는 'lab:<수업 공간>'
   - 교사 열쇠는 POST 본문으로만 보낸다 (주소에 남지 않게). 학생은 이름 없이 '3조 2번' 으로만
   - 요청은 미리보기 요청이 생기지 않는 단순 요청 (GET, 또는 Content-Type: text/plain 인 POST)
   화면: projects/class-teacher.html(js/class-teacher.js), 학생 쪽은 projects/planck-led.html, 메인 index.html
   시험: tests/class-cloud.test.cjs */
(function (root, factory) {
    if (typeof module === 'object' && module.exports) module.exports = factory();
    else root.ClassCloud = factory();
})(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    var CLASS_RE = /^\d{1,2}-\d{4}$/;
    var IDLE_MS = 5 * 60 * 1000;   // 이만큼 신호가 없으면 '쉬는 중'

    /* 실험 등록 — 한 곳 (리빌딩 2단계 ①, 2026-12-15). 새 실험은 아래 EXPS 에 한 줄만 더한다.
       저장소(js/lab-store.js 의 isClassExp · isGenericExp), 예시 수업 목록(LabStore.demo.classes), 편집 채팅의 '🧪 이 실험 전체'(js/edit-chat.js)가 이 목록에서 저절로 만든다 (tests/exp-registry.test.cjs)
         name · icon · page   이름 · 그림 글자 · 실험 페이지
         steps                단계 이름 (STEPS7 = 보고서 7단계, DASH = 한 화면, 그 밖 = 그 실험만의 단계)
         ready                그 페이지가 '?c=' 수업 참여(js/class-share.js)를 붙였는지 (docs/class-share.md)
         flows                가설연역 6단계로도 진행할 수 있음
         gate                 교사가 하나씩 여는 단계 (보고서 7단계가 아닌 실험만 적음)
         team                 조 대신 팀 이름으로 입장 (가족 행사)
         noData               측정값이 없음 (교사 연수)
         own                  측정값 저장 형식이 따로 있음 (플랑크 · 진자). own 도 noData 도 아니면 공용 저장 형식(rows · labels · summary)
         also                 같은 실험의 다른 페이지 (편집 채팅이 함께 고침)
       'custom:<실험 id>' 는 선생님이 만든 실험 (projects/custom-lab.html?id=…) */
    var STEPS7 = { purpose: '1 목적', theory: '2 이론', materials: '3 준비물', procedure: '4 과정', data: '5 데이터', result: '6 결과', conclusion: '7 결론' };
    // 가설연역 6단계 (js/lab-ui.js 의 LabUI.FLOWS.hd 와 같은 키·이름). 수업 문서 flow: 'hd' 면 7단계 대신 이 단계로 (docs/inquiry-types-design.md)
    var STEPS_HD = { problem: '① 문제 인식', hypothesis: '② 가설 설정', design: '③ 탐구 설계', perform: '④ 탐구 수행', interpret: '⑤ 자료 해석', conclude: '⑥ 결론 도출' };
    var HD_OF = { purpose: 'problem', theory: 'hypothesis', materials: 'design', procedure: 'design', data: 'perform', result: 'interpret', conclusion: 'conclude' };
    var FLOW_NAMES = { report: '📋 7단계 (보고서 순서)', hd: '🔍 가설연역 (6단계)' };
    function flowOf(f) { return f === 'hd' ? 'hd' : 'report'; }
    var DASH = { live: '측정 중', record: '기록', more: '안내' };
    var EXPS = {
        planck: { name: 'LED 로 플랑크 상수 측정', icon: '💡', page: 'projects/planck-led.html', steps: STEPS7, ready: true, flows: true, own: true },
        pendulum: { name: '스마트폰 진자 (노트북 분석)', icon: '⏱️', page: 'projects/pendulum-report.html', steps: STEPS7, ready: true, flows: true, own: true, also: ['projects/pendulum-measure.html'] },
        idealgas: { name: '이상기체 상태 방정식 검증', icon: '🎈', page: 'projects/ideal-gas.html', steps: STEPS7, ready: true, flows: true },
        malus: { name: '말루스 법칙 실험', icon: '🕶️', page: 'projects/malus-law.html', steps: STEPS7, ready: true, flows: true },
        eminduction: { name: '전자기 유도 전압·전류 측정', icon: '🧲', page: 'projects/em-induction.html', steps: STEPS7, ready: true, flows: true },
        freefall: { name: '자유낙하 궤적 분석', icon: '🏀', page: 'projects/free-fall.html', steps: STEPS7, ready: true, flows: true },
        env: { name: '환경 센서 (온도·습도·기압·VOC)', icon: '🌡️', page: 'projects/environment-lab.html', steps: DASH, ready: true },
        light: { name: '조도 센서', icon: '🔆', page: 'projects/environment-lab.html?sensor=light', steps: DASH, ready: true },
        uv: { name: '자외선 센서', icon: '🟣', page: 'projects/environment-lab.html?sensor=uv', steps: DASH, ready: true },
        accel: { name: '가속도계 데이터 분석', icon: '📐', page: 'projects/accelerometer-lab.html', steps: DASH, ready: true },
        nano: { name: '아두이노 Nano 33 BLE Sense', icon: '🔷', page: 'projects/arduino-nano-lab.html', steps: DASH, ready: true },
        phoneaccel: { name: '스마트폰 가속도 센서 실험', icon: '📱', page: 'projects/phone-accelerometer.html', steps: DASH, ready: true },
        // 서버 9판부터 공용 저장에 heartrate. 숨 참기 탐구 회차는 kind 'breath' 자료 (js/heart-rate-breath.js)
        heartrate: { name: '스마트폰 카메라 심박수 (숨 참기 탐구)', icon: '❤️', page: 'projects/heart-rate.html', steps: { live: '심박수 재기', breath: '숨 참기 탐구' }, ready: true, also: ['projects/data-lab.html'] },
        // 탄소 양자점 형광 (시료 하나 = 한 줄, 저장은 Firestore)
        qdot: { name: '탄소 양자점 형광 실험', icon: '🌈', page: 'projects/quantum-dot.html', steps: STEPS7, ready: true, flows: true },
        // 열평형 실험 (큰 비커·작은 비커, 무선 온도 센서 2대, 중3 기본 + 고2 심화, 7단계·가설연역)
        thermal: { name: '열평형 실험 (큰 비커 · 작은 비커)', icon: '🌡️', page: 'projects/thermal-equilibrium.html', steps: STEPS7, ready: true, flows: true },
        vrocket: { name: '발포 비타민 로켓 (고등 · 가설 검증)', icon: '🚀', page: 'projects/vitamin-rocket.html', steps: STEPS7, ready: true, flows: true },
        // 가족 행사 (행사형 화면): 조를 미리 나누지 않고 가족이 팀 이름을 정해 들어옴 (team: true → 수업 만들 때 '팀 수'·예비 실험 값)
        // 교사 연수 (2026-12-09, 12-15 4교시로): 전자칠판 설명 장 + 참여 교사 노트북(projects/training.html). 단계 = 시작·1~4교시·마무리
        //  2026-12-28 사용자 '실험이 70퍼센트 분량을 차지하고 나머지는 인사이트를 주는 느낌으로' · 카드 '인사이트는 4교시에 모음': 1~3교시 실험(1교시 로켓 1~6단계 → 2교시 로켓 평가 + 플랑크 설계 → 3교시 플랑크 측정 · 평가), 4교시 돌아보기
        //  visits: 이 수업을 만들면 함께 만들어지는 다른 수업 — 참가자는 이 수업 코드 하나로 그 수업까지 들어감 (2026-12-24 사용자 '그냥 하나로 하는게 좋지 않을까', js/training.js)
        //   1교시 로켓은 고등 발포 비타민 로켓(vrocket) — 2026-12-24 사용자 '불러 올 로켓 실험은 고등 버전으로 바꾸고' (예전에는 가족 행사 필름통 로켓 rocket)
        training: { name: '교사 연수: 웹앱 하나로 끝내는 과학실험 수업', icon: '🧑‍🏫', page: 'projects/training.html', steps: { intro: '시작', rocket: '1교시 로켓 실험', p1: '2교시 로켓 평가 · 플랑크 설계', p2: '3교시 플랑크 측정 · 평가', p3: '4교시 돌아보기', wrap: '마무리' }, gate: ['intro', 'rocket', 'p1', 'p2', 'p3', 'wrap'], ready: true, noData: true,
            visits: ['vrocket', 'planck'] },   // noData: 측정값이 없음 → 📋 '측정값 보낸 조'·'점' 을 보이지 않음
        rocket: { name: '발포비타민 필름통 로켓 (가족 행사)', icon: '🚀', page: 'projects/film-rocket.html', steps: { enter: '입장', think: '들어가기', t1: '1차시 · 뚜껑 열리는 시간', t2: '2차시 · 로켓 높이', end: '정리' }, gate: ['think', 't1', 't2', 'end'], ready: true, team: true }
    };
    var CUSTOM_RE = /^custom:([A-Za-z0-9_-]{1,40})$/;
    var BLOCK_RE = /^custom:blk_([A-Za-z0-9_-]{1,36})$/;
    var CUSTOM_STEPS = Object.assign({ live: '한 화면' }, STEPS7);
    function blockExpId(id) {
        var clean = String(id == null ? '' : id).replace(/^custom:(?:blk_)?/, '').replace(/[^A-Za-z0-9_-]/g, '-').replace(/^-+|-+$/g, '').slice(0, 36);
        return 'custom:blk_' + (clean || 'block');
    }
    function isBlockExp(exp) { return BLOCK_RE.test(String(exp || '')); }
    // 실험 정보 (블록 실험 'custom:blk_<id>' · 선생님이 만든 실험 'custom:<id>' 도)
    function expInfo(exp) {
        if (EXPS[exp]) return EXPS[exp];
        var bm = BLOCK_RE.exec(String(exp || ''));
        if (bm) return { name: '블록 실험 (' + bm[1] + ')', icon: '🧩', page: 'projects/block-lab.html?exp=' + bm[1], steps: STEPS7, ready: true, custom: true, block: true };
        var m = CUSTOM_RE.exec(String(exp || ''));
        // 한 화면 방식이면 단계 'live', 7단계 방식이면 STEPS7 (js/custom-lab.js)
        if (m) return { name: '선생님이 만든 실험 (' + m[1] + ')', icon: '👩‍🏫', page: 'projects/custom-lab.html?id=' + m[1], steps: CUSTOM_STEPS, ready: true, custom: true };
        return null;
    }
    function isExp(exp) { return !!expInfo(exp); }
    /* 교사가 하나씩 여는 단계 (교사 화면 '▶ 다음 단계 열기', 학생 화면 잠금은 js/class-share.js)
       7단계 보고서 실험 = 목적…결론, 필름통 로켓 = 들어가기·1차시·2차시·정리 (입장은 늘 열림), 한 화면 실험·선생님이 만든 실험 = 없음(null) */
    var STAGE_ALL = 99;
    /* 함께 만든 수업(위 visits)을 여는 설명 장 key 풀기 → { exp, step } 또는 null (전자칠판 js/class-teacher.js · 참가자 화면 js/training.js · 흐름 점검 js/lesson-flow.js 가 함께 씀)
         'tr-go-<실험>'           그 수업을 통째로: ▶ 한 번 더로 전자칠판에 교사 화면, 참가자 화면에 학생 화면
         'tr-go-<실험>-<단계>'    참가자 화면만 그 단계로 바로 (전자칠판에는 할 일이 남음)
         끝에 '-2' 같은 숫자     같은 수업 · 같은 단계를 여는 또 다른 장 (key 는 한 수업 안에서 하나씩이어야 하므로) — 2026-12-28 로켓 · 플랑크를 두 교시에 걸쳐 이어서 엶 */
    function visitKey(key) {
        var m = /^tr-go-([a-z0-9]+)(?:-([a-z][a-z0-9]*))?(?:-\d+)?$/.exec(String(key || ''));
        return m ? { exp: m[1], step: m[2] || '' } : null;
    }
    // flow: 수업의 진행 방법 ('hd' = 가설연역 6단계, 그 밖 = 7단계). 가설연역은 그 페이지가 붙였을 때(flows: true)만
    function canFlow(exp) { var e = EXPS[exp]; return !!(e && e.flows && e.steps === STEPS7); }
    function gateSteps(exp, flow) {
        var e = EXPS[exp];
        if (!e) return null;
        if (e.gate) return e.gate.slice();
        if (e.steps !== STEPS7) return null;
        return flowOf(flow) === 'hd' && canFlow(exp) ? Object.keys(STEPS_HD) : Object.keys(STEPS7);
    }
    // 지금 열린 단계: { n(열린 수), all, keys(열린 단계들), cur(가장 뒤 열린 단계) } — stage 가 없으면(예전 수업) 모두 열림
    function stageInfo(exp, stage, flow) {
        var g = gateSteps(exp, flow);
        if (!g) return null;
        var n = stage == null || !isFinite(Number(stage)) ? g.length : Math.max(1, Math.min(g.length, Math.round(Number(stage))));
        return { gate: g, n: n, all: n >= g.length, keys: g.slice(0, n), cur: g[n - 1] };
    }
    /* 페이지 파일 이름('planck-led') ↔ 실험 (js/edit-chat.js 의 '🧪 이 실험 전체'가 씀)
       pageExp: 그 페이지의 실험 이름. 단계를 여는 실험(설명 장이 있는 실험)이거나 페이지가 둘 이상인 실험만 — 한 화면 센서 실험 · 그 밖의 페이지는 ''
       pageSiblings: 같은 실험의 다른 페이지들 */
    function pageKey(p) { return String(p == null ? '' : p).replace(/[?#].*$/, '').replace(/^.*\//, '').replace(/\.html$/i, '').toLowerCase(); }
    function expPages(exp) {
        var e = Object.prototype.hasOwnProperty.call(EXPS, exp) ? EXPS[exp] : null;
        return e ? [e.page].concat(e.also || []).map(pageKey) : [];
    }
    function pageExp(page) {
        var p = pageKey(page), keys = Object.keys(EXPS);
        if (!p) return '';
        for (var i = 0; i < keys.length; i++) {
            if ((gateSteps(keys[i]) || EXPS[keys[i]].also) && expPages(keys[i]).indexOf(p) >= 0) return keys[i];
        }
        return '';
    }
    function pageSiblings(page) {
        var p = pageKey(page), exp = pageExp(p);
        return exp ? expPages(exp).filter(function (x) { return x !== p; }) : [];
    }

    function normalizeClass(s) {
        return String(s == null ? '' : s)
            .replace(/[０-９]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 0xFEE0); })
            .replace(/[‐-―－~·.\/_ ]/g, '-').replace(/\s+/g, '').replace(/-+/g, '-').replace(/^-|-$/g, '');
    }
    function isClassCode(s) { return CLASS_RE.test(String(s || '')); }

    // 학생 수를 조별 인원에 맞춰 고르게: 26명·4명 → [4,4,4,4,4,3,3] (js/lab-store.js 의 splitGroups 와 같음)
    function splitGroups(n, size) {
        n = Math.round(Number(n)); size = Math.round(Number(size));
        if (!(n >= 1 && n <= 60) || !(size >= 1 && size <= 10)) return [];
        var k = Math.ceil(n / size), base = Math.floor(n / k), extra = n % k, out = [];
        for (var i = 0; i < k; i++) out.push(base + (i < extra ? 1 : 0));
        return out;
    }
    function groupFor(info, jo) {
        return ((info && info.groups) || []).filter(function (g) { return Number(g.jo) === Number(jo); })[0] || null;
    }

    // 학생 링크: 실험 페이지?c=수업코드&s=수업 공간(24자, 남이 맞히기 어려움)
    function studentUrl(origin, exp, classCode, scriptId) {
        var e = expInfo(exp);
        if (!e || !isClassCode(classCode)) return '';
        return String(origin || '').replace(/\/+$/, '') + '/' + e.page + (e.page.indexOf('?') >= 0 ? '&' : '?') + 'c=' + encodeURIComponent(classCode) + (scriptId ? '&s=' + encodeURIComponent(scriptId) : '');
    }
    // 교사가 무료 https 주소(GitHub Pages 등)에 올린 커스텀 블록 실험에 ?c=…&s=… 를 붙여 학생 링크 생성
    function cleanCustomUrl(u) {
        var s = String(u == null ? '' : u).trim().replace(/#.*$/, '');
        if (!s || s.length > 300 || /[\s"'<>]/.test(s)) return '';
        if (!/^https:\/\/[^\s/$.?#].[^\s]*$/i.test(s) && !/^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?(\/[^\s]*)?$/i.test(s)) return '';
        return s;
    }
    function customStudentUrl(deployUrl, classCode, scriptId) {
        var base = cleanCustomUrl(deployUrl);
        if (!base || !isClassCode(classCode)) return '';
        return base + (base.indexOf('?') >= 0 ? '&' : '?') + 'c=' + encodeURIComponent(classCode) + (scriptId ? '&s=' + encodeURIComponent(scriptId) : '');
    }
    function readClassParam(search) {
        var m = /[?&]c=([^&#]*)/.exec(search || '');
        var c = m ? normalizeClass(decodeURIComponent(m[1])) : '';
        return isClassCode(c) ? c : '';
    }

    // 교사 화면: 학생 한 명의 상태 (now 는 서버 시각 기준, 컴퓨터 시계가 달라도 맞게)
    function studentState(st, nowIso) {
        if (!st) return { joined: false, label: '아직 안 들어옴', cls: 'none' };
        var now = Date.parse(nowIso), seen = Date.parse(st.lastSeen);
        var ago = Number.isFinite(now) && Number.isFinite(seen) ? Math.max(0, now - seen) : null;
        var idle = ago != null && ago > IDLE_MS;
        return { joined: true, ago: ago, idle: idle, label: idle ? '쉬는 중' : '활동 중', cls: idle ? 'idle' : 'active' };
    }
    function agoText(ms) {
        if (ms == null) return '';
        var s = Math.round(ms / 1000);
        if (s < 60) return s + '초 전';
        if (s < 3600) return Math.floor(s / 60) + '분 전';
        return Math.floor(s / 3600) + '시간 전';
    }
    function stepName(exp, step, flow) {
        // 폰 연결(📱)로 연 화면은 단계 앞에 'phone-' 을 붙여 보낸다
        var ph = /^phone-/.test(String(step || ''));
        if (ph) step = String(step).slice(6);
        var e = expInfo(exp);
        // 가설연역 수업: 학생 화면이 7단계 패널 키(data 등)를 보내도 가설연역 단계 이름으로
        var hd = flowOf(flow) === 'hd' && e && e.steps === STEPS7;
        var name = (hd && (STEPS_HD[step] || STEPS_HD[HD_OF[step]])) || (e && e.steps[step]) || STEPS_HD[step] || (step ? step : '–');
        return ph ? '📱 ' + (name === 'live' ? '폰으로 측정 중' : name) : name;
    }
    /* 선생님이 만든 실험이 학생에게 공개되었는지 (로그인 없이 Firestore 를 읽어 봄. 규칙: published == true 일 때만 누구나 읽기)
       돌려주는 값: { state: 'public', title } | { state: 'hidden' }(비공개이거나 없는 번호) | { state: 'unknown', error }(인터넷 등) */
    var FIRESTORE_DOC = 'https://firestore.googleapis.com/v1/projects/web-experiment-f9b24/databases/(default)/documents/customExperiments/';
    var FIREBASE_KEY = 'AIzaSyCYVme6ZP-iyspRmHTtuUSsKXe7K_D0vJQ';   // 사이트 공개 웹 키 (index.html·js/phone-accel-cloud.js 와 같음)
    function checkCustom(id, fetchImpl) {
        var f = fetchImpl || (typeof fetch === 'function' ? fetch : null);
        if (!/^[A-Za-z0-9_-]{1,40}$/.test(String(id || ''))) return Promise.resolve({ state: 'hidden' });
        if (!f) return Promise.resolve({ state: 'unknown', error: '이 브라우저는 확인할 수 없음.' });
        return f(FIRESTORE_DOC + encodeURIComponent(id) + '?key=' + FIREBASE_KEY, { method: 'GET' }).then(function (res) {
            if (res.status === 403 || res.status === 404) return { state: 'hidden' };
            if (!res.ok) return { state: 'unknown', error: '확인하지 못함 (' + res.status + ').' };
            return res.json().then(function (j) {
                var fl = (j && j.fields) || {};
                if (!(fl.published && fl.published.booleanValue === true)) return { state: 'hidden' };
                return { state: 'public', title: fl.title && fl.title.stringValue || '' };
            });
        }, function (e) { return { state: 'unknown', error: '확인하지 못함 (' + (e && e.message || e) + ').' }; });
    }
    // 교사 화면: 조 하나의 제출 요약 한 줄 (실험마다 단위가 달라 이름은 실험이 정한 summary 이름 그대로)
    function submissionText(exp, sub) {
        if (!sub || !sub.rows) return '아직 측정값 안 보냄';
        var labels = (sub.labels && sub.labels.length ? sub.labels : sub.leds || []);
        var list = labels.slice(0, 6).join(', ') + (labels.length > 6 ? ' 외 ' + (labels.length - 6) + '개' : '');
        if (exp === 'planck') {
            var h = sub.hCurrent !== '' && sub.hCurrent != null ? ' · h = ' + Number(sub.hCurrent).toFixed(2) + ' ×10⁻³⁴' +
                (sub.errorPct !== '' && sub.errorPct != null ? ' (' + (sub.errorPct >= 0 ? '+' : '') + Number(sub.errorPct).toFixed(1) + ' %)' : '') : '';
            return '보냄: LED ' + sub.rows + '개 (' + list + ')' + h;
        }
        var sm = sub.summary && typeof sub.summary === 'object' ? Object.keys(sub.summary).slice(0, 4).map(function (k) {
            var v = sub.summary[k];
            return k + ' ' + (typeof v === 'number' ? Number(v.toPrecision(4)) : v);
        }).join(', ') : '';
        return '보냄: ' + sub.rows + '개 (' + list + ')' + (sm ? ' · ' + sm : '');
    }
    /* classStatus 응답 → 조별 카드 자료
       돌려주는 값: { groups: [{ jo, code, size, members: [{ num, st, state }], sub }], joined, total, active, idle, submittedGroups } */
    function summarize(status) {
        var by = {};
        (status.students || []).forEach(function (s) { by[s.jo + '-' + s.num] = s; });
        var subs = {};
        (status.submissions || []).forEach(function (s) { subs[s.code] = s; });
        var out = { groups: [], joined: 0, total: 0, active: 0, idle: 0, submittedGroups: 0 };
        (status.groups || []).forEach(function (g) {
            var members = [];
            for (var n = 1; n <= Number(g.size); n++) {
                var st = by[g.jo + '-' + n] || null, state = studentState(st, status.now);
                members.push({ num: n, st: st, state: state });
                out.total++;
                if (state.joined) { out.joined++; if (state.idle) out.idle++; else out.active++; }
            }
            var sub = subs[g.code] || null;
            if (sub && sub.rows > 0) out.submittedGroups++;
            out.groups.push({ jo: g.jo, code: g.code, size: g.size, members: members, sub: sub });
        });
        return out;
    }

    // ---------- 요청 (fetchImpl 은 시험에서 가짜로 바꿈) ----------
    // 요청은 모두 사이트 저장소(Firestore, js/lab-store.js, 'lab:공간' 주소)로 — js/pendulum-cloud.js 가 불러 줌 (2026-11-20 Apps Script 길 지움)
    function request(url, init, fetchImpl, ms) {
        if (!/^lab:/.test(String(url || ''))) return Promise.resolve({ ok: false, error: '예전 선생님 시트(Apps Script) 주소는 이제 쓰지 않음. 선생님께 새 QR 을 받기.', legacy: true });
        var PC = typeof self !== 'undefined' && self.PendulumCloud;
        if (PC && PC.labRequest) return PC.labRequest(url, init, ms);
        try { return require('./pendulum-cloud.js').labRequest(url, init, ms); } catch (e) { return Promise.resolve({ ok: false, error: '저장소 도구가 없음.' }); }
    }
    function getQ(url, params, fetchImpl) {
        if (!url) return request('', null, fetchImpl);
        var q = Object.keys(params).map(function (k) { return encodeURIComponent(k) + '=' + encodeURIComponent(params[k]); }).join('&');
        return request(url + (url.indexOf('?') >= 0 ? '&' : '?') + q, { method: 'GET', redirect: 'follow' }, fetchImpl);
    }
    function post(url, body, fetchImpl, ms) {
        return request(url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body), redirect: 'follow' }, fetchImpl, ms || 30000);
    }
    function ping(url, fetchImpl) { return getQ(url, { action: 'ping', _: Date.now() }, fetchImpl); }
    function createClass(url, o, fetchImpl) {
        var b = { action: 'createClass', ban: Number(o.ban), nStudents: Number(o.nStudents), groupSize: Number(o.groupSize), exp: o.exp, aiLimit: o.aiLimit == null || o.aiLimit === '' ? '' : Number(o.aiLimit) };
        if (o.aiSeat != null && o.aiSeat !== '' && Number(o.aiSeat) > 0) b.aiSeat = Number(o.aiSeat);
        if (o.mode === 'team') { b.mode = 'team'; b.nTeams = Number(o.nTeams); }
        if (o.setup) b.setup = o.setup;
        if (o.flow === 'hd') b.flow = 'hd';
        return post(url, b, fetchImpl);
    }
    // 팀 이름으로 입장 (가족 행사): 빈 조 자리 하나를 그 팀 이름으로 잡음 → { jo, num: 1, name, group }
    function joinTeam(url, o, fetchImpl) { return post(url, { action: 'teamJoin', 'class': o.classCode, name: String(o.name || ''), device: o.device || '' }, fetchImpl, 20000); }
    // 수업 정보 새로 읽기 (선생님이 행사 설정을 고친 뒤)
    // 교사: 팀 자리를 새 폰에 넘기기 (6차 상 1, 주인 교사만)
    function teamRelease(space, jo, fetchImpl) { return post('lab:' + space, { action: 'teamRelease', jo: Number(jo) }, fetchImpl, 20000); }
    function classInfo(url, classCode, fetchImpl) { return post(url, { action: 'classInfo', 'class': classCode }, fetchImpl, 15000); }
    function classDone(space, done, fetchImpl) { return post('lab:' + space, { action: 'classDone', done: !!done }, fetchImpl, 20000); }
    function classStage(space, stage, fetchImpl) { return post('lab:' + space, { action: 'classStage', stage: Number(stage) }, fetchImpl, 20000); }
    // 🎬 설명 화면 상태: lesson { on, stage, i, key, reveal }, open = 풀이를 연 장의 key (더하기만)
    function classLesson(space, lesson, open, fetchImpl) { return post('lab:' + space, { action: 'classLesson', lesson: lesson || {}, open: open || [] }, fetchImpl, 20000); }
    // 📱 응답 물음 (③): 학생 답 하나 쓰기·내 답 읽기 (o = { classCode, jo, num, phone, key, choice | text }), 교사가 한 물음의 답 모두 읽기
    function answerSave(url, o, fetchImpl) { return post(url, { action: 'answerSave', 'class': o.classCode, jo: Number(o.jo), num: Number(o.num), phone: !!o.phone, key: String(o.key || ''), choice: o.choice, text: o.text }, fetchImpl, 15000); }
    function answerMine(url, o, fetchImpl) { return post(url, { action: 'answerMine', 'class': o.classCode, jo: Number(o.jo), num: Number(o.num), phone: !!o.phone, key: String(o.key || '') }, fetchImpl, 15000); }
    // 🎯 필름통 로켓 도전 장면: 팀 폰이 쓰기(o = { classCode, jo, part: t1|t2, kind: photo|video, data }), 교사가 하나 읽기
    function mediaSave(url, o, fetchImpl) { return post(url, { action: 'mediaSave', 'class': o.classCode, jo: Number(o.jo), part: String(o.part || ''), kind: String(o.kind || ''), data: String(o.data || '') }, fetchImpl, 60000); }
    function mediaGet(space, o, fetchImpl) { return post('lab:' + space, { action: 'mediaGet', jo: Number(o.jo), part: String(o.part || ''), kind: String(o.kind || '') }, fetchImpl, 60000); }
    function answerList(space, key, fetchImpl) { return post('lab:' + space, { action: 'answerList', key: String(key || '') }, fetchImpl, 15000); }
    function classSetup(space, setup, fetchImpl) { return post('lab:' + space, { action: 'classSetup', setup: setup }, fetchImpl, 20000); }
    function joinInfo(url, classCode, fetchImpl) { return getQ(url, { action: 'joinInfo', 'class': classCode, _: Date.now() }, fetchImpl); }
    function heartbeat(url, o, fetchImpl) {
        return post(url, {
            action: 'heartbeat', 'class': o.classCode, jo: Number(o.jo), num: Number(o.num), step: String(o.step || ''),
            points: Number.isFinite(Number(o.points)) ? Number(o.points) : '', submitted: !!o.submitted, device: o.device || '', phone: !!o.phone, note: o.note == null ? undefined : String(o.note).slice(0, 40), rep: o.rep ? Number(o.rep) : undefined
        }, fetchImpl, 15000);
    }
    // 조·번호를 바꾼 기기가 옛 자리 진행 신호를 지움 (자기 기기가 쓴 것만, js/lab-store.js leaveSeat)
    function leaveSeat(url, o, fetchImpl) { return post(url, { action: 'leaveSeat', 'class': o.classCode, jo: Number(o.jo), num: Number(o.num), phone: !!o.phone }, fetchImpl, 15000); }
    function classStatus(url, classCode, key, fetchImpl) { return post(url, { action: 'classStatus', 'class': classCode, key: key }, fetchImpl, 20000); }
    // 교사(구글 로그인): 내 수업 목록·내려받기·지우기 (Firestore)
    function myClasses(fetchImpl) { return post('lab:', { action: 'myClasses' }, fetchImpl, 20000); }
    function classExport(space, fetchImpl, live) { return post('lab:' + space, live ? { action: 'classExport', live: true } : { action: 'classExport' }, fetchImpl, 60000); }
    function deleteClass(space, fetchImpl) { return post('lab:' + space, { action: 'deleteClass' }, fetchImpl, 60000); }
    function reopenCode(space, fetchImpl) { return post('lab:' + space, { action: 'reopenCode' }, fetchImpl, 20000); }
    // 📺 전자칠판 연결 (js/class-board.js): 전자칠판 = 번호 받기·내 수업·끊기, 선생님 = 번호로 연결·목록·끊기
    function boardStart(fetchImpl) { return post('lab:', { action: 'boardStart' }, fetchImpl, 20000); }
    // visit: 연결된 수업과 함께 만든 수업(setup.visits)의 실험 이름 — 연수 전자칠판 안에서 그 수업을 엶
    function boardMine(code, fetchImpl, visit) { var b = { action: 'boardMine' }; if (code) b.code = String(code); if (visit) b.visit = String(visit); return post('lab:', b, fetchImpl || undefined, 20000); }
    function boardLink(space, o, fetchImpl) { return post('lab:' + space, o && o.board ? { action: 'boardLink', board: String(o.board) } : { action: 'boardLink', code: String(o && o.code || '') }, fetchImpl, 20000); }
    function boardList(fetchImpl) { return post('lab:', { action: 'boardList' }, fetchImpl, 20000); }
    function boardEnd(o, fetchImpl) { o = o || {}; var b = { action: 'boardEnd' }; if (o.board) b.board = String(o.board); if (o.code) b.code = String(o.code); return post('lab:', b, fetchImpl, 20000); }
    // 지워지는 날 (만든 때 + 183일): '2027년 5월 20일'
    function expireText(iso) { var d = new Date(iso); return isNaN(d) ? '' : d.getFullYear() + '년 ' + (d.getMonth() + 1) + '월 ' + d.getDate() + '일'; }

    return {
        expInfo: expInfo, isExp: isExp, STEPS7: STEPS7,
        blockExpId: blockExpId, isBlockExp: isBlockExp, cleanCustomUrl: cleanCustomUrl, customStudentUrl: customStudentUrl,
        CLASS_RE: CLASS_RE, IDLE_MS: IDLE_MS, EXPS: EXPS,
        normalizeClass: normalizeClass, isClassCode: isClassCode, splitGroups: splitGroups, groupFor: groupFor,
        studentUrl: studentUrl, readClassParam: readClassParam,
        studentState: studentState, submissionText: submissionText, checkCustom: checkCustom, agoText: agoText, stepName: stepName, summarize: summarize,
        ping: ping, createClass: createClass, joinInfo: joinInfo, joinTeam: joinTeam, teamRelease: teamRelease, classInfo: classInfo, classSetup: classSetup, classStage: classStage, classDone: classDone, classLesson: classLesson, answerSave: answerSave, answerMine: answerMine, answerList: answerList, mediaSave: mediaSave, mediaGet: mediaGet, gateSteps: gateSteps, visitKey: visitKey, stageInfo: stageInfo, pageExp: pageExp, pageSiblings: pageSiblings, expPages: expPages, canFlow: canFlow, flowOf: flowOf, STEPS_HD: STEPS_HD, HD_OF: HD_OF, FLOW_NAMES: FLOW_NAMES, STAGE_ALL: STAGE_ALL, heartbeat: heartbeat, leaveSeat: leaveSeat, classStatus: classStatus,
        myClasses: myClasses, classExport: classExport, deleteClass: deleteClass, reopenCode: reopenCode, expireText: expireText,
        boardStart: boardStart, boardMine: boardMine, boardLink: boardLink, boardList: boardList, boardEnd: boardEnd
    };
});
