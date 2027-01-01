// LED 플랑크 상수 실험: 색이 다른 LED 의 문턱 전압을 멀티미터로 재고 최소제곱법으로 h 를 구한다.
(function () {
    'use strict';
    const P = window.PlanckMath;
    const PCL = window.PlanckCloud;         // 조 공유 (보내기·불러오기·CSV 불러오기)
    const $ = id => document.getElementById(id);
    const STORE_KEY = 'planck-led-v1';

    const state = {
        leds: [],              // [{ id, key, name, lambda, on, fit, iv: [{v, i}], glow: [v] }]
        method: 'current',     // 'current' (전류가 흐르기 시작) | 'glow' (빛이 나기 시작)
        curMode: 'extrapolate',// 'extrapolate' (직선 연장) | 'current' (기준 전류)
        iMin: 1, iRef: 0.1,    // mA
        origin: false,
        sel: null,             // 측정 중인 LED id
        pot: '10000', rs: '330', rsCustom: '',
        iMode: 'resistor',     // 전류 재는 법: 'resistor' (고정 저항 전압 ÷ 저항) | 'meter' (전류계) | 'sensor' (블루투스 센서)
        manualIMode: 'resistor', // 멀티미터로 돌아갈 때 쓸 방법 ('resistor' | 'meter')
        rMeas: '', vrUnit: 'V', // 고정 저항 실제 값 (비우면 회로 탭 값), 저항 전압 단위
        ivY: 'auto', ivYmin: '', ivYmax: '', // I–V 그래프 세로축: 'auto' | 'manual' | 'log'
        bat: '4.5', iMax: '10', // bat: 건전지 전압 (V, 사용자가 자유롭게 입력)
        tab: 'purpose',        // 보고 있는 탭
        draft: { v: '', i: '', vr: '', gv: '' }, // 기록 버튼을 누르기 전 입력 칸 값 (새로고침해도 남도록)
        // 조 공유: 조 코드, 이 노트북 번호, 자동 불러오기, 이미 보낸 줄 id
        share: { group: '', ban: '', jo: '', device: '', auto: true, sent: [] }
    };
    function fixShare() {
        const sh = Object.assign({ group: '', ban: '', jo: '', device: '', auto: true, sent: [] }, state.share);
        if (!/^[A-Za-z0-9_-]{4,20}$/.test(sh.device)) sh.device = PCL.newDeviceId();
        if (!Array.isArray(sh.sent)) sh.sent = [];
        sh.auto = sh.auto !== false;
        state.share = sh;
    }

    function defaultLeds() {
        return P.LED_PRESETS.map(p => ({ id: p.key, key: p.key, name: p.name, lambda: p.lambda, on: p.on, fit: true, iv: [], glow: [] }));
    }

    // ---------- 저장 ----------
    // 넣은 값이 맞지 않을 때 (아래에 잠깐 보이는 알림 — 넣던 칸을 가리지 않음)
    function warnBox(text) { LabKit.notice(text, { kind: 'warn' }); }
    // 사생활 보호 모드 등으로 저장할 수 없으면 알림을 띄운다 (측정은 계속 할 수 있음)
    // 🎬 발표용(?present=1: 전자칠판의 교사 화면 · 그 옆 학생 화면 · 연수 화면 안 틀)은 단계를 그 화면이 정함 → 이 브라우저의 기록을 읽기만 함.
    //   쓰면 같은 브라우저의 다른 창이 그 '하던 단계'까지 따라감 (2026-12-28: 옆 학생 화면이 6. 결과로 가며 전자칠판의 교사 화면도 6. 결과가 되던 것)
    const PRESENT = !!(window.LabUI && window.LabUI.present);
    function save() {
        if (PRESENT) return;
        try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); $('store-warn').hidden = true; }
        catch (e) { $('store-warn').hidden = false; }
    }
    function load() {
        let d = null;
        try { d = JSON.parse(localStorage.getItem(STORE_KEY) || 'null'); } catch (e) { d = null; }
        if (d && Array.isArray(d.leds) && d.leds.length) {
            Object.assign(state, d);
            if (state.pot !== '1000') state.pot = '10000';
            if (!['auto', 'manual', 'log'].includes(state.ivY)) state.ivY = 'auto';
            // 예전에는 '실제 전압' 칸이 따로 있었다 → 건전지 전압 하나로 합친다
            if (num(d.batReal) > 0) state.bat = String(d.batReal);
            delete state.batReal;
            state.origin = false;   // 원점 통과 직선은 결론·분석 탭에서 따로 보여 준다
            // 예전 탭 이름 → 보고서 순서 탭 이름
            state.tab = { setup: 'procedure', leds: 'materials', measure: 'data' }[state.tab] || state.tab;
            if (state.rs == null) state.rs = '330';
            if (state.rsCustom == null) state.rsCustom = '';
            state.draft = Object.assign({ v: '', i: '', vr: '', gv: '' }, d.draft);
            if (!['meter', 'sensor'].includes(state.iMode)) state.iMode = 'resistor';
            if (state.manualIMode !== 'meter') state.manualIMode = 'resistor';
            if (state.vrUnit !== 'mV') state.vrUnit = 'V';
            if (state.rMeas == null) state.rMeas = '';
            state.leds.forEach(l => {
                l.iv = Array.isArray(l.iv) ? l.iv : []; l.glow = Array.isArray(l.glow) ? l.glow : []; if (l.fit == null) l.fit = true;
                if (!l.ext || typeof l.ext !== 'object') l.ext = {};
            });
        } else {
            state.leds = defaultLeds();
        }
        fixShare();
    }

    // ---------- 도우미 ----------
    const num = v => { const x = parseFloat(String(v).replace(',', '.')); return isFinite(x) ? x : null; };
    const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const fx = (v, d) => v == null || !isFinite(v) ? '–' : v.toFixed(d);
    const usedLeds = () => state.leds.filter(l => l.on);
    const current = () => state.leds.find(l => l.id === state.sel) || null;
    const methodKey = m => (m || state.method) === 'glow' ? 'glow' : state.curMode;
    // 다른 노트북·CSV 에서 불러온 값(led.ext)까지 합친 LED 로 계산한다
    const view = led => PCL.merged(led);
    const thr = (led, m) => P.thresholdOf(view(led), methodKey(m), { iMin: state.iMin, iRef: state.iRef });
    const color = led => P.wavelengthColor(led.lambda);
    // 기준값과의 차이를 표준오차와 비교하는 한 줄 (10 % 안이라고 '잘 맞음'이라 하지 않음, 2027-01-02)
    const againstErr = res => {
        if (!(res.sH > 0)) return ' 점 3개 이상이면 차이를 표준오차와 비교할 수 있음.';
        const n = Math.abs(res.h - P.H_TRUE) / res.sH;
        return n <= 2 ? ' 차이가 표준오차의 2배 안 — 오차로 설명할 수 있음.' : ' 차이가 표준오차의 ' + (n < 10 ? n.toFixed(1) : Math.round(n)) + '배 — 우연한 오차만으로 설명하기 어려움. 7. 결론의 \'오차의 원인\'을 살펴보기.';
    };
    // V₀ 를 못 구한 까닭 한 줄 (전류 기준, 가상 수업 2026-12-09: 단위 실수·직선 부분 모자람이 '–' 로만 보였음)
    const whyNo = (led, t) => {
        if (state.method === 'glow' || !t || !t.error) return '';
        const iv = view(led).iv;
        if (!iv.length) return '아직 안 잼';
        const imax = Math.max.apply(null, iv.map(p => p.i));
        if (imax < 0.1 && iv.length >= 3) return '⚠ 전류가 아주 작음 — 저항 전압 단위(mV · V)를 확인하기';
        if (state.curMode === 'extrapolate') return state.iMin + ' mA 넘는 점이 ' + iv.filter(p => p.i >= state.iMin).length + '개 — 전압을 더 올려 재기';
        return '전류가 ' + state.iRef + ' mA 까지 안 올라감 — 전압을 더 올려 재기';
    };
    // 연습용 값(🧪, 실제 측정값 아님)이 들어 있는 LED 인가 — 같은 조에서 불러온 값도 함께 본다
    const hasSim = led => view(led).iv.some(p => p.src === 'sim');
    const say = (text, o) => { if (window.LabKit && typeof window.LabKit.notice === 'function') window.LabKit.notice(text, o); };
    const methodName = m => m === 'glow' ? '빛 기준' : (state.curMode === 'current' ? '전류 기준(기준 전류)' : '전류 기준');

    // 순방향 전압 추정 (가변저항 안전 한계 계산용): 미리 넣은 LED 는 표의 값, 직접 추가한 LED 는 파장으로 짐작
    function vfOf(led) {
        const p = P.LED_PRESETS.find(q => q.key === led.key);
        if (p && Math.abs(p.lambda - led.lambda) < 40) return p.vf;
        if (led.lambda > 700) return 1.3;
        if (led.lambda >= 560) return 2.1;
        return led.lambda < 420 ? 3.3 : 3.1;
    }

    // ---------- 1. 회로 설정 계산 ----------
    const BAT_MIN = 1, BAT_MAX = 24;
    // 건전지 전압 (V). 비었거나 범위를 벗어나면 4.5 V 로 계산한다
    function batteryVolt() {
        const v = num(state.bat);
        return v != null && v >= BAT_MIN && v <= BAT_MAX ? v : 4.5;
    }
    const ohm = r => r >= 1000 ? Number((r / 1000).toFixed(2)) + ' kΩ' : Math.round(r) + ' Ω';
    // LED 앞 고정 저항 (Ω, 없으면 0)
    function seriesOhm() {
        if (state.rs === 'custom') { const v = num(state.rsCustom); return v && v > 0 ? v : 0; }
        return parseFloat(state.rs) || 0;
    }
    function renderSetup() {
        const vb = batteryVolt(), iMax = parseFloat(state.iMax), rPot = parseFloat(state.pot), rs = seriesOhm();
        const leds = usedLeds().length ? usedLeds() : state.leds;
        const vfs = leds.map(vfOf);
        const vfLow = Math.min(...vfs), vfHigh = Math.max(...vfs);
        const g = P.potGuide(vb, rPot, iMax, vfs, rs);
        const pct = x => Math.round(x * 100) + ' %';
        // 회로도: 가변저항 사각형은 y = 55 (+ 쪽 끝) ~ 165 (− 쪽 끝). 끝까지 안전하면 안전 한계 선을 숨긴다
        const yLim = 165 - 110 * g.xMax;
        $('svg-limit').setAttribute('y1', yLim); $('svg-limit').setAttribute('y2', yLim);
        $('svg-limit-txt').setAttribute('y', Math.max(72, yLim + 4));
        $('svg-limit').style.display = $('svg-limit-txt').style.display = g.safeToEnd ? 'none' : '';
        $('svg-rs').setAttribute('stroke', rs ? '#333' : '#999');
        $('svg-rs').setAttribute('stroke-dasharray', rs ? '' : '4 3');
        $('svg-rs-txt').textContent = rs ? '고정 저항 ' + ohm(rs) : '(선택) 고정 저항';
        document.querySelectorAll('.bb-rs').forEach(e => { e.textContent = rs ? ohm(rs) : '점퍼선'; });
        $('svg-bat').textContent = '건전지 ' + Number(vb.toFixed(2)) + ' V';
        const cells = vb / 1.5;
        document.querySelectorAll('.bat-txt').forEach(e => {
            e.textContent = Math.abs(cells - Math.round(cells)) < 1e-6 && cells >= 1 && cells <= 8
                ? '1.5 V × ' + Math.round(cells) + '개 = ' + Number(vb.toFixed(2)) + ' V'
                : Number(vb.toFixed(2)) + ' V';
        });
        $('svg-pot').textContent = ohm(rPot);
        $('row-rs-custom').hidden = state.rs !== 'custom';
        document.querySelectorAll('.imax-txt').forEach(e => { e.textContent = iMax; });
        document.querySelectorAll('.r-limit').forEach(e => { e.textContent = '약 ' + ohm(g.rLower); });
        document.querySelectorAll('.series-r').forEach(e => { e.textContent = g.seriesR + ' Ω'; });
        document.querySelectorAll('.pot-range').forEach(e => { e.textContent = rPot > 2000 ? '20 kΩ' : '2 kΩ'; });
        document.querySelectorAll('.need-limit').forEach(e => { e.hidden = g.safeToEnd; });
        const limitLine = g.safeToEnd
            ? '✅ <b>손잡이를 끝까지 돌려도 안전</b>: 고정 저항 ' + ohm(rs) + ' 덕분에 최대 약 <b>' + g.endLow.toFixed(1) + ' mA</b> (순방향 전압이 낮은 LED, 약 ' + vfLow.toFixed(1) + ' V). 안전 한계 표시는 필요 없음<br>'
            : '🛑 <b>안전 한계</b>: 가운데 다리 ~ − 쪽 다리 저항 <b class="big">' + ohm(g.rLower) + '</b> (손잡이 약 ' + pct(g.xMax) + ' 위치)' +
              ' <span class="note">— 이보다 더 돌리면 순방향 전압이 낮은 LED(약 ' + vfLow.toFixed(1) + ' V)에 ' + iMax + ' mA 넘게 흐름' +
              (rs ? '' : '. 고정 저항(' + g.seriesR + ' Ω 이상)을 넣으면 끝까지 돌려도 안전함') + '</span><br>';
        $('setup-out').innerHTML =
            '🔧 <b>' + ohm(rPot) + ' 가변저항</b>: 양 끝 다리 → 건전지 +, −  /  가운데 다리 → ' + (rs ? '고정 저항 ' + ohm(rs) + ' → ' : '') + 'LED<br>' +
            '▶️ 시작: 손잡이를 <b>− 쪽 끝</b>까지 (가운데 다리 ~ − 쪽 다리 0 Ω, LED 전압 0 V)<br>' +
            limitLine +
            '💡 LED 가 켜지기 시작하는 위치: 손잡이 약 ' + pct(g.xOnLow * 0.85) + ' ~ ' + pct(Math.min(1, g.xOnHigh * 0.95)) + ' 부근 (색마다 다름)<br>' +
            '🔵 ' + (g.safeToEnd ? '끝까지 돌렸을 때' : '안전 한계에서') + ' 순방향 전압이 높은 LED(파랑 등, 약 ' + vfHigh.toFixed(1) + ' V) 전류: 약 <b>' + g.iHighAtLimit.toFixed(1) + ' mA</b><br>' +
            '🔋 가변저항에 늘 흐르는 전류: 약 ' + g.drainMa.toFixed(2) + ' mA';
        // 준비물 탭에 보이는 짧은 요약
        $('bat-summary').innerHTML = '건전지 <b>' + Number(vb.toFixed(2)) + ' V</b> · 가변저항 ' + ohm(rPot) + ' · 고정 저항 ' + (rs ? ohm(rs) : '없음') + '<br>' +
            (g.safeToEnd
                ? '✅ 손잡이를 끝까지 돌려도 LED 전류는 최대 약 <b>' + g.endLow.toFixed(1) + ' mA</b>임.'
                : '🛑 손잡이를 끝까지 돌리면 LED 에 ' + iMax + ' mA 넘게 흐름. 고정 저항을 <b>' + ohm(g.seriesR) + ' 이상</b>으로 바꾸거나, 아래 \'선생님용\'의 안전 한계를 표시하기.') +
            '<br>파랑 LED 최대 전류: 약 ' + g.iHighAtLimit.toFixed(1) + ' mA';
        const warns = [];
        const typed = num(state.bat);
        if (state.bat !== '' && (typed == null || typed < BAT_MIN || typed > BAT_MAX)) warns.push('⚠️ 건전지 전압은 ' + BAT_MIN + '~' + BAT_MAX + ' V 사이로 넣기. 지금은 4.5 V 로 계산함.');
        if (vb > 9) warns.push('⚠️ 9 V 보다 높은 전압은 권하지 않음. 손잡이가 매우 예민해지고, 실수로 연결을 잘못하면 LED·멀티미터가 망가질 수 있음.');
        if (g.iHighAtLimit < 2) warns.push(vb > vfHigh + 0.3 && rs > g.seriesR * 1.3
            ? '⚠️ 고정 저항(' + ohm(rs) + ')이 커서 순방향 전압이 높은 LED(파랑·초록·보라)에 전류가 충분히 흐르지 않음. ' + g.seriesR + '~' + Math.round(g.seriesR * 1.3 / 10) * 10 + ' Ω 정도로 바꾸기.'
            : '⚠️ 건전지 전압이 낮아 순방향 전압이 높은 LED(파랑·초록·보라, 약 ' + vfHigh.toFixed(1) + ' V)에 전류가 충분히 흐르지 않음. <b>4.5 V (건전지 3개)</b> 이상을 쓰기.');
        if (g.xMax < 0.7) warns.push('⚠️ 안전 한계가 손잡이 ' + pct(g.xMax) + ' 로 낮아 조절할 수 있는 범위가 좁음. 고정 저항을 넣거나, 건전지 전압을 낮추거나, 10 kΩ 가변저항을 쓰기.');
        if (g.drainMa > 5) warns.push('ℹ️ 가변저항에 늘 ' + g.drainMa.toFixed(1) + ' mA 가 흘러 건전지가 빨리 닳음. 측정하지 않을 때는 건전지를 빼 두기.');
        $('setup-warn').innerHTML = warns.join('<br>');
        $('setup-warn').hidden = !warns.length;
    }

    // ---------- 2. LED 목록 ----------
    function renderLeds() {
        $('led-body').innerHTML = state.leds.map(l =>
            '<tr data-id="' + esc(l.id) + '">' +
            '<td><label class="led-on"><input type="checkbox" data-k="on" aria-label="사용"' + (l.on ? ' checked' : '') + '></label></td>' +
            '<td><span class="dot" style="background:' + color(l) + '"></span><input type="text" data-k="name" value="' + esc(l.name) + '"></td>' +
            '<td><input type="number" data-k="lambda" min="200" max="1100" step="1" inputmode="numeric" value="' + l.lambda + '"></td>' +
            '<td><button class="secondary" data-del="1" title="이 LED 와 측정값 삭제">삭제</button></td></tr>').join('');
    }
    // 글자를 치는 동안에도 저장 (다시 그리면 입력 칸 포커스가 사라지므로 저장만 한다)
    $('led-body').addEventListener('input', e => {
        const tr = e.target.closest('tr'); if (!tr) return;
        const led = state.leds.find(l => l.id === tr.dataset.id); if (!led) return;
        const k = e.target.dataset.k;
        if (k === 'name' && e.target.value.trim()) led.name = e.target.value.trim();
        else if (k === 'lambda') { const v = num(e.target.value); if (v && v >= 200 && v <= 1100) led.lambda = v; else return; }
        else return;
        save();
    });
    $('led-body').addEventListener('change', e => {
        const tr = e.target.closest('tr'); if (!tr) return;
        const led = state.leds.find(l => l.id === tr.dataset.id); if (!led) return;
        const k = e.target.dataset.k;
        if (k === 'on') led.on = e.target.checked;
        else if (k === 'name') led.name = e.target.value.trim() || led.name;
        else if (k === 'lambda') {
            const v = num(e.target.value);
            if (v && v >= 200 && v <= 1100) led.lambda = v; else e.target.value = led.lambda;
        }
        save(); renderAll();
    });
    $('led-body').addEventListener('click', async e => {
        if (!e.target.dataset.del) return;
        const tr = e.target.closest('tr');
        const led = state.leds.find(l => l.id === tr.dataset.id); if (!led) return;
        const n = led.iv.length + led.glow.length + PCL.extCount(led);
        if (n && !await LabKit.confirm(led.name + ' LED 를 삭제할까?', { text: '측정값 ' + n + '개도 함께 지워짐.', ok: '삭제', danger: true })) return;
        // 이미 보낸 LED 면 이름을 기억해 두었다가 선생님 · 조원 화면의 그 줄도 비움
        if (((state.share || {}).sent || []).includes(PCL.rowId(state.share.device, led.id))) state.gone = (state.gone || []).concat({ id: led.id, key: led.key, name: led.name, lambda: led.lambda });
        state.leds = state.leds.filter(l => l !== led);
        save(); renderAll();
    });
    $('btn-add-led').addEventListener('click', () => {
        const id = 'led' + Date.now().toString(36);
        state.leds.push({ id, key: null, name: 'LED ' + (state.leds.length + 1), lambda: 560, on: true, fit: true, iv: [], glow: [], ext: {} });
        state.sel = id;
        save(); renderAll();
    });

    // ---------- 3. 측정 ----------
    function renderMeasure() {
        const used = usedLeds();
        if (!used.some(l => l.id === state.sel)) state.sel = used.length ? used[0].id : null;
        $('sel-led').innerHTML = used.map(l => {
            const v = view(l), n = state.method === 'glow' ? v.glow.length : v.iv.length;
            return '<option value="' + esc(l.id) + '"' + (l.id === state.sel ? ' selected' : '') + '>' + esc(l.name) + ' (' + l.lambda + ' nm)' + (n ? ' · ' + n + '개' : '') + '</option>';
        }).join('');
        document.querySelectorAll('input[name=method]').forEach(r => { r.checked = r.value === state.method; });
        const glow = state.method === 'glow';
        $('box-current').hidden = glow;
        $('box-glow').hidden = !glow;
        $('sel-curmode').value = state.curMode;
        $('row-imin').hidden = state.curMode !== 'extrapolate';
        $('row-iref').hidden = state.curMode !== 'current';
        $('i-min').value = state.iMin;
        $('i-ref').value = state.iRef;
        const byR = state.iMode === 'resistor';
        const bySensor = state.iMode === 'sensor';
        $('sel-tool').value = bySensor ? 'sensor' : 'multimeter';
        $('box-sensor').hidden = !bySensor;
        $('row-manual').hidden = bySensor;
        $('i-calc').hidden = bySensor;
        $('sel-imode').value = bySensor ? state.manualIMode : state.iMode;
        $('row-rmeas').hidden = !byR;
        $('lbl-vr').hidden = !byR;
        $('lbl-i').hidden = byR;
        $('r-meas').placeholder = seriesOhm() ? String(seriesOhm()) : '예: 330';
        $('sel-vr-unit').value = state.vrUnit;
        showCalc();

        const led = current();
        $('led-lambda').innerHTML = led ? '<span class="dot" style="background:' + color(led) + '"></span>파장 ' + led.lambda + ' nm' : '';   // 광자 에너지(이론값)는 문턱 전압을 구한 뒤에 — 먼저 보이면 값을 맞추려 함 (2026-12-29 연수 가상 검증)
        ['in-v', 'in-i', 'in-vr', 'btn-add-iv', 'in-gv', 'btn-add-glow', 'btn-clear-led'].forEach(id => { $(id).disabled = !led; });
        renderSensorButtons();
        if (!led) {
            $('thr-out').textContent = '3. 실험 준비물 탭에서 사용할 LED 를 하나 이상 고르기.';
            $('meas-head').innerHTML = ''; $('meas-body').innerHTML = '';
            $('sim-note').hidden = true;
            drawIV(null, null);
            return;
        }

        const t = thr(led);
        if (t.error) { const w = whyNo(led, t); $('thr-out').innerHTML = '<b>' + esc(led.name) + '</b> 문턱 전압: <span class="note">' + esc(t.error) + '</span>' + (/^⚠/.test(w) ? ' <b class="pk-why">' + esc(w) + '</b>' : ''); }
        else {
            let extra = '';
            if (glow) extra = ' (평균, ' + t.n + '회' + (t.n > 1 ? ', 표준편차 ' + t.sd.toFixed(3) + ' V' : '') + ')';
            else if (state.curMode === 'extrapolate') extra = ' (직선 연장, 점 ' + t.used + '개, 직선 기울기 ' + t.slope.toFixed(1) + ' mA/V)';
            else extra = ' (' + state.iRef + ' mA 에 이르는 전압)';
            $('thr-out').innerHTML = '<b>' + esc(led.name) + '</b> 문턱 전압 V₀ = <b>' + t.v0.toFixed(3) + ' V</b>' + '<span class="note">' + extra + '</span>' + '<br><span class="note" data-photon>비교: 광자 에너지 hc/λ = ' + P.photonVolt(led.lambda).toFixed(2) + ' eV</span>';
        }

        // 불러온 값은 📥 표시, 삭제 단추 대신 출처 (지우려면 5. 데이터 아래쪽 '조 공유'의 '불러온 값 지우기')
        const extRows = (key) => Object.keys(led.ext || {}).flatMap(k => (led.ext[k][key] || []).map(p => ({ p, from: led.ext[k].label || k })));
        const fromCell = from => '<td class="note" title="' + esc(from) + '에서 불러옴">📥</td>';
        if (glow) {
            $('meas-head').innerHTML = '<tr><th>회</th><th>빛이 보인 V<sub>LED</sub> (V)</th><th></th></tr>';
            const all = led.glow.map((v, k) => ({ p: v, k })).concat(extRows('glow'));
            $('meas-body').innerHTML = all.map(({ p, k, from }, n) =>
                '<tr><td>' + (n + 1) + '</td><td>' + p.toFixed(3) + '</td>' +
                (from ? fromCell(from) : '<td><button class="secondary" data-del-glow="' + k + '">삭제</button></td>') + '</tr>').join('');
        } else {
            const hasVr = view(led).iv.some(p => p.vr != null);
            $('meas-head').innerHTML = '<tr><th>번호</th><th>V<sub>LED</sub> (V)</th>' + (hasVr ? '<th>V<sub>R</sub> (mV)</th>' : '') + '<th>전류 I (mA)</th><th></th></tr>';
            // 기록 순서와 상관없이 전압 순으로 보여 준다
            const rows = led.iv.map((p, k) => ({ p, k })).concat(extRows('iv')).sort((a, b) => a.p.v - b.p.v);
            const usedMark = state.curMode === 'extrapolate' ? (p => p.i >= state.iMin) : (() => false);
            $('meas-body').innerHTML = rows.map(({ p, k, from }, n) =>
                '<tr><td>' + (n + 1) + (usedMark(p) ? ' ●' : '') + (p.src === 'sim' ? ' 🧪' : '') + '</td><td>' + p.v.toFixed(3) + '</td>' + (hasVr ? '<td>' + (p.vr != null ? (p.vr * 1000).toFixed(2) : '–') + '</td>' : '') + '<td>' + p.i.toFixed(4) + '</td>' + (from ? fromCell(from) : '<td><button class="secondary" data-del-iv="' + k + '">삭제</button></td>') + '</tr>').join('');
        }
        $('sim-note').hidden = glow || !hasSim(led);
        $('chart-iv').hidden = glow;
        $('row-ivy').hidden = glow;
        $('ivy-msg').hidden = glow;
        $('sel-ivy').value = state.ivY;
        $('ivy-manual').hidden = state.ivY !== 'manual';
        $('iv-note').hidden = glow;
        drawIV(glow ? null : view(led), t);
    }

    // 고정 저항 값 (Ω): 측정 탭에 잰 값이 있으면 그것, 없으면 회로 탭에서 고른 값
    function rUsed() {
        const r = num(state.rMeas);
        return r && r > 0 ? r : seriesOhm();
    }
    // 입력한 저항 전압 (V 단위로)
    function vrInput() {
        const x = num($('in-vr').value);
        return x == null ? null : (state.vrUnit === 'mV' ? x / 1000 : x);
    }
    // 저항 전압을 넣는 동안 계산된 전류를 바로 보여 준다
    function showCalc() {
        const out = $('i-calc');
        if (state.iMode !== 'resistor') { out.textContent = ''; return; }
        const r = rUsed(), vr = vrInput();
        if (!r) out.innerHTML = '⚠️ 고정 저항 값을 넣기. 회로 탭에서 고정 저항을 "없음"으로 골랐다면 저항을 넣거나 "전류계로 직접"을 고르기.';
        else if (vr == null) out.innerHTML = 'I = V<sub>R</sub> ÷ ' + r + ' Ω 로 계산함.';
        else out.innerHTML = '→ 전류 I = ' + vr.toFixed(4) + ' V ÷ ' + r + ' Ω = <b>' + (vr / r * 1000).toFixed(4) + ' mA</b>';
    }

    function addIV() {
        const led = current(); if (!led) return;
        const v = num($('in-v').value);
        let i, rec;
        if (state.iMode === 'resistor') {
            const r = rUsed(), vr = vrInput();
            if (!r) { warnBox('고정 저항 값(Ω)을 넣기'); return; }
            if (v == null || vr == null || v < 0 || vr < 0) { warnBox('LED 전압과 저항 전압을 모두 0 이상의 숫자로 넣기'); return; }
            i = vr / r * 1000;
            rec = { v, i, vr, r };
        } else {
            i = num($('in-i').value);
            if (v == null || i == null || v < 0 || i < 0) { warnBox('전압(V)과 전류(mA)를 모두 0 이상의 숫자로 넣기'); return; }
            rec = { v, i };
        }
        led.iv.push(rec);
        const warns = [];
        if (i > parseFloat(state.iMax)) warns.push('⚠️ 전류가 ' + state.iMax + ' mA 를 넘음. LED 가 뜨거워지면 문턱 전압이 바뀜. 전압을 더 올리지 않기.');
        if (i > 30) warns.push('⚠️ 30 mA 이상은 LED 가 망가질 수 있음. 단위(mA, V/mV)를 확인하기.');
        if (rec.vr >= 5) warns.push('⚠️ 저항 전압이 ' + rec.vr + ' V 로 큼. mV 로 잰 값이면 단위를 mV 로 바꾸고 이 점을 지우기.');
        $('iv-warn').innerHTML = warns.join('<br>'); $('iv-warn').hidden = !warns.length;
        save(); renderAll();
        $('in-i').value = ''; $('in-vr').value = '';
        saveDraft(); showCalc();
        $('in-v').focus(); $('in-v').select();
    }
    function addGlow() {
        const led = current(); if (!led) return;
        const v = num($('in-gv').value);
        if (v == null || v <= 0) { warnBox('빛이 보인 전압(V)을 숫자로 넣기'); return; }
        led.glow.push(v);
        $('in-gv').value = '';
        saveDraft();
        save(); renderAll();
        $('in-gv').focus();
    }
    $('btn-add-iv').addEventListener('click', addIV);

    // ---------- 🧪 연습용 값 (장비 없이 화면 연습 · 교사 연수): 아직 재지 않은 LED 마다 전류–전압 8점 ----------
    // 실제 측정값이 아니므로 줄마다 🧪 를 붙이고(src: 'sim'), 6. 결과에도 알린다. 같은 조는 같은 값이 나오게 조 코드로 씨앗을 만든다.
    const SIM_POINTS = 8;
    function addSim() {
        const empty = usedLeds().filter(l => !view(l).iv.length);
        if (!empty.length) { say(usedLeds().length ? '연습용 값을 넣을 LED 가 없음. 고른 LED 에 이미 값이 있음.' : '3. 실험 준비물에서 사용할 LED 를 먼저 고르기.', { kind: 'warn' }); return; }
        const r = rUsed() || 330, group = String((share && share.group()) || (state.share && state.share.group) || '');
        empty.forEach(l => { P.sampleIV(l.lambda, { n: SIM_POINTS, r, rand: P.seededRand(group ? group + ':' + l.lambda : '') }).forEach(p => l.iv.push(p)); });
        save(); renderAll();
        say('LED ' + empty.length + '개에 연습용 값을 ' + SIM_POINTS + '점씩 넣음', { undo: () => { empty.forEach(l => { l.iv = l.iv.filter(p => p.src !== 'sim'); }); save(); renderAll(); } });
    }
    $('btn-sim').addEventListener('click', addSim);

    // ---------- 블루투스 센서 (Pico + INA219/INA226) ----------
    // 다른 센서 실험과 같은 연결 코드(CustomLabSensor)를 쓰고, 0.2초마다 오는 값을 1초 모아 평균해 한 점으로 기록한다.
    const SENSOR_WINDOW_MS = 1000;
    let sensor = null, sensorConnected = false, collecting = null;
    function renderSensorButtons() {
        $('btn-sensor').textContent = sensorConnected ? '🔌 연결 끊기' : '🔗 센서 연결';
        $('btn-add-sensor').disabled = !current() || !sensorConnected || !!collecting;
    }
    function showLive(values) {
        const v = values.voltage, i = values.current;
        $('live-v').textContent = Number.isFinite(v) ? v.toFixed(3) : '–';
        $('live-i').textContent = Number.isFinite(i) ? i.toFixed(3) : '–';
    }
    function sensorController() {
        if (sensor) return sensor;
        sensor = window.CustomLabSensor.create({
            mode: 'iv', rate: '200',
            onSample(sample) {
                showLive(sample.values);
                if (collecting) collecting.push(sample.values);
            },
            onStatus(text) { $('sensor-status').textContent = text; },
            onFirmware(result) { window.PicoFirmware?.showNotice(result, $('sensor-status')); },
            onState(connected) {
                sensorConnected = connected;
                if (!connected) { showLive({}); collecting = null; }
                renderSensorButtons();
            }
        });
        return sensor;
    }
    $('btn-sensor').addEventListener('click', () => {
        if (!window.CustomLabSensor) { $('sensor-status').textContent = '⚠ 센서 연결 코드를 불러오지 못함. 페이지를 새로고침하기.'; return; }
        const reason = window.CustomLabSensor.unsupportedReason();
        if (reason) { $('sensor-status').textContent = '⚠ ' + reason; return; }
        const s = sensorController();
        if (sensorConnected) s.disconnect(); else s.connect();
    });
    $('btn-add-sensor').addEventListener('click', () => {
        const led = current(); if (!led || !sensorConnected || collecting) return;
        collecting = [];
        renderSensorButtons();
        $('btn-add-sensor').textContent = '⏳ 1초 동안 재는 중…';
        setTimeout(() => {
            const samples = collecting || [];
            collecting = null;
            $('btn-add-sensor').textContent = '✅ 이 점 기록 (1초 평균)';
            renderSensorButtons();
            const r = P.averageSensor(samples);
            if (r.error) { warnBox(r.error); return; }
            const target = state.leds.find(l => l.id === led.id);
            if (!target) return;
            target.iv.push({ v: Math.round(r.v * 10000) / 10000, i: Math.round(r.i * 10000) / 10000, src: 'sensor', n: r.n });
            const warns = [];
            if (r.i > parseFloat(state.iMax)) warns.push('⚠️ 전류가 ' + state.iMax + ' mA 를 넘음. LED 가 뜨거워지면 문턱 전압이 바뀜. 전압을 더 올리지 않기.');
            $('iv-warn').innerHTML = warns.join('<br>'); $('iv-warn').hidden = !warns.length;
            save(); renderAll();
        }, SENSOR_WINDOW_MS);
    });
    $('btn-add-glow').addEventListener('click', addGlow);
    // Enter: 전압 → 전류 칸으로, 전류 칸에서 Enter 면 기록
    $('in-v').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); $(state.iMode === 'resistor' ? 'in-vr' : 'in-i').focus(); } });
    $('in-i').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); addIV(); } });
    $('in-vr').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); addIV(); } });
    $('in-vr').addEventListener('input', showCalc);
    $('sel-ivy').addEventListener('change', e => {
        state.ivY = e.target.value;
        // 직접 정하기로 바꿀 때 빈 칸이면 지금 보이는 범위로 채워 준다
        if (state.ivY === 'manual' && !state.ivYmax) {
            const led = current() && view(current()), top = led && led.iv.length ? Math.max(...led.iv.map(p => p.i)) : 0;
            state.ivYmin = '0'; state.ivYmax = String(Number((top > 0 ? top * 1.15 : 0.1).toPrecision(2)));
            $('ivy-min').value = state.ivYmin; $('ivy-max').value = state.ivYmax;
        }
        save(); renderMeasure();
    });
    $('ivy-min').addEventListener('input', e => { state.ivYmin = e.target.value; save(); renderMeasure(); });
    $('ivy-max').addEventListener('input', e => { state.ivYmax = e.target.value; save(); renderMeasure(); });
    $('sel-imode').addEventListener('change', e => {
        state.manualIMode = e.target.value === 'meter' ? 'meter' : 'resistor';
        if (state.iMode !== 'sensor') state.iMode = state.manualIMode;
        save(); renderMeasure();
    });
    $('sel-tool').addEventListener('change', e => {
        state.iMode = e.target.value === 'sensor' ? 'sensor' : state.manualIMode;
        if (state.iMode !== 'sensor' && sensor) sensor.disconnect();
        save(); renderMeasure();
    });
    $('sel-vr-unit').addEventListener('change', e => { state.vrUnit = e.target.value; save(); showCalc(); });
    $('r-meas').addEventListener('input', e => { state.rMeas = e.target.value; save(); showCalc(); });
    $('in-gv').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); addGlow(); } });

    $('meas-body').addEventListener('click', e => {
        const led = current(); if (!led) return;
        if (e.target.dataset.delIv != null) led.iv.splice(+e.target.dataset.delIv, 1);
        else if (e.target.dataset.delGlow != null) led.glow.splice(+e.target.dataset.delGlow, 1);
        else return;
        save(); renderAll();
    });
    $('btn-clear-led').addEventListener('click', async () => {
        const led = current(); if (!led) return;
        const glow = state.method === 'glow';
        if (!await LabKit.confirm(led.name + ' LED 의 ' + (glow ? '빛 기준' : '전류 기준(I–V)') + ' 기록을 지울까?', { text: PCL.extCount(led) ? '다른 노트북에서 불러온 값도 지움. 자동 불러오기가 켜져 있으면 다시 들어옴.' : '', ok: '지우기', danger: true })) return;
        if (glow) led.glow = []; else led.iv = [];
        Object.keys(led.ext || {}).forEach(k => {
            led.ext[k][glow ? 'glow' : 'iv'] = [];
            if (!led.ext[k].iv.length && !led.ext[k].glow.length) delete led.ext[k];
        });
        save(); renderAll();
    });
    $('sel-led').addEventListener('change', e => { state.sel = e.target.value; $('iv-warn').hidden = true; save(); renderAll(); });
    document.querySelectorAll('input[name=method]').forEach(r => r.addEventListener('change', () => { state.method = r.value; save(); renderAll(); }));
    $('sel-curmode').addEventListener('change', e => { state.curMode = e.target.value; save(); renderAll(); });
    $('i-min').addEventListener('change', e => { const v = num(e.target.value); if (v != null && v >= 0) state.iMin = v; save(); renderAll(); });
    $('i-ref').addEventListener('change', e => { const v = num(e.target.value); if (v != null && v > 0) state.iRef = v; save(); renderAll(); });

    // ---------- 4. 결과 ----------
    function analysis() {
        const rows = usedLeds().map(l => ({ led: l, t: thr(l), other: thr(l, state.method === 'glow' ? 'current' : 'glow') }));
        const items = rows.filter(r => r.led.fit && !r.t.error).map(r => ({ lambda: r.led.lambda, v0: r.t.v0, led: r.led }));
        const res = P.planckFit(items, { origin: state.origin });
        return { rows, items, res };
    }

    function sci(v, d) {
        if (v == null || !isFinite(v)) return '–';
        const exp = Math.floor(Math.log10(Math.abs(v)));
        return (v / Math.pow(10, exp)).toFixed(d) + ' × 10<sup>' + String(exp).replace('-', '−') + '</sup>';
    }

    // 🏫 반 전체 값: 다른 조가 잰 LED 를 ext['c:<조>:<노트북>'] 에 (같은 조 값 'n:' 과 따로). 연습용 값(🧪)은 가져오지 않음 — 실제로 잰 값만 모음
    const isClassSrc = k => k.indexOf('c:') === 0;
    const classFrom = led => [...new Set(Object.keys(led.ext || {}).filter(isClassSrc).map(k => led.ext[k].label))].join(' · ');
    const noClass = led => Object.assign({}, led, { ext: Object.fromEntries(Object.entries(led.ext || {}).filter(([k]) => !isClassSrc(k))) });
    const classSum = () => state.leds.reduce((n, l) => n + Object.keys(l.ext || {}).filter(isClassSrc).reduce((m, k) => m + (l.ext[k].iv || []).length + (l.ext[k].glow || []).length, 0), 0);
    async function gatherClass() {
        const info = share && share.classInfo(), me = share && share.me(), btn = $('btn-class'), msg = $('class-msg');
        if (!info || !me) { msg.textContent = '조와 번호를 먼저 고르기.'; return; }
        if (!usedLeds().some(l => noSim(noClass(l)).length)) { msg.textContent = '우리 조가 한 색을 먼저 재고 기록한 뒤에 모으기.'; return; }
        btn.disabled = true; msg.textContent = '모으는 중…';
        try {
            const url = share.server().url + (share.server().url.indexOf('?') >= 0 ? '&' : '?') + 'exp=' + PCL.EXP;
            const rs = await Promise.all((info.groups || []).filter(g => Number(g.jo) !== Number(me.jo)).map(async g => ({ jo: g.jo, r: await PCF.list(url, g.code) })));
            const bad = rs.filter(x => !x.r.ok);
            if (bad.length) { msg.textContent = '모으지 못함: ' + (bad[0].r.error || '인터넷 연결을 확인하기') + ' 다시 누르기.'; return; }
            const entries = rs.flatMap(x => PCL.entriesFromServer(x.r.items, state.share.device).map(e => Object.assign(e, { src: 'c:' + x.jo + ':' + e.src.slice(2), label: x.jo + '조', iv: e.iv.filter(p => p.src !== 'sim') }))).filter(e => e.iv.length + e.glow.length);
            state.leds.forEach(l => { l.ext = noClass(l).ext; });   // 다시 누르면 지금 값으로 바꿈
            PCL.applyEntries(state.leds, entries, newLedId);
            // 다른 조가 실제로 잰 색에 남아 있던 연습용 값(🧪)은 뺌 — 섞이면 V₀ 가 실제 값이 아니게 됨
            let cut = 0; const real = a => (a || []).filter(p => p.src !== 'sim' || !++cut);
            state.leds.filter(l => classFrom(l)).forEach(l => { l.iv = real(l.iv); Object.keys(l.ext).forEach(k => { l.ext[k].iv = real(l.ext[k].iv); if (!l.ext[k].iv.length && !(l.ext[k].glow || []).length) delete l.ext[k]; }); });
            save(); renderAll();
            const jo = [...new Set(entries.map(e => e.label))], led = new Set(entries.map(e => e.lambda));
            msg.textContent = entries.length ? '✅ ' + jo.join(' · ') + '의 LED ' + led.size + '색을 모음. ' + (cut ? '그 색의 연습용 값은 뺌. ' : '') + '다시 누르면 새 값으로 바뀜.' : '아직 다른 조가 보낸 측정값이 없음. 조금 뒤 다시 누르기.';
        } catch (e) { msg.textContent = '모으지 못함. 인터넷 연결을 확인하고 다시 누르기.'; }
        finally { btn.disabled = false; }
    }
    const noSim = led => view(led).iv.filter(p => p.src !== 'sim').concat(view(led).glow);
    $('btn-class').addEventListener('click', gatherClass);

    function renderResults() {
        $('row-class').hidden = !(share && share.me() && share.classInfo() && (share.classInfo().groups || []).length > 1);
        const { rows, items, res } = analysis();
        $('cmp-head').textContent = state.method === 'glow' ? '비교: 전류 기준' : '비교: 빛 기준';
        $('sum-body').innerHTML = rows.length ? rows.map(({ led, t, other }) =>
            '<tr data-id="' + esc(led.id) + '"><td><span class="dot" style="background:' + color(led) + '"></span>' + esc(led.name) + (state.method !== 'glow' && hasSim(led) ? ' 🧪' : '') + (classFrom(led) ? '<br><small class="note">🏫 ' + esc(classFrom(led)) + '</small>' : '') + '</td>' +
            '<td>' + led.lambda + '</td><td>' + (P.freqOf(led.lambda) / 1e14).toFixed(3) + '</td>' +
            '<td><b>' + (t.error ? '–' : t.v0.toFixed(3)) + '</b>' + (t.error && whyNo(led, t) ? '<br><small class="pk-why">' + esc(whyNo(led, t)) + '</small>' : '') + '</td><td>' + (other.error ? '–' : other.v0.toFixed(3)) + '</td>' +
            '<td>' + P.photonVolt(led.lambda).toFixed(3) + '</td>' +
            '<td><label class="led-on"><input type="checkbox" data-fit="1" aria-label="직선에 넣기"' + (led.fit ? ' checked' : '') + (t.error ? ' disabled' : '') + '></label></td></tr>').join('')
            : '<tr><td colspan="7" class="note">사용할 LED 가 없음.</td></tr>';

        const verdict = $('verdict');
        if (!res) {
            $('results').innerHTML = '';
            verdict.hidden = false; verdict.className = 'warn';
            verdict.textContent = '문턱 전압을 구한 LED 가 ' + items.length + '개임. 파장이 다른 LED 2개 이상(3개 이상 추천)을 측정하면 플랑크 상수를 계산함. (현재 기준: ' + methodName(state.method) + ')';
            $('calc').innerHTML = '';
            drawPlanck(null, items);
            return;
        }
        const f = res.fit;
        $('results').innerHTML =
            '<div>플랑크 상수 h<b>' + sci(res.h, 3) + ' J·s</b></div>' +
            '<div>표준오차<b>' + (res.sH != null ? '± ' + sci(res.sH, 2) + ' J·s' : '– (점 3개 이상 필요)') + '</b></div>' +
            '<div>기준값과 차이<b>' + (res.errorPct >= 0 ? '+' : '') + res.errorPct.toFixed(1) + ' %</b></div>' +
            '<div>기울기 h/e<b>' + sci(f.slope, 3) + ' V·s</b></div>' +
            (state.origin ? '' : '<div>절편<b>' + f.intercept.toFixed(3) + ' V</b></div>') +
            '<div>결정계수 R²<b>' + fx(f.r2, 4) + '</b></div>' +
            '<div>사용한 LED<b>' + f.n + '개</b></div>';
        const err = Math.abs(res.errorPct);
        verdict.hidden = false;
        verdict.className = err <= 10 ? 'ok' : 'warn';
        verdict.innerHTML = '기준: <b>' + methodName(state.method) + '</b>. 기준값 h = 6.626 × 10<sup>−34</sup> J·s 와 ' +
            (err <= 10 ? '차이 ' + err.toFixed(1) + ' %.' + againstErr(res) : err <= 25 ? '조금 차이가 남 (차이 ' + err.toFixed(1) + ' %). 7. 결론의 \'오차의 원인\'을 살펴보기.' : '차이가 큼 (차이 ' + err.toFixed(1) + ' %). 파장 값, LED 극성, 전압계 연결 위치(LED 다리에 바로), 단위(mA)를 확인하기.');
        const miss = rows.filter(r => r.t.error && view(r.led).iv.length && state.method !== 'glow').map(r => r.led.name);
        if (miss.length) verdict.innerHTML += '<br>⚠ V₀ 를 못 구한 LED(' + esc(miss.join(', ')) + ')는 빠지고 ' + f.n + '개로 계산함 — 위 표의 까닭을 보고 다시 재기.';
        if (state.method !== 'glow' && items.some(x => hasSim(x.led))) verdict.innerHTML += '<br>🧪 연습용 값이 들어간 LED 가 있음 — 실제 측정 결과로 쓰지 않기.';
        $('calc').innerHTML = calcHtml(res);
        drawPlanck(res, items);
    }
    $('sum-body').addEventListener('change', e => {
        if (!e.target.dataset.fit) return;
        const led = state.leds.find(l => l.id === e.target.closest('tr').dataset.id); if (!led) return;
        led.fit = e.target.checked;
        save(); renderResults();
    });

    // 최소제곱법 계산 과정 (x = f [10¹⁴ Hz], y = V₀ [V])
    function calcHtml(res) {
        const xs = res.points.map(p => p.f / 1e14), ys = res.points.map(p => p.v0);
        const n = xs.length;
        let sx = 0, sy = 0, sxx = 0, sxy = 0;
        const body = xs.map((x, i) => {
            sx += x; sy += ys[i]; sxx += x * x; sxy += x * ys[i];
            return '<tr><td>' + (i + 1) + '</td><td>' + x.toFixed(4) + '</td><td>' + ys[i].toFixed(4) + '</td><td>' + (x * x).toFixed(4) + '</td><td>' + (x * ys[i]).toFixed(4) + '</td></tr>';
        }).join('');
        let h = '<p>x = 진동수 f (단위 10<sup>14</sup> Hz), y = 문턱 전압 V₀ (V)</p>' +
            '<div class="tbl-wrap" style="max-height:none"><table><thead><tr><th>번호</th><th>x</th><th>y</th><th>x²</th><th>xy</th></tr></thead><tbody>' + body +
            '<tr><td><b>합 Σ</b></td><td><b>' + sx.toFixed(4) + '</b></td><td><b>' + sy.toFixed(4) + '</b></td><td><b>' + sxx.toFixed(4) + '</b></td><td><b>' + sxy.toFixed(4) + '</b></td></tr></tbody></table></div>';
        let a;
        if (state.origin) {
            a = sxy / sxx;
            h += '<p>원점을 지나는 직선 y = a·x 에서 오차 제곱의 합이 가장 작은 기울기:<br><code>a = Σxy ÷ Σx²</code> = ' + sxy.toFixed(4) + ' ÷ ' + sxx.toFixed(4) + ' = <b>' + a.toFixed(5) + '</b> V / (10<sup>14</sup> Hz)</p>';
        } else {
            const D = n * sxx - sx * sx;
            a = (n * sxy - sx * sy) / D;
            const b = (sy - a * sx) / n;
            h += '<p>직선 y = a·x + b 에서 오차 제곱의 합 Σ(y − a·x − b)² 이 가장 작은 a, b (n = ' + n + '):<br>' +
                '<code>a = (nΣxy − ΣxΣy) ÷ (nΣx² − (Σx)²)</code><br>= (' + n + '×' + sxy.toFixed(4) + ' − ' + sx.toFixed(4) + '×' + sy.toFixed(4) + ') ÷ (' + n + '×' + sxx.toFixed(4) + ' − ' + sx.toFixed(4) + '²)' +
                ' = <b>' + a.toFixed(5) + '</b> V / (10<sup>14</sup> Hz)<br>' +
                '<code>b = (Σy − aΣx) ÷ n</code> = <b>' + b.toFixed(4) + '</b> V</p>';
        }
        h += '<p>기울기 a 의 단위를 V·s 로 바꾸면 a × 10<sup>−14</sup> = ' + sci(a * 1e-14, 4) + ' V·s<br>' +
            '<code>h = e × a</code> = 1.602 × 10<sup>−19</sup> C × ' + sci(a * 1e-14, 4) + ' V·s = <b>' + sci(res.h, 3) + ' J·s</b></p>';
        return h;
    }

    // ---------- 그래프 (Canvas) ----------
    // o.pts: [{x, y, color, hollow}], o.lines: [{pts: [{x,y}], color, dash, width}], o.vlines: [{x, color}]
    function drawChart(cv, o) {
        // 공통 그래프(js/lab-chart.js)로 그림. o 의 모양(pts·lines·vlines·y2)은 예전 그대로
        LabChart.draw(cv, {
            x: { min: o.xmin, max: o.xmax, label: o.xl },
            y: { min: o.ymin, max: o.ymax, label: o.yl, color: o.ylColor, ticks: o.yticks || undefined, fmt: o.yfmt },
            y2: o.y2 ? { min: o.y2.min, max: o.y2.max, label: o.y2.label, color: o.y2.color } : null,
            series: (o.lines || []).map(ln => ({ pts: ln.pts, color: ln.color, dash: ln.dash, width: ln.width || 2, y2: !!ln.y2, tip: false }))
                .concat(o.pts && o.pts.length ? [{ label: '측정값', pts: o.pts.map(p => Object.assign({ r: p.r || 5 }, p)), line: false }] : []),
            vlines: o.vlines, message: o.empty, title: o.title
        });
    }

    // 눈금 숫자 자릿수: 범위가 작을수록 소수 자리를 늘린다
    const decimalsFor = span => span < 0.05 ? 4 : span < 0.5 ? 3 : span < 5 ? 2 : 1;
    // 10^k 를 보기 좋게 (0.001, 0.01, … 1, 10)
    const pow10Label = k => k >= 0 ? String(Math.pow(10, k)) : Math.pow(10, k).toFixed(-k);

    function drawIV(led, t) {
        const cv = $('chart-iv');
        $('ivy-msg').textContent = '';
        if (!led) { drawChart(cv, { xmin: 0, xmax: 3.5, ymin: 0, ymax: 10, xl: '전압 V (V)', yl: '전류 I (mA)' }); return; }
        const all = led.iv.filter(p => isFinite(p.v) && isFinite(p.i));
        const c = color(led);
        const vmax = Math.max(1, ...all.map(p => p.v));
        const vmin = all.length ? Math.max(0, Math.min(...all.map(p => p.v)) - 0.1) : 0;
        const iTop = all.length ? Math.max(...all.map(p => p.i)) : 0;
        const msgs = [];

        // 세로축 정하기
        let mode = state.ivY, ymin = 0, ymax = iTop > 0 ? iTop * 1.15 : 0.1, yticks = null, yfmt = null, ty = y => y, pts = all;
        if (mode === 'log') {
            const pos = all.filter(p => p.i > 0);
            if (!pos.length) { msgs.push('0 보다 큰 전류가 없어 로그 눈금으로 그릴 수 없음. 자동 눈금으로 보여 줌.'); mode = 'auto'; }
            else {
                const lo = Math.floor(Math.log10(Math.min(...pos.map(p => p.i))));
                let hi = Math.ceil(Math.log10(Math.max(...pos.map(p => p.i))));
                if (hi <= lo) hi = lo + 1;
                ymin = lo; ymax = hi; ty = y => Math.log10(y);
                yticks = []; for (let k = lo; k <= hi; k++) yticks.push(k);
                yfmt = pow10Label;
                pts = pos;
                if (pos.length < all.length) msgs.push('전류가 0 인 점 ' + (all.length - pos.length) + '개는 로그 눈금에 나타나지 않음.');
            }
        } else if (mode === 'manual') {
            const mn = num(state.ivYmin), mx = num(state.ivYmax);
            if (mn != null && mx != null && mn < mx) {
                ymin = mn; ymax = mx;
                const out = all.filter(p => p.i < mn || p.i > mx).length;
                if (out) msgs.push('정한 범위 밖에 있는 점 ' + out + '개는 보이지 않음.');
            } else msgs.push('최소 < 최대가 되도록 두 값을 넣기. 지금은 자동 눈금으로 보여 줌.');
        }
        const o = {
            xmin: vmin, xmax: vmax + 0.05 * (vmax - vmin + 0.1), ymin, ymax, yticks, yfmt,
            xl: '전압 V (V)', yl: '전류 I (mA)' + (yticks ? ', 로그' : ''), yd: decimalsFor(ymax - ymin),
            pts: pts.map(p => ({ x: p.v, y: ty(p.i), color: c, hollow: state.curMode === 'extrapolate' && p.i < state.iMin })),
            lines: [], vlines: []
        };
        if (t && !t.error) {
            o.vlines.push({ x: t.v0, color: '#333' });
            if (state.curMode === 'extrapolate') {
                // 로그 눈금에서는 직선이 곡선이 되므로 연장선을 그리지 않는다
                if (!yticks) {
                    const v2 = Math.max(...all.map(p => p.v));
                    o.lines.push({ pts: [{ x: t.v0, y: 0 }, { x: v2, y: t.slope * v2 + t.intercept }], color: '#333', dash: [6, 4], width: 1.5 });
                }
            } else {
                o.lines.push({ pts: [{ x: o.xmin, y: ty(state.iRef) }, { x: o.xmax, y: ty(state.iRef) }], color: '#999', dash: [2, 3], width: 1 });
            }
        }
        $('ivy-msg').textContent = msgs.join(' ');
        drawChart(cv, o);
    }

    function drawPlanck(res, items) {
        const cv = $('chart-planck');
        const pts = items.map(it => ({ x: P.freqOf(it.lambda) / 1e14, y: it.v0, color: color(it.led) }));
        let xmin = 3, xmax = 8;
        if (pts.length) { xmin = Math.min(...pts.map(p => p.x)) - 0.3; xmax = Math.max(...pts.map(p => p.x)) + 0.3; }
        if (state.origin) xmin = 0;
        const theory = x => P.H_TRUE * x * 1e14 / P.E_CHARGE;
        const lines = [{ pts: [{ x: xmin, y: theory(xmin) }, { x: xmax, y: theory(xmax) }], color: '#aaa', dash: [6, 4], width: 1.5 }];
        if (res) {
            const fy = x => res.fit.slope * x * 1e14 + res.fit.intercept;
            lines.push({ pts: [{ x: xmin, y: fy(xmin) }, { x: xmax, y: fy(xmax) }], color: '#007bff', width: 2 });
        }
        const ys = pts.map(p => p.y).concat(lines.flatMap(l => l.pts.map(p => p.y)));
        let ymin = Math.min(...ys), ymax = Math.max(...ys);
        const pad = (ymax - ymin) * 0.08 || 0.5;
        ymin = state.origin ? Math.min(0, ymin) : ymin - pad; ymax += pad;
        drawChart(cv, { xmin, xmax, ymin, ymax, xd: 1, xl: '진동수 f (10¹⁴ Hz)', yl: '문턱 전압 V₀ (V)', pts, lines });
    }

    // ---------- 5. 내보내기 ----------
    function download(name, text, type) {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob(['﻿' + text], { type }));
        a.download = name;
        document.body.appendChild(a); a.click(); a.remove();
    }
    $('btn-csv').addEventListener('click', () => {
        // 다른 노트북·파일에서 불러온 값도 함께 (from 칸에 출처, 내가 잰 값은 빈칸)
        const rows = ['led,wavelength_nm,frequency_1e14Hz,method,voltage_V,current_mA,resistor_voltage_V,resistor_ohm,source,from'];
        const q = s => '"' + String(s).replace(/"/g, '""') + '"';
        for (const l of state.leds) {
            const f = (P.freqOf(l.lambda) / 1e14).toFixed(4);
            for (const p of view(l).iv) rows.push([q(l.name), l.lambda, f, 'current', p.v, p.i, p.vr != null ? p.vr : '', p.r != null ? p.r : '', p.src === 'sensor' ? 'sensor' : p.src === 'sim' ? 'sim' : 'multimeter', q(p.from || '')].join(','));
            for (const v of l.glow) rows.push([q(l.name), l.lambda, f, 'glow', v, '', '', '', 'eye', ''].join(','));
            for (const k of Object.keys(l.ext || {})) for (const v of l.ext[k].glow || []) rows.push([q(l.name), l.lambda, f, 'glow', v, '', '', '', 'eye', q(l.ext[k].label || k)].join(','));
        }
        download('planck-led.csv', rows.join('\n'), 'text/csv');
    });
    $('btn-copy').addEventListener('click', async () => {
        const { rows, res } = analysis();
        const lines = [['LED', '파장(nm)', '진동수(1e14 Hz)', '문턱전압 V0 (V) [' + methodName(state.method) + ']', '계산에 사용'].join('\t')];
        for (const { led, t } of rows) lines.push([led.name, led.lambda, (P.freqOf(led.lambda) / 1e14).toFixed(4), t.error ? '' : t.v0.toFixed(4), led.fit ? 'O' : 'X'].join('\t'));
        if (res) {
            lines.push('');
            lines.push(['플랑크 상수 h (J·s)', res.h.toExponential(4)].join('\t'));
            if (res.sH != null) lines.push(['표준오차 (J·s)', res.sH.toExponential(2)].join('\t'));
            lines.push(['기준값과 차이 (%)', res.errorPct.toFixed(2)].join('\t'));
            lines.push(['적합', state.origin ? '원점 통과' : '절편 있음'].join('\t'));
        }
        try {
            await navigator.clipboard.writeText(lines.join('\n'));
            $('copy-status').textContent = '복사함. 시트에서 A1 을 선택하고 붙여넣기(Ctrl+V) 하기.';
        } catch (e) {
            $('copy-status').textContent = '복사하지 못함. CSV 다운로드를 이용하기.';
        }
    });
    $('btn-clear-all').addEventListener('click', async () => {
        if (!await LabKit.confirm('모든 LED 의 측정값을 지울까?', { text: 'LED 목록과 파장은 남음.', ok: '모두 지우기', danger: true })) return;
        state.leds.forEach(l => { l.iv = []; l.glow = []; l.ext = {}; });
        save(); renderAll();
    });

    // ---------- 1. 설정 이벤트 ----------
    $('bat-v').addEventListener('input', e => { state.bat = e.target.value.trim(); save(); renderSetup(); });
    document.querySelectorAll('[data-bat]').forEach(b => b.addEventListener('click', () => {
        state.bat = b.dataset.bat; $('bat-v').value = state.bat; save(); renderSetup();
    }));
    $('sel-imax').addEventListener('change', e => { state.iMax = e.target.value; save(); renderSetup(); });
    $('sel-pot').addEventListener('change', e => { state.pot = e.target.value; save(); renderSetup(); });
    $('sel-rs').addEventListener('change', e => { state.rs = e.target.value; save(); renderSetup(); });
    $('rs-custom').addEventListener('input', e => { state.rsCustom = e.target.value; save(); renderSetup(); });

    // ---------- 7. 결론 및 분석: 기준별 결과 요약 ----------
    function fitFor(m, origin) {
        const items = usedLeds().filter(l => l.fit)
            .map(l => ({ lambda: l.lambda, t: thr(l, m) }))
            .filter(x => !x.t.error)
            .map(x => ({ lambda: x.lambda, v0: x.t.v0 }));
        return { n: items.length, res: P.planckFit(items, { origin }) };
    }
    function renderConclusion() {
        const rows = [
            { name: '⚡ 전류 기준 (본 실험)', ...fitFor('current', false), slopeInfo: true },
            { name: '⚡ 전류 기준, 원점을 지나는 직선', ...fitFor('current', true) },
            { name: '💡 빛 기준 (비교 실험)', ...fitFor('glow', false), slopeInfo: true }
        ];
        const cell = r => {
            if (!r.res) return '<td colspan="4" class="note">' + (r.n ? 'LED ' + r.n + '개 — 2개 이상 필요' : '측정하지 않음') + '</td>';
            const err = Math.abs(r.res.errorPct);
            return '<td><b>' + (r.res.h / 1e-34).toFixed(2) + '</b></td><td>' + err.toFixed(1) + ' %</td>' +
                '<td>' + (r.res.fit.r2 != null ? r.res.fit.r2.toFixed(3) : '–') + '</td>' +
                '<td>' + (r.slopeInfo ? r.res.fit.intercept.toFixed(2) + ' V' : '0') + '</td>';
        };
        let html = '<div class="tbl-wrap" style="max-height:none"><table class="sum-table"><thead><tr><th>기준</th><th>h (×10⁻³⁴ J·s)</th><th>오차율</th><th>R²</th><th>절편</th></tr></thead><tbody>' +
            rows.map(r => '<tr><td>' + r.name + (r.res ? ' <span class="note">(LED ' + r.n + '개)</span>' : '') + '</td>' + cell(r) + '</tr>').join('') +
            '</tbody></table></div>';
        const [cur, , glow] = rows;
        const notes = [];
        if (cur.res && glow.res) {
            const better = Math.abs(cur.res.errorPct) <= Math.abs(glow.res.errorPct) ? '전류 기준' : '빛 기준';
            notes.push('두 기준 중 기준값에 더 가까운 것: <b>' + better + '</b>. 표 1 의 V₀ 와 \'비교\' 칸을 색깔별로 비교해 보기. 어느 색에서 차이가 큰가?');
        }
        if (cur.res) notes.push('기준값 h = 6.626 × 10⁻³⁴ J·s. 이론대로라면 절편은 0 V 임. 우리 결과의 절편은 ' + cur.res.fit.intercept.toFixed(2) + ' V 임.');
        else notes.push('5. 데이터 수집에서 LED 2개 이상(3개 이상 추천)을 측정하면 결과가 여기에 요약됨.');
        html += '<p class="note">' + notes.join('<br>') + '</p>';
        $('concl-sum').innerHTML = html;
    }

    // ---------- 조 공유 · 수업 참여: 공통 부품 js/class-share.js (docs/class-share.md) ----------
    // 플랑크는 전용 시트(planck 탭, LED 하나 = 한 줄)를 쓰므로 보내기·불러오기만 이 실험 방식으로 바꿔 끼운다.
    // 다른 노트북·CSV 에서 불러온 값은 LED 의 ext[출처] 에 따로 둔다 (js/planck-cloud.js)
    const PCF = window.PendulumCloud;
    const newLedId = () => 'x' + Date.now().toString(36) + Math.floor(Math.random() * 1000);
    let share = null;
    function myPoints() { return state.leds.reduce((n, l) => n + l.iv.length + l.glow.length, 0); }
    function initShare() {
        if (!window.ClassShare || !PCF) return null;
        return window.ClassShare.init({
            exp: 'planck',
            barMount: '#class-bar-mount', shareMount: '#share-mount',
            csvHint: '6. 실험 결과 → CSV 다운로드',
            legacyMeKey: 'planck-class:v1',
            sendButtons: ['#btn-send2'],
            store: { load: () => state.share, save: o => { state.share = o; save(); } },
            getStep: () => state.tab,
            getPoints: myPoints,
            // 수업: 재거나 지우면 조금 뒤 바뀐 LED 만 저절로 선생님께. V₀ · h 는 계산 기준과 '사용' 표시에도 달려 있어 함께 봄
            autoSend: {
                delay: 3000,
                items: () => state.leds.filter(l => l.iv.length + l.glow.length).map(l => ({ id: l.id, sig: JSON.stringify([l.name, l.lambda, l.on, l.fit, l.iv, l.glow, state.curMode, state.iMin, state.iRef].concat(classSum() ? [classSum()] : [])) })),   // 반 전체 값을 모으면 함께 보내는 h 가 바뀌므로 한 번 더 보냄
                what: () => '측정 ' + myPoints() + '점'
            },
            pollWhen: () => ['data', 'result', 'conclusion'].includes(state.tab),
            async send(ctx) {
                const cur = fitFor('current', false).res, gl = fitFor('glow', false).res;
                const b = PCL.buildPayloads({
                    group: ctx.group, device: ctx.device, leds: state.leds.concat((state.gone || []).map(g => Object.assign({ iv: [], glow: [] }, g))), sent: ctx.sent,
                    v0: (led, m) => { const t = thr(noClass(led), m);   // 우리 조가 보내는 V₀ 에는 다른 조 값이 섞이지 않게
                        return t.error ? null : t.v0; },
                    summary: { hCurrent: cur ? cur.h / 1e-34 : null, errorPct: cur ? cur.errorPct : null, r2: cur ? cur.fit.r2 : null, hGlow: gl ? gl.h / 1e-34 : null },
                    curMode: state.curMode, iMin: state.iMin
                }, PCF.isGroupCode);
                if (b.error) return { ok: false, error: b.error };
                if (ctx.only) {   // 저절로 보낼 때: 바뀐 LED 와 지운 LED 만
                    const keep = ctx.only.map(id => PCL.rowId(ctx.device, id)), all = state.leds.filter(l => l.iv.length + l.glow.length).map(l => PCL.rowId(ctx.device, l.id));
                    b.payloads = b.payloads.filter(p => keep.includes(p.id) || !all.includes(p.id));
                }
                let done = 0;
                const ids = [], cleared = [];   // cleared: 빈 줄로 비운 것 (한 번이면 끝)
                for (const pl of b.payloads) {
                    ctx.progress(done + 1, b.payloads.length);
                    const r = await PCF.save(ctx.url, pl);
                    if (!r.ok) return { ok: false, error: r.error, done, ids, cleared };
                    done++; (pl.nIV + pl.nGlow ? ids : cleared).push(pl.id);
                }
                state.gone = (state.gone || []).filter(g => !cleared.includes(PCL.rowId(ctx.device, g.id)));
                return { ok: true, done, ids, cleared, label: 'LED ' + done + '개의 측정값' };
            },
            async pull(ctx) {
                const r = await PCF.list(ctx.url + (ctx.url.indexOf('?') >= 0 ? '&' : '?') + 'exp=' + PCL.EXP, ctx.group);
                if (!r.ok) return r;
                const res = PCL.applyEntries(state.leds, PCL.entriesFromServer(r.items, ctx.device), newLedId);
                if (res.changed) { save(); renderAll(); }
                const others = new Set((r.items || []).map(x => String(x.device)).filter(d => d !== ctx.device)).size;
                return { ok: true, changed: res.changed, others, points: res.points, newItems: res.newLeds };
            },
            async csvImport(files) {
                const msgs = [];
                let changed = false;
                for (const f of files) {
                    const r = PCL.parseCsv(await f.text());
                    if (r.error) { msgs.push('⚠ ' + esc(f.name) + ': ' + esc(r.error)); continue; }
                    // 이 노트북에서 잰 값과 똑같은 점은 빼고 (내가 받은 CSV 를 다시 불러온 경우)
                    r.entries.forEach(en => {
                        const led = PCL.findLed(state.leds, null, en.name, en.lambda);
                        if (!led) return;
                        en.iv = en.iv.filter(p => !led.iv.some(q => q.v === p.v && Math.abs(q.i - p.i) < 1e-9));
                        en.glow = en.glow.filter(v => !led.glow.includes(v));
                    });
                    const res = PCL.applyEntries(state.leds, r.entries.map(en => Object.assign(en, { src: 'f:' + f.name, label: '파일 ' + f.name })), newLedId);
                    changed = changed || res.changed;
                    msgs.push('✅ ' + esc(f.name) + ': 측정값 ' + res.points + '개를 합침' + (res.newLeds ? ' (새 LED ' + res.newLeds + '개)' : '') + '.');
                }
                if (changed) { save(); renderAll(); }
                return { html: msgs.join('<br>'), error: msgs.some(m => m.startsWith('⚠')) };
            },
            incomingCount: () => state.leds.reduce((n, l) => n + PCL.extCount(l), 0),
            clearIncoming() { state.leds.forEach(l => { l.ext = {}; }); save(); renderAll(); }
        });
    }
    $('btn-send2').addEventListener('click', () => {
        if (!share) return;
        if (!PCF.isGroupCode(share.group())) { $('send2-status').textContent = '먼저 5. 데이터 수집 아래쪽 \'👥 조 공유\'에서 조 코드를 정하기.'; return; }
        share.send('#send2-status');
    });

    function renderAll() {
        renderSetup();
        renderLeds();
        renderMeasure();
        renderResults();
        renderConclusion();
        if (share) { share.render(); share.changed(); }
    }

    // ---------- 입력 중인 값 ----------
    function saveDraft() {
        state.draft = { v: $('in-v').value, i: $('in-i').value, vr: $('in-vr').value, gv: $('in-gv').value };
        save();
    }
    ['in-v', 'in-i', 'in-vr', 'in-gv'].forEach(id => $(id).addEventListener('input', saveDraft));

    // ---------- 탭 ----------
    const TABS = ['purpose', 'theory', 'materials', 'procedure', 'data', 'result', 'conclusion'];
    // 단계 탭: 공통 부품 LabUI.initSteps (7단계 / 가설연역 6단계, docs/inquiry-types-design.md). 페이지 쪽은 7단계 패널 키만 안다
    let steps = null;
    function onStep(t) {
        if (!TABS.includes(t)) t = 'purpose';
        state.tab = t;
        save();
        renderAll();   // 숨겨져 있던 그래프는 보일 때 크기에 맞춰 다시 그린다
        if (share) share.stepChanged();   // 수업 참여 중이면 선생님께 지금 단계를 알림
    }
    function showTab(t, scroll) {
        if (!steps) steps = window.LabUI && LabUI.initSteps({ key: 'planck-led', start: t, onShow: onStep, flows: true });
        else steps.show(t, scroll);
    }

    // 저장된 값을 화면 입력 칸에 넣기
    function applyControls() {
        $('sel-pot').value = state.pot;
        $('sel-rs').value = state.rs;
        $('rs-custom').value = state.rsCustom;
        $('bat-v').value = state.bat;
        $('ivy-min').value = state.ivYmin;
        $('ivy-max').value = state.ivYmax;
        $('sel-imax').value = state.iMax;
        $('in-v').value = state.draft.v;
        $('in-i').value = state.draft.i;
        $('in-vr').value = state.draft.vr;
        $('r-meas').value = state.rMeas;
        $('in-gv').value = state.draft.gv;
    }

    load();
    applyControls();
    share = initShare();
    showTab(state.tab);
    // 같은 브라우저의 다른 창(탭)에서 바꾼 내용을 따라간다. 그렇지 않으면 이 창이 저장할 때 다른 창의 기록을 덮어쓴다.
    window.addEventListener('storage', e => {
        if (PRESENT || e.key !== STORE_KEY) return;
        load();
        applyControls();
        showTab(state.tab);
    });
    let resizeTimer = null;
    window.addEventListener('resize', () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(() => { renderMeasure(); renderResults(); }, 150); });
})();
