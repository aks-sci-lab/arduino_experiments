// 선생님이 만든 실험 페이지 (projects/custom-lab.html)
//   ?id=문서id      학생 화면: 안내 읽기 → 측정값 넣기 → 그래프 → 선생님께 보내기 (구글 로그인 없음)
//                   ?c=수업코드&s=스크립트ID 가 붙으면 수업 참여 띠(조·번호) → 조 공유 (js/class-share.js, exp 'custom:<문서id>')
//   ?edit=new|문서id 선생님 화면: 실험 만들기·고치기 (선생님 구글 로그인)
//   ?record=문서id  예전 제출 내용 보기 (2026-11-16 전 구글 로그인 제출, 본인 또는 선생님)
// 실험 설정은 Firestore `customExperiments` 에(공개한 실험은 로그인 없이 읽힘), 학생 값은 조 공유로 사이트 저장소(공용 submissions)에.
// 실험 설정에서 센서 기능을 고르면 Pico 환경 센서 보드를 연결해 시간 그래프를 그린다 (custom-lab-sensor.js).
(function () {
    'use strict';
    const M = window.CustomLabMath;
    const $ = id => document.getElementById(id);
    const params = new URLSearchParams(location.search);
    const expId = params.get('id');
    let editId = params.get('edit');
    const recordId = params.get('record');
    const mode = recordId ? 'record' : editId ? 'edit' : expId ? 'view' : 'none';

    const firebaseConfig = {
        projectId: "web-experiment-f9b24",
        appId: "1:718758606428:web:e11ed8d0b64a471ee65899",
        storageBucket: "web-experiment-f9b24.firebasestorage.app",
        apiKey: "AIzaSyCYVme6ZP-iyspRmHTtuUSsKXe7K_D0vJQ",
        authDomain: "web-experiment-f9b24.firebaseapp.com",
        messagingSenderId: "718758606428"
    };
    const TEACHER_EMAIL = 'lany0665@gmail.com';
    const DEFAULT_ROWS = 5;

    let auth = null, db = null, user = null, isTeacher = false;
    let loaded = false;      // 화면에 실험을 띄웠는지
    let loading = false;
    let viewNeedsLogin = false;   // 학생 화면에서 공개 전 실험이라 선생님 로그인이 있어야 열릴 때만 로그인 단추를 보인다
    let share = null;             // 조 공유 (ClassShare.init 결과)
    let curStep = 'live';         // 교사 진행 보기에 보낼 '지금 단계' (한 화면은 live)

    // ---------- 공통 ----------
    function showMessage(text, kind) {
        const el = $('message');
        el.className = kind || 'warn';
        el.textContent = text;
        el.hidden = !text;
    }
    function el(tag, props, children) {
        const e = document.createElement(tag);
        Object.assign(e, props || {});
        (children || []).forEach(c => e.appendChild(typeof c === 'string' ? document.createTextNode(c) : c));
        return e;
    }
    function download(name, text, type) {
        const url = URL.createObjectURL(new Blob([text], { type }));
        const a = el('a', { href: url });
        a.setAttribute('download', name);
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
    function safeFileName(s) { return (s || '실험').replace(/[\\/:*?"<>|\s]+/g, '_').slice(0, 40); }
    function errorText(e) {
        const code = e && e.code ? String(e.code) : '';
        if (code.includes('permission-denied')) return '권한이 없음. (선생님 계정으로 로그인했는지, Firestore 보안 규칙이 배포되었는지 확인하기)';
        if (code.includes('unavailable') || /offline/i.test(e && e.message || '')) return '인터넷에 연결할 수 없음.';
        return (e && e.message) || String(e);
    }

    // ---------- 로그인 ----------
    function signIn() {
        if (!auth) { LabKit.info('로그인 기능을 불러오지 못함', { text: '인터넷 연결을 확인하기.' }); return; }
        auth.signInWithPopup(new firebase.auth.GoogleAuthProvider()).catch(err => {
                const code = String(err && err.code);
                if (/popup-closed|cancelled/.test(code)) return;   // 스스로 닫은 것은 알리지 않음
                LabKit.info('로그인하지 못함', { text: /popup-blocked/.test(code) ? '팝업이 막혀 로그인 창을 열지 못함. 주소창 오른쪽에서 팝업을 허용하기.' : /network/.test(code) ? '인터넷 연결을 확인하고 다시 로그인하기.' : '잠시 뒤 다시 누르기. (' + code.replace('auth/', '') + ')' });
            });
    }
    async function checkIsTeacher(u) {
        if (!u) return false;
        if (u.email === TEACHER_EMAIL) return true;
        try {
            const doc = await db.collection('roles').doc(u.uid).get();
            return doc.exists && doc.data().isTeacher === true;
        } catch (e) { return false; }
    }
    function updateUserBar() {
        // 학생 화면은 로그인 없이 쓴다: 로그인 단추는 선생님 화면(만들기·예전 기록)과 공개 전 실험일 때만
        const studentView = mode === 'view' && !viewNeedsLogin;
        $('userInfo').textContent = user ? '👤 ' + (user.displayName || user.email) + (isTeacher ? ' (선생님)' : '') : (auth && !studentView ? '로그인하지 않음' : '');
        $('btnSignIn').hidden = !auth || !!user || studentView;
        if (mode === 'view' && loaded) {
            $('teacherLinks').hidden = !isTeacher;
        }
    }

    function start() {
        $('btnSignIn').addEventListener('click', signIn);
        if (mode === 'none') {
            showMessage('실험이 지정되지 않음. 메인 페이지의 실험 목록에서 실험을 고르기.');
            $('userInfo').textContent = '';
            return;
        }
        try {
            if (typeof firebase === 'undefined') throw new Error('firebase 없음');
            firebase.initializeApp(firebaseConfig);
            auth = firebase.auth();
            db = firebase.firestore();
        } catch (e) {
            auth = null; db = null;
        }
        if (!auth) {
            updateUserBar();
            if (mode === 'view') loadViewOffline('실험 설정을 새로 받지 못해 이 기기에 저장된 설정으로 엶. (인터넷 연결을 확인하기)');
            else showMessage('인터넷에 연결할 수 없어 화면을 불러오지 못함. 연결을 확인하고 새로고침하기.', 'error');
            return;
        }
        auth.onAuthStateChanged(async u => {
            user = u;
            isTeacher = await checkIsTeacher(u);
            updateUserBar();
            if (!loaded && !loading) {
                loading = true;
                try {
                    if (mode === 'view') await loadView();
                    else if (mode === 'edit') await loadEdit();
                    else await loadRecord();
                } finally { loading = false; }
                updateUserBar();
            }
        });
    }

    // =====================================================================
    // 학생 화면
    // =====================================================================
    const view = {
        def: null, rows: [], answers: [], student: { id: '', name: '' },
        sel: { x: 0, y: 1, fit: 'none' }, submitted: '', readOnly: false, chart: null,
        ext: {}   // 같은 조 다른 기기·CSV 에서 불러온 값 { 기기번호: { from, rows, series, answers } } (내 값과 따로)
    };
    // 센서: fields 고른 측정값, series 기록한 값, live 기록하지 않을 때 보여 주는 최근 값
    const sensor = {
        fields: [], series: { t: [], v: {} }, live: { t: [], v: {} }, latest: null,
        rate: '', conn: null, recording: false, recStart: 0, charts: [], thinnedNote: ''
    };
    const LIVE_POINTS = 300;
    const dataKey = () => 'customLab:v1:' + expId;
    const defKey = () => 'customLabDef:v1:' + expId;

    function readCachedDef() {
        try { const raw = localStorage.getItem(defKey()); return raw ? M.normalizeDefinition(JSON.parse(raw)) : null; }
        catch (e) { return null; }
    }
    function loadViewOffline(note) {
        const cached = readCachedDef();
        if (!cached) { showMessage('인터넷에 연결할 수 없어 실험을 불러오지 못함. 연결을 확인하고 새로고침하기.', 'error'); return; }
        showMessage(note);
        openView(cached);
    }
    async function loadView() {
        try {
            const doc = await db.collection('customExperiments').doc(expId).get();
            if (!doc.exists) { showMessage('이 실험을 찾을 수 없음. 삭제되었거나 주소가 잘못됨.', 'error'); return; }
            const def = M.normalizeDefinition(doc.data());
            try { localStorage.setItem(defKey(), JSON.stringify(def)); } catch (e) { /* 설정 캐시는 없어도 됨 */ }
            showMessage('');
            openView(def);
        } catch (e) {
            const code = e && e.code ? String(e.code) : '';
            if (code.includes('permission-denied')) {
                viewNeedsLogin = !user;
                showMessage(user
                    ? '이 실험은 아직 공개되지 않았거나 없는 실험임.'
                    : '이 실험은 아직 공개되지 않았거나 없는 실험임. 선생님이라면 위의 "구글 로그인"을 누르기.');
            } else {
                loadViewOffline('실험 설정을 새로 받지 못해 이 기기에 저장된 설정으로 엶. (' + errorText(e) + ')');
            }
        }
    }

    function emptyRow() { return view.def.columns.map(() => ''); }
    function restoreData() {
        const d = view.def;
        view.sel = { x: d.xCol, y: d.yCol, fit: d.fit };
        view.rows = []; view.answers = d.questions.map(() => ''); view.student = { id: '', name: '' }; view.submitted = ''; view.ext = {};
        sensor.series = M.emptySeries(sensor.fields);
        try {
            const raw = localStorage.getItem(dataKey());
            if (raw) {
                const s = JSON.parse(raw);
                if (Array.isArray(s.rows)) {
                    view.rows = s.rows.slice(0, M.MAX_ROWS).map(r => d.columns.map((_, i) => (Array.isArray(r) && r[i] != null ? String(r[i]) : '')));
                }
                if (Array.isArray(s.answers)) view.answers = d.questions.map((_, i) => (typeof s.answers[i] === 'string' ? s.answers[i] : ''));
                if (s.student) view.student = { id: String(s.student.id || ''), name: String(s.student.name || '') };
                if (s.sel) {
                    const ok = v => Number.isInteger(v) && v >= 0 && v < d.columns.length;
                    if (ok(s.sel.x)) view.sel.x = s.sel.x;
                    if (ok(s.sel.y)) view.sel.y = s.sel.y;
                    if (M.FITS.includes(s.sel.fit)) view.sel.fit = s.sel.fit;
                }
                if (typeof s.submitted === 'string') view.submitted = s.submitted;
                view.ext = M.normalizeExt(s.ext, d, sensor.fields);
                if (sensor.fields.length) {
                    sensor.series = M.normalizeSeries(s.series, sensor.fields);
                    if (typeof s.rate === 'string' && M.SENSORS[d.sensor.mode].rates.some(r => r[0] === s.rate)) sensor.rate = s.rate;
                    // 버니어: 지난번 연결 때 센서가 알려 준 채널 이름·단위
                    if (sensor.isVernier && Array.isArray(s.chNames)) s.chNames.forEach(c => {
                        const f = c && sensor.fields.find(x => x.key === c.key);
                        if (f && typeof c.name === 'string' && c.name.trim()) {
                            f.name = c.name.slice(0, 40); f.unit = String(c.unit || '').slice(0, 20);
                            if (Number.isInteger(c.ch)) f.ch = c.ch;
                        }
                    });
                }
            }
        } catch (e) { /* 깨진 저장값은 무시하고 빈 표로 시작 */ }
        while (view.rows.length < DEFAULT_ROWS) view.rows.push(emptyRow());
    }
    let saveTimer = null;
    function saveSoon() {
        if (view.readOnly) return;
        clearTimeout(saveTimer);
        saveTimer = setTimeout(saveNow, 300);
    }
    function saveNow() {
        if (view.readOnly) return;
        try {
            localStorage.setItem(dataKey(), JSON.stringify({
                v: 1, rows: view.rows, answers: view.answers, student: view.student, sel: view.sel, submitted: view.submitted,
                series: sensor.fields.length ? sensor.series : undefined, rate: sensor.rate || undefined,
                chNames: sensor.isVernier ? sensor.fields.map(f => ({ key: f.key, name: f.name, unit: f.unit, ch: f.ch })) : undefined,
                ext: Object.keys(view.ext).length ? view.ext : undefined
            }));
            $('saveStatus').textContent = '';
        } catch (e) {
            $('saveStatus').textContent = '⚠ 이 기기에 저장하지 못함 (사생활 보호 모드이거나 저장 공간 부족). 새로고침하면 값이 사라지니 CSV 저장을 해 두기.';
        }
    }

    function openView(def) {
        view.def = def;
        document.title = def.title + ' | 센서 기반 실험실';
        $('title').textContent = def.title;
        $('description').textContent = def.description;
        const useSteps = (def.layout === 'steps' || def.layout === 'hd') && !view.readOnly;   // 제출 내용 보기는 늘 한 화면
        $('descHeading').textContent = useSteps ? '🎯 목적 · 실험 안내' : '📖 실험 안내';
        $('descCard').hidden = !useSteps && !def.description.trim();
        M.STEP_TEXTS.forEach(k => {
            const text = def.stepTexts[k] || '';
            $(k + 'Text').textContent = text;
            $(k + 'Card').hidden = !useSteps && !text.trim();
        });
        sensor.fields = M.sensorFields(def.sensor);
        sensor.fields.forEach(f => { f.slotName = f.name; });   // 선생님이 고른 칸 이름 (예: 채널 1)
        sensor.isVernier = def.sensor.mode !== 'none' && M.SENSORS[def.sensor.mode].vendor === 'vernier';
        sensor.isSciCube = def.sensor.mode !== 'none' && M.SENSORS[def.sensor.mode].vendor === 'sciencecube';
        if (sensor.fields.length) sensor.rate = M.SENSORS[def.sensor.mode].rates[0][0];
        if (!view.readOnly) {
            restoreData();
            $('draftNotice').hidden = def.published;
            $('editLink').href = 'custom-lab.html?edit=' + encodeURIComponent(expId);
        }
        $('stId').value = view.student.id;
        $('stName').value = view.student.name;
        renderTable();
        renderSelectors();
        renderQuestions();
        $('graphCard').hidden = def.columns.length < 2;
        if (view.submitted && !view.readOnly) $('submitStatus').textContent = '마지막으로 보낸 때: ' + view.submitted;
        if (view.readOnly) {
            ['stId', 'stName'].forEach(id => { $(id).readOnly = true; });
            $('tableHelp').hidden = true;
            $('btnAddRow').hidden = true; $('btnClear').hidden = true;
            $('submitCard').hidden = true;
            $('shareCard').hidden = true;
        }
        $('viewSection').hidden = false;
        loaded = true;
        refreshGraph();
        setupSensor();
        renderIncoming();
        if (!view.readOnly) share = initShare();
        if (useSteps) arrangeSteps();
    }

    // ---------- 조 공유 (구글 로그인 없이: 같은 조 다른 기기와 사이트 저장소로) ----------
    // 보고서 AI 에 함께 보낼 '코드로 계산한 결과': 표 값·맞춤 결과·센서 기록 요약 (AI 가 새로 계산하지 않게, 페이지가 가진 숫자만)
    function reportContext() {
        const def = view.def, out = [];
        const rows = (view.rows || []).filter(r => r.some(v => String(v == null ? '' : v).trim() !== ''));
        if (rows.length) {
            out.push('[측정값 표] ' + def.columns.map(c => c.name + (c.unit ? ' (' + c.unit + ')' : '')).join(' | '));
            rows.slice(0, 40).forEach(r => out.push(def.columns.map((c, i) => String(r[i] == null ? '' : r[i]).trim()).join(' | ')));
            if (rows.length > 40) out.push('… (모두 ' + rows.length + '줄)');
        }
        const fit = $('fitResult') ? $('fitResult').textContent.trim() : '';
        if (fit) out.push('[그래프 맞춤] ' + fit);
        const t = sensor.series && sensor.series.t ? sensor.series.t : [];
        if (t.length) {
            out.push('[센서 기록] ' + t.length + '점, ' + Math.round((t[t.length - 1] - t[0]) * 10) / 10 + '초');
            (sensor.fields || []).forEach(f => {
                const v = (sensor.series[f.key] || []).filter(Number.isFinite);
                if (!v.length) return;
                const mean = v.reduce((a, b) => a + b, 0) / v.length;
                out.push('  ' + (f.name || f.key) + (f.unit ? ' (' + f.unit + ')' : '') + ': 평균 ' + mean.toPrecision(4) + ', 최소 ' + Math.min(...v).toPrecision(4) + ', 최대 ' + Math.max(...v).toPrecision(4));
            });
        }
        return out.join('\n');
    }
    function myPoints() { return M.filledRowCount(view.rows) + sensor.series.t.length; }
    function initShare() {
        if (!window.ClassShare || !window.PendulumCloud || !window.ClassCloud) {
            $('shareCard').hidden = true;
            $('submitStatus').textContent = '⚠ 조 공유 기능을 불러오지 못함. CSV 저장·인쇄로 내기.';
            $('btnSubmit').disabled = true;
            return null;
        }
        try {
            return window.ClassShare.init({
                exp: 'custom:' + expId,
                barMount: '#class-bar-mount', shareMount: '#share-mount',
                csvHint: '측정값 → ⬇ CSV 저장',
                sendButtons: ['#btnSubmit'],
                getItems: () => M.shareItems({ def: view.def, rows: view.rows, answers: view.answers, series: sensor.series, fields: sensor.fields, sel: view.sel }),
                onIncoming: items => {
                    const r = M.mergeIncoming(view.ext, items, view.def, sensor.fields);
                    if (r.changed) { view.ext = r.ext; saveNow(); renderIncoming(); refreshGraph(); }
                    return r.changed;
                },
                getStep: () => (view.def.layout === 'hd' && window.LabUI && LabUI.steps() ? LabUI.steps().flowStep() : curStep),   // 가설연역이면 그 단계 키(perform 등) → 교사 화면이 ④ 탐구 수행으로
                getPoints: myPoints,
                pollWhen: () => view.def.layout === 'single' || ['data', 'result', 'conclusion'].includes(curStep),
                incomingCount: () => M.incomingCount(view.ext),
                clearIncoming: () => { view.ext = {}; saveNow(); renderIncoming(); refreshGraph(); },
                csvImport: async files => {
                    const msgs = [];
                    for (const f of files) {
                        const r = M.rowsFromCsv(await f.text(), view.def.columns);
                        if (r.error) { msgs.push('⚠ ' + escHtml(f.name) + ': ' + escHtml(r.error)); continue; }
                        let h = 0;
                        for (const ch of f.name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
                        view.ext['csv' + h.toString(36)] = { from: ('파일 ' + f.name).slice(0, 40), rows: r.rows, series: null, answers: view.def.questions.map(() => '') };
                        msgs.push('✅ ' + escHtml(f.name) + ': ' + r.rows.length + '행을 불러옴.');
                    }
                    saveNow(); renderIncoming(); refreshGraph();
                    return { html: msgs.join('<br>'), error: msgs.some(m => m.startsWith('⚠')) };
                }
            });
        } catch (e) {
            $('shareCard').hidden = true;
            return null;
        }
    }
    function escHtml(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
    function extRows() {
        const out = [];
        Object.keys(view.ext).forEach(d => (view.ext[d].rows || []).forEach(r => out.push(r)));
        return out;
    }
    // 불러온 값: 기기(또는 CSV 파일)마다 읽기 전용 표 · 센서 기록 요약 · 질문 답
    function renderIncoming() {
        const box = $('incomingList');
        box.textContent = '';
        const keys = Object.keys(view.ext);
        $('incomingCard').hidden = view.readOnly || !keys.length;
        const cols = view.def.columns;
        keys.forEach(d => {
            const b = view.ext[d];
            const part = el('div', { className: 'inc-box' }, [el('h3', { textContent: '📥 ' + b.from })]);
            if (b.rows.length) {
                const table = el('table', { className: 'data inc' });
                const head = el('tr', {}, [el('th', { textContent: '#' })]);
                cols.forEach(c => head.appendChild(el('th', { textContent: M.columnLabel(c) })));
                table.appendChild(el('thead', {}, [head]));
                const body = el('tbody');
                b.rows.forEach((r, i) => {
                    const tr = el('tr', {}, [el('td', { className: 'num', textContent: String(i + 1) })]);
                    r.forEach(v => tr.appendChild(el('td', { textContent: v })));
                    body.appendChild(tr);
                });
                table.appendChild(body);
                part.appendChild(el('div', { className: 'table-wrap' }, [table]));
            }
            if (b.series && b.series.t.length) part.appendChild(el('p', { className: 'muted', textContent: '🔌 ' + M.seriesSummary(b.series, sensor.fields) }));
            view.def.questions.forEach((q, i) => {
                const a = (b.answers || [])[i];
                if (a && a.trim()) part.appendChild(el('p', { className: 'inc-ans', textContent: (i + 1) + '. ' + q + '\n→ ' + a }));
            });
            box.appendChild(part);
        });
    }

    // ---------- 7단계 화면: 카드를 보고서 순서의 단계로 나눠 담는다 (카드·id 는 그대로) ----------
    const STEP_CARDS = {
        purpose: ['descCard', 'studentCard'],
        theory: ['theoryCard'],
        materials: ['materialsCard'],
        procedure: ['procedureCard'],
        data: ['shareCard', 'sensorCard', 'tableCard', 'incomingCard'],
        result: ['graphCard'],
        conclusion: ['questionCard', 'reportAiCard', 'submitCard']
    };
    const STEP_NAMES = { purpose: '1. 목적', theory: '2. 이론', materials: '3. 준비물', procedure: '4. 과정', data: '5. 데이터', result: '6. 결과', conclusion: '7. 결론' };
    let stepsArranged = false;
    function arrangeSteps() {
        if (stepsArranged) return;
        stepsArranged = true;
        const order = Object.keys(STEP_CARDS);
        const anchor = $('teacherLinks');
        const note = text => el('div', { className: 'card' }, [el('p', { className: 'step-empty', textContent: text })]);
        order.forEach((step, i) => {
            const panel = el('section', { className: 'step-panel' });
            panel.dataset.step = step;
            // 칸을 먼저 페이지에 붙여야 옮긴 카드를 $(id) 로 다시 찾을 수 있다
            anchor.parentNode.insertBefore(panel, anchor);
            STEP_CARDS[step].forEach(id => panel.appendChild($(id)));
            if (M.STEP_TEXTS.includes(step) && !(view.def.stepTexts[step] || '').trim()) {
                $(step + 'Text').replaceChildren(el('p', { className: 'step-empty', textContent: '선생님이 이 단계에 따로 적은 내용이 없음. 다음 단계로 넘어가기.' }));
            }
            if (step === 'result' && $('graphCard').hidden) panel.appendChild(note('이 실험에는 그래프가 없음. 5. 데이터의 표를 보고 7. 결론으로 넘어가기.'));
            if (step === 'conclusion' && $('questionCard').hidden) panel.insertBefore(note('측정한 결과로 알게 된 점을 정리한 뒤 제출하기.'), panel.firstChild);
            const nav = el('div', { className: 'step-next no-print' });
            if (i > 0) { const b = el('button', { textContent: '← 이전' }); b.dataset.go = order[i - 1]; nav.appendChild(b); }
            if (i < order.length - 1) { const b = el('button', { className: 'primary', textContent: '다음: ' + STEP_NAMES[order[i + 1]] + ' →' }); b.dataset.go = order[i + 1]; nav.appendChild(b); }
            panel.appendChild(nav);
        });
        $('stepNav').hidden = false;
        // 진행 방법은 선생님이 만들 때 고른 것으로 고정 (7단계 / 가설연역)
        if (LabUI.setFlow) LabUI.setFlow(view.def.layout === 'hd' ? 'hd' : 'report', { lock: true });
        LabUI.initSteps({ key: 'custom-lab:' + expId, flows: true, onShow: step => { curStep = step; if (share) share.stepChanged(); if (step === 'result') refreshGraph(); } });
        // 📝 보고서 쓰기 · AI 피드백: 결론 단계에. 가설연역이면 ① ② ③ ⑥ 단계 안 쓰기 칸도 (다른 보고서 실험과 같은 부품)
        if (window.ReportAI && !view.readOnly) {
            $('reportAiCard').hidden = false;
            ReportAI.init({ exp: 'custom:' + expId, title: view.def.title, mount: '#report-ai', getContext: reportContext });
        }
    }

    // ---------- 센서 (실험 설정에서 센서 기능을 고른 경우) ----------
    function setupSensor() {
        const mode = view.def.sensor.mode;
        if (!sensor.fields.length) { $('sensorCard').hidden = true; return; }
        const config = M.SENSORS[mode];
        $('sensorCard').hidden = false;
        $('sensorName').textContent = '— ' + config.label;
        if (sensor.isVernier && !$('vernierCredit')) {
            // 버니어 공개 도구 출처 (BSD 3-Clause, vendor/godirect/LICENSE)
            $('sensorCharts').before(el('p', { id: 'vernierCredit', className: 'muted credit', textContent: '버니어가 공개한 연결 도구 godirect-js (BSD 3-Clause, © Vernier Software & Technology)로 연결함. Vernier·Go Direct 는 버니어의 상표임.' }));
        }
        const readouts = $('sensorReadouts'), charts = $('sensorCharts');
        readouts.textContent = ''; charts.textContent = '';
        sensor.charts = [];
        sensor.live = M.emptySeries(sensor.fields);
        sensor.fields.forEach(f => {
            const value = el('div', { className: 'v', textContent: '--' });
            value.dataset.key = f.key;
            const nameEl = el('div', { className: 'k', textContent: f.name }), unitEl = el('div', { className: 'k', textContent: f.unit });
            nameEl.dataset.name = f.key; unitEl.dataset.unit = f.key;
            readouts.appendChild(el('div', { className: 'readout' }, [nameEl, value, unitEl]));
            const canvas = el('canvas');
            canvas.setAttribute('aria-label', f.name + ' 시간 그래프');
            charts.appendChild(el('div', { className: 'sensor-chart' }, [canvas]));
            if (typeof Chart !== 'undefined') {
                sensor.charts.push(new Chart(canvas.getContext('2d'), {
                    type: 'scatter',
                    data: { datasets: [{ label: f.name + ' (' + f.unit + ')', data: [], showLine: true, borderColor: '#007BFF', backgroundColor: '#007BFF', borderWidth: 1.5, pointRadius: 0 }] },
                    options: {
                        animation: false, responsive: true, maintainAspectRatio: false, parsing: false,
                        scales: { x: { type: 'linear', title: { display: true, text: '시간 (s)' } }, y: { title: { display: true, text: f.name + ' (' + f.unit + ')' } } },
                        plugins: { legend: { display: false } }
                    }
                }));
            }
        });
        if (typeof Chart === 'undefined') charts.appendChild(el('p', { className: 'muted', textContent: '그래프 도구를 불러오지 못함 (인터넷 연결 확인). 값 표시와 기록·CSV 저장은 그대로 쓸 수 있음.' }));
        if (view.readOnly) {
            $('sensorButtons').hidden = true; $('sensorReadouts').hidden = true;
            $('btnRec').hidden = true; $('btnToTable').hidden = true; $('btnSeriesClear').hidden = true;
            $('sensorStatus').textContent = '';
        } else {
            const sel = $('selRate');
            sel.textContent = '';
            config.rates.forEach(r => sel.appendChild(el('option', { value: r[0], textContent: r[1] })));
            sel.value = sensor.rate;
            sel.disabled = config.rates.length < 2;
            // 표에 같은 이름의 열이 있을 때만 "표에 넣기"를 쓴다
            $('btnToTable').hidden = !sensor.fields.some(f => columnIndexFor(f) >= 0);
            const Conn = sensor.isVernier ? VernierSensor : sensor.isSciCube ? window.ScienceCubeSensor : CustomLabSensor;
            const reason = Conn.unsupportedReason();
            $('btnSensorConnect').disabled = !!reason;
            $('sensorStatus').textContent = reason ? '⚠ ' + reason
                : sensor.isVernier ? 'Vernier Go Direct 센서의 전원 단추를 눌러 켜고 "센서 연결"을 누르기.'
                : sensor.isSciCube ? '사이언스큐브 센서의 전원을 켜고 "센서 연결"을 누른 뒤, 목록에서 SC 로 시작하는 이름을 고르기.'
                : '센서 보드의 전원을 켜고 "센서 연결"을 누르기.';
            const pre = {};
            sensor.fields.forEach(f => { if (Number.isInteger(f.ch)) pre[f.key] = f.ch; });
            sensor.conn = Conn.create({
                mode, rate: sensor.rate, slots: sensor.fields.map(f => f.key),
                onChannels: showVernierChannels,
                onSample: handleSensorSample,
                onStatus: text => { $('sensorStatus').textContent = text; },
                onFirmware: result => { window.PicoFirmware?.showNotice(result, $('sensorStatus')); },
                onState: connected => {
                    $('btnSensorConnect').hidden = connected;
                    $('btnSensorDisconnect').hidden = !connected;
                    if (!connected) {
                        $('vernierMap').hidden = true;
                        if (sensor.recording) stopRecording('연결이 끊어져 기록을 멈춤.');
                        sensor.latest = null;
                        $('sensorReadouts').querySelectorAll('.v').forEach(v => { v.textContent = '--'; });
                    }
                    updateSensorButtons();
                }
            });
            if (sensor.isVernier && Object.keys(pre).length) sensor.conn.setMapping(pre);
        }
        updateSensorButtons();
        drawSensor();
    }
    // 버니어: 센서가 알려 준 채널 목록으로 칸마다 고르기 상자를 만들고, 칸 이름·단위를 채널 이름으로
    function showVernierChannels(channels, mapping) {
        const box = $('vernierMap');
        box.textContent = '';
        box.hidden = false;
        box.appendChild(el('p', { className: 'muted', textContent: '센서가 알려 준 측정 채널 ' + channels.length + '개 — 칸마다 볼 채널을 고르기.' }));
        sensor.fields.forEach(f => {
            const sel = el('select');
            sel.setAttribute('aria-label', f.slotName + '에 쓸 채널');
            channels.forEach(c => sel.appendChild(el('option', { value: String(c.number), textContent: c.name + (c.unit ? ' (' + c.unit + ')' : '') })));
            if (mapping[f.key] !== undefined) sel.value = String(mapping[f.key]);
            sel.addEventListener('change', () => {
                if (sensor.recording) stopRecording('채널을 바꿔 기록을 멈춤.');
                sensor.conn.setMapping({ [f.key]: Number(sel.value) });
            });
            box.appendChild(el('label', { className: 'map-row' }, [el('span', { textContent: f.slotName }), sel]));
            const c = channels.find(x => x.number === mapping[f.key]);
            if (c) { f.name = c.name; f.unit = c.unit || ''; f.ch = c.number; }
        });
        sensor.live = M.emptySeries(sensor.fields);
        sensor.fields.forEach((f, i) => {
            const n = $('sensorReadouts').querySelector('[data-name="' + f.key + '"]');
            const u = $('sensorReadouts').querySelector('[data-unit="' + f.key + '"]');
            if (n) n.textContent = f.name;
            if (u) u.textContent = f.unit;
            const chart = sensor.charts[i];
            if (chart) {
                const label = f.name + (f.unit ? ' (' + f.unit + ')' : '');
                chart.data.datasets[0].label = label;
                chart.options.scales.y.title.text = label;
                chart.update('none');
            }
        });
        $('btnToTable').hidden = !sensor.fields.some(f => columnIndexFor(f) >= 0);
        saveSoon();
    }
    // 표에서 센서 값을 넣을 열: 이름이 같은 열 (버니어는 칸 이름 '채널 1' 이나 센서가 알려 준 이름 둘 다)
    function columnIndexFor(field) {
        return view.def.columns.findIndex(c => c.name.trim() === field.name || (field.slotName && c.name.trim() === field.slotName));
    }
    function updateSensorButtons() {
        const has = sensor.series.t.length > 0;
        const connected = !!(sensor.conn && sensor.conn.isConnected());
        $('btnRec').disabled = !connected || !sensor.latest;
        $('btnRec').textContent = sensor.recording ? '■ 기록 중지' : '● 기록 시작';
        $('btnRec').className = sensor.recording ? 'rec' : '';
        $('btnToTable').disabled = !connected || !sensor.latest;
        $('btnSeriesCsv').disabled = sensor.recording || !has;
        $('btnSeriesClear').disabled = sensor.recording || !has;
        let info = '';
        if (sensor.recording) info = '기록 중: ' + sensor.series.t.length + '점';
        else if (has) info = '기록한 값: ' + M.seriesSummary(sensor.series, sensor.fields) + (sensor.thinnedNote ? ' ' + sensor.thinnedNote : '');
        else if (!view.readOnly) info = '연결하면 지금 값이 그래프에 보임. "기록 시작"을 누르면 그때부터의 값이 저장되어 제출에 포함됨.';
        else info = '이 제출에는 센서 기록이 없음.';
        $('sensorInfo').textContent = info;
    }
    function handleSensorSample(sample) {
        sensor.latest = sample;
        // 연결이 다시 시작되어 시간이 0 으로 돌아가면 최근 값 그래프를 새로 그린다
        const live = sensor.live;
        if (live.t.length && sample.t < live.t[live.t.length - 1]) sensor.live = M.emptySeries(sensor.fields);
        sensor.live.t.push(sample.t);
        sensor.fields.forEach(f => sensor.live.v[f.key].push(sample.values[f.key]));
        if (sensor.live.t.length > LIVE_POINTS) {
            sensor.live.t.shift();
            sensor.fields.forEach(f => sensor.live.v[f.key].shift());
        }
        if (sensor.recording) {
            if (!sensor.series.t.length) sensor.recStart = sample.t;
            sensor.series.t.push(Math.round((sample.t - sensor.recStart) * 1000) / 1000);
            sensor.fields.forEach(f => sensor.series.v[f.key].push(sample.values[f.key]));
            if (sensor.series.t.length >= M.MAX_SERIES) stopRecording('기록할 수 있는 점 수(' + M.MAX_SERIES + '개)를 채워 기록을 멈춤.');
        }
        sensorDrawSoon();
    }
    let sensorTimer = null;
    function sensorDrawSoon() { if (!sensorTimer) sensorTimer = setTimeout(() => { sensorTimer = null; drawSensor(); }, 250); }
    function drawSensor() {
        if (!sensor.fields.length) return;
        if (sensor.latest) {
            $('sensorReadouts').querySelectorAll('.v').forEach(v => {
                const f = sensor.fields.find(x => x.key === v.dataset.key);
                v.textContent = M.sensorValueText(sensor.latest.values[f.key], f.digits) || '준비 중';
            });
        }
        // 기록 중이거나 기록한 값이 있으면 그 기록을, 아니면 최근 값을 그린다
        const src = (sensor.recording || sensor.series.t.length) ? sensor.series : sensor.live;
        sensor.charts.forEach((chart, i) => {
            const key = sensor.fields[i].key;
            const pts = [];
            for (let k = 0; k < src.t.length; k++) if (src.v[key][k] !== null) pts.push({ x: src.t[k], y: src.v[key][k] });
            chart.data.datasets[0].data = pts;
            chart.update('none');
        });
        updateSensorButtons();
    }
    function stopRecording(note) {
        sensor.recording = false;
        saveNow();
        drawSensor();
        if (note) $('sensorInfo').textContent = note + ' ' + $('sensorInfo').textContent;
    }
    function bindSensor() {
        $('btnSensorConnect').addEventListener('click', () => { if (sensor.conn) sensor.conn.connect(); });
        $('btnSensorDisconnect').addEventListener('click', () => { if (sensor.conn) sensor.conn.disconnect(); });
        $('selRate').addEventListener('change', () => {
            sensor.rate = $('selRate').value;
            if (sensor.conn) sensor.conn.setRate(sensor.rate);
            saveSoon();
        });
        $('btnRec').addEventListener('click', async () => {
            if (sensor.recording) { stopRecording(''); return; }
            if (sensor.series.t.length && !await LabKit.confirm('앞서 기록한 센서 값을 지우고 새로 기록할까?', { text: '남기려면 먼저 "센서 기록 CSV"로 저장하기.', ok: '지우고 새로 기록', danger: true })) return;
            sensor.series = M.emptySeries(sensor.fields);
            sensor.thinnedNote = '';
            sensor.recording = true;
            drawSensor();
        });
        $('btnSeriesClear').addEventListener('click', async () => {
            if (!await LabKit.confirm('기록한 센서 값을 지울까?', { ok: '지우기', danger: true })) return;
            sensor.series = M.emptySeries(sensor.fields);
            sensor.thinnedNote = '';
            saveNow(); drawSensor();
        });
        $('btnSeriesCsv').addEventListener('click', () => {
            download(safeFileName(view.def.title) + '_센서.csv', M.seriesToCsv(sensor.series, sensor.fields), 'text/csv;charset=utf-8');
        });
        // 지금 센서 값을, 이름이 같은 열의 첫 빈 행에 넣는다 (다른 열은 학생이 직접 채움)
        $('btnToTable').addEventListener('click', () => {
            if (!sensor.latest) return;
            const targets = sensor.fields.map(f => ({ f, c: columnIndexFor(f) })).filter(x => x.c >= 0);
            if (!targets.length) return;
            let r = view.rows.findIndex(row => targets.every(x => String(row[x.c]).trim() === ''));
            if (r < 0) {
                if (view.rows.length >= M.MAX_ROWS) { LabKit.notice('행은 최대 ' + M.MAX_ROWS + '개까지 넣을 수 있음', { kind: 'warn' }); return; }
                view.rows.push(emptyRow());
                r = view.rows.length - 1;
            }
            targets.forEach(x => { view.rows[r][x.c] = M.sensorValueText(sensor.latest.values[x.f.key], x.f.digits); });
            renderTable(); saveSoon(); refreshGraph();
            $('sensorInfo').textContent = (r + 1) + '행에 지금 값을 넣음: ' + targets.map(x => x.f.name + ' ' + view.rows[r][x.c] + ' ' + x.f.unit).join(', ');
        });
    }

    function renderTable() {
        const cols = view.def.columns;
        const table = $('dataTable');
        table.textContent = '';
        const head = el('tr', {}, [el('th', { textContent: '#' })]);
        cols.forEach(c => head.appendChild(el('th', { textContent: M.columnLabel(c) })));
        if (!view.readOnly) head.appendChild(el('th', { textContent: '' }));
        table.appendChild(el('thead', {}, [head]));
        const body = el('tbody');
        view.rows.forEach((row, r) => {
            const tr = el('tr', {}, [el('td', { className: 'num', textContent: String(r + 1) })]);
            cols.forEach((c, ci) => {
                const input = el('input', { type: 'text', value: row[ci] || '', readOnly: view.readOnly });
                input.setAttribute('inputmode', 'text');
                input.setAttribute('aria-label', (r + 1) + '행 ' + c.name);
                input.dataset.r = r; input.dataset.c = ci;
                tr.appendChild(el('td', {}, [input]));
            });
            if (!view.readOnly) {
                const del = el('button', { textContent: '✕', title: '이 행 지우기' });
                del.dataset.del = r;
                tr.appendChild(el('td', {}, [del]));
            }
            body.appendChild(tr);
        });
        table.appendChild(body);
    }
    function renderSelectors() {
        ['selX', 'selY'].forEach(id => {
            const sel = $(id);
            sel.textContent = '';
            view.def.columns.forEach((c, i) => sel.appendChild(el('option', { value: String(i), textContent: M.columnLabel(c) })));
        });
        $('selX').value = String(view.sel.x);
        $('selY').value = String(view.sel.y);
        $('selFit').value = view.sel.fit;
    }
    function renderQuestions() {
        const box = $('questions');
        box.textContent = '';
        const qs = view.def.questions;
        $('questionCard').hidden = !qs.length;
        qs.forEach((q, i) => {
            const ta = el('textarea', { value: view.answers[i] || '', readOnly: view.readOnly });
            ta.dataset.q = i;
            ta.setAttribute('aria-label', '질문 ' + (i + 1) + ' 답');
            box.appendChild(el('label', { className: 'f', textContent: (i + 1) + '. ' + q }));
            box.appendChild(ta);
        });
    }

    // 맞춤은 내 값 + 불러온 값 모두로 (조가 함께 잰 값을 한 그래프에)
    function currentFit() {
        const pts = M.pointsFromRows(view.rows, view.sel.x, view.sel.y);
        const ext = view.readOnly ? [] : M.pointsFromRows(extRows(), view.sel.x, view.sel.y);
        return { pts, ext, result: M.fit(pts.concat(ext), view.sel.fit) };
    }
    function refreshGraph() {
        if (!view.def || view.def.columns.length < 2) return;
        const cols = view.def.columns;
        const xc = cols[view.sel.x], yc = cols[view.sel.y];
        // 가로축·세로축 열에 숫자가 아닌 값이 있으면 노랗게 표시
        $('dataTable').querySelectorAll('input').forEach(inp => {
            const c = +inp.dataset.c;
            const used = c === view.sel.x || c === view.sel.y;
            inp.classList.toggle('bad', used && inp.value.trim() !== '' && M.parseNumber(inp.value) === null);
        });
        const { pts, ext, result } = currentFit();
        const all = pts.concat(ext);
        let msg = '';
        if (view.sel.x === view.sel.y) msg = '가로축과 세로축에 서로 다른 열을 고르기.';
        else if (!all.length) msg = '가로축·세로축 열에 숫자를 넣으면 그래프가 그려짐.';
        const fitEl = $('fitResult');
        if (view.sel.fit === 'none') fitEl.textContent = '';
        else if (result) fitEl.textContent = '맞춤 결과' + (ext.length ? ' (내 값 + 불러온 값)' : '') + ': ' + M.fitText(result, xc.name, yc.name);
        else fitEl.textContent = all.length < 2 ? '맞춤을 하려면 점이 2개 이상 필요함.' : '가로축 값이 모두 같아 맞춤을 할 수 없음.';

        if (typeof Chart === 'undefined') {
            $('chartBox').hidden = true;
            $('chartMsg').textContent = '그래프 도구를 불러오지 못함 (인터넷 연결 확인). 표와 맞춤 결과는 그대로 쓸 수 있음.';
            return;
        }
        $('chartMsg').textContent = msg;
        const datasets = [{
            label: '측정값', data: view.sel.x === view.sel.y ? [] : pts,
            backgroundColor: '#007BFF', pointRadius: 5, showLine: false
        }];
        if (ext.length && view.sel.x !== view.sel.y) datasets.push({ label: '📥 불러온 값', data: ext, backgroundColor: '#F59F00', pointStyle: 'triangle', pointRadius: 6, showLine: false });
        if (result && view.sel.x !== view.sel.y) {
            let x0 = Math.min.apply(null, all.map(p => p.x)), x1 = Math.max.apply(null, all.map(p => p.x));
            if (result.kind === 'proportional') { x0 = Math.min(0, x0); x1 = Math.max(0, x1); }
            datasets.push({
                label: '맞춤 직선',
                data: [{ x: x0, y: result.slope * x0 + result.intercept }, { x: x1, y: result.slope * x1 + result.intercept }],
                borderColor: '#DC3545', borderWidth: 2, pointRadius: 0, showLine: true, fill: false
            });
        }
        if (!view.chart) {
            view.chart = new Chart($('chart').getContext('2d'), {
                type: 'scatter',
                data: { datasets },
                options: {
                    animation: false, responsive: true, maintainAspectRatio: false,
                    scales: { x: { title: { display: true, text: '' } }, y: { title: { display: true, text: '' } } },
                    plugins: { legend: { display: true } }
                }
            });
        }
        view.chart.data.datasets = datasets;
        view.chart.options.scales.x.title.text = M.columnLabel(xc);
        view.chart.options.scales.y.title.text = M.columnLabel(yc);
        view.chart.update();
    }
    let graphTimer = null;
    function graphSoon() { clearTimeout(graphTimer); graphTimer = setTimeout(refreshGraph, 200); }

    function tableText() {   // 스프레드시트 붙여넣기용 (탭 구분)
        const cols = view.def.columns;
        const lines = [cols.map(c => M.columnLabel(c)).join('\t')];
        view.rows.forEach(r => { if (r.some(c => String(c).trim() !== '')) lines.push(r.join('\t')); });
        return lines.join('\n');
    }
    function bindView() {
        const table = $('dataTable');
        table.addEventListener('input', e => {
            const t = e.target;
            if (t.tagName !== 'INPUT' || view.readOnly) return;
            view.rows[+t.dataset.r][+t.dataset.c] = t.value;
            saveSoon(); graphSoon();
        });
        table.addEventListener('click', e => {
            const t = e.target;
            if (t.dataset.del === undefined || view.readOnly) return;
            view.rows.splice(+t.dataset.del, 1);
            while (view.rows.length < 1) view.rows.push(emptyRow());
            renderTable(); saveSoon(); refreshGraph();
        });
        // 엑셀·한셀·구글 시트에서 복사한 표를 누른 칸부터 채운다
        table.addEventListener('paste', e => {
            const t = e.target;
            if (t.tagName !== 'INPUT' || view.readOnly) return;
            const text = (e.clipboardData || window.clipboardData).getData('text');
            if (!/[\t\n]/.test(text.replace(/[\r\n]+$/, ''))) return;   // 값 하나는 평소처럼
            e.preventDefault();
            const grid = M.parsePaste(text);
            const r0 = +t.dataset.r, c0 = +t.dataset.c, nCols = view.def.columns.length;
            let cut = false;
            grid.forEach((line, i) => {
                const r = r0 + i;
                if (r >= M.MAX_ROWS) { cut = true; return; }
                while (view.rows.length <= r) view.rows.push(emptyRow());
                line.forEach((val, j) => { if (c0 + j < nCols) view.rows[r][c0 + j] = val; else if (val) cut = true; });
            });
            renderTable(); saveSoon(); refreshGraph();
            $('saveStatus').textContent = cut ? '⚠ 붙여넣은 표가 커서 일부(표의 열 수, 최대 ' + M.MAX_ROWS + '행을 넘는 부분)는 들어가지 않음.' : '';
        });
        $('btnAddRow').addEventListener('click', () => {
            if (view.rows.length >= M.MAX_ROWS) { LabKit.notice('행은 최대 ' + M.MAX_ROWS + '개까지 넣을 수 있음', { kind: 'warn' }); return; }
            view.rows.push(emptyRow());
            renderTable(); saveSoon(); refreshGraph();
            const inputs = $('dataTable').querySelectorAll('tbody tr:last-child input');
            if (inputs[0]) inputs[0].focus();
        });
        $('btnClear').addEventListener('click', async () => {
            if (!await LabKit.confirm('표의 값을 모두 지울까?', { text: '질문의 답과 학번·이름은 남음.', ok: '모두 지우기', danger: true })) return;
            view.rows = []; while (view.rows.length < DEFAULT_ROWS) view.rows.push(emptyRow());
            renderTable(); saveSoon(); refreshGraph();
        });
        $('btnCsv').addEventListener('click', () => {
            download(safeFileName(view.def.title) + '.csv', M.toCsv(view.def.columns, view.rows), 'text/csv;charset=utf-8');
        });
        $('btnCopy').addEventListener('click', async () => {
            const text = tableText();
            try {
                await navigator.clipboard.writeText(text);
                $('saveStatus').textContent = '표를 복사함. 스프레드시트에 붙여넣기.';
            } catch (e) {
                const ta = el('textarea', { value: text });
                document.body.appendChild(ta); ta.select();
                let ok = false;
                try { ok = document.execCommand('copy'); } catch (e2) { ok = false; }
                ta.remove();
                $('saveStatus').textContent = ok ? '표를 복사함. 스프레드시트에 붙여넣기.' : '⚠ 복사하지 못함. CSV 저장을 이용하기.';
            }
        });
        ['selX', 'selY', 'selFit'].forEach(id => $(id).addEventListener('change', () => {
            view.sel = { x: +$('selX').value, y: +$('selY').value, fit: $('selFit').value };
            saveSoon(); refreshGraph();
        }));
        ['stId', 'stName'].forEach(id => $(id).addEventListener('input', () => {
            view.student = { id: $('stId').value, name: $('stName').value };
            saveSoon();
        }));
        $('questions').addEventListener('input', e => {
            if (e.target.dataset.q === undefined) return;
            view.answers[+e.target.dataset.q] = e.target.value;
            saveSoon();
        });
        $('btnPrint').addEventListener('click', () => window.print());
        $('btnSubmit').addEventListener('click', submit);
        window.addEventListener('beforeunload', () => { if (loaded && mode === 'view') { clearTimeout(saveTimer); saveNow(); } });
    }

    // 선생님께 보내기: 조 공유와 같은 길 (구글 로그인 없이 사이트 저장소로)
    async function submit() {
        const status = $('submitStatus');
        status.className = '';
        if (!share) { LabKit.info('조 공유 기능을 불러오지 못함', { text: 'CSV 저장·인쇄로 내기.' }); return; }
        if (sensor.recording) { LabKit.notice('센서 기록을 먼저 멈추기', { kind: 'warn' }); return; }
        if (!M.filledRowCount(view.rows) && !sensor.series.t.length && !view.answers.some(a => (a || '').trim())) {
            LabKit.notice(sensor.fields.length ? '표에 측정값을 넣거나 센서 값을 기록한 뒤 보내기' : '측정값을 한 행 이상 넣기', { kind: 'warn' });
            return;
        }
        const emptyAnswers = view.def.questions.filter((_, i) => !(view.answers[i] || '').trim()).length;
        if (emptyAnswers && !await LabKit.confirm('답을 쓰지 않은 질문이 ' + emptyAnswers + '개 있음. 그래도 보낼까?', { text: '나중에 다시 보내면 고쳐 씀.', ok: '보내기' })) return;
        if (!share.group()) {
            const card = document.getElementById('cs-share');
            if (card) card.open = true;
        }
        const r = await share.send('#submitStatus');
        if (r && r.ok) {
            view.submitted = new Date().toLocaleString('ko-KR');
            saveNow();
        }
    }

    // =====================================================================
    // 제출 내용 보기
    // =====================================================================
    async function loadRecord() {
        if (!user) { showMessage('제출 내용을 보려면 위의 "구글 로그인"을 누르기.'); return; }
        try {
            const doc = await db.collection('experiments').doc(recordId).get();
            if (!doc.exists) { showMessage('제출 기록을 찾을 수 없음.', 'error'); return; }
            const data = doc.data();
            let payload = null;
            try { payload = JSON.parse(data.customJson); } catch (e) { payload = null; }
            if (!payload || !payload.def) { showMessage('이 기록에는 볼 수 있는 실험 내용이 없음.', 'error'); return; }
            const def = M.normalizeDefinition(Object.assign({}, payload.def, { published: true }));
            view.readOnly = true;
            view.rows = (Array.isArray(payload.rows) ? payload.rows : []).map(r => def.columns.map((_, i) => (Array.isArray(r) && r[i] != null ? String(r[i]) : '')));
            view.answers = def.questions.map((_, i) => (payload.answers && typeof payload.answers[i] === 'string' ? payload.answers[i] : ''));
            view.student = { id: String(payload.student && payload.student.id || ''), name: String(payload.student && payload.student.name || '') };
            const ok = v => Number.isInteger(v) && v >= 0 && v < def.columns.length;
            view.sel = {
                x: payload.sel && ok(payload.sel.x) ? payload.sel.x : def.xCol,
                y: payload.sel && ok(payload.sel.y) ? payload.sel.y : def.yCol,
                fit: payload.sel && M.FITS.includes(payload.sel.fit) ? payload.sel.fit : def.fit
            };
            const recFields = M.sensorFields(def.sensor);
            sensor.fields = recFields;
            sensor.series = M.normalizeSeries(payload.series, recFields);
            sensor.thinnedNote = payload.seriesThinned ? '(기록한 ' + payload.seriesThinned + '점을 고르게 줄여 제출함)' : '';
            const when = data.timestamp && data.timestamp.toDate ? data.timestamp.toDate().toLocaleString('ko-KR') : '';
            const info = $('recordInfo');
            info.textContent = '📄 제출 내용 보기 — ' + (data.userEmail || '') + (when ? ' · ' + when : '') + ' (고칠 수 없음)';
            info.hidden = false;
            showMessage('');
            openView(def);
        } catch (e) {
            showMessage('제출 기록을 불러오지 못함: ' + errorText(e), 'error');
        }
    }

    // =====================================================================
    // 선생님: 실험 만들기 · 고치기
    // =====================================================================
    const ed = { columns: [], questions: [], existing: null, sensorFields: [] };

    function renderEdSensor() {
        const mode = $('edSensorMode').value;
        const box = $('edSensorFields');
        box.textContent = '';
        if (mode === 'none') { $('edSensorHelp').textContent = ''; return; }
        M.SENSORS[mode].fields.forEach(f => {
            const cb = el('input', { type: 'checkbox', checked: ed.sensorFields.includes(f[0]) });
            cb.dataset.key = f[0];
            cb.addEventListener('change', () => {
                ed.sensorFields = Array.from(box.querySelectorAll('input')).filter(i => i.checked).map(i => i.dataset.key);
                // 고른 측정값과 이름이 같은 열을 표에 만들어 두면, 학생이 "지금 값을 표에 넣기"를 쓸 수 있다
                if (cb.checked && !ed.columns.some(c => c.name.trim() === f[1])) {
                    const blank = ed.columns.findIndex(c => !c.name.trim() && !c.unit.trim());
                    if (blank >= 0) ed.columns[blank] = { name: f[1], unit: f[2] };
                    else if (ed.columns.length < M.MAX_COLS) ed.columns.push({ name: f[1], unit: f[2] });
                    renderEdColumns(); renderEdSelectors();
                }
            });
            box.appendChild(el('label', {}, [cb, ' ' + f[1] + ' (' + f[2] + ')']));
        });
        if (M.SENSORS[mode].vendor === 'sciencecube') {
            $('edSensorHelp').textContent = '사이언스큐브 무선 센서는 센서 하나에 값 하나임. 학생이 "센서 연결"을 누르고 SC 로 시작하는 이름을 고르면, 센서에게 모델을 물어 다른 종류의 센서이면 알려 줌. 표에 같은 이름의 열을 두면 "지금 값을 표에 넣기"를 쓸 수 있음. PC·크롬북·안드로이드의 크롬·엣지에서만 됨 (아이패드 사파리 안 됨).';
            return;
        }
        if (M.SENSORS[mode].vendor === 'vernier') {
            $('edSensorHelp').textContent = '버니어 센서는 종류마다 채널(힘·온도·전압 등)이 달라, 여기서는 볼 칸 수만 고름. 학생이 센서를 연결하면 센서가 알려 준 채널 목록에서 칸마다 채널을 고르고, 칸 이름은 그 채널 이름으로 바뀜. 표의 열 이름을 "채널 1" 그대로 두거나 센서가 쓰는 이름(예: Force)으로 바꾸면 "지금 값을 표에 넣기"를 쓸 수 있음. PC·안드로이드의 크롬·엣지에서만 됨 (아이폰 안 됨).';
            return;
        }
        $('edSensorHelp').textContent = '값을 고르면 같은 이름의 열이 표에 생김. 학생은 "지금 값을 표에 넣기"로 센서 값을 그 열에 넣고, 나머지 열(예: 거리)은 직접 적음. 필요 없으면 그 열을 지워도 됨. 센서 연결은 PC·안드로이드의 크롬·엣지에서만 됨.';
    }

    function renderEdColumns() {
        const box = $('edColumns');
        box.textContent = '';
        ed.columns.forEach((c, i) => {
            const name = el('input', { type: 'text', className: 'cname', value: c.name, maxLength: 30, placeholder: '이름 (예: 전압)' });
            const unit = el('input', { type: 'text', className: 'cunit', value: c.unit, maxLength: 15, placeholder: '단위 (예: V)' });
            name.setAttribute('aria-label', (i + 1) + '번째 열 이름');
            unit.setAttribute('aria-label', (i + 1) + '번째 열 단위');
            name.addEventListener('input', () => { c.name = name.value; renderEdSelectors(); });
            unit.addEventListener('input', () => { c.unit = unit.value; renderEdSelectors(); });
            const del = el('button', { textContent: '✕', title: '이 열 지우기' });
            del.addEventListener('click', () => {
                const x = +$('edX').value, y = +$('edY').value;
                ed.columns.splice(i, 1);
                renderEdColumns();
                // 지운 열 뒤의 축 선택은 한 칸 당긴다
                renderEdSelectors(x > i ? x - 1 : x, y > i ? y - 1 : y);
            });
            box.appendChild(el('div', { className: 'col-row' }, [name, unit, del]));
        });
        $('btnAddCol').disabled = ed.columns.length >= M.MAX_COLS;
    }
    function renderEdSelectors(x, y) {
        const keepX = x !== undefined ? x : +$('edX').value || 0;
        const keepY = y !== undefined ? y : ($('edY').value === '' ? 1 : +$('edY').value);
        ['edX', 'edY'].forEach(id => {
            const sel = $(id);
            sel.textContent = '';
            ed.columns.forEach((c, i) => sel.appendChild(el('option', { value: String(i), textContent: M.columnLabel({ name: c.name.trim() || (i + 1) + '번째 열', unit: c.unit.trim() }) })));
        });
        const clamp = v => Math.max(0, Math.min(ed.columns.length - 1, v));
        if (ed.columns.length) { $('edX').value = String(clamp(keepX)); $('edY').value = String(clamp(keepY)); }
    }
    function renderEdQuestions() {
        const box = $('edQuestions');
        box.textContent = '';
        ed.questions.forEach((q, i) => {
            const input = el('input', { type: 'text', value: q, maxLength: 300, placeholder: '예: 그래프가 직선이 되는 까닭은?' });
            input.setAttribute('aria-label', '질문 ' + (i + 1));
            input.addEventListener('input', () => { ed.questions[i] = input.value; });
            const del = el('button', { textContent: '✕', title: '이 질문 지우기' });
            del.addEventListener('click', () => { ed.questions.splice(i, 1); renderEdQuestions(); });
            box.appendChild(el('div', { className: 'q-row' }, [input, del]));
        });
        $('btnAddQ').disabled = ed.questions.length >= M.MAX_QUESTIONS;
    }
    function fillEditor(def) {
        $('edTitle').value = def.title;
        $('edDesc').value = def.description;
        document.querySelectorAll('input[name=edLayout]').forEach(r => { r.checked = r.value === def.layout; });
        $('edTheory').value = def.stepTexts.theory;
        $('edMaterials').value = def.stepTexts.materials;
        $('edProcedure').value = def.stepTexts.procedure;
        renderEdLayout();
        ed.columns = def.columns.map(c => ({ name: c.name, unit: c.unit }));
        ed.questions = def.questions.slice();
        renderEdColumns();
        renderEdSelectors(def.xCol, def.yCol);
        renderEdQuestions();
        $('edFit').value = def.fit;
        $('edPublished').checked = def.published;
        $('edSensorMode').value = def.sensor.mode;
        ed.sensorFields = def.sensor.fields.slice();
        renderEdSensor();
    }
    function collectEditor() {
        return {
            title: $('edTitle').value, description: $('edDesc').value,
            columns: ed.columns, questions: ed.questions,
            xCol: +$('edX').value || 0, yCol: +$('edY').value || 0,
            fit: $('edFit').value, published: $('edPublished').checked,
            sensor: { mode: $('edSensorMode').value, fields: ed.sensorFields },
            layout: edLayout(),
            stepTexts: { theory: $('edTheory').value, materials: $('edMaterials').value, procedure: $('edProcedure').value }
        };
    }
    function edLayout() {
        const r = document.querySelector('input[name=edLayout]:checked');
        return r ? r.value : 'single';
    }
    function renderEdLayout() {
        const steps = edLayout() !== 'single';
        $('edStepTexts').hidden = !steps;
        $('edDescLabel').textContent = steps
            ? '실험 안내 = 1. 목적 (실험 목표와 하는 일, 줄바꿈 그대로 보임)'
            : '실험 안내 (목표·준비물·과정 등, 줄바꿈 그대로 보임)';
    }
    let editorBound = false;
    function bindEditor() {
        if (editorBound) return;
        editorBound = true;
        document.querySelectorAll('input[name=edLayout]').forEach(r => r.addEventListener('change', renderEdLayout));
        const modeSel = $('edSensorMode');
        modeSel.appendChild(el('option', { value: 'none', textContent: '사용 안 함' }));
        Object.keys(M.SENSORS).forEach(k => modeSel.appendChild(el('option', { value: k, textContent: M.SENSORS[k].label })));
        modeSel.addEventListener('change', () => {
            ed.sensorFields = [];   // 기능을 바꾸면 값 선택은 처음부터
            renderEdSensor();
        });
        $('btnAddCol').addEventListener('click', () => {
            if (ed.columns.length >= M.MAX_COLS) return;
            ed.columns.push({ name: '', unit: '' });
            renderEdColumns(); renderEdSelectors();
            const inputs = $('edColumns').querySelectorAll('input.cname');
            inputs[inputs.length - 1].focus();
        });
        $('btnAddQ').addEventListener('click', () => {
            if (ed.questions.length >= M.MAX_QUESTIONS) return;
            ed.questions.push('');
            renderEdQuestions();
            const inputs = $('edQuestions').querySelectorAll('input');
            inputs[inputs.length - 1].focus();
        });
        $('btnSave').addEventListener('click', saveDefinition);
        $('btnDelete').addEventListener('click', deleteDefinition);
        $('btnExportDef').addEventListener('click', () => {
            const def = M.normalizeDefinition(collectEditor());
            download('실험설정_' + safeFileName(def.title) + '.json', JSON.stringify(def, null, 2), 'application/json');
        });
        $('btnImportDef').addEventListener('click', () => $('fileDef').click());
        $('fileDef').addEventListener('change', async e => {
            const file = e.target.files[0];
            e.target.value = '';
            if (!file) return;
            try {
                const obj = JSON.parse(await file.text());
                if (!obj || !Array.isArray(obj.columns)) throw new Error('실험 설정 파일이 아님.');
                fillEditor(M.normalizeDefinition(obj));
                setEdStatus('설정 파일을 불러옴. 확인한 뒤 "저장"을 눌러야 반영됨.', 'ok');
            } catch (err) {
                setEdStatus('설정 파일을 읽지 못함: ' + err.message, 'error');
            }
        });
    }
    function setEdStatus(text, kind, links) {
        const s = $('edStatus');
        s.className = kind || '';
        s.textContent = text;
        (links || []).forEach(l => { s.appendChild(document.createTextNode(' ')); s.appendChild(el('a', { href: l.href, textContent: l.text })); });
    }

    async function loadEdit() {
        if (!user) { showMessage('실험을 만들거나 고치려면 선생님 계정으로 로그인하기. 위의 "구글 로그인"을 누르기.'); return; }
        if (!isTeacher) { showMessage('선생님 계정만 실험을 만들거나 고칠 수 있음.', 'error'); return; }
        bindEditor();
        if (editId === 'new') {
            fillEditor(M.normalizeDefinition({
                columns: [{ name: '', unit: '' }, { name: '', unit: '' }], xCol: 0, yCol: 1, fit: 'none', published: false
            }));
        } else {
            try {
                const doc = await db.collection('customExperiments').doc(editId).get();
                if (!doc.exists) { showMessage('고칠 실험을 찾을 수 없음. 이미 삭제되었을 수 있음.', 'error'); return; }
                ed.existing = doc.data();
                fillEditor(M.normalizeDefinition(ed.existing));
                $('editTitle').textContent = '실험 고치기';
                $('btnDelete').hidden = false;
            } catch (e) {
                showMessage('실험을 불러오지 못함: ' + errorText(e), 'error');
                return;
            }
        }
        document.title = '실험 만들기 | 센서 기반 실험실';
        showMessage('');
        $('editSection').hidden = false;
        loaded = true;
    }

    async function saveDefinition() {
        const check = M.validateDefinition(collectEditor());
        const errBox = $('edErrors');
        errBox.hidden = check.ok;
        errBox.textContent = check.errors.join(' ');
        if (!check.ok) return;
        const btn = $('btnSave');
        try {
            btn.disabled = true; btn.textContent = '저장 중...';
            const isNew = editId === 'new';
            const ref = isNew ? db.collection('customExperiments').doc() : db.collection('customExperiments').doc(editId);
            const prev = ed.existing || {};
            const data = Object.assign({}, check.definition, {
                order: typeof prev.order === 'number' ? prev.order : Date.now(),
                createdBy: prev.createdBy || user.uid,
                createdByEmail: prev.createdByEmail || user.email || '',
                updatedAt: firebase.firestore.FieldValue.serverTimestamp()
            });
            await ref.set(data);
            ed.existing = data;
            if (isNew) {
                editId = ref.id;
                history.replaceState(null, '', 'custom-lab.html?edit=' + encodeURIComponent(editId));
                $('editTitle').textContent = '실험 고치기';
                $('btnDelete').hidden = false;
            }
            setEdStatus(
                '✅ 저장함. ' + (check.definition.published ? '메인 페이지 실험 목록에 보임.' : '아직 학생에게는 보이지 않음 (공개 꺼짐).'),
                'ok',
                [{ href: 'custom-lab.html?id=' + encodeURIComponent(editId), text: '학생 화면 보기' }, { href: '../index.html', text: '메인 페이지로' }]
            );
        } catch (e) {
            setEdStatus('❌ 저장 실패: ' + errorText(e), 'error');
        } finally {
            btn.disabled = false; btn.textContent = '💾 저장';
        }
    }
    async function deleteDefinition() {
        if (editId === 'new') return;
        if (!await LabKit.confirm('이 실험을 삭제할까?', { text: '메인 페이지 목록에서 사라지고 되돌릴 수 없음. (학생이 이미 제출한 기록은 남음)\n지우기 전에 "설정 파일로 저장"을 해 두면 나중에 다시 만들 수 있음.', ok: '삭제', danger: true })) return;
        try {
            await db.collection('customExperiments').doc(editId).delete();
            location.href = '../index.html';
        } catch (e) {
            setEdStatus('❌ 삭제 실패: ' + errorText(e), 'error');
        }
    }

    bindView();
    bindSensor();
    start();
})();
