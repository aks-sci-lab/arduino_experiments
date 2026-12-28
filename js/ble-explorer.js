// 시판 블루투스 센서 해석 도구 — 화면 (projects/ble-explorer.html)
// 계산은 js/ble-decode.js(BleDecode). 기록·규칙은 이 브라우저(localStorage)와 내려받은 파일에만 남는다.
(function () {
    'use strict';
    const B = window.BleDecode;
    const $ = id => document.getElementById(id);
    const KEY_SVC = 'ble-explorer:services:v1';
    const KEY_DRAFT = 'ble-explorer:draft:v1';
    const KEY_SAVED = 'ble-explorer:saved:v1';
    const MAX_RECORDS = 5000;

    const S = {
        device: null,
        chars: new Map(),        // 특성 UUID → { uuid, service, obj, props, notifying, onValue, lastHex }
        charService: {},         // 특성 UUID → 서비스 UUID (기록 파일·규칙에서도 채움)
        records: [],             // { t(초), at(ISO), char, bytes }
        t0: null,
        paused: false,
        rules: {},               // 특성 UUID → 필드 목록
        preprocess: {},          // 특성 UUID → 포장 풀기 설정 { type, prefix, suffix, checksum }
        detectedFraming: null,   // 자동 감지된 포장 제안 { char, det }
        framingDismissed: {},    // 사용자가 닫은 특성 UUID
        truths: {},              // 특성 UUID → [{ truth, bytes, t }]
        meta: { deviceName: '', maker: '', model: '', firmware: '' },
        candidates: [],
        events: [],              // 연결 기록: { at(ISO), kind, text } — 끊긴 시각을 선생님이 보내 줄 수 있게
        initCommands: [],        // 연결 뒤 순서대로 보낼 시작 명령 목록 (규칙 JSON 에 함께 저장)
        rateCommand: null,       // 하드웨어 주기 변경 명령 ({ service, characteristic, mode, template, map })
        pollCommand: null,       // 고속 반복 요청 명령 ({ service, characteristic, mode, payload, onlyFasterThanMs })
        logMinMs: 0,             // 기록 최소 간격(ms, 0 = 모두 기록)
        lastRecAt: {},           // 특성 UUID → 마지막 기록 시각(ms)
        arrivalTimes: {},        // 특성 UUID → 최근 도착 시각(ms) 배열 (실제 Hz 표시용)
        connectedAt: null,
        gdxCounter: 0xff,
        dirty: true
    };

    // ---------- 작은 도구 ----------
    const esc = s => String(s === undefined || s === null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const load = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v === null ? d : v; } catch (e) { return d; } };
    const store = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } };
    const charLabel = u => { const n = B.knownName(u); return B.shortUuid(u) + (n ? ' ' + n : ''); };
    const fmtNum = v => (v === null || v === undefined || !Number.isFinite(v)) ? '—' : String(Number(v.toPrecision(8)));
    function setStatus(text, kind) {
        const el = $('status');
        el.textContent = text;
        el.className = 'dash-status' + (kind ? ' ' + kind : '');
    }
    function download(name, text, type) {
        const blob = new Blob([text], { type: type || 'text/plain;charset=utf-8' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = name;
        document.body.appendChild(a);
        a.click();
        setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    }
    const stamp = () => new Date().toISOString().slice(0, 16).replace(/[-:T]/g, '');
    const printable = bytes => {
        if (!bytes.length || !Array.from(bytes).every(b => b >= 32 && b < 127)) {
            try { const t = new TextDecoder('utf-8', { fatal: true }).decode(bytes); return /^[\P{C}\s]+$/u.test(t) ? t : ''; } catch (e) { return ''; }
        }
        return String.fromCharCode.apply(null, Array.from(bytes));
    };

    // ---------- ① 연결·탐색 ----------
    const svcPrefs = load(KEY_SVC, { off: [], on: [], custom: '' });
    function renderServiceChoices() {
        $('stdServices').innerHTML = B.STANDARD_SERVICES.map((s, i) => {
            const u = B.normUuid(s.uuid);
            const on = svcPrefs.on.includes(u) || (s.on && !svcPrefs.off.includes(u));
            return '<label><input type="checkbox" data-svc="' + esc(u) + '"' + (on ? ' checked' : '') + '> ' + esc(s.name) + ' <span class="note">' + esc(B.shortUuid(u)) + '</span></label>';
        }).join('');
        $('customUuids').value = svcPrefs.custom || '';
    }
    function saveServiceChoices() {
        svcPrefs.on = []; svcPrefs.off = [];
        document.querySelectorAll('#stdServices input[data-svc]').forEach(c => (c.checked ? svcPrefs.on : svcPrefs.off).push(c.dataset.svc));
        svcPrefs.custom = $('customUuids').value;
        store(KEY_SVC, svcPrefs);
        checkCustom();
    }
    function checkCustom() {
        const res = B.parseUuidList($('customUuids').value);
        const parts = [];
        if (res.bad.length) parts.push('⚠️ UUID 모양이 아님: ' + res.bad.join(', ') + ' (4자리 16진수 또는 8-4-4-4-12 모양)');
        if (res.uuids.length) parts.push('✓ 직접 넣은 서비스 ' + res.uuids.length + '개');
        if (res.skippedSystem.length) parts.push('시스템 기본(' + res.skippedSystem.map(B.shortUuid).join('·') + ') 자동 제외');
        $('uuidMsg').textContent = parts.join(' · ');
        return res.uuids;
    }
    function selectedServices() {
        const list = [];
        document.querySelectorAll('#stdServices input[data-svc]:checked').forEach(c => list.push(c.dataset.svc));
        checkCustom().forEach(u => { if (!list.includes(u)) list.push(u); });
        // 저장해 둔 규칙의 서비스 UUID 도 자동으로 optionalServices 에 포함
        load(KEY_SAVED, []).forEach(d => {
            (d && d.characteristics || []).forEach(c => { const u = B.normUuid(c && c.service); if (u && !list.includes(u)) list.push(u); });
            (d && d.initCommands || []).forEach(c => { const u = B.normUuid(c && c.service); if (u && !list.includes(u)) list.push(u); });
        });
        return list;
    }

    function checkSupport() {
        const el = $('support');
        if (!navigator.bluetooth) {
            const ios = /iPhone|iPad|iPod/.test(navigator.userAgent);
            el.className = 'box warn';
            el.textContent = ios
                ? '⚠️ 아이폰·아이패드 사파리는 Web Bluetooth 가 없음. App Store 의 Bluefy 같은 블루투스 브라우저 앱으로 이 주소를 열기.'
                : (location.protocol !== 'https:' && location.hostname !== 'localhost'
                    ? '⚠️ https 주소에서만 블루투스를 쓸 수 있음.'
                    : '⚠️ 이 브라우저는 Web Bluetooth 를 지원하지 않음. PC 크롬·엣지 또는 안드로이드 크롬을 쓰기.');
            return false;
        }
        el.className = 'box ok';
        el.textContent = '✓ 이 브라우저는 블루투스를 쓸 수 있음. 센서를 켜고 🔍 를 누르기. 아래 기록은 ④ 저장에서 파일로 받을 수 있음.';
        return true;
    }

    async function scan() {
        if (!checkSupport()) return;
        saveServiceChoices();
        const services = selectedServices();
        S.lastServices = services;
        let device;
        try {
            setStatus('기기 고르는 창을 엶…');
            device = await navigator.bluetooth.requestDevice({ acceptAllDevices: true, optionalServices: services });
        } catch (e) {
            setStatus(e && e.name === 'NotFoundError' ? '기기를 고르지 않음.' : '기기 찾기 실패: ' + (e && e.message || e), e && e.name === 'NotFoundError' ? '' : 'error');
            return;
        }
        await disconnect(true);
        S.device = device;
        S.meta = { deviceName: device.name || '', maker: '', model: '', firmware: '' };
        await connectDevice(device);
    }

    let autoFeedTimer = null;
    function updateAutoFeedNote(startedCount, waitedSilent) {
        const box = $('autoFeedNote');
        if (!box) return;
        if (!startedCount) { box.hidden = true; return; }
        const got = S.records.length;
        box.hidden = false;
        if (got > 0) {
            box.className = 'box ok';
            box.innerHTML = '<span>✓ 알림 ' + startedCount + '개를 자동으로 켰고 데이터 <b>' + got + '개</b>를 받고 있음!</span> ' +
                '<div class="row"><button type="button" class="btn small primary" id="btnGoAuto">🤖 자동 역추적 하기</button>' +
                '<button type="button" class="btn small" id="btnGoLog">📊 ② 기록 보기</button></div>';
        } else if (waitedSilent) {
            box.className = 'box warn';
            box.innerHTML = '<span>⏳ 알림 ' + startedCount + '개를 자동으로 켰지만 3초 동안 들어온 값이 없음. <b>시작 명령</b>을 보내야 값을 내보내는 센서일 수 있음.</span> ' +
                '<div class="row"><button type="button" class="btn small primary" id="btnGoWrite">✏️ ② 시작 명령 보내기</button>' +
                '<button type="button" class="btn small" id="btnGoAuto">🤖 AI 에게 물어보기</button></div>';
        } else {
            box.className = 'box';
            box.innerHTML = '<span>⚡ 알림 ' + startedCount + '개를 자동으로 켬. 센서에서 오는 데이터를 기다리는 중…</span>';
        }
    }

    // Microchip/ISSC UART 서비스 안에서는 데이터 TX 특성만 자동 알림 (제어 특성은 일부 모듈에서 연결이 끊기거나 멈춤)
    const ISSC_SERVICE = '49535343-fe7d-4ae5-8fa9-9fafd205e455';
    const ISSC_TX = '49535343-1e4d-4bd9-ba61-23c647249616';
    function withTimeout(promise, ms) {
        return Promise.race([
            promise,
            new Promise((_, reject) => setTimeout(() => reject(new Error('시간 초과 (' + ms + 'ms)')), ms))
        ]);
    }

    // 고른 기기에 연결해 서비스·특성을 읽는다 (다시 연결할 때도 이것만 다시 부름 — 기기 고르는 창 없이)
    async function connectDevice(device) {
        clearTimeout(autoFeedTimer);
        device.removeEventListener('gattserverdisconnected', onDisconnected);
        device.addEventListener('gattserverdisconnected', onDisconnected);
        $('btnReconnect').hidden = true;
        $('devName').textContent = '📶 ' + (device.name || '이름 없는 기기');
        $('deviceBox').hidden = false;
        S.chars.clear();
        try {
            setStatus('"' + (device.name || '이름 없는 기기') + '" 에 연결하는 중…');
            logEvent('try', '연결 시도: ' + (device.name || '이름 없는 기기'));
            const server = await device.gatt.connect();
            let svcs = [];
            try { svcs = await server.getPrimaryServices(); } catch (e) { svcs = []; }
            // 윈도우 크롬 등에서 getPrimaryServices() 가 커스텀 서비스를 놓칠 때를 대비해 개별 조회 보완
            const seenSvc = new Set(svcs.map(s => B.normUuid(s.uuid) || s.uuid));
            if (typeof server.getPrimaryService === 'function') {
                for (const u of (S.lastServices || [])) {
                    if (seenSvc.has(u)) continue;
                    try {
                        const s = await server.getPrimaryService(u);
                        if (s) { svcs.push(s); seenSvc.add(B.normUuid(s.uuid) || s.uuid); }
                    } catch (e) { /* 없는 서비스는 정상 */ }
                }
            }
            const tree = [];
            for (const svc of svcs) {
                let chars = [];
                try { chars = await svc.getCharacteristics(); } catch (e) { chars = []; }
                const su = B.normUuid(svc.uuid) || svc.uuid;
                const node = { uuid: su, chars: [] };
                for (const c of chars) {
                    const cu = B.normUuid(c.uuid) || c.uuid;
                    const p = c.properties || {};
                    const info = { uuid: cu, service: su, obj: c, props: p, notifying: false, onValue: null, lastHex: '' };
                    S.chars.set(cu, info);
                    S.charService[cu] = su;
                    node.chars.push(info);
                }
                tree.push(node);
            }
            await readDeviceInfo();
            renderTree(tree);
            // 0x180A(기기 정보)·0x180F(배터리) 외에 실제 데이터 서비스가 없으면 숨긴 UUID 찾기 안내 표시
            const infoOnly = new Set([B.normUuid('180a'), B.normUuid('180f')]);
            const hasDataSvc = tree.some(t => !infoOnly.has(t.uuid) && t.chars.length > 0);
            if ($('uuidHelpBox')) $('uuidHelpBox').hidden = hasDataSvc;
            // 공개된 연결 방식이 있는 센서면 해석할 필요가 없다고 알림
            const vendor = B.knownVendor(device.name, tree.map(t => t.uuid));
            $('vendorNote').hidden = !vendor;
            if (vendor && vendor.id === 'vernier') {
                $('vendorNote').textContent = '✅ 이 센서는 버니어 공개 방식(Go Direct)으로 바로 쓸 수 있음. 해석하지 않아도 됨 — 선생님이 만든 실험의 센서 기능에서 "Vernier Go Direct 센서"를 고르기.';
            } else if (vendor && vendor.id === 'pasco') {
                $('vendorNote').textContent = 'ℹ️ PASCO 무선 센서가 감지됨. 서비스 4a5c0000(장치 제어)·4a5c0001~0004(센서 채널)의 -0002(명령 쓰기)·-0003(알림 받기) 특성을 사용함 (PASCO 교육용 공개 프로토콜 참고).';
            }
            S.connectedAt = performance.now();
            logEvent('connect', '연결됨: ' + (device.name || '이름 없는 기기') + ' · 서비스 ' + tree.length + '개');
            $('btnDisconnect').disabled = false;
            $('vernierBox').hidden = !(vendor && vendor.id === 'vernier');
            setStatus('✓ 연결됨: ' + (device.name || '이름 없는 기기') + ' · 서비스 ' + tree.length + '개', 'ok');
            if (!tree.length) setStatus('연결됐지만 열 수 있는 서비스가 없음. 서비스 UUID 를 직접 넣고 다시 연결해 보기.', 'error');
            refreshCharSelects();

            if (vendor && vendor.id === 'vernier' && $('vernierAuto').checked) await vernierInit();

            // 목록에서 센서를 선택하면 데이터 서비스의 알림을 자동으로 켜고 수신 여부를 안내한다 (연결 완료 표시 뒤 안전하게 실행)
            let autoStarted = 0;
            if ((!vendor || vendor.id !== 'vernier') && $('autoNotify') && $('autoNotify').checked) {
                const skipSvc = B.normUuid('180a');
                for (const c of S.chars.values()) {
                    if (S.device !== device) break;
                    if (c.service === skipSvc) continue;
                    if (c.service === ISSC_SERVICE && c.uuid !== ISSC_TX) continue;
                    if ((c.props.notify || c.props.indicate) && !c.notifying) {
                        const btn = document.querySelector('[data-notify="' + CSS.escape(c.uuid) + '"]');
                        try {
                            await withTimeout(toggleNotify(c.uuid, btn), 3000);
                            if (c.notifying) autoStarted++;
                        } catch (e) {
                            logEvent('warn', '자동 알림 건너뜀 (' + B.shortUuid(c.uuid) + '): ' + (e && e.message || e));
                        }
                    }
                }
                if (autoStarted > 0 && S.device === device) {
                    logEvent('auto-notify', '데이터 알림 ' + autoStarted + '개 자동 켜기');
                    S.autoStarted = autoStarted;
                    updateAutoFeedNote(autoStarted, false);
                    setStatus('✓ 연결됨: ' + (device.name || '이름 없는 기기') + ' · 서비스 ' + tree.length + '개 · 알림 ' + autoStarted + '개 자동 켜짐', 'ok');
                    autoFeedTimer = setTimeout(() => {
                        if (S.device === device) updateAutoFeedNote(autoStarted, true);
                    }, 3000);
                } else {
                    S.autoStarted = 0;
                    updateAutoFeedNote(0, false);
                }
            } else {
                S.autoStarted = 0;
                updateAutoFeedNote(0, false);
            }
        } catch (e) {
            const detail = e && e.message ? e.message : String(e);
            setStatus('연결 실패: ' + detail + ' (다른 탭·bluetooth-internals 를 닫고 센서 전원을 껐다 켜 보기)', 'error');
            logEvent('error', '연결 실패: ' + detail);
            $('btnReconnect').hidden = false;
        }
    }

    // ---------- 연결 기록 ----------
    function logEvent(kind, text) {
        S.events.push({ at: new Date().toISOString(), kind, text });
        if (S.events.length > 200) S.events.shift();
        const list = $('eventLog');
        if (!list) return;
        list.innerHTML = S.events.slice().reverse().map(e => '<li><span class="note">' + esc(e.at.slice(11, 19)) + '</span> ' + esc(e.text) + '</li>').join('');
        $('eventBox').hidden = false;
    }
    const eventText = () => S.events.map(e => e.at + '\t' + e.kind + '\t' + e.text).join('\n');

    // ---------- 버니어 Go Direct: 연결 직후 공개 도구와 같은 처음 인사(init)·상태 묻기를 보낸다 ----------
    // 이 센서는 연결만 하고 명령을 받지 못하면 10초쯤 뒤 스스로 끊는 것으로 보여(선생님 실측), 같은 순서를 보낸다
    async function vernierInit() {
        const V = B.VERNIER;
        const cmd = S.chars.get(V.COMMAND), resp = S.chars.get(V.RESPONSE);
        const msg = $('vernierMsg');
        if (!cmd || !resp) { msg.textContent = '⚠ 버니어 명령·응답 특성을 찾지 못함. 서비스 고르기에 "Vernier Go Direct" 가 켜져 있는지 보기.'; return false; }
        try {
            if (!resp.notifying) {
                const btn = document.querySelector('[data-notify="' + CSS.escape(V.RESPONSE) + '"]');
                await toggleNotify(V.RESPONSE, btn);   // 센서의 답도 기록에 남도록
            }
            for (const sub of [V.INIT, V.GET_STATUS]) {
                S.gdxCounter = (S.gdxCounter - 1) & 0xff;
                const packet = B.vernierCommand(sub, S.gdxCounter);
                for (let i = 0; i < packet.length; i += 20) {
                    const part = packet.slice(i, i + 20);
                    if (cmd.obj.writeValue) await cmd.obj.writeValue(part);
                    else await cmd.obj.writeValueWithResponse(part);
                }
            }
            msg.textContent = '✓ 버니어 처음 인사(init)·상태 묻기를 보냄 (' + new Date().toLocaleTimeString() + ').';
            logEvent('vernier-init', '버니어 처음 인사·상태 묻기 보냄');
            return true;
        } catch (e) {
            msg.textContent = '⚠ 보내기 실패: ' + (e && e.message || e);
            logEvent('error', '버니어 처음 인사 실패: ' + (e && e.message || e));
            return false;
        }
    }

    async function readDeviceInfo() {
        const names = { '2a29': 'maker', '2a24': 'model', '2a26': 'firmware' };
        const rows = [['이름', S.device.name || '(이름 없음)']];
        for (const short of B.DEVICE_INFO_CHARS) {
            const c = S.chars.get(B.normUuid(short));
            if (!c || !c.props.read) continue;
            try {
                const v = await c.obj.readValue();
                const text = new TextDecoder().decode(new Uint8Array(v.buffer, v.byteOffset, v.byteLength)).replace(/\0+$/, '');
                rows.push([B.knownName(short), text]);
                if (names[short]) S.meta[names[short]] = text;
            } catch (e) { rows.push([B.knownName(short), '(읽지 못함)']); }
        }
        $('devInfo').innerHTML = rows.map(r => '<dt>' + esc(r[0]) + '</dt><dd>' + esc(r[1]) + '</dd>').join('');
        $('devName').textContent = '📶 ' + (S.device.name || '이름 없는 기기');
        $('deviceBox').hidden = false;
        if (!$('sensorName').value) $('sensorName').value = [S.meta.maker, S.meta.model].filter(Boolean).join(' ') || S.device.name || '';
    }

    function propText(p) {
        const out = [];
        if (p.read) out.push('읽기');
        if (p.notify) out.push('알림');
        if (p.indicate) out.push('확인 알림');
        if (p.write) out.push('쓰기');
        if (p.writeWithoutResponse) out.push('쓰기(답 없음)');
        return out.join(' · ') || '속성 없음';
    }
    function renderTree(tree) {
        $('tree').innerHTML = tree.map(svc => '<div class="svc"><div class="svc-head">' + esc(charLabel(svc.uuid)) +
            ' <span class="note">' + esc(svc.uuid) + '</span></div>' + (svc.chars.length ? svc.chars.map(c => {
            const p = c.props;
            const btns = [];
            if (p.read) btns.push('<button type="button" class="btn small" data-read="' + esc(c.uuid) + '">📖 읽기</button>');
            if (p.notify || p.indicate) btns.push('<button type="button" class="btn small" data-notify="' + esc(c.uuid) + '" aria-pressed="false">🔔 알림 켜기</button>');
            return '<div class="chr" data-chr="' + esc(c.uuid) + '"><span class="chr-name">' + esc(charLabel(c.uuid)) +
                '<br><span class="props">' + esc(propText(p)) + ' · ' + esc(c.uuid) + '</span></span>' + btns.join('') +
                '<span class="val" data-val="' + esc(c.uuid) + '"></span></div>';
        }).join('') : '<p class="note">특성이 없거나 열 수 없음.</p>') + '</div>').join('');
    }

    async function readChar(uuid) {
        const c = S.chars.get(uuid);
        if (!c) return;
        try { addRecord(uuid, await c.obj.readValue(), true); }
        catch (e) { setStatus('읽기 실패 (' + B.shortUuid(uuid) + '): ' + (e && e.message || e), 'error'); }
    }
    async function toggleNotify(uuid, btn) {
        const c = S.chars.get(uuid);
        if (!c) return;
        try {
            if (c.notifying) {
                await c.obj.stopNotifications().catch(() => {});
                c.obj.removeEventListener('characteristicvaluechanged', c.onValue);
                c.notifying = false;
            } else {
                c.onValue = e => addRecord(uuid, e.target.value);
                c.obj.addEventListener('characteristicvaluechanged', c.onValue);
                await c.obj.startNotifications();
                c.notifying = true;
            }
        } catch (e) {
            setStatus('알림 켜기 실패 (' + B.shortUuid(uuid) + '): ' + (e && e.message || e), 'error');
        }
        if (btn) {
            btn.textContent = c.notifying ? '🔕 알림 끄기' : '🔔 알림 켜기';
            btn.classList.toggle('on', c.notifying);
            btn.setAttribute('aria-pressed', c.notifying ? 'true' : 'false');
        }
    }

    function addRecord(uuid, dv, force) {
        const bytes = new Uint8Array(dv.buffer.slice(dv.byteOffset, dv.byteOffset + dv.byteLength));
        const now = performance.now();
        const arr = (S.arrivalTimes[uuid] = S.arrivalTimes[uuid] || []);
        arr.push(now);
        if (arr.length > 8) arr.shift();
        const c = S.chars.get(uuid);
        if (c) {
            c.lastHex = B.toHex(bytes);
            const el = document.querySelector('[data-val="' + CSS.escape(uuid) + '"]');
            if (el) { const t = printable(bytes); el.textContent = c.lastHex + (t ? '  “' + t + '”' : ''); }
        }
        if (S.paused && !force) return;
        if (!force && S.logMinMs > 0 && S.lastRecAt[uuid] && (now - S.lastRecAt[uuid]) < S.logMinMs * 0.9) {
            S.dirty = true;
            return;
        }
        S.lastRecAt[uuid] = now;
        if (S.t0 === null) S.t0 = now;
        const isNew = !S.records.some(r => r.char === uuid);
        S.records.push({ t: (now - S.t0) / 1000, at: new Date().toISOString(), char: uuid, bytes });
        if (S.records.length > MAX_RECORDS) S.records.splice(0, S.records.length - MAX_RECORDS);
        if (isNew) refreshCharSelects();
        S.dirty = true;
    }

    function onDisconnected() {
        S.chars.forEach(c => { c.notifying = false; });
        document.querySelectorAll('[data-notify]').forEach(b => { b.textContent = '🔔 알림 켜기'; b.classList.remove('on'); b.disabled = true; });
        document.querySelectorAll('[data-read]').forEach(b => { b.disabled = true; });
        $('btnDisconnect').disabled = true;
        const after = S.connectedAt !== null ? (performance.now() - S.connectedAt) / 1000 : null;
        S.connectedAt = null;
        const when = new Date().toLocaleTimeString();
        const how = after !== null ? '끊김: ' + after.toFixed(1) + '초 만에 (' + when + ')' : '끊김 (' + when + ')';
        setStatus('⚠ ' + how + ' — 기록은 그대로 있음. 🔄 다시 연결을 누르기.', 'error');
        logEvent('disconnect', how);
        $('btnReconnect').hidden = !S.device;
        stopPollLoop();
    }
    async function disconnect(quiet) {
        stopPollLoop();
        const d = S.device;
        if (!d) return;
        d.removeEventListener('gattserverdisconnected', onDisconnected);
        for (const c of S.chars.values()) {
            if (c.notifying) { try { await c.obj.stopNotifications(); } catch (e) { /* 끊김 */ } }
            if (c.onValue) c.obj.removeEventListener('characteristicvaluechanged', c.onValue);
        }
        S.chars.clear();
        try { if (d.gatt.connected) d.gatt.disconnect(); } catch (e) { /* 무시 */ }
        S.device = null;
        $('btnDisconnect').disabled = true;
        if (!quiet) { onDisconnected(); setStatus('연결을 끊음. 기록은 그대로 있음.'); }
        refreshCharSelects();
    }

    // ---------- 특성 고르기 칸 ----------
    function knownChars() {
        const set = [];
        const add = u => { if (u && !set.includes(u)) set.push(u); };
        S.records.forEach(r => add(r.char));
        Object.keys(S.rules).forEach(add);
        return set;
    }
    function fillSelect(sel, list, firstLabel) {
        const cur = sel.value;
        sel.innerHTML = (firstLabel !== undefined ? '<option value="">' + esc(firstLabel) + '</option>' : '') +
            list.map(u => '<option value="' + esc(u) + '">' + esc(charLabel(u)) + '</option>').join('');
        if (list.includes(cur) || (cur === '' && firstLabel !== undefined)) sel.value = cur;
        else if (list.length && firstLabel === undefined) {
            const withData = list.filter(u => S.records.some(r => r.char === u));
            sel.value = withData[0] || list[0];
        }
    }
    function refreshCharSelects() {
        const list = knownChars();
        fillSelect($('logChar'), list, '모든 특성');
        const before = $('ruleChar').value;
        fillSelect($('ruleChar'), list);
        // 직접 고르기 전에는 기록이 가장 많은 특성(보통 알림으로 값을 보내는 곳)을 고름
        if (!S.ruleCharChosen && list.length) {
            const counts = {};
            S.records.forEach(r => { counts[r.char] = (counts[r.char] || 0) + 1; });
            const best = list.slice().sort((a, b) => (counts[b] || 0) - (counts[a] || 0))[0];
            if (counts[best]) $('ruleChar').value = best;
        }
        if ($('ruleChar').value !== before) renderFields();
        const writable = Array.from(S.chars.values()).filter(c => c.props.write || c.props.writeWithoutResponse).map(c => c.uuid);
        fillSelect($('writeChar'), writable);
        $('writeChar').disabled = !writable.length;
        $('ruleEmpty').hidden = list.length > 0;
        $('btnWrite').disabled = !(writable.length && $('writeOk').checked);
        if ($('btnAddInitCmd')) $('btnAddInitCmd').disabled = !writable.length;
        if ($('btnRunInitCmds')) $('btnRunInitCmds').disabled = !(S.initCommands.length && writable.length && $('writeOk').checked);
        if ($('btnSaveRateCmd')) $('btnSaveRateCmd').disabled = !writable.length;
        if ($('btnTestRateCmd')) $('btnTestRateCmd').disabled = !(writable.length && $('writeOk').checked);
        if ($('btnSavePollCmd')) $('btnSavePollCmd').disabled = !writable.length;
        if ($('btnPollToggle')) $('btnPollToggle').disabled = !(pollLoopToken > 0 || (writable.length && $('writeOk').checked));
        S.dirty = true;
    }

    // ---------- 포장 풀기(전처리) ----------
    function getPre(u) {
        return B.normalizePreprocess(u && S.preprocess[u]);
    }
    function preSummary(pre) {
        const p = B.normalizePreprocess(pre);
        if (p.type === 'none') return '그대로 (원본 바이트)';
        const label = p.type === 'base64' ? 'Base64' : p.type === 'ascii-hex' ? 'ASCII 16진수' : '텍스트·CSV 숫자';
        const wrap = (p.prefix || p.suffix) ? ' ' + p.prefix + '…' + p.suffix : '';
        const cs = p.checksum && p.checksum !== 'none' ? ' · ' + p.checksum : '';
        return label + wrap + cs;
    }
    function unpackBytes(bytes, charUuid) {
        return B.preprocessPacket(bytes, getPre(charUuid));
    }
    function activeLogChar() {
        const f = $('logChar') && $('logChar').value;
        if (f) return f;
        if (S.records.length) return S.records[S.records.length - 1].char;
        return curChar();
    }
    function syncPrepControls() {
        const target = activeLogChar();
        const p = getPre(target);
        if ($('prepType') && document.activeElement !== $('prepType')) $('prepType').value = p.type;
        if ($('prepPrefix') && document.activeElement !== $('prepPrefix')) $('prepPrefix').value = p.prefix;
        if ($('prepSuffix') && document.activeElement !== $('prepSuffix')) $('prepSuffix').value = p.suffix;
        if ($('prepChecksum') && document.activeElement !== $('prepChecksum')) $('prepChecksum').value = p.checksum;
        if ($('prepBadge')) $('prepBadge').textContent = preSummary(p);
        const rp = getPre(curChar());
        const rNote = $('rulePrepNote');
        if (rNote) {
            rNote.hidden = rp.type === 'none';
            if (rp.type !== 'none') {
                rNote.textContent = '📦 포장 풀기 적용 중: ' + preSummary(rp) + ' — 아래 시작 위치(offset)·참값 맞추기·그래프는 풀린 바이트 기준임.';
            }
        }
    }
    function setPreForChar(charUuid, pre) {
        if (!charUuid) return;
        const p = B.normalizePreprocess(pre);
        if (p.type === 'none') delete S.preprocess[charUuid];
        else S.preprocess[charUuid] = p;
        saveDraft();
        S.chartKey = null;
        S.dirty = true;
        syncPrepControls();
        render();
    }
    function onPrepChange() {
        const target = activeLogChar();
        if (!target) return;
        setPreForChar(target, {
            type: $('prepType').value,
            prefix: $('prepPrefix').value,
            suffix: $('prepSuffix').value,
            checksum: $('prepChecksum').value
        });
    }

    // ---------- ② 기록 ----------
    function hexWithMarks(bytes, changing) {
        return Array.from(bytes, (b, i) => {
            const h = b.toString(16).padStart(2, '0').toUpperCase();
            return changing && changing[i] ? '<span class="chg">' + h + '</span>' : h;
        }).join(' ');
    }
    function renderLog() {
        syncPrepControls();
        const filter = $('logChar').value;
        const recs = filter ? S.records.filter(r => r.char === filter) : S.records;
        const target = filter || (recs.length ? recs[recs.length - 1].char : '');

        // 포장 자동 감지 (아직 전처리가 꺼져 있을 때만 제안)
        const sugBox = $('framingSuggest');
        if (sugBox) {
            const tPre = getPre(target);
            if (target && tPre.type === 'none' && !S.framingDismissed[target]) {
                const rawList = S.records.filter(r => r.char === target).slice(-30).map(r => r.bytes);
                const det = B.detectFraming(rawList);
                if (det) {
                    S.detectedFraming = { char: target, det };
                    sugBox.hidden = false;
                    sugBox.innerHTML = '<span>💡 <b>포장된 데이터 감지</b>: ' + esc(det.reason) + '</span>' +
                        '<div class="row"><button type="button" class="btn small primary" id="btnApplyFraming">📦 자동으로 포장 풀기 적용</button>' +
                        '<button type="button" class="btn small" id="btnDismissFraming">닫기</button></div>';
                } else {
                    S.detectedFraming = null;
                    sugBox.hidden = true;
                }
            } else {
                S.detectedFraming = null;
                sugBox.hidden = true;
            }
        }

        // 특성·길이별로 바뀌는 바이트 (최근 300개 기준, 포장 풀기 적용)
        const groups = {};
        const chars = filter ? [filter] : Array.from(new Set(recs.map(r => r.char)));
        const summary = [];
        let targetFail = 0;
        chars.forEach(u => {
            const mine = S.records.filter(r => r.char === u).slice(-300);
            const pre = getPre(u);
            const unpacked = [];
            let failed = 0;
            mine.forEach(r => {
                const b = unpackBytes(r.bytes, u);
                if (b && b.length) unpacked.push(b);
                else failed++;
            });
            if (u === target) targetFail = failed;
            const lastRaw = mine.length ? mine[mine.length - 1].bytes : null;
            const txt = lastRaw ? printable(lastRaw).replace(/[\r\n]+/g, ' ').trim() : '';
            B.changingBytes(unpacked).forEach(g => {
                groups[u + '|' + g.length] = g.changing;
                const pos = g.changing.map((c, i) => (c ? i : -1)).filter(i => i >= 0);
                summary.push('<p><b>' + esc(charLabel(u)) + '</b>' + (pre.type !== 'none' ? ' [' + esc(preSummary(pre)) + ']' : '') +
                    ' · ' + g.length + '바이트 × ' + g.count + '개 → ' +
                    (g.count < 2 ? '패킷이 더 필요함' : pos.length ? '바뀌는 자리 <mark class="chg">' + pos.join(', ') + '</mark>' : '바뀌는 자리 없음 (값을 바꿔 보기)') +
                    (txt ? ' <span class="note mono">글자: ' + esc(txt.slice(0, 48)) + '</span>' : '') + '</p>');
            });
            if (!unpacked.length && mine.length) {
                summary.push('<p><b>' + esc(charLabel(u)) + '</b> · 포장 풀기(' + esc(preSummary(pre)) + ')와 맞는 패킷이 없음 (' + failed + '개 건너뜀).</p>');
            }
        });
        $('chgSummary').innerHTML = summary.join('') || '<p class="note">아직 기록이 없음. ① 연결에서 🔔 알림을 켜기.</p>';
        if ($('prepMsg')) {
            const tPre = getPre(target);
            $('prepMsg').textContent = (tPre.type !== 'none' && targetFail > 0) ? '⚠️ 설정과 맞지 않아 건너뛴 패킷 ' + targetFail + '개' : '';
        }

        // 바이트별 10진수: 한 특성(골랐거나 마지막에 받은 것)의 가장 흔한 길이 (포장 풀기 적용)
        const tbl = $('byteTable');
        if (target) {
            const mine = S.records.filter(r => r.char === target).map(r => ({ t: r.t, bytes: unpackBytes(r.bytes, target) })).filter(x => x.bytes && x.bytes.length);
            const g = B.changingBytes(mine.slice(-300).map(r => r.bytes))[0];
            if (g) {
                const rows = mine.filter(r => r.bytes.length === g.length).slice(-30).reverse();
                const head = '<thead><tr><th>시각</th>' + g.changing.map((c, i) => '<th' + (c ? ' class="chg"' : '') + '>' + i + '</th>').join('') + '</tr></thead>';
                tbl.innerHTML = head + '<tbody>' + rows.map(r => '<tr><td>' + r.t.toFixed(2) + '</td>' +
                    Array.from(r.bytes, (b, i) => '<td' + (g.changing[i] ? ' class="chg"' : '') + '>' + b + '</td>').join('') + '</tr>').join('') + '</tbody>';
                tbl.setAttribute('aria-label', charLabel(target) + ' 바이트별 값');
            } else tbl.innerHTML = '';
        } else tbl.innerHTML = '';

        const last = recs.slice(-200).reverse();
        $('logTable').tBodies[0].innerHTML = last.map(r => {
            const ub = unpackBytes(r.bytes, r.char);
            if (!ub) return '<tr><td>' + r.t.toFixed(3) + '</td><td>' + esc(B.shortUuid(r.char)) + '</td><td>0</td><td class="note">(포장 불일치: ' + esc(B.toHex(r.bytes)) + ')</td></tr>';
            return '<tr><td>' + r.t.toFixed(3) + '</td><td>' + esc(B.shortUuid(r.char)) + '</td><td>' + ub.length +
                '</td><td class="hex">' + hexWithMarks(ub, groups[r.char + '|' + ub.length]) + '</td></tr>';
        }).join('');
    }

    async function sendBytesToChar(c, bytes) {
        for (let i = 0; i < bytes.length; i += 20) {
            const part = bytes.slice(i, i + 20);
            if (c.props.write && c.obj.writeValueWithResponse) await c.obj.writeValueWithResponse(part);
            else if (c.obj.writeValueWithoutResponse) await c.obj.writeValueWithoutResponse(part);
            else await c.obj.writeValue(part);
        }
    }

    async function writeChar() {
        const msg = $('writeMsg');
        const c = S.chars.get($('writeChar').value);
        if (!c) { msg.textContent = '쓸 수 있는 특성이 없음. 먼저 연결하기.'; return; }
        if (!$('writeOk').checked) { msg.textContent = '확인 칸에 표시해야 보낼 수 있음.'; return; }
        const mode = $('writeMode') ? $('writeMode').value : 'hex';
        let bytes;
        try { bytes = B.encodeCommand($('writeHex').value, mode); } catch (e) { msg.textContent = '⚠️ ' + e.message; return; }
        if (!await LabKit.confirm(charLabel(c.uuid) + ' 에 ' + B.toHex(bytes) + ' 를 보낼까?', { text: '센서 설정이 바뀔 수 있음.', ok: '보내기' })) return;
        try {
            await sendBytesToChar(c, bytes);
            msg.textContent = '✓ 보냄: ' + B.toHex(bytes) + (mode === 'ascii' ? ' (' + $('writeHex').value + ')' : '');
            logEvent('write', B.shortUuid(c.uuid) + ' ← ' + B.toHex(bytes));
        } catch (e) { msg.textContent = '⚠️ 보내기 실패: ' + (e && e.message || e); }
    }

    function renderInitCommands() {
        const ul = $('initCmdList');
        if (!ul) return;
        ul.innerHTML = S.initCommands.length ? S.initCommands.map((cmd, i) => '<li><b>' + (i + 1) + '. ' + esc(B.shortUuid(cmd.characteristic)) + '</b> ' +
            '<code class="mono">' + esc(cmd.mode === 'ascii' ? 'ASCII: ' + cmd.payload : cmd.payload) + '</code>' +
            '<span class="note">대기 ' + (cmd.delayMs || 0) + 'ms</span>' +
            '<button type="button" class="btn small" data-delcmd="' + i + '" aria-label="' + (i + 1) + '번 시작 명령 지우기">🗑</button></li>').join('')
            : '<li class="note">저장된 시작 명령이 없음. (센서가 연결만으로 값을 보내면 비워 두기)</li>';
        const writable = Array.from(S.chars.values()).some(c => c.props.write || c.props.writeWithoutResponse);
        if ($('btnRunInitCmds')) $('btnRunInitCmds').disabled = !(S.initCommands.length && writable && $('writeOk').checked);
    }

    function addInitCommand() {
        const msg = $('writeMsg');
        const charUuid = $('writeChar').value;
        const c = S.chars.get(charUuid);
        if (!c) { msg.textContent = '먼저 쓸 특성을 고르기.'; return; }
        const mode = $('writeMode') ? $('writeMode').value : 'hex';
        const payload = $('writeHex').value.trim();
        try { B.encodeCommand(payload, mode); } catch (e) { msg.textContent = '⚠️ ' + e.message; return; }
        const delayMs = Math.max(0, Math.min(10000, Math.round(Number($('writeDelay') && $('writeDelay').value) || 0)));
        S.initCommands.push({ service: c.service || S.charService[charUuid] || '', characteristic: charUuid, mode, payload, delayMs, label: '' });
        saveDraft();
        renderInitCommands();
        msg.textContent = '✓ 시작 명령 ' + S.initCommands.length + '번으로 추가함. ④ 저장 시 프로필에 함께 들어감.';
    }

    async function runInitCommands() {
        const msg = $('initCmdMsg');
        if (!S.initCommands.length) { msg.textContent = '저장된 시작 명령이 없음.'; return; }
        if (!$('writeOk').checked) { msg.textContent = '위 확인 칸에 표시해야 보낼 수 있음.'; return; }
        if (!await LabKit.confirm('저장된 시작 명령 ' + S.initCommands.length + '개를 순서대로 보낼까?', { ok: '보내기' })) return;
        try {
            for (let i = 0; i < S.initCommands.length; i++) {
                const cmd = S.initCommands[i];
                const c = S.chars.get(cmd.characteristic);
                if (!c) throw new Error((i + 1) + '번 특성(' + B.shortUuid(cmd.characteristic) + ')을 찾지 못함.');
                const bytes = B.encodeCommand(cmd.payload, cmd.mode);
                await sendBytesToChar(c, bytes);
                logEvent('write', '시작명령 ' + (i + 1) + ': ' + B.shortUuid(c.uuid) + ' ← ' + B.toHex(bytes));
                if (cmd.delayMs > 0) await new Promise(r => setTimeout(r, cmd.delayMs));
            }
            msg.textContent = '✓ 시작 명령 ' + S.initCommands.length + '개를 순서대로 보냄.';
        } catch (e) {
            msg.textContent = '⚠️ 실행 실패: ' + (e && e.message || e);
        }
    }

    // ---------- ③ 해석 규칙 ----------
    const curChar = () => $('ruleChar').value;
    const curFields = () => (S.rules[curChar()] = S.rules[curChar()] || []);
    const lastPacket = u => { for (let i = S.records.length - 1; i >= 0; i--) if (S.records[i].char === u) return S.records[i]; return null; };
    const formatOptions = sel => B.FORMATS.map(f => '<option value="' + f.id + '"' + (f.id === sel ? ' selected' : '') + '>' + esc(f.label) + '</option>').join('');

    function renderFields() {
        syncPrepControls();
        const u = curChar();
        const list = $('fieldList');
        if (!u) { list.innerHTML = ''; renderTruths(); return; }
        const fields = curFields();
        list.innerHTML = fields.length ? fields.map((f, i) => '<div class="field" data-i="' + i + '">' +
            '<label class="full">이름<input type="text" data-k="name" value="' + esc(f.name) + '" maxlength="40"></label>' +
            '<label>시작 위치<input type="number" data-k="offset" min="0" step="1" value="' + esc(f.offset) + '"></label>' +
            '<label class="full">형식<select data-k="format">' + formatOptions(f.format) + '</select></label>' +
            '<label>배율<input type="number" data-k="scale" step="any" value="' + esc(f.scale) + '"></label>' +
            '<label>더할 값<input type="number" data-k="add" step="any" value="' + esc(f.add) + '"></label>' +
            '<label>단위<input type="text" data-k="unit" value="' + esc(f.unit) + '" maxlength="20"></label>' +
            '<label>비트 마스크<input type="text" data-k="mask" value="' + esc(f.mask) + '" placeholder="0x0F" spellcheck="false"></label>' +
            '<button type="button" class="btn danger" data-del="' + i + '" aria-label="' + esc(f.name) + ' 필드 지우기">🗑</button>' +
            '<span class="fval" data-fval="' + i + '"></span></div>').join('')
            : '<p class="note">아직 필드가 없음. ➕ 로 추가하거나 \'참값 맞추기\'에서 후보를 고르기.</p>';
        renderTruths();
        S.chartKey = null;
        S.dirty = true;
    }
    function addField(f) {
        const fields = curFields();
        fields.push(f || { name: '값' + (fields.length + 1), offset: 0, format: 'uint8', scale: 1, add: 0, unit: '', mask: '' });
        saveDraft();
        renderFields();
    }
    function onFieldInput(e) {
        const box = e.target.closest('.field');
        if (!box || !e.target.dataset.k) return;
        const f = curFields()[Number(box.dataset.i)];
        const k = e.target.dataset.k;
        let v = e.target.value;
        if (k === 'offset') v = Math.max(0, parseInt(v, 10) || 0);
        else if (k === 'scale') v = v === '' ? 1 : Number(v);
        else if (k === 'add') v = v === '' ? 0 : Number(v);
        f[k] = v;
        saveDraft();
        S.chartKey = null;
        S.dirty = true;
    }

    function renderDecoded() {
        syncPrepControls();
        const u = curChar();
        const fields = u ? curFields() : [];
        const p = u ? lastPacket(u) : null;
        const ub = p ? unpackBytes(p.bytes, u) : null;
        const el = $('latestDecoded');
        if (!p) { el.textContent = ''; }
        else if (!ub) { el.textContent = '⚠️ 최근 패킷이 포장 풀기(' + preSummary(getPre(u)) + ') 형식과 맞지 않음: ' + B.toHex(p.bytes); }
        else {
            const vals = fields.map(f => (f.name || '값') + ' = ' + fmtNum(B.readField(ub, f)) + (f.unit ? ' ' + f.unit : ''));
            el.textContent = '최근 패킷' + (getPre(u).type !== 'none' ? ' (풀림)' : '') + ' ' + B.toHex(ub) + (vals.length ? '\n→ ' + vals.join(',  ') : '');
        }
        fields.forEach((f, i) => {
            const s = document.querySelector('[data-fval="' + i + '"]');
            if (s) s.textContent = ub ? '지금 값: ' + fmtNum(B.readField(ub, f)) + (f.unit ? ' ' + f.unit : '') : '';
        });
    }

    let chart = null;
    function renderChart() {
        const u = curChar();
        const fields = u ? curFields() : [];
        const pre = getPre(u);
        const recs = u ? S.records.filter(r => r.char === u).slice(-500).map(r => ({ t: r.t, bytes: unpackBytes(r.bytes, u) })).filter(x => x.bytes) : [];
        const tbl = $('decTable');
        tbl.innerHTML = fields.length ? '<thead><tr><th>시각(s)</th>' + fields.map(f => '<th>' + esc(f.name) + (f.unit ? ' (' + esc(f.unit) + ')' : '') + '</th>').join('') + '</tr></thead><tbody>' +
            recs.slice(-30).reverse().map(r => '<tr><td>' + r.t.toFixed(2) + '</td>' + fields.map(f => '<td>' + fmtNum(B.readField(r.bytes, f)) + '</td>').join('') + '</tr>').join('') + '</tbody>'
            : '<tbody><tr><td class="note">필드를 만들면 값이 여기에 나옴.</td></tr></tbody>';
        if (!window.Chart) { $('chartNote').hidden = false; return; }
        const colors = ['#1565c0', '#c62828', '#1e7e34', '#7b1fa2', '#ef6c00', '#0e7490', '#5f6b7a', '#ad1457'];
        const key = u + '|' + JSON.stringify(fields) + '|' + JSON.stringify(pre);
        const data = fields.map(f => recs.map(r => ({ x: r.t, y: B.readField(r.bytes, f) })).filter(pt => Number.isFinite(pt.y)));
        if (!chart || S.chartKey !== key) {
            if (chart) chart.destroy();
            chart = new window.Chart($('chart'), {
                type: 'scatter',
                data: { datasets: fields.map((f, i) => ({ label: (f.name || '값') + (f.unit ? ' (' + f.unit + ')' : ''), data: data[i], showLine: true, pointRadius: 0, borderWidth: 2, borderColor: colors[i % colors.length], backgroundColor: colors[i % colors.length] })) },
                options: { animation: false, maintainAspectRatio: false, parsing: false, scales: { x: { title: { display: true, text: '시각 (s)' } } } }
            });
            S.chartKey = key;
        } else {
            chart.data.datasets.forEach((d, i) => { d.data = data[i]; });
            chart.update('none');
        }
    }

    // 참값 맞추기
    function renderTruths() {
        const u = curChar();
        const list = (u && S.truths[u]) || [];
        $('truthTable').tBodies[0].innerHTML = list.map((t, i) => '<tr><td>' + (i + 1) + '</td><td>' + fmtNum(t.truth) + '</td><td class="hex">' + esc(B.toHex(t.bytes)) +
            '</td><td><button type="button" class="btn small" data-deltruth="' + i + '" aria-label="' + (i + 1) + '번 참값 지우기">✕</button></td></tr>').join('') ||
            '<tr><td colspan="4" class="note">아직 찍은 참값이 없음.</td></tr>';
    }
    function addTruth() {
        const u = curChar();
        const v = Number($('truthVal').value);
        const msg = $('findMsg');
        if (!u) { msg.textContent = '먼저 특성을 고르기.'; return; }
        if ($('truthVal').value === '' || !Number.isFinite(v)) { msg.textContent = '참값을 숫자로 넣기.'; return; }
        const p = lastPacket(u);
        if (!p) { msg.textContent = '이 특성의 기록이 아직 없음. 🔔 알림을 켜거나 📖 읽기.'; return; }
        const ub = unpackBytes(p.bytes, u);
        if (!ub) { msg.textContent = '최근 패킷이 포장 풀기 형식과 맞지 않음. ② 기록에서 포장 풀기를 확인하기.'; return; }
        (S.truths[u] = S.truths[u] || []).push({ truth: v, bytes: ub, t: p.t });
        const n = S.truths[u].length;
        msg.textContent = '📌 ' + n + '번째 참값을 찍음: ' + v + '.' + (n < 3 ? ' (' + (3 - n) + '번 더)' : ' 🔎 를 눌러 보기.');
        $('truthVal').value = '';
        renderTruths();
    }
    function find() {
        const u = curChar();
        const res = B.findCandidates((u && S.truths[u]) || [], { limit: 10 });
        const tbl = $('candTable');
        S.candidates = res.candidates;
        if (!res.ok) { $('findMsg').textContent = '⚠️ ' + res.reason; tbl.hidden = true; return; }
        $('findMsg').textContent = '자리·형식 조합 ' + res.total + '개를 맞춰 봄. r² 가 1 에 가깝고 배율이 깔끔한 수(0.01, 0.1 …)면 맞을 가능성이 큼.';
        tbl.hidden = false;
        tbl.tBodies[0].innerHTML = res.candidates.map((c, i) => '<tr' + (i === 0 ? ' class="best"' : '') + '><td>' + (i + 1) + '</td><td>' + c.offset + '</td><td>' + esc(c.format) + '</td><td>' +
            fmtNum(c.scale) + (c.niceScale !== null ? ' ≈ <b>' + c.niceScale + '</b>' : '') + '</td><td>' + fmtNum(Number(c.add.toPrecision(4))) + '</td><td>' + c.r2.toFixed(5) + '</td><td>' + fmtNum(Number(c.rmse.toPrecision(3))) +
            '</td><td><button type="button" class="btn small primary" data-usecand="' + i + '">필드로</button></td></tr>').join('');
    }

    // ---------- ⏱ 하드웨어 주기 변경 명령 ----------
    function renderRateCommandUi() {
        const rc = S.rateCommand;
        if ($('rateCmdMode') && rc) $('rateCmdMode').value = rc.mode === 'hex' ? 'hex' : 'ascii';
        if ($('rateCmdTpl') && rc && document.activeElement !== $('rateCmdTpl')) $('rateCmdTpl').value = rc.template || '';
        if ($('rateCmdMsg')) {
            $('rateCmdMsg').textContent = rc
                ? '✓ 저장됨: ' + B.shortUuid(rc.characteristic) + ' · ' + (rc.template || ('간격별 ' + Object.keys(rc.map || {}).length + '개'))
                : '';
        }
    }
    function saveRateCommand() {
        const msg = $('rateCmdMsg');
        const charUuid = $('writeChar').value;
        const c = S.chars.get(charUuid);
        if (!c) { msg.textContent = '먼저 위 ‘쓸 특성’을 고르기.'; return; }
        const mode = $('rateCmdMode') ? $('rateCmdMode').value : 'ascii';
        const template = $('rateCmdTpl') ? $('rateCmdTpl').value.trim() : '';
        if (!template) { msg.textContent = '⚠️ 주기 명령 템플릿을 넣기 (예: SET_RATE:{{ms}}\\r\\n).'; return; }
        const rc = { service: c.service || S.charService[charUuid] || '', characteristic: charUuid, mode, template };
        try {
            B.buildRateCommand(rc, Number($('rateCmdTestMs') && $('rateCmdTestMs').value) || 500);
        } catch (e) {
            msg.textContent = '⚠️ ' + e.message; return;
        }
        S.rateCommand = rc;
        saveDraft();
        renderRateCommandUi();
    }
    async function testRateCommand() {
        const msg = $('rateCmdMsg');
        const charUuid = $('writeChar').value;
        const c = S.chars.get(charUuid);
        if (!c) { msg.textContent = '쓸 수 있는 특성이 없음. 먼저 연결하기.'; return; }
        if (!$('writeOk').checked) { msg.textContent = '위 확인 칸에 표시해야 보낼 수 있음.'; return; }
        const mode = $('rateCmdMode') ? $('rateCmdMode').value : 'ascii';
        const template = $('rateCmdTpl') ? $('rateCmdTpl').value.trim() : '';
        const testMs = Number($('rateCmdTestMs') && $('rateCmdTestMs').value) || 500;
        let built;
        try {
            built = B.buildRateCommand({ service: c.service || '', characteristic: charUuid, mode, template }, testMs);
        } catch (e) {
            msg.textContent = '⚠️ ' + e.message; return;
        }
        if (!built) { msg.textContent = '⚠️ 주기 명령 템플릿을 넣기.'; return; }
        if (!await LabKit.confirm('주기 변경 시험 명령을 보낼까?', { text: charLabel(c.uuid) + ' 에 ' + built.payload + ' → ' + B.toHex(built.bytes), ok: '보내기' })) return;
        try {
            await sendBytesToChar(c, built.bytes);
            logEvent('write', '주기시험(' + testMs + 'ms): ' + B.shortUuid(c.uuid) + ' ← ' + B.toHex(built.bytes));
            msg.textContent = '✓ 시험 전송 완료 (' + testMs + 'ms): ' + B.toHex(built.bytes) + ' — 상단 수신 Hz 가 바뀌는지 확인하기.';
        } catch (e) {
            msg.textContent = '⚠️ 전송 실패: ' + (e && e.message || e);
        }
    }
    function clearRateCommand() {
        S.rateCommand = null;
        if ($('rateCmdTpl')) $('rateCmdTpl').value = '';
        saveDraft();
        renderRateCommandUi();
    }

    // ---------- ⚡ 고속 반복 요청(폴링) 시험 · 저장 ----------
    var pollLoopToken = 0;
    var pollLoopTimer = null;
    async function sendBytesFast(c, bytes) {
        for (let i = 0; i < bytes.length; i += 20) {
            const part = bytes.slice(i, i + 20);
            if (c.props.writeWithoutResponse && c.obj.writeValueWithoutResponse) await c.obj.writeValueWithoutResponse(part);
            else if (c.props.write && c.obj.writeValueWithResponse) await c.obj.writeValueWithResponse(part);
            else if (c.obj.writeValueWithoutResponse) await c.obj.writeValueWithoutResponse(part);
            else await c.obj.writeValue(part);
        }
    }
    function stopPollLoop() {
        const wasRunning = pollLoopToken > 0;
        pollLoopToken = 0;
        clearTimeout(pollLoopTimer);
        pollLoopTimer = null;
        if ($('btnPollToggle')) {
            $('btnPollToggle').textContent = '▶ 반복 요청 시작';
            $('btnPollToggle').classList.remove('on');
        }
        if (wasRunning && $('pollCmdMsg')) $('pollCmdMsg').textContent = '⏹ 반복 요청을 중지함.';
    }
    function renderPollCommandUi() {
        const pc = S.pollCommand;
        if ($('pollCmdMode') && pc) $('pollCmdMode').value = pc.mode === 'hex' ? 'hex' : 'ascii';
        if ($('pollCmdPayload') && pc && document.activeElement !== $('pollCmdPayload')) $('pollCmdPayload').value = pc.payload || '';
        if ($('pollCmdMsg') && pollLoopToken === 0) {
            $('pollCmdMsg').textContent = pc
                ? '✓ 폴링 규칙 저장됨: ' + B.shortUuid(pc.characteristic) + ' ← ' + pc.payload
                : '';
        }
    }
    function togglePollLoop() {
        if (pollLoopToken > 0) { stopPollLoop(); refreshCharSelects(); return; }
        const msg = $('pollCmdMsg');
        const charUuid = $('writeChar').value;
        const c = S.chars.get(charUuid);
        if (!c) { msg.textContent = '쓸 수 있는 특성이 없음. 먼저 연결하기.'; return; }
        if (!$('writeOk').checked) { msg.textContent = '위 확인 칸에 표시해야 보낼 수 있음.'; return; }
        const mode = $('pollCmdMode') ? $('pollCmdMode').value : 'ascii';
        const payload = $('pollCmdPayload') ? $('pollCmdPayload').value.trim() : '';
        let bytes;
        try { bytes = B.encodeCommand(payload, mode); } catch (e) { msg.textContent = '⚠️ ' + e.message; return; }
        const ms = Math.max(10, Number($('pollCmdMs') && $('pollCmdMs').value) || 100);
        const myToken = Date.now();
        pollLoopToken = myToken;
        if ($('btnPollToggle')) {
            $('btnPollToggle').textContent = '⏹ 반복 요청 중지';
            $('btnPollToggle').classList.add('on');
            $('btnPollToggle').disabled = false;
        }
        let sent = 0;
        const tick = async () => {
            if (pollLoopToken !== myToken || !S.device) return;
            const t0 = performance.now();
            try {
                await sendBytesFast(c, bytes);
                sent++;
                if (sent === 1 || sent % 10 === 0) {
                    msg.textContent = '⚡ 반복 요청 중 (' + (1000 / ms).toFixed(0) + ' Hz 목표 · 전송 ' + sent + '회' + currentRateText() + ')';
                }
            } catch (e) {
                if (pollLoopToken !== myToken) return;
                if (!S.device || !S.device.gatt || !S.device.gatt.connected) { stopPollLoop(); return; }
            }
            if (pollLoopToken !== myToken || !S.device) return;
            const wait = Math.max(0, ms - (performance.now() - t0));
            pollLoopTimer = setTimeout(tick, wait);
        };
        tick();
    }
    function savePollCommand() {
        const msg = $('pollCmdMsg');
        const charUuid = $('writeChar').value;
        const c = S.chars.get(charUuid);
        if (!c) { msg.textContent = '먼저 위 ‘쓸 특성’을 고르기.'; return; }
        const mode = $('pollCmdMode') ? $('pollCmdMode').value : 'ascii';
        const payload = $('pollCmdPayload') ? $('pollCmdPayload').value.trim() : '';
        try { B.encodeCommand(payload, mode); } catch (e) { msg.textContent = '⚠️ ' + e.message; return; }
        S.pollCommand = { service: c.service || S.charService[charUuid] || '', characteristic: charUuid, mode, payload, onlyFasterThanMs: 1000 };
        saveDraft();
        renderPollCommandUi();
    }
    function clearPollCommand() {
        stopPollLoop();
        S.pollCommand = null;
        if ($('pollCmdPayload')) $('pollCmdPayload').value = '';
        saveDraft();
        renderPollCommandUi();
    }

    // ---------- ④ 저장 (센서 도구 등록 · 사용할 실험 체크) ----------
    let cloudCache = [];
    function expInfoById(id) {
        return (B.SENSOR_EXPERIMENTS || []).find(x => x.id === id) || null;
    }
    function renderExpChoices(checkedIds) {
        const box = $('ruleExps');
        if (!box) return;
        const set = new Set(Array.isArray(checkedIds) ? checkedIds : (S.experiments || []));
        box.innerHTML = (B.SENSOR_EXPERIMENTS || []).map(x =>
            '<label><input type="checkbox" data-exp="' + esc(x.id) + '"' + (set.has(x.id) ? ' checked' : '') + '> ' +
            esc(x.icon + ' ' + x.name) + ' <span class="note">' + esc(x.note) + '</span></label>'
        ).join('');
    }
    function selectedExperiments() {
        const box = $('ruleExps');
        if (!box) return Array.isArray(S.experiments) ? S.experiments.slice() : [];
        return Array.from(box.querySelectorAll('input[data-exp]:checked')).map(c => c.dataset.exp);
    }
    function buildDecoder() {
        const characteristics = Object.keys(S.rules).filter(u => (S.rules[u] || []).length).map(u => {
            const c = S.chars.get(u);
            const notify = c ? (c.props.notify || c.props.indicate) : S.records.filter(r => r.char === u).length > 1;
            const entry = { service: S.charService[u] || '', characteristic: u, mode: notify ? 'notify' : 'read', fields: S.rules[u] };
            const pre = getPre(u);
            if (pre.type !== 'none') entry.preprocess = pre;
            return entry;
        });
        const dec = {
            schema: B.SCHEMA, version: 1, name: $('sensorName').value.trim() || S.meta.deviceName || '이름 없는 센서',
            device: { namePrefix: S.meta.deviceName || '', maker: S.meta.maker || '', model: S.meta.model || '', firmware: S.meta.firmware || '' },
            characteristics, experiments: selectedExperiments(), notes: $('ruleNotes').value, savedAt: new Date().toISOString()
        };
        if (S.initCommands.length) dec.initCommands = S.initCommands.map(cmd => Object.assign({}, cmd));
        if (S.rateCommand) dec.rateCommand = Object.assign({}, S.rateCommand);
        if (S.pollCommand) dec.pollCommand = Object.assign({}, S.pollCommand);
        return dec;
    }
    function saveDraft() {
        S.experiments = selectedExperiments();
        store(KEY_DRAFT, { rules: S.rules, preprocess: S.preprocess, charService: S.charService, initCommands: S.initCommands, rateCommand: S.rateCommand, pollCommand: S.pollCommand, experiments: S.experiments, meta: S.meta, name: $('sensorName').value, notes: $('ruleNotes').value });
    }
    function applyDecoder(dec) {
        S.rules = {};
        S.preprocess = {};
        dec.characteristics.forEach(c => {
            S.rules[c.characteristic] = c.fields.map(f => Object.assign({}, f));
            if (c.service) S.charService[c.characteristic] = c.service;
            if (c.preprocess && c.preprocess.type !== 'none') S.preprocess[c.characteristic] = B.normalizePreprocess(c.preprocess);
        });
        S.initCommands = Array.isArray(dec.initCommands) ? dec.initCommands.map(cmd => Object.assign({}, cmd)) : [];
        S.rateCommand = dec.rateCommand ? Object.assign({}, dec.rateCommand) : null;
        S.pollCommand = dec.pollCommand ? Object.assign({}, dec.pollCommand) : null;
        S.experiments = Array.isArray(dec.experiments) ? dec.experiments.slice() : [];
        $('sensorName').value = dec.name;
        $('ruleNotes').value = dec.notes || '';
        renderExpChoices(S.experiments);
        if (!S.device) S.meta = { deviceName: dec.device.namePrefix, maker: dec.device.maker, model: dec.device.model, firmware: dec.device.firmware };
        saveDraft();
        refreshCharSelects();
        renderInitCommands();
        renderRateCommandUi();
        renderPollCommandUi();
        renderFields();
    }
    function expLinksHtml(d) {
        const exps = Array.isArray(d.experiments) ? d.experiments : [];
        if (!exps.length) {
            return '<a class="btn small primary" href="vernier-temp-lab.html?profile=' + encodeURIComponent(d.name) + '">📊 대시보드</a>';
        }
        return exps.map(id => {
            const info = expInfoById(id);
            if (!info) return '<span class="exp-badge">' + esc(id) + '</span>';
            return '<a class="btn small primary" href="' + esc(info.page) + '?profile=' + encodeURIComponent(d.name) + '">' + esc(info.icon + ' ' + info.name) + '</a>';
        }).join('');
    }
    function expBadgesHtml(d) {
        const exps = Array.isArray(d.experiments) ? d.experiments : [];
        if (!exps.length) return '<span class="note">실험 미지정</span>';
        return exps.map(id => {
            const info = expInfoById(id);
            return '<span class="exp-badge">' + esc(info ? info.icon + ' ' + info.name : id) + '</span>';
        }).join(' ');
    }
    function renderSaved() {
        const list = load(KEY_SAVED, []);
        $('savedRules').innerHTML = list.length ? list.map((d, i) => '<li><b>' + esc(d.name) + '</b>' +
            '<span class="note">특성 ' + d.characteristics.length + '개' +
            (d.initCommands && d.initCommands.length ? ' · 명령 ' + d.initCommands.length + '개' : '') +
            (d.rateCommand || d.pollCommand ? ' · 고속 주기' : '') + ' · ' + esc((d.savedAt || '').slice(0, 10)) + '</span>' +
            '<span class="exp-badges">' + expBadgesHtml(d) + '</span>' +
            expLinksHtml(d) +
            '<button type="button" class="btn small" data-loadrule="' + i + '">불러오기</button><button type="button" class="btn small" data-delrule="' + i + '" aria-label="' + esc(d.name) + ' 지우기">🗑</button></li>').join('')
            : '<li class="note">아직 저장한 센서 도구가 없음.</li>';
        $('rulePreview').textContent = JSON.stringify(buildDecoder(), null, 2);
        renderCloudList();
    }
    function renderCloudList() {
        const ul = $('cloudRules');
        if (!ul) return;
        ul.innerHTML = cloudCache.length ? cloudCache.map((item, i) => '<li><b>' + esc(item.decoder.name) + '</b>' +
            '<span class="exp-badges">' + expBadgesHtml(item.decoder) + '</span>' +
            expLinksHtml(item.decoder) +
            '<button type="button" class="btn small" data-loadcloud="' + i + '">불러오기</button>' +
            '<button type="button" class="btn small" data-delcloud="' + esc(item.id) + '" aria-label="' + esc(item.decoder.name) + ' 공용 삭제">🗑</button></li>').join('')
            : '<li class="note">등록된 수업 공용 센서 도구가 없음. 교사 구글 로그인 뒤 ☁️ 등록을 누르면 모든 학생 노트북에 자동 표시됨.</li>';
    }
    async function refreshCloudRules() {
        if (!window.BleSensorRegistry || !window.LabStore) return;
        cloudCache = await window.BleSensorRegistry.readCloud(window.LabStore);
        renderCloudList();
    }
    function saveRule() {
        const check = B.validateDecoder(buildDecoder());
        if (!check.ok) { $('ruleMsg').textContent = '⚠️ ' + check.errors.join(' '); return; }
        if (!check.decoder.characteristics.length) { $('ruleMsg').textContent = '⚠️ 필드가 있는 특성이 없음. ③ 해석에서 필드를 만들기.'; return; }
        const list = load(KEY_SAVED, []).filter(d => d.name !== check.decoder.name);
        list.unshift(check.decoder);
        const expNote = check.decoder.experiments && check.decoder.experiments.length
            ? ' (체크한 실험: ' + check.decoder.experiments.map(id => (expInfoById(id) || { name: id }).name).join(', ') + ')'
            : '';
        $('ruleMsg').textContent = store(KEY_SAVED, list.slice(0, 30))
            ? '✓ "' + check.decoder.name + '" 도구를 이 브라우저에 저장함' + expNote + '.'
            : '⚠️ 이 브라우저에 저장할 수 없음 (사생활 보호 모드?). JSON 파일로 받기.';
        renderSaved();
    }
    async function publishRule() {
        const check = B.validateDecoder(buildDecoder());
        if (!check.ok) { $('ruleMsg').textContent = '⚠️ ' + check.errors.join(' '); return; }
        if (!check.decoder.characteristics.length) { $('ruleMsg').textContent = '⚠️ 필드가 있는 특성이 없음. ③ 해석에서 필드를 만들기.'; return; }
        if (!check.decoder.experiments || !check.decoder.experiments.length) {
            $('ruleMsg').textContent = '⚠️ 사용할 실험을 하나 이상 체크하기.'; return;
        }
        if (!window.LabStore || !window.BleSensorRegistry) { $('ruleMsg').textContent = '⚠️ 공용 저장소를 불러오지 못함.'; return; }
        const msg = $('ruleMsg');
        msg.textContent = '⏳ 공용 센서 도구로 등록하는 중…';
        let u = window.LabStore.currentUser ? await window.LabStore.currentUser() : null;
        if (!(u && u.google)) {
            try {
                u = await window.LabStore.signInGoogle();
            } catch (err) {
                msg.textContent = '⚠️ 교사 구글 로그인이 필요함: ' + ((err && err.message) || '취소됨');
                return;
            }
            if (!(u && u.google)) { msg.textContent = '⚠️ 교사 구글 로그인이 필요함.'; return; }
        }
        const id = window.BleSensorRegistry.slugify(check.decoder.name);
        const res = await window.LabStore.call('', {
            action: 'bleSensorSave',
            id,
            name: check.decoder.name,
            json: JSON.stringify(check.decoder),
            experiments: check.decoder.experiments
        });
        if (!res || !res.ok) { msg.textContent = '⚠️ 공용 등록 실패: ' + ((res && res.error) || '알 수 없는 오류'); return; }
        // 로컬 브라우저에도 같이 저장해 두어 오프라인에도 바로 표시
        const list = load(KEY_SAVED, []).filter(d => d.name !== check.decoder.name);
        list.unshift(check.decoder);
        store(KEY_SAVED, list.slice(0, 30));
        await refreshCloudRules();
        renderSaved();
        msg.textContent = '☁️ 수업 공용 도구로 등록함: "' + check.decoder.name + '". 이제 체크한 실험에서 모든 학생 노트북이 바로 호출할 수 있음.';
    }
    function readFile(input, fn) {
        const file = input.files && input.files[0];
        if (!file) return;
        const r = new FileReader();
        r.onload = () => { try { fn(String(r.result)); } finally { input.value = ''; } };
        r.readAsText(file);
    }

    function currentRateText() {
        const target = activeLogChar();
        const times = (target && S.arrivalTimes[target]) || [];
        if (times.length < 2) return '';
        const spanMs = times[times.length - 1] - times[0];
        if (spanMs <= 0) return '';
        const avgMs = spanMs / (times.length - 1);
        const hz = 1000 / avgMs;
        return ' · ' + (hz >= 10 ? hz.toFixed(0) : hz.toFixed(1)) + ' Hz (' + (avgMs / 1000).toFixed(2) + '초)';
    }

    // ---------- 그리기 (자주 오는 알림에도 화면이 버벅이지 않게 0.25초마다) ----------
    let mainTabs = null, ruleTabs = null;
    function render() {
        if (!S.dirty) return;
        S.dirty = false;
        $('countBadge').textContent = '기록 ' + S.records.length + '개' + currentRateText() + (S.paused ? ' · 멈춤' : '');
        const tab = mainTabs && mainTabs.current();
        if (tab === 'connect' && S.autoStarted > 0 && S.records.length > 0) updateAutoFeedNote(S.autoStarted, false);
        if (tab === 'log') renderLog();
        if (tab === 'rules') {
            renderDecoded();
            if (ruleTabs && ruleTabs.current() === 'chart') renderChart();
        }
    }

    // ---------- 🤖 자동 역추적 (로컬 + 외부 AI API) ----------
    const AI_PREF_PREFIX = 'report-ai-teacher:';
    function aiStoreGet(storeObj, key) { try { return storeObj ? storeObj.getItem(AI_PREF_PREFIX + key) : null; } catch (e) { return null; } }
    function aiStorePut(storeObj, key, val) { try { if (!storeObj) return; if (val == null || val === '') storeObj.removeItem(AI_PREF_PREFIX + key); else storeObj.setItem(AI_PREF_PREFIX + key, val); } catch (e) { /* 무시 */ } }

    function initAiConfig() {
        const RA = window.ReportAI;
        const sel = $('aiProvider');
        if (!RA || !sel) return;
        let ss = null, ls = null;
        try { ss = window.sessionStorage; } catch (e) { ss = null; }
        try { ls = window.localStorage; } catch (e) { ls = null; }

        sel.innerHTML = Object.keys(RA.PROVIDERS).map(k => '<option value="' + esc(k) + '">' + esc(RA.PROVIDERS[k].name) + '</option>').join('');
        sel.value = aiStoreGet(ls, 'provider') || 'gemini';
        $('aiRemember').checked = aiStoreGet(ls, 'remember') === '1';

        const updateBadge = () => {
            const p = sel.value, info = RA.PROVIDERS[p], k = $('aiKey').value.trim(), m = $('aiModel').value.trim();
            if ($('aiCfgBadge')) $('aiCfgBadge').textContent = k ? (info.name.split(' ')[0] + ' · ' + (m || info.models[0]) + ' · 준비됨') : '키 없음';
        };
        const loadProvider = () => {
            const p = sel.value, info = RA.PROVIDERS[p];
            $('aiModel').value = aiStoreGet(ls, 'model:' + p) || info.models[0];
            $('aiModelList').innerHTML = info.models.map(m => '<option value="' + esc(m) + '">').join('');
            $('aiKey').value = aiStoreGet(ss, 'key:' + p) || aiStoreGet(ls, 'key:' + p) || '';
            $('aiKey').placeholder = info.keyHint;
            $('aiKeyLink').href = info.keyUrl;
            $('aiKeyLink').textContent = info.keySite + '에서 키 만들기 ↗';
            $('aiTestMsg').textContent = '';
            updateBadge();
        };
        const saveKey = () => {
            const p = sel.value, k = $('aiKey').value.trim(), rem = $('aiRemember').checked;
            aiStorePut(ls, 'remember', rem ? '1' : '');
            aiStorePut(ss, 'key:' + p, k);
            aiStorePut(ls, 'key:' + p, rem ? k : '');
            updateBadge();
        };
        sel.addEventListener('change', () => { aiStorePut(ls, 'provider', sel.value); loadProvider(); });
        $('aiModel').addEventListener('change', () => { aiStorePut(ls, 'model:' + sel.value, $('aiModel').value.trim()); updateBadge(); });
        $('aiKey').addEventListener('input', saveKey);
        $('aiRemember').addEventListener('change', async () => {
            if ($('aiRemember').checked && !await LabKit.confirm('이 브라우저에 API 키를 기억할까?', { text: '공용 PC 에서는 끄기.', ok: '기억하기' })) {
                $('aiRemember').checked = false; return;
            }
            saveKey();
        });
        $('aiKeyShow').addEventListener('click', () => {
            const inp = $('aiKey');
            inp.type = inp.type === 'password' ? 'text' : 'password';
            $('aiKeyShow').textContent = inp.type === 'password' ? '👁 보기' : '🙈 숨기기';
        });
        $('btnAiTest').addEventListener('click', async () => {
            const msg = $('aiTestMsg'), p = sel.value, key = $('aiKey').value.trim();
            msg.textContent = '⏳ 키를 시험하는 중…';
            const r = await RA.listModels({ provider: p, key });
            if (!r.ok) { msg.textContent = '⚠️ ' + r.error; return; }
            if (r.models.length) $('aiModelList').innerHTML = r.models.map(x => '<option value="' + esc(x) + '">').join('');
            const model = $('aiModel').value.trim();
            const c = await RA.callAI({ provider: p, model, key, system: '한 단어로만 답한다.', user: '준비됐으면 "준비"라고만 답해.', timeoutMs: 30000 });
            if (!c.ok) { msg.textContent = '⚠️ ' + c.error; return; }
            msg.textContent = '✅ 키가 맞음 — ' + model + ' 응답 확인 (' + r.models.length + '개 모델 불러옴).';
            updateBadge();
        });
        loadProvider();
    }

    function autoTargetChar() {
        return curChar() || activeLogChar() || Array.from(S.chars.keys())[0] || '';
    }
    function buildServiceSummary() {
        const bySvc = new Map();
        for (const c of S.chars.values()) {
            const list = bySvc.get(c.service) || [];
            const props = ['notify', 'indicate', 'read', 'write', 'writeWithoutResponse'].filter(k => c.props[k]);
            list.push({ uuid: c.uuid, props });
            bySvc.set(c.service, list);
        }
        return Array.from(bySvc.entries()).map(([uuid, chars]) => ({ uuid, chars }));
    }

    function renderAutoResult() {
        const box = $('aiResultBox');
        if (!box) return;
        const item = S.lastProposal;
        if (!item) { box.hidden = true; return; }
        const { proposal, verify, source } = item;
        box.hidden = false;
        const confMap = { high: '높음 🟢', medium: '보통 🟡', low: '낮음 🟠' };
        const pre = B.normalizePreprocess(proposal.preprocess);
        const rows = (verify.fieldStats || []).map(fs => '<tr><td><b>' + esc(fs.name) + '</b>' + (fs.unit ? ' (' + esc(fs.unit) + ')' : '') + '</td>' +
            '<td>' + fs.offset + ' · ' + esc(fs.format) + '</td>' +
            '<td>' + (fs.count ? (fmtNum(fs.min) + ' ~ ' + fmtNum(fs.max)) : '읽기 실패') + '</td>' +
            '<td><b>' + (fs.count ? fmtNum(fs.last) : '—') + '</b>' + (fs.unit && fs.count ? ' ' + esc(fs.unit) : '') + '</td></tr>').join('');
        const warnHtml = (verify.errors && verify.errors.length ? verify.errors : []).concat(verify.warnings || []).map(w => '<p class="box warn">⚠️ ' + esc(w) + '</p>').join('');
        const cmdHtml = (proposal.initCommands && proposal.initCommands.length)
            ? '<p class="note"><b>제안된 시작 명령:</b> ' + proposal.initCommands.map(c => esc(B.shortUuid(c.characteristic) + ' ← ' + (c.mode === 'ascii' ? 'ASCII ' : '') + c.payload)).join(', ') + '</p>'
            : '';
        const canSave = Boolean(verify.decoder && verify.decoder.characteristics[0] && verify.decoder.characteristics[0].fields.length);
        box.innerHTML =
            '<p><b>' + (source === 'ai' ? '🤖 AI 분석 결과' : '⚡ 로컬 분석 결과') + '</b> · 신뢰도 <b>' + esc(confMap[proposal.confidence] || '보통') + '</b>' +
            (pre.type !== 'none' ? ' · 포장 풀기: <code>' + esc(preSummary(pre)) + '</code>' : '') + '</p>' +
            '<p>' + esc(proposal.summary) + '</p>' +
            cmdHtml +
            '<p class="note"><b>로컬 전수 검증:</b> 통과 패킷 ' + verify.okFrames + ' / ' + verify.totalFrames + '개' +
            (verify.truthRmse !== null && verify.truthRmse !== undefined ? ' · 참값 오차(RMSE) ' + verify.truthRmse.toFixed(4) : '') + '</p>' +
            (rows ? '<div class="tbl-wrap"><table class="log"><thead><tr><th>필드</th><th>자리·형식</th><th>범위</th><th>최근값</th></tr></thead><tbody>' + rows + '</tbody></table></div>' : '') +
            warnHtml +
            (proposal.nextStep ? '<p class="note">💡 다음 확인: ' + esc(proposal.nextStep) + '</p>' : '') +
            '<div class="row">' +
            (canSave ? '<button type="button" class="btn primary" id="btnAiApplySave">✅ 규칙 적용 · 저장</button>' +
                '<button type="button" class="btn info" id="btnAiApplyDash">📊 적용·저장 후 대시보드 열기</button>'
                : (pre.type !== 'none' ? '<button type="button" class="btn primary" id="btnAiApplyPrep">📦 포장 풀기만 먼저 적용</button>' : '')) +
            (source === 'ai' ? '<button type="button" class="btn" id="btnAiRetry">🔁 검증 결과 보내서 AI 다시 분석</button>' : '') +
            '</div>';
    }

    function applyAutoProposal(openDashboard) {
        const item = S.lastProposal;
        if (!item || !item.verify || !item.verify.decoder) return;
        applyDecoder(item.verify.decoder);
        saveRule();
        if (openDashboard) {
            const name = $('sensorName').value.trim() || item.verify.decoder.name;
            window.location.href = 'vernier-temp-lab.html?profile=' + encodeURIComponent(name);
            return;
        }
        $('aiStatus').textContent = '✅ "' + item.verify.decoder.name + '" 규칙을 적용하고 이 브라우저에 저장함! 값·그래프 탭에서 실시간 변화를 확인하기.';
        ruleTabs.show('chart', true);
    }

    function runAutoLocal() {
        const A = window.BleAiAuto;
        const st = $('aiStatus');
        if (!A) { st.textContent = '⚠️ 자동 분석 도구(ble-ai-auto.js)를 불러오지 못함.'; return; }
        const u = autoTargetChar();
        const rawList = (u ? S.records.filter(r => r.char === u) : S.records).slice(-100).map(r => r.bytes);
        const approx = $('aiApprox') ? $('aiApprox').value : '';
        const unit = $('aiUnit') ? $('aiUnit').value.trim() : '';
        const hint = $('aiHint') ? $('aiHint').value.trim() : '';
        const res = A.guessFieldsLocally(rawList, {
            approxValue: approx,
            unit,
            name: unit === '°C' || /온도/.test(hint) ? '온도' : (unit === 'pH' || /pH/i.test(hint) ? 'pH' : '측정값'),
            truths: (u && S.truths[u]) || [],
            sensorName: $('sensorName').value.trim() || S.meta.deviceName || ''
        });
        if (!res.ok) {
            st.textContent = '⚠️ ' + res.error;
            S.lastProposal = null;
            renderAutoResult();
            return;
        }
        const verify = A.verifyProposal(res.proposal, rawList, {
            serviceUuid: S.charService[u] || '',
            charUuid: u,
            deviceMeta: S.meta,
            truths: (u && S.truths[u]) || []
        });
        S.lastProposal = { char: u, proposal: res.proposal, verify, source: 'local' };
        st.textContent = verify.valid ? '✓ 로컬 자동 분석과 전체 패킷 검증이 끝남.' : '⚠️ 로컬 분석 결과에 주의 사항이 있음. 아래 내용을 확인하거나 🤖 AI 자동 역추적을 써 보기.';
        renderAutoResult();
    }

    async function runAutoAi(previousFeedback) {
        const A = window.BleAiAuto, RA = window.ReportAI;
        const st = $('aiStatus');
        if (!A || !RA) { st.textContent = '⚠️ AI 도구를 불러오지 못함.'; return; }
        const provider = $('aiProvider') ? $('aiProvider').value : 'gemini';
        const model = $('aiModel') ? $('aiModel').value.trim() : '';
        const key = $('aiKey') ? $('aiKey').value.trim() : '';
        if (!key) {
            st.textContent = '🔑 먼저 아래 ‘외부 AI API 설정’에 API 키를 넣기 (또는 API 키 없이 ⚡ 로컬 자동 분석을 쓰기).';
            if ($('aiCfgBox')) $('aiCfgBox').open = true;
            if ($('aiKey')) $('aiKey').focus();
            return;
        }
        const u = autoTargetChar();
        const rawRecs = (u ? S.records.filter(r => r.char === u) : S.records).slice(-30);
        const prompt = A.buildAiPrompt({
            deviceName: S.meta.deviceName,
            maker: S.meta.maker,
            model: S.meta.model,
            firmware: S.meta.firmware,
            serviceUuid: S.charService[u] || '',
            charUuid: u,
            services: buildServiceSummary(),
            rawPackets: rawRecs,
            truths: (u && S.truths[u]) || [],
            hint: $('aiHint') ? $('aiHint').value.trim() : '',
            approxValue: $('aiApprox') ? $('aiApprox').value : '',
            unit: $('aiUnit') ? $('aiUnit').value.trim() : '',
            previousFeedback: previousFeedback || ''
        });
        $('btnAutoAi').disabled = true;
        st.textContent = '⏳ ' + (RA.PROVIDERS[provider] ? RA.PROVIDERS[provider].name : provider) + ' (' + model + ') 가 패킷을 분석하는 중…';
        try {
            const ans = await RA.callAI({ provider, model, key, system: prompt.system, user: prompt.user, timeoutMs: 60000 });
            if (!ans.ok) {
                st.textContent = '⚠️ ' + ans.error;
                return;
            }
            const parsed = A.parseAiProposal(ans.text);
            if (!parsed.ok) {
                st.textContent = '⚠️ ' + parsed.error;
                return;
            }
            const verify = A.verifyProposal(parsed.proposal, rawRecs.map(r => r.bytes), {
                serviceUuid: S.charService[u] || '',
                charUuid: u,
                deviceMeta: S.meta,
                truths: (u && S.truths[u]) || []
            });
            S.lastProposal = { char: u, proposal: parsed.proposal, verify, source: 'ai' };
            st.textContent = verify.valid
                ? '✅ AI 분석 및 로컬 코드 전수 검증을 마침! 아래 결과를 확인하고 한 번에 저장하기.'
                : '⚠️ AI 가 제안을 만들었지만 로컬 검증에서 문제가 발견됨. ‘🔁 검증 결과 보내서 AI 다시 분석’을 눌러 보기.';
            renderAutoResult();
        } finally {
            $('btnAutoAi').disabled = false;
        }
    }

    // ---------- 시작 ----------
    function init() {
        renderServiceChoices();
        checkCustom();
        checkSupport();
        initAiConfig();
        const draft = load(KEY_DRAFT, null);
        if (draft) {
            S.rules = draft.rules || {};
            S.preprocess = draft.preprocess && typeof draft.preprocess === 'object' ? draft.preprocess : {};
            S.charService = draft.charService || {};
            S.initCommands = Array.isArray(draft.initCommands) ? draft.initCommands : [];
            S.experiments = Array.isArray(draft.experiments) ? draft.experiments : [];
            S.rateCommand = draft.rateCommand && typeof draft.rateCommand === 'object' ? draft.rateCommand : null;
            S.pollCommand = draft.pollCommand && typeof draft.pollCommand === 'object' ? draft.pollCommand : null;
            S.meta = Object.assign(S.meta, draft.meta || {});
            $('sensorName').value = draft.name || '';
            $('ruleNotes').value = draft.notes || '';
        }
        renderExpChoices(S.experiments);
        mainTabs = LabUI.initTabs('#bxTabs', { key: 'ble-explorer', onShow: tab => { S.dirty = true; if (tab === 'save') { renderSaved(); refreshCloudRules(); } if (tab === 'rules') refreshCharSelects(); render(); } });
        ruleTabs = LabUI.initTabs('#ruleTabs', { key: 'ble-explorer-rule', onShow: () => { S.chartKey = null; S.dirty = true; render(); } });
        LabUI.initTabs('#saveTabs', { key: 'ble-explorer-save' });
        refreshCharSelects();
        renderInitCommands();
        renderRateCommandUi();
        renderPollCommandUi();
        renderFields();

        $('stdServices').addEventListener('change', saveServiceChoices);
        $('customUuids').addEventListener('input', saveServiceChoices);
        $('btnScan').addEventListener('click', scan);
        if ($('autoNotify')) {
            try { $('autoNotify').checked = localStorage.getItem('ble-explorer:autoNotify') !== '0'; } catch (e) {}
            $('autoNotify').addEventListener('change', () => { try { localStorage.setItem('ble-explorer:autoNotify', $('autoNotify').checked ? '1' : '0'); } catch (e) {} });
        }
        if ($('autoFeedNote')) {
            $('autoFeedNote').addEventListener('click', e => {
                if (e.target.closest('#btnGoAuto')) {
                    mainTabs.show('rules', true);
                    ruleTabs.show('auto', true);
                }
                if (e.target.closest('#btnGoLog')) mainTabs.show('log', true);
                if (e.target.closest('#btnGoWrite')) {
                    mainTabs.show('log', true);
                    if ($('writeBox')) $('writeBox').open = true;
                    if ($('writeHex')) $('writeHex').focus();
                }
            });
        }
        if ($('btnAutoLocal')) $('btnAutoLocal').addEventListener('click', runAutoLocal);
        if ($('btnAutoAi')) $('btnAutoAi').addEventListener('click', () => runAutoAi(''));
        if ($('aiResultBox')) {
            $('aiResultBox').addEventListener('click', e => {
                if (e.target.closest('#btnAiApplySave')) applyAutoProposal(false);
                else if (e.target.closest('#btnAiApplyDash')) applyAutoProposal(true);
                else if (e.target.closest('#btnAiApplyPrep') && S.lastProposal) {
                    setPreForChar(S.lastProposal.char, S.lastProposal.proposal.preprocess);
                    $('aiStatus').textContent = '✓ 포장 풀기를 적용함. ② 기록 또는 ③ 참값 맞추기에서 확인하기.';
                } else if (e.target.closest('#btnAiRetry') && S.lastProposal) {
                    runAutoAi(S.lastProposal.verify && S.lastProposal.verify.feedbackForRetry || '');
                }
            });
        }
        if ($('framingSuggest')) {
            $('framingSuggest').addEventListener('click', e => {
                if (e.target.closest('#btnApplyFraming') && S.detectedFraming) {
                    const { char, det } = S.detectedFraming;
                    setPreForChar(char, { type: det.type, prefix: det.prefix, suffix: det.suffix, checksum: det.checksum });
                    if ($('prepBox')) $('prepBox').open = true;
                } else if (e.target.closest('#btnDismissFraming') && S.detectedFraming) {
                    S.framingDismissed[S.detectedFraming.char] = true;
                    S.detectedFraming = null;
                    $('framingSuggest').hidden = true;
                }
            });
        }
        ['prepType', 'prepChecksum'].forEach(id => { if ($(id)) $(id).addEventListener('change', onPrepChange); });
        ['prepPrefix', 'prepSuffix'].forEach(id => { if ($(id)) $(id).addEventListener('input', onPrepChange); });
        if ($('btnCopyBtInternals')) {
            $('btnCopyBtInternals').addEventListener('click', () => {
                const url = 'chrome://bluetooth-internals/#devices';
                const done = () => { $('uuidHelpMsg').textContent = '✓ 주소를 복사함. 크롬 새 탭 주소창에 붙여 넣고 Enter 를 누르기.'; };
                if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(done, () => { $('uuidHelpMsg').textContent = url; });
                else $('uuidHelpMsg').textContent = url;
            });
        }
        if ($('btnOpenSvcBox')) {
            $('btnOpenSvcBox').addEventListener('click', () => {
                $('svcBox').open = true;
                $('customUuids').focus();
                $('svcBox').scrollIntoView({ behavior: 'smooth', block: 'start' });
            });
        }
        $('btnReconnect').addEventListener('click', () => { if (S.device) { setStatus('다시 연결하는 중…'); connectDevice(S.device); } });
        $('btnVernierInit').addEventListener('click', vernierInit);
        try { $('vernierAuto').checked = localStorage.getItem('ble-explorer:vernierAuto') !== '0'; } catch (e) { /* 기본 켬 */ }
        $('vernierAuto').addEventListener('change', () => { try { localStorage.setItem('ble-explorer:vernierAuto', $('vernierAuto').checked ? '1' : '0'); } catch (e) { /* 무시 */ } });
        $('btnCopyEvents').addEventListener('click', () => {
            const t = eventText();
            const done = () => { $('eventMsg').textContent = '✓ 연결 기록을 복사함.'; };
            if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(done, () => { $('eventMsg').textContent = t; });
            else $('eventMsg').textContent = t;
        });
        $('btnDisconnect').addEventListener('click', () => disconnect(false));
        $('btnPause').addEventListener('click', () => {
            S.paused = !S.paused;
            $('btnPause').textContent = S.paused ? '▶ 기록 다시' : '⏸ 기록 멈춤';
            $('btnPause').classList.toggle('on', S.paused);
            S.dirty = true;
        });
        $('tree').addEventListener('click', e => {
            const r = e.target.closest('[data-read]');
            if (r) return readChar(r.dataset.read);
            const n = e.target.closest('[data-notify]');
            if (n) toggleNotify(n.dataset.notify, n);
        });
        $('logChar').addEventListener('change', () => { S.dirty = true; render(); });
        if ($('logMinMs')) {
            $('logMinMs').addEventListener('change', () => {
                S.logMinMs = Math.max(0, Number($('logMinMs').value) || 0);
                S.lastRecAt = {};
            });
        }
        $('btnClear').addEventListener('click', async () => {
            if (S.records.length && !await LabKit.confirm('기록 ' + S.records.length + '개를 지울까?', { text: '해석 규칙·참값은 남음.', ok: '지우기', danger: true })) return;
            S.records = []; S.t0 = null; S.lastRecAt = {}; S.arrivalTimes = {};
            refreshCharSelects();
            render();
        });
        $('writeOk').addEventListener('change', refreshCharSelects);
        $('btnWrite').addEventListener('click', writeChar);
        if ($('btnAddInitCmd')) $('btnAddInitCmd').addEventListener('click', addInitCommand);
        if ($('btnRunInitCmds')) $('btnRunInitCmds').addEventListener('click', runInitCommands);
        if ($('btnSaveRateCmd')) $('btnSaveRateCmd').addEventListener('click', saveRateCommand);
        if ($('btnTestRateCmd')) $('btnTestRateCmd').addEventListener('click', testRateCommand);
        if ($('btnClearRateCmd')) $('btnClearRateCmd').addEventListener('click', clearRateCommand);
        if ($('btnPollToggle')) $('btnPollToggle').addEventListener('click', togglePollLoop);
        if ($('btnSavePollCmd')) $('btnSavePollCmd').addEventListener('click', savePollCommand);
        if ($('btnClearPollCmd')) $('btnClearPollCmd').addEventListener('click', clearPollCommand);
        if ($('initCmdList')) {
            $('initCmdList').addEventListener('click', e => {
                const d = e.target.closest('[data-delcmd]');
                if (!d) return;
                S.initCommands.splice(Number(d.dataset.delcmd), 1);
                saveDraft();
                renderInitCommands();
            });
        }

        $('ruleChar').addEventListener('change', () => { S.ruleCharChosen = true; $('candTable').hidden = true; $('findMsg').textContent = ''; renderFields(); render(); });
        $('btnAddField').addEventListener('click', () => { if (!curChar()) { $('ruleEmpty').hidden = false; return; } addField(); });
        $('fieldList').addEventListener('input', onFieldInput);
        $('fieldList').addEventListener('change', onFieldInput);
        $('fieldList').addEventListener('click', e => {
            const d = e.target.closest('[data-del]');
            if (!d) return;
            curFields().splice(Number(d.dataset.del), 1);
            saveDraft();
            renderFields();
        });
        $('btnTruth').addEventListener('click', addTruth);
        $('truthVal').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); addTruth(); } });
        $('truthTable').addEventListener('click', e => {
            const d = e.target.closest('[data-deltruth]');
            if (!d) return;
            S.truths[curChar()].splice(Number(d.dataset.deltruth), 1);
            renderTruths();
        });
        $('btnFind').addEventListener('click', find);
        $('candTable').addEventListener('click', e => {
            const b = e.target.closest('[data-usecand]');
            if (!b) return;
            const c = S.candidates[Number(b.dataset.usecand)];
            const fields = curFields();
            addField(B.candidateToField(c, '값' + (fields.length + 1), ''));
            ruleTabs.show('fields', true);
            $('findMsg').textContent = '✓ 필드로 만듦. 이름·단위를 넣고 \'값·그래프\'에서 확인하기.';
        });

        $('sensorName').addEventListener('input', () => { saveDraft(); $('rulePreview').textContent = JSON.stringify(buildDecoder(), null, 2); });
        $('ruleNotes').addEventListener('input', () => { saveDraft(); $('rulePreview').textContent = JSON.stringify(buildDecoder(), null, 2); });
        if ($('ruleExps')) $('ruleExps').addEventListener('change', () => { saveDraft(); $('rulePreview').textContent = JSON.stringify(buildDecoder(), null, 2); });
        $('btnSaveRule').addEventListener('click', saveRule);
        if ($('btnPublishRule')) $('btnPublishRule').addEventListener('click', publishRule);
        $('btnRuleFile').addEventListener('click', () => {
            const dec = buildDecoder();
            download('ble-decoder-' + (dec.name.replace(/[^\w가-힣-]+/g, '_') || 'sensor') + '.json', JSON.stringify(dec, null, 2), 'application/json');
        });
        $('ruleFileIn').addEventListener('change', e => readFile(e.target, text => {
            let obj;
            try { obj = JSON.parse(text); } catch (err) { $('ruleMsg').textContent = '⚠️ JSON 파일이 아님.'; return; }
            const check = B.validateDecoder(obj);
            if (!check.ok) { $('ruleMsg').textContent = '⚠️ ' + check.errors.join(' '); return; }
            applyDecoder(check.decoder);
            $('ruleMsg').textContent = '✓ "' + check.decoder.name + '" 규칙을 불러옴.';
            renderSaved();
        }));
        $('savedRules').addEventListener('click', async e => {
            const l = e.target.closest('[data-loadrule]'), d = e.target.closest('[data-delrule]');
            const list = load(KEY_SAVED, []);
            if (l) {
                const check = B.validateDecoder(list[Number(l.dataset.loadrule)]);
                if (check.ok) { applyDecoder(check.decoder); $('ruleMsg').textContent = '✓ "' + check.decoder.name + '" 규칙을 불러옴.'; }
            } else if (d) {
                const item = list[Number(d.dataset.delrule)];
                if (!item || !await LabKit.confirm('"' + item.name + '" 규칙을 지울까?', { ok: '지우기', danger: true })) return;
                list.splice(Number(d.dataset.delrule), 1);
                store(KEY_SAVED, list);
            }
            renderSaved();
        });
        if ($('cloudRules')) {
            $('cloudRules').addEventListener('click', async e => {
                const l = e.target.closest('[data-loadcloud]'), d = e.target.closest('[data-delcloud]');
                if (l) {
                    const item = cloudCache[Number(l.dataset.loadcloud)];
                    if (item && item.decoder) { applyDecoder(item.decoder); $('ruleMsg').textContent = '✓ 공용 도구를 불러옴: "' + item.decoder.name + '"'; renderSaved(); }
                } else if (d && window.LabStore) {
                    const id = d.dataset.delcloud;
                    if (!await LabKit.confirm('수업 공용 센서 도구에서 삭제할까?', { text: '모든 학생 노트북 목록에서도 사라짐.', ok: '삭제', danger: true })) return;
                    const res = await window.LabStore.call('', { action: 'bleSensorDelete', id });
                    $('ruleMsg').textContent = res && res.ok ? '✓ 공용 센서 도구에서 삭제함.' : '⚠️ 삭제 실패: ' + ((res && res.error) || '권한을 확인하기.');
                    await refreshCloudRules();
                }
            });
        }
        $('btnCsv').addEventListener('click', () => {
            if (!S.records.length) { $('logMsg').textContent = '기록이 없음.'; return; }
            download('ble-log-' + stamp() + '.csv', '﻿' + B.recordsToCsv(S.records, S.rules, S.preprocess), 'text/csv;charset=utf-8');
        });
        $('btnLogJson').addEventListener('click', () => {
            if (!S.records.length) { $('logMsg').textContent = '기록이 없음.'; return; }
            download('ble-log-' + stamp() + '.json', B.recordsToJson(S.records, { device: S.meta, services: S.charService, events: S.events }), 'application/json');
        });
        $('logFileIn').addEventListener('change', e => readFile(e.target, async text => {
            let got;
            try { got = B.recordsFromJson(text); } catch (err) { $('logMsg').textContent = '⚠️ ' + err.message; return; }
            if (S.records.length && !await LabKit.confirm('지금 기록 ' + S.records.length + '개를 파일의 기록으로 바꿀까?', { ok: '바꾸기', danger: true })) return;
            S.records = got.records;
            S.t0 = null;
            Object.assign(S.charService, (got.meta && got.meta.services) || {});
            if (!S.device && got.meta && got.meta.device) S.meta = Object.assign(S.meta, got.meta.device);
            $('logMsg').textContent = '✓ 기록 ' + got.records.length + '개를 불러옴. ② 기록·③ 해석에서 보기.';
            refreshCharSelects();
            renderFields();
        }));

        setInterval(render, 250);
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
})();
