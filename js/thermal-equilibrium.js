// 열평형 실험 화면 (projects/thermal-equilibrium.html)
// 7단계 + 가설연역 6단계 (flows: true), 중3 기본 + 고2 심화 탐구
// 무선 센서 2대(센서 A 작은 비커 · 센서 B 큰 비커) — 해석 도구 등록 센서 + 라즈베리파이 피코 환경 센서 + 표준 BLE/Vernier + 시뮬레이션
// 뼈대(머리 한 줄 · 단계 탭 · 이전/다음 단추 · 두 칸)는 실험 틀(js/kit/frame.js)이 그림. 그래프 둘은 그래프 칸 블록(공통 그래프 js/lab-chart.js),
// 5-4 저장한 회차는 회차 목록 블록(js/kit/runs.js). 맨 아래 '초기화'에서 LabKit.frame 을 부름 (docs/kit.md)
(function () {
    'use strict';
    const M = window.ThermalMath;
    const REG = window.BleSensorRegistry;
    const $ = id => document.getElementById(id);
    const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const fmt = (v, d) => (v == null || !Number.isFinite(Number(v)) ? '–' : Number(v).toFixed(d == null ? 1 : d));
    const STORE_KEY = 'thermal-eq:v1';
    const COLORS = ['#c62828', '#1565c0', '#2e7d32', '#ef6c00', '#6a1b9a', '#00838f'];

    const state = {
        tab: 'purpose',
        runs: [],           // 저장된 회차 [{ no, title, meta, samples:[{t,t1,t2}], markers:[{t,text}], at }]
        ext: {},            // 조 공유로 받은 회차
        sent: {},           // 수업에서 선생님께 보낸 회차 { r1: { at, sig } }
        share: null,
        sensorOptions: [],  // BleSensorRegistry.loadOptionsFor('thermal') 결과
        importedProfiles: [],
        slots: {
            A: { handle: null, temp: null, name: '' },
            B: { handle: null, temp: null, name: '' }
        },
        sim: { active: false, engine: null, timer: null },
        live: {
            recording: false,
            timer: null,
            tStartMs: 0,
            elapsedOffset: 0,
            samples: [],
            markers: []
        },
        comparePicked: {}
    };

    let share = null, lab = null;   // lab = 실험 틀 (맨 아래 초기화에서 LabKit.frame 이 돌려줌)
    // 블록이 돌려준 것(그래프 칸 · 회차 목록). 틀이 서기 전(단계 탭이 처음 화면을 고르는 때)에는 null — 틀이 선 뒤 다시 그림
    const part = key => { const b = lab && lab.block(key); return b ? b.part : null; };

    function loadState() {
        try {
            const d = JSON.parse(localStorage.getItem(STORE_KEY) || 'null');
            if (d) {
                state.runs = Array.isArray(d.runs) ? d.runs : [];
                state.ext = d.ext && typeof d.ext === 'object' ? d.ext : {};
                state.share = d.share || null;
                state.sent = d.sent && typeof d.sent === 'object' ? d.sent : {};
            }
        } catch (e) { /* 저장 무시 */ }
    }
    function saveState() {
        try {
            localStorage.setItem(STORE_KEY, JSON.stringify({
                runs: state.runs, ext: state.ext, share: state.share, sent: state.sent
            }));
        } catch (e) { /* 저장 한도 무시 */ }
    }
    function nextRunNo() {
        return state.runs.reduce((mx, r) => Math.max(mx, r.no || 0), 0) + 1;
    }

    function readMeta() {
        return {
            m1: Math.max(1, Number($('inM1').value) || 100),
            liquid1: $('inLiq1').value || 'water',
            m2: Math.max(1, Number($('inM2').value) || 100),
            liquid2: $('inLiq2').value || 'water',
            vessel: $('inVessel').value.trim() || '유리 비커',
            roomT: Number.isFinite(Number($('inRoomT').value)) ? Number($('inRoomT').value) : 22,
            beakerMat: $('inBeakerMat').value || 'none',
            cup1Mass: Math.max(0, Number($('inCup1Mass').value) || 0),
            cup2Mass: Math.max(0, Number($('inCup2Mass').value) || 0)
        };
    }

    function applyMetaToForm(m) {
        if (!m) return;
        if (m.m1 != null) $('inM1').value = m.m1;
        if (m.liquid1) $('inLiq1').value = m.liquid1;
        if (m.m2 != null) $('inM2').value = m.m2;
        if (m.liquid2) $('inLiq2').value = m.liquid2;
        if (m.vessel != null) $('inVessel').value = m.vessel;
        if (m.roomT != null) $('inRoomT').value = m.roomT;
    }

    // ---------- 무선 센서 목록 (해석 도구 체크된 센서 + 라즈베리파이 피코 환경 센서) ----------
    async function refreshSensorOptions(preferredName) {
        if (!REG) return;
        const prevA = $('selSensorA').value;
        const prevB = $('selSensorB').value;
        const res = await REG.loadOptionsFor('thermal', {
            includePico: true,
            includeAutoStd: true,
            includeScienceCube: true,
            labStore: window.LabStore
        });
        // JSON 으로 방금 불러온 규칙도 병합
        const options = res.options.slice();
        state.importedProfiles.forEach(dec => {
            if (!options.some(o => o.kind === 'decoder' && o.name === dec.name)) {
                options.unshift({
                    id: 'decoder:' + REG.slugify(dec.name),
                    kind: 'decoder',
                    name: dec.name,
                    source: 'file',
                    badge: 'JSON 파일',
                    decoder: dec
                });
            }
        });
        state.sensorOptions = options;
        const decoderCount = options.filter(o => o.kind === 'decoder').length;
        $('sensorListNote').textContent = decoderCount > 0
            ? '블루투스 센서 해석 도구에서 열평형 실험에 등록된 센서 ' + decoderCount + '종과 라즈베리파이 피코 환경 센서를 바로 연결할 수 있습니다.'
            : '라즈베리파이 피코 환경 센서 및 표준 BLE 온도를 연결할 수 있습니다. 시판 무선 센서는 블루투스 센서 해석 도구에서 "열평형 실험"에 체크해 등록하면 여기에 자동 표시됩니다.';

        const optsHtml = options.map(o =>
            '<option value="' + esc(o.id) + '">' + esc(o.name) + (o.badge ? ' [' + esc(o.badge) + ']' : '') + '</option>'
        ).join('');
        $('selSensorA').innerHTML = optsHtml;
        $('selSensorB').innerHTML = optsHtml;

        const pickByName = name => {
            const hit = options.find(o => o.name === name);
            return hit ? hit.id : '';
        };
        const targetId = preferredName ? pickByName(preferredName) : '';
        if (targetId) {
            $('selSensorA').value = targetId;
            $('selSensorB').value = targetId;
        } else {
            if (prevA && options.some(o => o.id === prevA)) $('selSensorA').value = prevA;
            if (prevB && options.some(o => o.id === prevB)) $('selSensorB').value = prevB;
        }
    }

    function optionById(id) {
        return state.sensorOptions.find(o => o.id === id) || null;
    }

    function updateSlotUi(slot) {
        const s = state.slots[slot];
        const connected = !!s.handle || state.sim.active;
        $('cardSensor' + slot).classList.toggle('connected', connected);
        $('temp' + slot).textContent = s.temp != null && Number.isFinite(s.temp) ? s.temp.toFixed(2) + ' °C' : '--.- °C';
        $('btnDisc' + slot).disabled = !s.handle;
        $('btnConn' + slot).disabled = state.sim.active;
        const ready = state.sim.active || !!(state.slots.A.handle || state.slots.B.handle);
        $('btnRec').disabled = !ready && !state.live.recording;
        $('btnAddMarker').disabled = !state.live.recording;
        $('btnSaveRun').disabled = state.live.samples.length < 2;
    }

    async function connectSlot(slot) {
        if (state.sim.active) return;
        if (window.BleHelp && !window.BleHelp.guard()) return;
        const opt = optionById($('selSensor' + slot).value);
        if (!opt) { $('status' + slot).textContent = '⚠️ 연결할 센서를 먼저 선택하세요.'; return; }
        disconnectSlot(slot, true);
        $('status' + slot).textContent = '⏳ 연결 준비 중…';
        try {
            const handle = await REG.connectTempSensor(opt, {
                intervalMs: Number($('inInterval').value) || 1000,
                onStatus: txt => { $('status' + slot).textContent = txt; },
                onValue: tempC => {
                    state.slots[slot].temp = tempC;
                    updateSlotUi(slot);
                },
                onDisconnect: reason => {
                    state.slots[slot].handle = null;
                    $('status' + slot).textContent = '⚠️ ' + (reason || '연결이 끊겼습니다.');
                    updateSlotUi(slot);
                }
            });
            state.slots[slot].handle = handle;
            state.slots[slot].name = handle.deviceName || opt.name;
            $('status' + slot).textContent = '✅ 연결됨: ' + handle.deviceName + ' (' + handle.channelLabel + ')';
            updateSlotUi(slot);
        } catch (err) {
            const cancel = err && (err.name === 'NotFoundError' || /cancel|선택하지/i.test(err.message || ''));
            $('status' + slot).textContent = cancel ? '기기를 고르지 않았어요.' : '⚠️ 연결 실패: ' + (err && err.message || err);
            updateSlotUi(slot);
        }
    }

    function disconnectSlot(slot, quiet) {
        const s = state.slots[slot];
        if (s.handle) {
            try { s.handle.disconnect(); } catch (e) {}
            s.handle = null;
        }
        if (!quiet) $('status' + slot).textContent = '연결 해제됨';
        updateSlotUi(slot);
    }

    // ---------- 시뮬레이션 (센서 없이 수업 시연·연습) ----------
    function populateSimPresets() {
        const sel = $('simPreset');
        sel.innerHTML = Object.keys(M.SIM_PRESETS).map(k =>
            '<option value="' + esc(k) + '">' + esc(M.SIM_PRESETS[k].name) + '</option>'
        ).join('');
    }
    function stopSimulation() {
        clearInterval(state.sim.timer);
        state.sim.timer = null;
        state.sim.active = false;
        state.sim.engine = null;
        $('btnSimToggle').textContent = '▶ 시뮬레이션 켜기';
        $('statusA').textContent = state.slots.A.handle ? $('statusA').textContent : '대기 중';
        $('statusB').textContent = state.slots.B.handle ? $('statusB').textContent : '대기 중';
        if (state.live.recording) stopRecording();
        updateSlotUi('A');
        updateSlotUi('B');
    }
    function startSimulation() {
        disconnectSlot('A', true);
        disconnectSlot('B', true);
        const key = $('simPreset').value || 'equal';
        const preset = M.SIM_PRESETS[key] || M.SIM_PRESETS.equal;
        applyMetaToForm(preset);
        if (!$('inRunTitle').value.trim()) $('inRunTitle').value = '시뮬레이션 · ' + preset.name.replace(/^[①-⑤]\s*/, '').slice(0, 24);
        state.sim.engine = M.createSimulator(key);
        state.sim.active = true;
        const cur = state.sim.engine.current();
        state.slots.A.temp = cur.t1;
        state.slots.B.temp = cur.t2;
        $('statusA').textContent = '🧪 시뮬레이션 (작은 비커 · ' + M.liquidOf(preset.liquid1).name + ' ' + preset.m1 + 'g)';
        $('statusB').textContent = '🧪 시뮬레이션 (큰 비커 · ' + M.liquidOf(preset.liquid2).name + ' ' + preset.m2 + 'g)';
        $('btnSimToggle').textContent = '■ 시뮬레이션 끄기';
        updateSlotUi('A');
        updateSlotUi('B');
        updateLiveStats();
    }

    // ---------- 실시간 측정 & 그래프 ----------
    // 공통 그래프(js/lab-chart.js)로 그림 — 5-3 카드의 그래프 칸 블록(이름표 live)
    function updateLiveChart() {
        const g = part('live');
        if (!g) return;
        const pts = state.live.samples;
        const series = [
            { label: '작은 비커 T₁', color: '#e53935', width: 2.4, dots: 2, pts: pts.map(p => ({ x: p.t, y: p.t1 })) },
            { label: '큰 비커 T₂', color: '#1e88e5', width: 2.4, dots: 2, pts: pts.map(p => ({ x: p.t, y: p.t2 })) }
        ];
        if (pts.length) {
            const a = M.analyzeRun(pts, readMeta());
            const tMax = Math.max(10, pts[pts.length - 1].t);
            if (a.tTheory != null) series.push({ label: '이론 열평형 온도', color: '#2e7d32', width: 1.8, dash: [6, 5], tip: false, pts: [{ x: 0, y: a.tTheory }, { x: tMax, y: a.tTheory }] });
        }
        g.draw({
            x: { label: '시간 (s)', zero: true }, y: { label: '온도 (°C)' }, series, legend: true,
            empty: '▶ 측정 시작을 누르면 두 온도 곡선이 여기에 그려져요.', title: '실시간 온도 변화', file: '열평형-실시간',
            tip: (p, sr) => sr.label + ' · ' + fmt(p.x, 1) + ' s, ' + fmt(p.y, 2) + ' °C'
        });
    }

    function updateLiveStats() {
        const pts = state.live.samples;
        $('stCount').textContent = String(pts.length);
        $('btnSaveRun').disabled = pts.length < 2;
        if (!pts.length) {
            $('stTime').textContent = '0.0 s';
            $('stDiff').textContent = '–';
            $('stTheory').textContent = '–';
            $('stEq').textContent = state.live.recording ? '측정 중…' : '측정 전';
            $('stEqBox').classList.remove('eq-ok');
            return;
        }
        const last = pts[pts.length - 1];
        const a = M.analyzeRun(pts, readMeta());
        $('stTime').textContent = last.t.toFixed(1) + ' s';
        $('stDiff').textContent = Math.abs(last.t1 - last.t2).toFixed(2) + ' °C';
        $('stTheory').textContent = a.tTheory != null ? a.tTheory.toFixed(1) + ' °C' : '–';
        if (a.reached) {
            $('stEq').textContent = '⚖️ 도달 (' + a.tEq.toFixed(1) + ' °C)';
            $('stEqBox').classList.add('eq-ok');
        } else {
            $('stEq').textContent = state.live.recording ? '진행 중…' : '일시 정지';
            $('stEqBox').classList.remove('eq-ok');
        }
    }

    function pushLivePoint(t, t1, t2) {
        if (!Number.isFinite(t1) || !Number.isFinite(t2)) return;
        state.live.samples.push({ t: M.round(t, 2), t1: M.round(t1, 2), t2: M.round(t2, 2) });
        updateLiveStats();
        updateLiveChart();
    }

    function startRecording() {
        if (state.live.recording) return;
        const intervalMs = Math.max(250, Number($('inInterval').value) || 1000);
        state.live.recording = true;
        $('btnRec').textContent = '⏸ 일시 정지';
        $('btnRec').className = 'danger';
        $('btnAddMarker').disabled = false;
        $('liveMsg').textContent = '🔴 실시간 기록 중… 두 온도 곡선이 만나 열평형에 도달할 때까지 지켜보세요.';

        if (state.sim.active && state.sim.engine) {
            if (!state.live.samples.length) {
                const c0 = state.sim.engine.current();
                pushLivePoint(0, c0.t1, c0.t2);
            }
            const tickMs = 200;
            state.live.timer = setInterval(() => {
                const speed = Math.max(1, Number($('simSpeed').value) || 5);
                const dtSim = (tickMs / 1000) * speed;
                const p = state.sim.engine.step(dtSim);
                state.slots.A.temp = p.t1;
                state.slots.B.temp = p.t2;
                updateSlotUi('A');
                updateSlotUi('B');
                pushLivePoint(p.t, p.t1, p.t2);
            }, tickMs);
        } else {
            state.live.tStartMs = Date.now();
            const take = () => {
                const t = state.live.elapsedOffset + (Date.now() - state.live.tStartMs) / 1000;
                const t1 = state.slots.A.temp;
                const t2 = state.slots.B.temp;
                if (Number.isFinite(t1) && Number.isFinite(t2)) {
                    pushLivePoint(t, t1, t2);
                } else {
                    $('liveMsg').textContent = '⏳ 센서 A·B 둘 다 온도가 들어와야 기록됩니다. 두 센서 연결 상태를 확인하세요.';
                }
            };
            take();
            state.live.timer = setInterval(take, intervalMs);
        }
        updateLiveStats();
    }

    function stopRecording() {
        if (!state.live.recording) return;
        clearInterval(state.live.timer);
        state.live.timer = null;
        if (!state.sim.active && state.live.tStartMs) {
            state.live.elapsedOffset += (Date.now() - state.live.tStartMs) / 1000;
        }
        state.live.recording = false;
        $('btnRec').textContent = '▶ 측정 계속';
        $('btnRec').className = 'good';
        $('btnAddMarker').disabled = true;
        updateLiveStats();
    }

    function clearLive() {
        stopRecording();
        state.live.samples = [];
        state.live.markers = [];
        state.live.elapsedOffset = 0;
        $('btnRec').textContent = '▶ 측정 시작';
        $('liveMsg').textContent = '';
        if (state.sim.active) {
            const key = $('simPreset').value || 'equal';
            state.sim.engine = M.createSimulator(key);
            const c0 = state.sim.engine.current();
            state.slots.A.temp = c0.t1;
            state.slots.B.temp = c0.t2;
            updateSlotUi('A');
            updateSlotUi('B');
        }
        updateLiveStats();
        updateLiveChart();
    }

    function saveCurrentRun() {
        if (state.live.samples.length < 2) {
            $('liveMsg').textContent = '⚠️ 2개 이상의 점이 기록되어야 회차를 저장할 수 있어요.';
            return;
        }
        stopRecording();
        const no = nextRunNo();
        const meta = readMeta();
        const title = $('inRunTitle').value.trim() || ('회차 ' + no + ' (' + meta.m1 + 'g : ' + meta.m2 + 'g)');
        const run = {
            no,
            title,
            meta,
            samples: state.live.samples.slice(),
            markers: state.live.markers.slice(),
            at: new Date().toISOString()
        };
        state.runs.push(run);
        state.comparePicked['m:' + no] = true;
        saveState();
        $('inRunTitle').value = '';
        $('liveMsg').textContent = '✅ "' + title + '" 회차를 저장했어요! ①·② 조건 모두 같은 조건으로 두 번씩 재요. 다 쟀으면 6. 결과로 가요.';
        renderRuns();
        renderResults();
        sendToTeacher();
    }

    // ---------- 저장 회차 & 결과 표·그래프 ----------
    function allRuns() {
        const list = state.runs.map(r => Object.assign({ _key: 'm:' + r.no, _mine: true }, r));
        Object.keys(state.ext || {}).forEach(k => {
            list.push(Object.assign({ _key: 'e:' + k, _mine: false }, state.ext[k]));
        });
        return list;
    }

    // ---------- 수업(?c=)이면 회차를 저장·불러오기·지울 때 선생님께 저절로 보내기 ----------
    // (ClassShare autoSendOnSave: 수업일 때만 켬. 보낸 상태는 회차 목록에 '✅ 선생님께 보냄')
    const IN_CLASS = !!new URLSearchParams(location.search).get('c');
    const sendRun = { busy: false, err: '' };
    const runSig = r => String(r.title || '') + '|' + ((r.samples || []).length);
    function sendToTeacher(again) {
        if (!share) return Promise.resolve(null);
        if (!IN_CLASS) return share.saved();
        sendRun.busy = true; sendRun.err = ''; renderRuns();
        return (again ? share.sendPicked() : share.saved()).then(r => {
            sendRun.busy = false;
            if (r && r.busy) { setTimeout(() => sendToTeacher(true), 1500); sendRun.busy = true; return r; }
            if (r && r.ok && !r.skipped) {
                const at = new Date().toISOString(), pre = String(share.device() || '') + '-';
                const itemId = id => (String(id).indexOf(pre) === 0 ? String(id).slice(pre.length) : String(id));   // 줄 id = 기기-회차 id
                (r.ids || []).map(itemId).forEach(id => {
                    const run = state.runs.find(x => 'r' + x.no === id);
                    if (run) state.sent[id] = { at, sig: runSig(run) };
                });
                (r.cleared || []).map(itemId).forEach(id => { delete state.sent[id]; });
                saveState();
            } else if (r && !r.ok) {
                sendRun.err = r.error ? String(r.error) : '수업 참여(조·번호)를 먼저 고르세요.';
            }
            renderRuns();
            return r;
        }, () => { sendRun.busy = false; sendRun.err = '인터넷 연결을 확인하세요.'; renderRuns(); });
    }
    function isSent(r) { const x = state.sent && state.sent['r' + r.no]; return !!(x && x.sig === runSig(r)); }
    // 보냄 표시는 머리 한 줄의 '보내기 상태' 자리에 (수업으로 들어온 화면에서만 글이 생김)
    function renderSent() {
        const el = $('sentLine'); if (!el) return;
        el.textContent = '';
        if (!IN_CLASS || !state.runs.length) return;
        const unsent = state.runs.filter(r => !isSent(r)).length;
        const say = (cls, sent, text) => { const sp = document.createElement('span'); sp.className = 'th-sent' + (cls ? ' ' + cls : ''); if (sent) sp.dataset.sent = sent; sp.textContent = text; el.appendChild(sp); };
        if (sendRun.busy) say('', 'busy', '📤 선생님께 보내는 중…');
        else if (!unsent) say('ok', 'ok', '✅ 선생님께 보냄 · 내 회차 ' + state.runs.length + '개');
        else {
            say('err', 'no', '⚠ 회차 ' + unsent + '개를 아직 못 보냈어요' + (sendRun.err ? ' — ' + sendRun.err : ''));
            const b = document.createElement('button'); b.type = 'button'; b.id = 'btnResend'; b.className = 'secondary'; b.textContent = '📤 다시 보내기'; el.appendChild(b);
        }
    }

    // ---------- 5-4 저장한 회차 (회차 목록 블록: 카드 줄 → 누르면 자세히 · CSV · 지우기) ----------
    function removeRuns(list) {
        const gone = list.slice();
        gone.forEach(r => { delete state.sent['r' + r.no]; });
        state.runs = state.runs.filter(r => gone.indexOf(r) < 0);
        saveState(); renderRuns(); renderResults(); sendToTeacher();
        // ↶ 되돌리기: 지운 회차를 제자리(번호 순)에 되살리고 선생님께도 다시 보냄(보냄 표시는 다시 보내기가 끝나야 붙음).
        // 그 사이 같은 번호의 새 회차가 생겼으면 새 번호로
        return () => {
            gone.forEach(r => { if (state.runs.some(x => x.no === r.no)) r.no = nextRunNo(); state.runs.push(r); });
            state.runs.sort((a, b) => a.no - b.no);
            saveState(); renderRuns(); renderResults(); sendToTeacher();
        };
    }
    function condText(m) { return M.liquidOf(m.liquid1).name + ' ' + m.m1 + 'g : ' + M.liquidOf(m.liquid2).name + ' ' + m.m2 + 'g'; }
    const RUNS_BLOCK = {
        title: '5-4. 저장한 회차',
        empty: '아직 저장한 회차가 없습니다. 위에서 측정한 뒤 💾 이 회차 저장을 누르세요.',
        name: r => r.title || ('회차 ' + r.no),
        card: r => {
            const a = M.analyzeRun(r.samples, r.meta), flags = [];
            if (!a.reached) flags.push('미도달');
            if (IN_CLASS && !sendRun.busy && !isSent(r)) flags.push('⚠ 아직 못 보냄');
            return { value: fmt(a.tEq, 1), unit: '°C', flag: flags.join(' · ') };
        },
        detail: r => {
            const a = M.analyzeRun(r.samples, r.meta), rows = [
                ['조건 (작은 : 큰)', condText(r.meta)],
                ['비커·단열 메모', memoOf(r.meta)],
                ['처음 T₁ / T₂', fmt(a.t1_0, 1) + ' / ' + fmt(a.t2_0, 1) + ' °C'],
                ['측정한 열평형 온도', fmt(a.tEq, 2) + ' °C' + (a.reached ? '' : ' (미도달)')],
                ['이론 열평형 온도', fmt(a.tTheory, 2) + ' °C'],
                ['도달 시간', a.eqTime != null ? a.eqTime.toFixed(1) + ' s' : '미도달'],
                ['기록 점 수', a.n + '개']
            ];
            if (IN_CLASS) {
                const x = state.sent['r' + r.no], d = isSent(r) ? new Date(x.at) : null;
                rows.push(['선생님께', d ? '✅ 보냄 (' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0') + ')' : sendRun.busy ? '📤 보내는 중…' : '⚠ 아직 못 보냄']);
            }
            return rows;
        },
        // 회차 하나의 시간 – 온도 기록을 CSV 로 (다른 기기에서 '📂 CSV 회차 불러오기'로 다시 읽는 모양)
        actions: [{ label: '⬇ CSV 저장', run: r => { window.LabKit.csv.save('thermal-' + r.no, M.runToCsv(r)); window.LabKit.notice('CSV 파일로 내려받았어요'); } }],
        onDelete: r => removeRuns([r]),
        onClear: () => removeRuns(state.runs.slice()),
        more: [{ label: '📂 CSV 회차 불러오기', detail: '다른 기기에서 ⬇ CSV 저장으로 내려받은 파일', run: () => $('inCsvFile').click() }]
    };
    function renderRuns() {
        const list = part('runs');
        if (list) list.set(state.runs);
        renderSent();
    }

    // ---------- 같은 조건 반복 · '차이가 오차보다 큰가요?' (6-1 열평형 온도, 6-3 심화 τ) ----------
    const MAT_NAME = { glass: '유리', steel: '스테인리스', aluminum: '알루미늄', styrofoam: '스티로폼' };
    function memoOf(m) {
        m = m || {};
        const mat = MAT_NAME[m.beakerMat];
        return String(m.vessel || '').trim() + (mat ? ' · 재질 ' + mat : '') || '–';
    }
    const CIRCLED = ['①', '②', '③', '④', '⑤', '⑥', '⑦', '⑧', '⑨', '⑩'];
    const gName = no => '조건 ' + (CIRCLED[no - 1] || ('(' + no + ')'));
    // 조사: 일·삼·육·칠·팔·십 = 받침 → 은 / 이·사·오·구 → 는 · '으로' 는 받침이 ㄹ(일·칠·팔)이 아닌 받침(삼·육·십)만
    const eunNeun = no => [1, 3, 6, 7, 8, 10].includes(no) ? '은' : '는';
    const euro = no => [3, 6, 10].includes(no) ? '으로' : '로';
    function repHtml(rep, field, unit, d) {
        const groups = rep.groups.filter(g => g[field]);
        if (!groups.length) return '<p class="note">' + (field === 'tau' ? 'τ 를 구한 회차가 아직 없어요.' : '') + '</p>';
        const rows = groups.map(g => {
            const st = g[field];
            const L1 = g.parts.liquid.split(':'), m = g.parts.mass.split(':');
            const cond = M.liquidOf(L1[0]).name + ' ' + m[0] + 'g : ' + M.liquidOf(L1[1]).name + ' ' + m[1] + 'g · 처음 ' + fmt(g.hot, 0) + ' / ' + fmt(g.cold, 0) + ' °C · 뜨거운 물 ' + (g.parts.pos === 'in' ? '안(작은 비커)' : '밖(큰 비커)');
            return '<tr data-group="' + g.no + '"><td><b>' + gName(g.no) + '</b></td><td>' + esc(cond) + '</td><td>' + esc(g.memo || '–') + '</td>' +
                '<td>' + st.n + '번</td><td><b>' + fmt(st.mean, d) + '</b></td>' +
                '<td>' + (st.n >= 2 ? '↕ ' + fmt(st.lo, d) + ' ~ ' + fmt(st.hi, d) + ' (' + fmt(st.range, d) + ')' : '한 번만 잼') + '</td></tr>';
        }).join('');
        const valName = field === 'tau' ? '시상수 τ' : '열평형 온도';
        const table = '<div class="th-tbl-wrap"><table class="th-rep-table"><thead><tr><th>묶음</th><th>조건</th><th>비커·단열 메모</th><th>회차 수</th><th>' + valName + ' 평균 (' + unit + ')</th><th>↕ 반복 범위 (' + unit + ')</th></tr></thead><tbody>' + rows + '</tbody></table></div>';
        const lines = rep.pairs.filter(p => p[field]).map(p => {
            const j = p[field];
            const head = gName(p.a) + ' ↔ ' + gName(p.b) + (p.changed.length ? ' (바뀐 것: ' + p.changed.join(', ') + ')' : '') + ': ';
            let out = '';
            if (j.verdict === 'clear') out = '<div class="th-rep-line clear" data-verdict="clear">' + esc(head) + '<b>✅ 차이가 오차보다 커요</b> — 평균 차이 ' + fmt(j.diff, d) + ' ' + unit + ' &gt; 반복 측정 오차 범위 ' + fmt(j.jitter, d) + ' ' + unit + '</div>';
            else if (j.verdict === 'unclear') out = '<div class="th-rep-line unclear" data-verdict="unclear">' + esc(head) + '<b>🤔 아직 말하기 어려워요</b> — 평균 차이 ' + fmt(j.diff, d) + ' ' + unit + ' ≤ 반복 측정 오차 범위 ' + fmt(j.jitter, d) + ' ' + unit + '</div>';
            else {
                // 어느 쪽이 한 번만인지 말함 (2026-12-09 가상 수업: ① 은 2번 쟀는데 '반복이 없어요' 로 보임)
                const k = j.once === 'a' ? p.a : j.once === 'b' ? p.b : 0;
                const who = k ? gName(k) + eunNeun(k) + ' 한 번만 재서' : '두 조건 모두 한 번만 재서';
                const again = k ? gName(k) + euro(k) : '같은 조건으로';
                out = '<div class="th-rep-line norep" data-verdict="norep" data-once="' + esc(j.once || '') + '">' + esc(head) + '<b>🤔 아직 말하기 어려워요</b> — ' + esc(who) + ' 오차를 몰라요. <span class="th-rep-hint">' + esc(again) + ' 한 번 더 재 보세요.</span></div>';
            }
            if (p.mix) out += '<div class="th-rep-line mix" data-mix="1">⚠ ' + esc(gName(p.a) + ' ↔ ' + gName(p.b)) + ': 두 가지 조건이 함께 바뀌었어요 (' + esc(p.changed.join(', ')) + '). 어느 것 때문인지 가르기 어려워요.</div>';
            else if (p.memoAlso) out += '<div class="th-rep-line memo" data-memo="1">📝 비커·단열 메모도 달라요 — 메모에 적은 것이 바꾼 것(' + esc(p.changed.join(', ')) + ') 말고 다른 것이면 두 가지가 바뀐 거예요.</div>';
            return out;
        }).join('');
        // 조건이 하나뿐: 견줄 ② 가 없음 (2026-12-09 가상 수업: ① 만 2번 잰 조가 '뭘 비교하지?')
        const one = groups.length === 1 ? '<p class="th-rep-hint th-rep-one" data-rep-one="1">🔎 아직 조건 한 가지만 쟀어요. 4. 과정 변인 카드의 <b>② 조건</b>으로도 재야 견줄 수 있어요.' + (groups[0][field].n < 2 ? ' 같은 조건으로 한 번 더 재면 오차도 볼 수 있어요.' : '') + '</p>' : '';
        const hint = !rep.rep && !lines && !one ? '<p class="th-rep-hint" data-rep-hint="1">🔁 아직 같은 조건 반복이 없어요. 같은 조건으로 한 번 더 재 보세요.</p>' : '';
        return table + lines + one + hint;
    }
    function renderRepeats(list) {
        const rep = M.repeatGroups(list);
        $('repBox').innerHTML = repHtml(rep, 'tEq', '°C', 2);
        $('repTauBox').innerHTML = repHtml(rep, 'tau', 's', 1);
    }

    function renderResults() {
        const list = allRuns();
        if (!list.length) {
            $('resTbody').innerHTML = '<tr><td colspan="10">저장된 회차가 없습니다. 5. 데이터에서 측정하거나 시뮬레이션 회차를 저장해 주세요.</td></tr>';
            $('advTbody').innerHTML = '<tr><td colspan="9">저장된 회차가 없습니다.</td></tr>';
            $('resSummary').textContent = '';
            $('repBox').innerHTML = '';
            $('repTauBox').innerHTML = '';
            $('comparePicks').innerHTML = '';
            renderCompareChart();
            return;
        }

        const summaries = [];
        $('resTbody').innerHTML = list.map(r => {
            const a = M.analyzeRun(r.samples, r.meta);
            const cond = M.liquidOf(r.meta.liquid1).name + ' ' + r.meta.m1 + 'g : ' + M.liquidOf(r.meta.liquid2).name + ' ' + r.meta.m2 + 'g';
            summaries.push(r.title + ' → 측정 ' + fmt(a.tEq, 1) + '°C (이론 ' + fmt(a.tTheory, 1) + '°C, 열손실 ' + fmt(a.lossPct, 1) + '%)');
            return '<tr>' +
                '<td><b>' + esc(r.title) + '</b>' + (r._mine ? '' : ' <small>(' + esc(r.from || '조원') + ')</small>') + '</td>' +
                '<td>' + esc(cond) + '</td>' +
                '<td data-col="memo">' + esc(memoOf(r.meta)) + '</td>' +
                '<td>' + fmt(a.t1_0, 1) + ' / ' + fmt(a.t2_0, 1) + '</td>' +
                '<td><b>' + fmt(a.tEq, 2) + '</b>' + (a.reached ? '' : ' <small>(미도달)</small>') + '</td>' +
                '<td>' + fmt(a.tTheory, 2) + '</td>' +
                '<td>' + (a.eqTime != null ? a.eqTime.toFixed(1) : '미도달') + '</td>' +
                '<td>' + (a.qLost != null ? a.qLost.toLocaleString() : '–') + '</td>' +
                '<td>' + (a.qGained != null ? a.qGained.toLocaleString() : '–') + '</td>' +
                // 열손실률이 음수 = 얻은 열이 잃은 열보다 큼 → 실제로는 생길 수 없으니 측정 오차(온도·질량 읽기, 센서 위치)로 표시 (2026-12-09 가상 수업)
                '<td>' + (a.lossPct == null ? '–' : a.lossPct < 0 ? '<span class="warn-neg" title="얻은 열이 잃은 열보다 큼 — 측정 오차">⚠ ' + a.lossPct.toFixed(1) + '%<br><small>측정 오차</small></span>' : a.lossPct.toFixed(1) + '%') + '</td>' +
                '</tr>';
        }).join('');
        const neg = list.some(r => { const a = M.analyzeRun(r.samples, r.meta); return a.lossPct != null && a.lossPct < 0; });
        $('resSummary').textContent = '요약: ' + summaries.join(' | ') + (neg ? ' · ⚠ 열손실률이 음수(−)인 회차는 얻은 열이 잃은 열보다 크게 잰 것이에요. 실제로는 생길 수 없으니 측정 오차(온도 읽기·질량·센서 위치)를 찾아봐요.' : '');
        renderRepeats(list);

        // 고2 심화 표
        $('advTbody').innerHTML = list.map(r => {
            const a = M.analyzeRun(r.samples, r.meta);
            const r1Min = a.rate1 != null ? (a.rate1 * 60).toFixed(2) : '–';
            const r2Min = a.rate2 != null ? (a.rate2 * 60).toFixed(2) : '–';
            return '<tr>' +
                '<td><b>' + esc(r.title) + '</b></td>' +
                '<td>' + fmt(a.C1, 0) + ' / ' + fmt(a.C2, 0) + '</td>' +
                '<td>' + (a.Ccup > 0 ? fmt(a.tCorrected, 2) : '보정 안 함') + '</td>' +
                '<td>' + r1Min + '</td>' +
                '<td>' + r2Min + '</td>' +
                '<td>' + (a.expFit ? a.expFit.tau.toFixed(1) : '–') + '</td>' +
                '<td>' + (a.expFit ? a.expFit.halfLife.toFixed(1) : '–') + '</td>' +
                '<td>' + (a.expFit ? a.expFit.r2.toFixed(4) : '–') + '</td>' +
                '<td>' + (a.qEnv != null ? a.qEnv.toLocaleString() : '–') + '</td>' +
                '</tr>';
        }).join('');

        // 비교 곡선 체크박스
        list.forEach(r => { if (state.comparePicked[r._key] === undefined) state.comparePicked[r._key] = true; });
        $('comparePicks').innerHTML = list.map(r =>
            '<label><input type="checkbox" data-cmp="' + esc(r._key) + '"' + (state.comparePicked[r._key] ? ' checked' : '') + '> ' + esc(r.title) + '</label>'
        ).join('');
        renderCompareChart();
    }

    // 공통 그래프(js/lab-chart.js)로 그림 — 6-2 카드의 그래프 칸 블록(이름표 curves). 같은 회차의 T₁ 은 실선, T₂ 는 점선
    function renderCompareChart() {
        const g = part('curves');
        if (!g) return;
        const mode = $('selCompareMode').value || 'temps';
        const picked = allRuns().filter(r => state.comparePicked[r._key]);
        const series = [];
        picked.forEach((r, idx) => {
            const col = COLORS[idx % COLORS.length], S = r.samples || [];
            if (mode === 'diff') {
                series.push({ label: r.title + ' |T₁−T₂|', color: col, width: 2.2, pts: S.map(p => ({ x: p.t, y: Math.abs(p.t1 - p.t2) })) });
            } else {
                series.push({ label: r.title + ' T₁(작은)', color: col, width: 2.2, pts: S.map(p => ({ x: p.t, y: p.t1 })) });
                series.push({ label: r.title + ' T₂(큰)', color: col, width: 2, dash: [5, 4], pts: S.map(p => ({ x: p.t, y: p.t2 })) });
            }
        });
        g.draw({
            x: { label: '시간 (s)', zero: true }, y: { label: mode === 'diff' ? '온도 차 |T₁ − T₂| (°C)' : '온도 (°C)', zero: mode === 'diff' },
            series, legend: true, empty: '회차를 저장하고 위에서 고르면 온도 곡선을 견줘 볼 수 있어요.',
            title: '회차별 온도 변화 곡선', file: '열평형-곡선-비교',
            tip: (p, sr) => sr.label + ' · ' + fmt(p.x, 1) + ' s, ' + fmt(p.y, 2) + ' °C'
        });
    }

    // ---------- 변인 카드 & 보고서 AI (7단계 + 가설연역 6단계) ----------
    const VARS = {
        vars: [
            { key: 'mass', name: '물의 질량비 (작은 : 큰)' },
            { key: 'tempDiff', name: '처음 온도 차이' },
            { key: 'pos', name: '뜨거운 물 위치 (안/밖)' },
            { key: 'vessel', name: '비커 재질·단열 (심화)' },
            { key: 'liquid', name: '액체 종류·비열 (심화)' }
        ],
        choose: ['mass', 'tempDiff', 'pos', 'vessel', 'liquid'],
        measure: '작은 비커·큰 비커의 온도 변화, 열평형 온도 및 도달 시간',
        predictQ: '{var}을(를) ①에서 ②로 바꾸면 열평형 온도나 도달 시간은 어떻게 달라질까요?',
        predict: [
            { key: 'up', label: '열평형 온도가 더 높아질 것이다' },
            { key: 'down', label: '열평형 온도가 더 낮아질 것이다' },
            { key: 'faster', label: '열평형에 더 빨리 도달할 것이다' },
            { key: 'slower', label: '열평형에 더 천천히 도달할 것이다' },
            { key: 'same', label: '거의 비슷할 것이다' }
        ]
    };

    function bindEvents() {
        $('btnConnA').addEventListener('click', () => connectSlot('A'));
        $('btnConnB').addEventListener('click', () => connectSlot('B'));
        $('btnDiscA').addEventListener('click', () => disconnectSlot('A'));
        $('btnDiscB').addEventListener('click', () => disconnectSlot('B'));
        $('btnRefreshSensors').addEventListener('click', () => refreshSensorOptions());
        $('inProfileJson').addEventListener('change', e => {
            const f = e.target.files && e.target.files[0];
            if (!f) return;
            const r = new FileReader();
            r.onload = () => {
                try {
                    const obj = JSON.parse(String(r.result));
                    const check = window.BleDecode.validateDecoder(obj);
                    if (!check.ok) { $('liveMsg').textContent = '⚠️ 규칙 파일 오류: ' + check.errors.join(' '); return; }
                    state.importedProfiles = state.importedProfiles.filter(d => d.name !== check.decoder.name);
                    state.importedProfiles.unshift(check.decoder);
                    refreshSensorOptions(check.decoder.name);
                    $('liveMsg').textContent = '✅ "' + check.decoder.name + '" 센서 규칙을 목록에 추가했어요.';
                } catch (err) {
                    $('liveMsg').textContent = '⚠️ JSON 파일을 읽지 못했어요.';
                } finally { e.target.value = ''; }
            };
            r.readAsText(f);
        });

        $('btnSimToggle').addEventListener('click', () => {
            if (state.sim.active) stopSimulation();
            else startSimulation();
        });
        $('simPreset').addEventListener('change', () => {
            if (state.sim.active) { clearLive(); startSimulation(); }
        });

        $('btnRec').addEventListener('click', () => {
            if (state.live.recording) stopRecording();
            else startRecording();
        });
        $('btnSaveRun').addEventListener('click', saveCurrentRun);
        $('btnClearLive').addEventListener('click', async () => {
            const n = state.live.samples.length;
            if (n && !(await window.LabKit.confirm('지금 측정 기록을 지울까요?', { text: '저장하지 않은 기록 점 ' + n + '개가 사라져요.', ok: '기록 지우기', danger: true }))) return;
            clearLive();
        });
        $('btnAddMarker').addEventListener('click', () => {
            const txt = $('inMarker').value.trim();
            if (!txt || !state.live.samples.length) return;
            const last = state.live.samples[state.live.samples.length - 1];
            state.live.markers.push({ t: last.t, text: txt });
            $('inMarker').value = '';
            $('liveMsg').textContent = '🏷️ ' + last.t.toFixed(1) + 's 지점에 "' + txt + '" 표시를 남겼어요.';
        });
        $('btnManAdd').addEventListener('click', () => {
            const t = Number($('inManT').value), t1 = Number($('inManT1').value), t2 = Number($('inManT2').value);
            if (![t, t1, t2].every(Number.isFinite)) { $('liveMsg').textContent = '⚠️ 시간, T₁, T₂ 를 숫자로 넣으세요.'; return; }
            pushLivePoint(t, t1, t2);
            $('inManT').value = String(t + 10);
        });

        // 다시 보내기 단추는 머리의 보내기 상태 자리에 생김 (renderSent)
        document.addEventListener('click', e => { if (e.target && e.target.id === 'btnResend') sendToTeacher(true); });

        $('inCsvFile').addEventListener('change', e => {
            const f = e.target.files && e.target.files[0];
            if (!f) return;
            const r = new FileReader();
            r.onload = () => {
                const parsed = M.parseRunCsv(String(r.result), f.name);
                if (parsed.samples.length < 2) { $('liveMsg').textContent = '⚠️ CSV 에서 (시간, T₁, T₂) 행을 2개 이상 찾지 못했어요.'; return; }
                const no = nextRunNo();
                state.runs.push({ no, title: parsed.title, meta: readMeta(), samples: parsed.samples, markers: [], at: new Date().toISOString() });
                state.comparePicked['m:' + no] = true;
                saveState(); renderRuns(); renderResults();
                $('liveMsg').textContent = '✅ CSV "' + parsed.title + '" (' + parsed.samples.length + '점)을 회차로 불러왔어요.' + (IN_CLASS ? ' 선생님께도 보내요.' : '');
                sendToTeacher();
                e.target.value = '';
            };
            r.readAsText(f);
        });

        $('selCompareMode').addEventListener('change', renderCompareChart);
        $('comparePicks').addEventListener('change', e => {
            const cb = e.target.closest('input[data-cmp]');
            if (!cb) return;
            state.comparePicked[cb.dataset.cmp] = cb.checked;
            renderCompareChart();
        });
        $('btnPrint').addEventListener('click', () => window.print());
        ['inM1', 'inM2', 'inLiq1', 'inLiq2', 'inRoomT', 'inBeakerMat', 'inCup1Mass', 'inCup2Mass'].forEach(id => {
            $(id).addEventListener('input', () => { updateLiveStats(); updateLiveChart(); });
        });
    }

    function onStep(step) {
        state.tab = step;
        if (lab && lab.share) lab.share.stepChanged();
        if (step === 'result') renderResults();
    }

    // ---------- 초기화 ----------
    loadState();
    populateSimPresets();
    bindEvents();

    // 실험 틀: 머리 · 단계 탭 · 두 칸을 그리고, 수업 연결 → 단계 탭 → 보고서를 예전과 같은 순서로 붙임
    lab = window.LabKit.frame({
        exp: 'thermal',
        steps: { key: 'thermal-eq', flows: true, onShow: onStep },
        blocks: { runs: RUNS_BLOCK },
        share: {
            shareMount: '#share-mount',
            csvHint: '5-4 저장한 회차 → 회차 카드 → ⬇ CSV 저장',
            autoSendOnSave: IN_CLASS,   // 수업이면 회차를 저장·불러오기·지울 때 저절로 보냄
            store: { load: () => state.share, save: o => { state.share = o; saveState(); } },
            getItems: () => M.buildItems(state.runs),
            onIncoming: items => {
                const r = M.applyIncoming(state.ext, items);
                if (r.changed) { state.ext = r.ext; saveState(); renderResults(); }
                return r.changed;
            },
            getStep: () => state.tab,
            getPoints: () => state.runs.reduce((s, r) => s + (r.samples ? r.samples.length : 0), 0),
            pollWhen: () => ['data', 'result', 'conclusion'].includes(state.tab),
            incomingCount: () => Object.keys(state.ext || {}).length,
            clearIncoming: () => { state.ext = {}; saveState(); renderResults(); }
        },
        report: {
            contextFrom: '#resTable, #resSummary, #advTable',
            sections: [
                { key: 'problem', name: '우리 생각', step: 'purpose', inline: true, hint: '두 물의 온도는 어떻게 변하고, 만나는 온도는 무엇에 따라 달라질까? 예: "○○이 많으면(높으면) 만나는 온도는 …" 처럼 한두 줄로.' },
                { key: 'theory', hint: '열의 이동 방향, 열평형 온도, Q = c·m·ΔT (심화: 열용량·열전달 속도)를 내 말로 정리하세요.' },
                { key: 'design', name: '변인·예상', step: 'procedure', inline: true, vars: VARS, hint: '바꿀 것은 하나만, ① → ② 값과 예상을 먼저 정해요.' },
                { key: 'method', hint: '큰 비커·작은 비커 배치, 무선 센서 2대 측정 순서와 통제 변인을 적으세요.' },
                { key: 'analysis', asks: [
                    '[중3 기본] 두 온도 곡선은 어떻게 변했고, 몇 °C에서 열평형에 도달했나요? (① vs ② 비교)',
                    '[중3 기본] 측정한 열평형 온도와 이론 열평형 온도는 얼마나 차이 났나요? 잃은 열량과 얻은 열량을 숫자로 비교해 보세요.',
                    '[고2 심화·선택] 초기 온도 변화율(dT/dt)이나 시상수 τ·반감기는 조건에 따라 어떻게 달라졌나요?'
                ] },
                { key: 'conclusion', asks: [
                    '내 예상(변인 카드)과 실제 결과가 같았나요? 달랐다면 데이터 근거는 무엇인가요?',
                    '잃은 열량과 얻은 열량의 차이(열손실률 %)는 왜 생겼으며, 실험을 어떻게 개선하면 줄일 수 있을까요?',
                    '[고2 심화·선택] 비커 열용량 보정이나 뉴턴의 냉각 법칙(R²)이 우리 결과를 얼마나 잘 설명하나요?'
                ] }
            ],
            hdSections: [
                { key: 'problem', hint: '관찰·궁금증에서 실험으로 답할 수 있는 탐구 문제 한 줄을 쓰세요.' },
                'hypothesis',
                { key: 'design', vars: VARS, hint: '조작·종속·통제 변인과 ① → ② 조건, 예상을 정하세요.' },
                { key: 'analysis', name: '자료 해석', hint: '회차별 열평형 온도, 잃은 열량과 얻은 열량, 곡선 모양(심화: τ·dT/dt)을 숫자로 해석하세요.', asks: [
                    '[중3 기본] 조건 ①과 ②의 열평형 온도·도달 시간·열손실률 차이를 표에서 읽어 쓰세요.',
                    '[중3 기본] 측정값과 이론 열평형 온도 차이는 어떤 경향을 보였나요?',
                    '[고2 심화·선택] 시상수 τ와 초기 기울기 dT/dt가 가설과 어떻게 연결되나요?'
                ] },
                { key: 'verdict', asks: [
                    '우리 조의 가설은 지지되었나요, 기각되었나요? 표·그래프의 숫자를 들어 판정하세요.',
                    '열손실(주변 공기·비커 열용량·증발)이 결과에 미친 영향과 개선 방법을 제안하세요.'
                ] }
            ]
        }
    });
    share = lab.share;
    { const sl = document.createElement('span'); sl.id = 'sentLine'; sl.setAttribute('role', 'status'); lab.slot('status').appendChild(sl); }
    // 그래프 칸의 캔버스에 예전 이름을 그대로 (화면 읽기 프로그램 · 시험이 찾는 이름)
    { const lv = part('live'), cv = part('curves'); if (lv) { lv.canvas.id = 'liveChart'; lv.canvas.setAttribute('aria-label', '실시간 온도 변화 그래프'); } if (cv) { cv.canvas.id = 'compareChart'; cv.canvas.setAttribute('aria-label', '회차별 온도 변화 곡선 그래프'); } }

    renderRuns();
    renderResults();
    updateLiveChart();
    updateSlotUi('A');
    updateSlotUi('B');

    const urlProfile = new URLSearchParams(location.search).get('profile') || '';
    refreshSensorOptions(urlProfile);

    // 시험·디버깅용 접근
    window.__thermalLab = {
        state,
        refreshSensorOptions,
        startSimulation,
        stopSimulation,
        startRecording,
        stopRecording,
        saveCurrentRun,
        renderResults,
        lab
    };
})();
