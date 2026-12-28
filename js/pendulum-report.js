/* 스마트폰 진자 — 노트북 분석 화면 (projects/pendulum-report.html, 7단계 탭)
   뼈대(머리 한 줄 · 단계 탭 · 이전/다음 단추 · 두 칸)는 실험 틀(js/kit/frame.js)이 그리고, 수업 연결 · 보고서도 틀이 붙인다 (2026-12-21).
   조 코드 만들기 → QR(측정 화면 주소 ?group=조코드) → 사이트 저장소(Firestore, js/lab-store.js)에서 새 측정을 실시간으로 받기
   → 표(L, T, 표준편차, T²) → T²–L 최소제곱 직선 → g = 4π²/기울기, d = 절편/기울기, 오차율.
   서버가 없어도 CSV 불러오기·직접 넣기로 같은 계산을 한다. 계산은 모두 js/pendulum-math.js (AI 안 씀). */
(function () {
    'use strict';
    var PM = window.PendulumMath, PC = window.PendulumCloud, CONFIG = window.PENDULUM_CONFIG || {};
    // 저장 공간: 링크의 ?s=수업 공간 > 조 코드 공간 (js/pendulum-cloud.js resolveServer)
    var SERVER = PC.resolveServer(location.search);
    var $ = function (id) { return document.getElementById(id); };
    var GROUP_KEY = 'pendulum-report:group', GREF_KEY = 'pendulum-report:gref', PAIR_KEY = 'pendulum-report:pair';
    // 🧍 수업 없이 연 화면(주소에 ?c= 없음, 2026-11-20 선생님 결정 "교사가 만든 큐알이나 사이트로 접속하지 않은 경우에는 조별 활동 필요없음"):
    //  조 코드를 만들거나 넣지 않고, 이 노트북과 폰만 쓰는 짝 공간(p…24자)으로 QR 만 보인다 (다른 이원화 실험의 share.phoneCard 와 같은 모양)
    var SOLO = !(window.ClassCloud && ClassCloud.readClassParam(location.search));
    try { document.documentElement.classList.toggle('cs-solo', SOLO); } catch (e) { /* 무시 */ }

    var lab = null;   // 실험 틀 (init 에서 LabKit.frame 이 돌려줌)
    var state = {
        group: null, items: [], excluded: [], fresh: {},
        pollTimer: null, polling: false, fails: 0, lastOk: null, lastNew: null
    };

    function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
    function fmt(v, d) { return Number.isFinite(v) ? v.toFixed(d) : '--'; }
    function load(key, def) { try { var v = localStorage.getItem(key); return v == null ? def : JSON.parse(v); } catch (e) { return def; } }
    function save(key, v) { try { localStorage.setItem(key, JSON.stringify(v)); } catch (e) { /* 사생활 보호 모드 */ } }
    function groupKey() { return 'pendulum-report:data:' + state.group; }
    function persist() { if (state.group) save(groupKey(), { items: state.items, excluded: state.excluded }); }
    function timeText(d) { d = d || new Date(); return d.toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit', second: '2-digit' }); }

    // ---------- 조 코드 ----------
    function setGroup(code) {
        stopPolling();
        state.group = code; state.fails = 0; state.lastOk = null; state.lastNew = null; state.fresh = {};
        var saved = load(groupKey(), {});
        state.items = Array.isArray(saved.items) ? saved.items : [];
        state.excluded = Array.isArray(saved.excluded) ? saved.excluded : [];
        save(GROUP_KEY, code);
        $('groupCard').hidden = true;
        $('qrCard').hidden = false; renum();
        if (SOLO) { $('btnLeave').hidden = true; $('codeShow').hidden = true; $('codeLabel').hidden = true; }
        drawQr();
        render();
        startPolling();
    }
    // 카드 번호: ① 조 코드 카드가 안 보이면(수업 · 조가 정해진 뒤) 그 다음 것부터 ① 로 (화면에 ② 부터 시작하지 않게)
    function renum() {
        var off = $('groupCard').hidden ? 2 : 1;
        document.querySelectorAll('[data-pd-no]').forEach(function (e) { e.textContent = '①②③'[Number(e.dataset.pdNo) - off] + (e.dataset.pdNo === '2' ? ' ' : ''); });
    }
    async function leaveGroup() {
        var yes = await LabKit.confirm('조 코드를 바꿀까?', { text: '지금 표는 이 노트북에 남아 있어서, 같은 조 코드로 다시 연결하면 돌아옴.', ok: '바꾸기' });
        if (!yes) return;
        stopPolling();
        state.group = null; state.items = []; state.excluded = [];
        save(GROUP_KEY, null);
        $('qrCard').hidden = true; $('groupCard').hidden = false; $('groupMsg').textContent = ''; renum();
        render();
    }
    // 폰 주소에는 쓰는 시트의 ID 도 넣어, 폰이 같은 선생님 시트로 보내게 한다
    function measureUrl() {
        return new URL('pendulum-measure.html?group=' + encodeURIComponent(state.group) +
            (SERVER.id ? '&s=' + encodeURIComponent(SERVER.id) : ''), location.href).href;
    }
    function showServer() {
        var el = $('serverInfo');
        if (!el) return;
        el.hidden = false;
        el.innerHTML = '📒 저장할 곳: ' + (SERVER.from === 'link' ? '이 수업 공간' : SERVER.from === 'pair' ? '이 노트북·폰 짝 공간 (QR 을 찍은 폰만)' : '조 코드 공간 (같은 조 코드를 넣은 노트북·폰끼리)') + ' · 학기 끝(6개월 뒤)에 저절로 지워짐' +
            (SERVER.from === 'legacy' ? '<br>⚠ 예전 선생님 시트(Apps Script) 링크임. 이제 사이트 저장소를 쓰기. 선생님께 새 링크를 받기.' : '');
    }
    function qrSvg(text) {
        if (typeof window.qrcode !== 'function') return null;
        var qr = window.qrcode(0, 'M');
        qr.addData(text); qr.make();
        return qr.createSvgTag({ cellSize: 8, margin: 4, scalable: true });
    }
    function drawQr() {
        var url = measureUrl(), svg = qrSvg(url);
        $('codeShow').textContent = state.group;
        $('qrUrl').href = url; $('qrUrl').textContent = url;
        $('qr').innerHTML = svg || '<p class="note">QR 을 만드는 도구를 불러오지 못함(인터넷 확인). 아래 주소를 폰에 직접 입력해도 됨.</p>';
    }

    // ---------- 서버에서 가져오기 ----------
    function setConn(text, cls) {
        var el = $('conn');
        el.className = 'pd-conn' + (cls ? ' ' + cls : '');
        el.innerHTML = text;
    }
    function startPolling() {
        setConn('⏳ 저장소에 연결하는 중…');
        poll();
    }
    function stopPolling() { clearTimeout(state.pollTimer); state.pollTimer = null; }
    function schedule() {
        stopPolling();
        var sec = Math.max(2, Number(CONFIG.pollSeconds) || 5);
        if (state.fails >= 3) sec = Math.max(sec, 15);   // 계속 실패하면 천천히
        state.pollTimer = setTimeout(poll, sec * 1000);
    }
    async function poll() {
        if (!state.group || state.polling) return;
        if (document.hidden) { schedule(); return; }
        state.polling = true;
        var group = state.group;
        var res = await PC.list(SERVER.url, group);
        state.polling = false;
        if (group !== state.group) return;   // 기다리는 동안 조 코드를 바꿈
        if (res.ok) {
            state.fails = 0; state.lastOk = new Date();
            liveWatch(group);
            var m = PC.mergeItems(state.items, (res.items || []).map(PC.itemFromServer));
            state.items = m.items;
            if (m.added.length) {
                m.added.forEach(function (id) { state.fresh[id] = Date.now(); });
                var last = state.items.filter(function (it) { return it.id === m.added[m.added.length - 1]; })[0];
                state.lastNew = { text: '🆕 새 측정 들어옴: L = ' + fmt(last.L, 2) + ' m, T = ' + fmt(last.T, 3) + ' s' + (m.added.length > 1 ? ' 외 ' + (m.added.length - 1) + '개' : ''), at: Date.now() };
                persist(); render();
            }
            if (state.lastNew && Date.now() - state.lastNew.at < 15000) setConn(state.lastNew.text + ' <span class="note">(' + timeText() + ')</span>', 'new');
            else setConn('🟢 연결됨 · 폰에서 보낸 측정을 기다리는 중 <span class="note">(마지막 확인 ' + timeText(state.lastOk) + ', 새 측정은 바로 들어옴)</span>', 'ok');
        } else {
            state.fails++;
            setConn('🔴 저장소에 연결 안 됨 (' + state.fails + '번째): ' + esc(res.error) + '<br><span class="note">저절로 다시 시도함. 급하면 폰에서 CSV 저장 → 아래에서 불러오기.</span>', 'err');
        }
        schedule();
    }
    document.addEventListener('visibilitychange', function () { if (!document.hidden && state.group) { stopPolling(); poll(); } });
    // 실시간: 폰이 보내면 바로 가져오기 (Firestore 일 때, 몇 초마다 확인은 받아 둔 것을 읽어 비용 없음)
    var live = { key: '', off: null };
    function liveWatch(group) {
        if (live.key === group) return;
        if (live.off) { try { live.off(); } catch (e) { /* 무시 */ } live.off = null; }
        live.key = group;
        PC.labStore().then(function (L) { return L.watch(SERVER.url, 'pendulum', group, function () { if (group === state.group && !state.polling) { stopPolling(); poll(); } }); })
            .then(function (off) { if (live.key === group) live.off = off; else if (off) off(); }, function () { /* 몇 초마다 확인으로 */ });
    }

    // ---------- 표 ----------
    function included() {
        return state.items.filter(function (it) { return state.excluded.indexOf(it.id) < 0 && it.L > 0 && it.T > 0; });
    }
    function sourceLabel(it) {
        if (it.from === 'csv') return '📄 CSV';
        if (it.from === 'manual') return '✏️ 직접';
        return it.source === 'simulation' ? '🧪 시뮬레이션' : '📱 폰';
    }
    function render() {
        var tb = $('mTable').tBodies[0], now = Date.now();
        if (!state.items.length) {
            tb.innerHTML = '<tr><td colspan="10" class="note" style="text-align:center">아직 측정이 없음. 폰에서 보내거나 CSV 를 불러오기.</td></tr>';
        } else {
            var shaky = PM.shakyRows(included());
            tb.innerHTML = state.items.map(function (it, i) {
                var off = state.excluded.indexOf(it.id) >= 0, fresh = state.fresh[it.id] && now - state.fresh[it.id] < 15000, shk = shaky.indexOf(it.id) >= 0;
                return '<tr class="' + (off ? 'off' : '') + (fresh ? ' fresh' : '') + (shk ? ' warn' : '') + '" data-id="' + esc(it.id) + '">' +
                    '<td><input type="checkbox" data-act="use" aria-label="' + (i + 1) + '번 계산에 쓰기"' + (off ? '' : ' checked') + '></td>' +
                    '<td>' + (i + 1) + '</td><td>' + fmt(it.L, 3) + '</td><td>' + (it.amplitude == null || it.amplitude === '' ? '-' : esc(it.amplitude)) + '</td><td>' + fmt(it.T, 4) + '</td>' +
                    '<td>' + (it.Tstd == null ? '-' : (shk ? '<span class="pd-warn" title="다른 측정보다 오차(표준편차)가 큼">⚠ ' + fmt(it.Tstd, 4) + '</span>' : fmt(it.Tstd, 4))) + '</td><td>' + fmt(it.T * it.T, 4) + '</td>' +
                    '<td>' + (it.n == null ? '-' : it.n) + '</td><td title="' + esc(it.note || '') + '">' + sourceLabel(it) + '</td>' +
                    '<td>' + (it.from === 'server' ? (it.hasRaw ? '<button type="button" class="secondary" data-act="raw" title="원본 데이터를 CSV 로 저장">원본</button>' : '') : '<button type="button" class="secondary" data-act="del" title="이 줄 지우기">지우기</button>') + '</td></tr>';
            }).join('');
        }
        renderFit();
    }
    $('mTable').addEventListener('change', function (e) {
        var tr = e.target.closest('tr[data-id]');
        if (!tr || e.target.dataset.act !== 'use') return;
        var id = tr.dataset.id, k = state.excluded.indexOf(id);
        if (e.target.checked && k >= 0) state.excluded.splice(k, 1);
        if (!e.target.checked && k < 0) state.excluded.push(id);
        persist(); render();
    });
    $('mTable').addEventListener('click', function (e) {
        var b = e.target.closest('button[data-act]'), tr = e.target.closest('tr[data-id]');
        if (!b || !tr) return;
        var id = tr.dataset.id;
        if (b.dataset.act === 'del') {
            state.items = state.items.filter(function (it) { return it.id !== id; });
            persist(); render();
        } else if (b.dataset.act === 'raw') downloadRaw(id, b);
    });

    async function downloadRaw(id, btn) {
        var it = state.items.filter(function (x) { return x.id === id; })[0];
        btn.disabled = true; btn.textContent = '…';
        var res = await PC.raw(SERVER.url, state.group, id);
        btn.disabled = false; btn.textContent = '원본';
        if (!res.ok) { $('importMsg').textContent = '원본을 가져오지 못함: ' + res.error; return; }
        var samples = PC.unpackSamples(res.raw);
        var meta = { group: state.group, L: it.L, amplitude: it.amplitude, note: it.note, source: it.source, measuredAt: it.at,
            sensorAxis: it.axis, kind: it.kind, nPeriods: it.n, T_mean: it.T, T_std: it.Tstd };
        var r = PM.analyze(samples, { kind: it.kind || 'gyro', nPeriods: it.n || 10 });
        downloadText('pendulum_' + state.group + '_L' + fmt(it.L, 2) + '.csv', PM.toCsv(meta, r, samples));
    }
    function downloadText(name, text) {
        var url = URL.createObjectURL(new Blob(['﻿' + text], { type: 'text/csv;charset=utf-8' }));
        var a = document.createElement('a');
        a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
        setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    }

    // ---------- CSV 불러오기·직접 넣기 ----------
    function hash(s) { var h = 5381; for (var i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0; return h.toString(36); }
    function ensureGroupForLocal() {
        if (state.group) return true;
        $('importMsg').textContent = '먼저 ① 조 코드를 만들거나 연결하기 (표가 조별로 저장됨).';
        return false;
    }
    async function importFiles(files) {
        if (!ensureGroupForLocal()) return;
        var msgs = [];
        for (var i = 0; i < files.length; i++) {
            var f = files[i];
            try {
                var text = await f.text();
                var d = PM.parseCsv(text), m = d.meta;
                var T = Number(m.T_mean), Tstd = m.T_std === '' ? null : Number(m.T_std), n = Number(m.nPeriods) || null;
                if (!(T > 0) && d.samples.length) {
                    var r = PM.analyze(d.samples, { kind: m.kind || 'gyro', nPeriods: 10 });
                    if (!r.error) { T = r.T; Tstd = r.Tstd; n = r.n; }
                }
                var L = Number(m.L);
                if (!(L > 0)) {
                    var ask = await LabKit.ask('줄 길이 L (m)', { text: f.name + ' 에 줄 길이 L 이 없음. 잴 때의 줄 길이를 m 로 적기.', placeholder: '예: 0.7', inputMode: 'decimal',
                        check: function (v) { return Number(v) > 0 ? '' : '0 보다 큰 수로 적기 (예: 0.7)'; } });
                    L = Number(ask);
                }
                if (!(T > 0) || !(L > 0)) { msgs.push('❌ ' + f.name + ': 진자 측정 CSV 가 아니거나 L·T 가 없음.'); continue; }
                var id = 'csv-' + hash(f.name + '|' + T + '|' + L);
                var merged = PC.mergeItems(state.items, [{ id: id, from: 'csv', L: L, T: T, Tstd: Number.isFinite(Tstd) ? Tstd : null, n: n,
                    amplitude: Number(m.amplitude) || null, note: m.note || f.name, kind: m.kind, source: m.source }]);
                state.items = merged.items;
                msgs.push('✅ ' + f.name + ': L = ' + fmt(L, 2) + ' m, T = ' + fmt(T, 3) + ' s');
            } catch (e) {
                msgs.push('❌ ' + f.name + ': 읽지 못함 (' + (e && e.message || e) + ')');
            }
        }
        $('importMsg').innerHTML = msgs.map(esc).join('<br>');
        persist(); render();
    }
    function addManual() {
        if (!ensureGroupForLocal()) return;
        var L = Number($('mL').value), T = Number($('mT').value), s = $('mS').value === '' ? null : Number($('mS').value);
        if (!(L > 0) || !(T > 0)) { $('importMsg').textContent = 'L 과 T 를 0 보다 큰 수로 넣기.'; return; }
        state.items.push({ id: 'man-' + Date.now().toString(36), from: 'manual', L: L, T: T, Tstd: s, n: null });
        $('mL').value = ''; $('mT').value = ''; $('mS').value = '';
        $('importMsg').textContent = '✅ 넣음: L = ' + fmt(L, 2) + ' m, T = ' + fmt(T, 3) + ' s';
        persist(); render();
    }
    function tableCsv() {
        var rows = ['# 스마트폰 진자 측정값 표 (조 코드 ' + (state.group || '') + ')', 'use,L (m),T_mean (s),T_std (s),T^2 (s^2),nPeriods,source,note'];
        state.items.forEach(function (it) {
            var note = String(it.note || '').replace(/"/g, '""');
            rows.push([state.excluded.indexOf(it.id) < 0 ? 1 : 0, it.L, fmt(it.T, 5), it.Tstd == null ? '' : fmt(it.Tstd, 5), fmt(it.T * it.T, 5),
                it.n == null ? '' : it.n, sourceLabel(it).replace(/^\S+\s/, ''), '"' + note + '"'].join(','));
        });
        var f = PM.fitT2L(included(), gRef());
        if (f) rows.push('', 'slope,' + f.slope, 'intercept,' + f.intercept, 'g,' + f.g, 'd,' + f.d, 'g_error_percent,' + f.gError);
        downloadText('pendulum_table_' + (state.group || '') + '.csv', rows.join('\r\n') + '\r\n');
    }

    // ---------- T²–L 직선 ----------
    function gRef() { var g = Number($('gRef').value); return g > 0 ? g : PM.G_REF; }
    function renderFit() {
        var pts = included(), box = $('fitBox'), kinds = PM.lengthKinds(pts);
        var fit = kinds >= 2 ? PM.fitT2L(pts, gRef()) : null;
        var shaky = PM.shakyRows(pts), far = PM.farPoint(pts.filter(function (p) { return shaky.indexOf(p.id) < 0; }), fit);   // 흔들린 줄은 따로 ⚠ — 가장 먼 점 찾기에서 뺌
        drawChart(pts, fit, far);
        var cnt = '측정 ' + pts.length + '개 (서로 다른 길이 ' + kinds + '가지)';
        var warnShaky = shaky.length ? '<p class="pd-warn">⚠ T 표준편차가 유난히 큰 측정이 있음(표의 ⚠). 폰이 돌았거나 손이 닿았나? \'쓰기\' 체크를 끄고 같은 길이로 다시 재 보기.</p>' : '';
        if (!fit) {
            var cmp = PM.compareSameL(pts);
            $('fitSteps').innerHTML = '';
            if (cmp && cmp.rows.length >= 2) {
                var nm = cmp.by === 'amp' ? '진폭 (°)' : '메모';
                box.innerHTML = '<p><b>줄 길이가 ' + fmt(cmp.L, 2) + ' m 하나뿐이라 T²–L 직선은 그리지 않음.</b> 대신 바꾼 값마다 주기를 견주기.</p>' +
                    '<table class="pd-table pd-cmp"><thead><tr><th>' + nm + '</th><th>측정 수</th><th>T 평균 (s)</th><th>오차 범위 (s)</th></tr></thead><tbody>' +
                    cmp.rows.map(function (r) { return '<tr><td>' + esc(r.value) + '</td><td>' + r.n + '</td><td>' + fmt(r.T, 4) + '</td><td>' + fmt(Math.max(r.range, r.sd || 0), 4) + '</td></tr>'; }).join('') + '</tbody></table>' +
                    '<p>가장 큰 T 차이 <b>' + fmt(cmp.diff, 4) + ' s</b> · 오차 범위 ' + fmt(cmp.shake, 4) + ' s → ' +
                    (cmp.differ ? '<b>✅ 차이가 오차보다 큼</b> — ' + esc(cmp.first.value) + ' → ' + esc(cmp.last.value) + ' 에서 주기가 ' + (cmp.last.T > cmp.first.T ? '길어짐' : '짧아짐') + '.' : '<b>🤔 차이가 오차 범위 안임</b> — 주기가 거의 같다고 볼 수 있음.') + '</p>' + warnShaky +
                    '<p class="note">g 를 구하려면 같은 진폭으로 줄 길이를 바꿔 재기.</p>';
                $('fitBrief').textContent = cnt + ' — 길이 하나로 ' + (cmp.by === 'amp' ? '진폭' : '조건') + '만 바꿈. 6. 결과에서 주기를 견주기.';
                return;
            }
            box.innerHTML = '서로 다른 길이 L 이 2가지 이상 모이면 계산함 (지금 ' + esc(cnt) + '). 4가지 이상이면 더 믿을 만함.' + warnShaky;
            $('fitBrief').textContent = pts.length ? cnt + '. 길이를 바꿔 더 재 보기.' : '';
            return;
        }
        var k = 4 * Math.PI * Math.PI;
        box.innerHTML = '<div><span class="big">g = ' + fmt(fit.g, 3) + (pts.length > 2 ? ' ± ' + fmt(fit.sg, 3) : '') + ' m/s²</span></div>' +
            '<ul><li>기준값 ' + fmt(gRef(), 3) + ' m/s² 와의 차이(오차율): <b>' + (fit.gError >= 0 ? '+' : '') + fmt(fit.gError, 2) + ' %</b></li>' +
            '<li>기울기 = ' + fmt(fit.slope, 4) + ' s²/m, 절편 = ' + fmt(fit.intercept, 4) + ' s², 결정계수 R² = ' + fmt(fit.r2, 4) + '</li>' +
            '<li>절편으로 구한 d = ' + fmt(fit.d * 100, 1) + ' cm (줄 끝에서 폰 무게중심까지 더해진 길이)' +
            (fit.d < 0 ? ' — 음수임. L 을 무게중심보다 길게 쟀거나, 측정값이 흩어졌을 수 있음.' : '') + '</li>' +
            '<li>사용한 측정: ' + cnt + (kinds < 4 ? ' — 서로 다른 길이 4가지 이상이면 더 믿을 만함' : '') + '</li></ul>' +
            (far ? '<p class="pd-warn">⚠ L = ' + fmt(far.L, 3) + ' m 점이 직선에서 가장 멀리 있음(빨간 점, 직선보다 ' + (far.above ? '위' : '아래') + '). 이 길이에서 L 을 같은 곳부터 쟀나? 진폭은 작았나?</p>' : '') + warnShaky;
        $('fitBrief').textContent = cnt + ' → g ≈ ' + fmt(fit.g, 2) + ' m/s²' + (far || shaky.length ? ' · ⚠ 튀는 측정이 있음' : '') + ' (자세히: 6. 결과)';
        $('fitSteps').innerHTML = '<ol>' +
            '<li>각 측정의 T 를 제곱해 T² 을 구하기 (표의 T² 칸).</li>' +
            '<li>점 (L, T²) ' + pts.length + '개에 최소제곱법으로 직선 T² = a·L + b 를 맞추기: a = ' + fmt(fit.slope, 5) + ', b = ' + fmt(fit.intercept, 5) + '</li>' +
            '<li>g = 4π² ÷ a = ' + fmt(k, 4) + ' ÷ ' + fmt(fit.slope, 5) + ' = <b>' + fmt(fit.g, 3) + ' m/s²</b>' + (pts.length > 2 ? ' (기울기의 표준오차 ' + fmt(fit.sSlope, 5) + ' → g 의 불확도 ± ' + fmt(fit.sg, 3) + ')' : '') + '</li>' +
            '<li>d = b ÷ a = ' + fmt(fit.intercept, 5) + ' ÷ ' + fmt(fit.slope, 5) + ' = ' + fmt(fit.d, 4) + ' m</li>' +
            '<li>오차율 = (g − 기준값) ÷ 기준값 × 100 = (' + fmt(fit.g, 3) + ' − ' + fmt(gRef(), 3) + ') ÷ ' + fmt(gRef(), 3) + ' × 100 = ' + fmt(fit.gError, 2) + ' %</li></ol>';
    }
    function drawChart(pts, fit, far) {
        // 공통 그래프(js/lab-chart.js). 많이 벗어난 점은 빨강
        var ds = [{
            label: '측정 (L, T²)', line: false, dots: 6, color: '#1565c0',
            pts: pts.map(function (p) { return { x: p.L, y: p.T * p.T, T: p.T, color: far && p.id === far.id ? '#c62828' : undefined }; })
        }];
        if (fit) {
            var xs = pts.map(function (p) { return p.L; });
            var x0 = Math.min(0, -fit.d, Math.min.apply(null, xs)), x1 = Math.max.apply(null, xs) * 1.05;
            ds.push({ label: '최소제곱 직선', color: '#0e7490', width: 2, tip: false,
                pts: [{ x: x0, y: fit.slope * x0 + fit.intercept }, { x: x1, y: fit.slope * x1 + fit.intercept }] });
        }
        var graph = lab && lab.block('graph');   // 틀이 서기 전(단계 탭이 처음 화면을 고르는 때)에는 건너뜀 — 틀이 선 뒤 render() 가 다시 그림
        if (!graph || !graph.part) return;
        graph.part.draw({
            x: { label: '줄 길이 L (m)' }, y: { label: 'T² (s²)', zero: true },
            series: ds, legend: true, title: 'T²–L 그래프', file: '진자-T2-L',
            tip: function (p) { return 'L = ' + fmt(p.x, 3) + ' m, T² = ' + fmt(p.y, 4) + ' s² (T = ' + fmt(p.T, 4) + ' s)'; }
        });
    }

    // ---------- 시작 ----------
    // ---------- 폰 측정 · 노트북 분석 이원화 (docs/ui-rules.md) ----------
    /* 폰: 머리 한 줄과 '📱 측정 화면으로' 안내만 (css/pendulum.css: html.device-phone main.pd-steps-page[data-lab] 의 머리 · 띠 자리만 보임),
       '그래도 여기서 보기'를 누르면 이 탭(세션) 동안 전부 보임. 노트북·태블릿은 그대로 */
    var FORCE_KEY = 'pendulum-report:force';
    function setupDevice() {
        if (window.LabUI && LabUI.deviceSwitch) LabUI.deviceSwitch('#pdDevice');
        $('toMeasure').href = PC.otherPage('pendulum-measure.html', location.search);
        var main = document.querySelector('main.pd-steps-page');
        var forced = false;
        try { forced = sessionStorage.getItem(FORCE_KEY) === '1'; } catch (e) { /* 저장 불가 */ }
        if (forced) main.classList.add('pd-force');
        $('btnForce').addEventListener('click', function () {
            main.classList.add('pd-force');
            try { sessionStorage.setItem(FORCE_KEY, '1'); } catch (e) { /* 저장 불가 */ }
            window.dispatchEvent(new Event('resize'));   // 숨어 있던 그래프 크기 다시 잡기
        });
    }

    // 수업 없이: 이 노트북의 짝 공간·조 코드(화면에는 안 보임)를 한 번 만들어 기억 → QR 바로
    function soloPair() {
        var pair = load(PAIR_KEY, null);
        if (!pair || !PC.isGroupCode(pair.group) || !/^p[a-z0-9]{23}$/.test(String(pair.space || ''))) {
            // 짝 공간 번호는 공통 도우미(crypto 난수)로 — 이 번호가 자료를 지키는 열쇠
            var sp = window.ClassShare && ClassShare.newPairSpace ? ClassShare.newPairSpace() : (window.LabStore && LabStore.newSpace ? LabStore.newSpace('p') : '');
            if (!/^p[a-z0-9]{23}$/.test(sp)) { sp = 'p'; for (var i = 0; i < 23; i++) sp += 'abcdefghijkmnpqrstuvwxyz23456789'[Math.floor(Math.random() * 32)]; }
            pair = { group: PC.makeGroupCode(99, 1 + Math.floor(Math.random() * 99)), space: sp };
            // 예전에 수업 없이 조 코드로 쓰던 표가 있으면 새 짝으로 옮겨 그대로 보이게 (예전 자료는 지우지 않음)
            var old = load(GROUP_KEY, null), oldData = old ? load('pendulum-report:data:' + old, null) : null;
            if (oldData && Array.isArray(oldData.items) && oldData.items.length) save('pendulum-report:data:' + pair.group, oldData);
            save(PAIR_KEY, pair);
        }
        SERVER = { url: 'lab:' + pair.space, id: pair.space, from: 'pair' };
        showServer();
        setGroup(pair.group);
    }

    // 변인 카드(4. 과정)에 보일 것 — 보고서 부품(js/report-ai.js)이 그림
    var VARS = {
        vars: [{ key: 'len', name: '줄 길이 L' }, { key: 'amp', name: '진폭 (처음 각도)' }, { key: 'mass', name: '추(폰) 질량' }, { key: 'hang', name: '매다는 법' }],
        choose: ['len', 'amp', 'mass'], measure: '주기 T', predictQ: '— {var}을(를) 늘리면 주기 T 는?',
        predict: [{ key: 'up', label: '커진다' }, { key: 'down', label: '작아진다' }, { key: 'same', label: '거의 같다' }, { key: 'unknown', label: '잘 모르겠다' }]
    };

    function init() {
        // 실험 틀: 머리 · 단계 탭 · 두 칸을 그리고, 수업 연결(수업으로 열었을 때만) → 단계 탭 → 보고서 순서로 붙임
        //  수업 참여 (?c=수업코드): 조·번호를 고르면 그 조의 조 코드로 연결 (공통 부품 js/class-share.js, 조 공유 칸은 이 화면의 것을 그대로 씀)
        lab = LabKit.frame({
            exp: 'pendulum',
            steps: { key: 'pendulum-report', flows: true, onShow: function (step) {
                state.step = step;
                if (step === 'result') renderFit();
                if (lab && lab.share) lab.share.stepChanged();
            } },
            share: SOLO ? null : {
                getStep: function () { return state.step || ''; },
                getPoints: function () { return state.items.length; },
                getSubmitted: function () { return state.items.length > 0; },
                onGroup: function (g) { if (state.group !== g) setGroup(g); }
            },
            report: { vars: VARS, contextFrom: '#fitBox, #fitSteps' }
        });
        var cv = lab.block('graph').part.canvas;
        cv.id = 'fitChart'; cv.setAttribute('aria-label', 'T²–L 그래프');
        setupDevice();
        showServer();
        $('gRef').value = load(GREF_KEY, '9.80');
        $('gRef').addEventListener('input', function () { save(GREF_KEY, $('gRef').value); renderFit(); });
        $('btnMake').addEventListener('click', function () {
            var code = PC.makeGroupCode($('gBan').value, $('gJo').value);
            if (!code) { $('groupMsg').textContent = '반과 조를 1~99 사이 숫자로 넣기.'; return; }
            setGroup(code);
        });
        $('btnJoin').addEventListener('click', function () {
            var code = PC.normalizeGroup($('gCode').value);
            if (!PC.isGroupCode(code)) { $('groupMsg').textContent = '조 코드는 "반-조-숫자4개" 모양임 (예: 2-3-4821).'; return; }
            setGroup(code);
        });
        $('btnLeave').addEventListener('click', leaveGroup);
        $('btnCopy').addEventListener('click', async function () {
            try { await navigator.clipboard.writeText(measureUrl()); $('btnCopy').textContent = '✅ 복사함'; }
            catch (e) { LabKit.ask('아래 주소를 복사하기', { value: measureUrl(), select: true, ok: '닫기' }); }
            setTimeout(function () { $('btnCopy').textContent = '🔗 주소 복사'; }, 1500);
        });
        $('btnBigQr').addEventListener('click', function () {
            $('bigQrImg').innerHTML = qrSvg(measureUrl()) || '';
            $('bigQrCode').textContent = state.group;
            $('bigQr').hidden = false;
        });
        $('btnBigClose').addEventListener('click', function () { $('bigQr').hidden = true; });
        document.addEventListener('keydown', function (e) { if (e.key === 'Escape') $('bigQr').hidden = true; });
        var drop = $('drop'), input = $('fileInput');
        drop.addEventListener('click', function () { input.click(); });
        drop.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); input.click(); } });
        input.addEventListener('change', function () { importFiles(Array.prototype.slice.call(input.files)); input.value = ''; });
        ['dragenter', 'dragover'].forEach(function (ev) { drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.add('over'); }); });
        ['dragleave', 'drop'].forEach(function (ev) { drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.remove('over'); }); });
        drop.addEventListener('drop', function (e) { importFiles(Array.prototype.slice.call(e.dataTransfer.files)); });
        $('btnManual').addEventListener('click', addManual);
        $('btnTableCsv').addEventListener('click', tableCsv);

        if (SOLO) { soloPair(); return; }
        // 발표용(교사 발표 보기의 옆 학생 화면): 수업의 학생은 조가 이미 정해져 QR 카드부터 보임 → 같은 모양으로 (QR 은 조마다 다르므로 그림만)
        if (window.LabUI && LabUI.present) {
            $('groupCard').hidden = true; $('qrCard').hidden = false; renum();
            $('qr').innerHTML = (window.ClassShare && ClassShare.QR_SHOW) || ''; $('codeShow').textContent = '조마다 다름';
            ['btnCopy', 'btnBigQr', 'btnLeave'].forEach(function (id) { $(id).disabled = true; });
            render(); return;
        }
        var m = /[?&]group=([^&#]*)/.exec(location.search);
        var code = m ? PC.normalizeGroup(decodeURIComponent(m[1])) : load(GROUP_KEY, null);
        if (code && PC.isGroupCode(code)) setGroup(code); else render();
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
