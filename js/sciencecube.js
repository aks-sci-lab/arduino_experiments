// 사이언스큐브(코리아디지털) 무선 센서 — 블루투스 이름이 'SC' 로 시작하는 센서 — 를 연결해 값을 받는 부분
// 전역 이름: ScienceCubeSensor. CustomLabSensor·VernierSensor 와 같은 모양으로 쓴다.
//   const s = ScienceCubeSensor.create({ mode: 'sc-temp', rate: '1000',
//       onSample(sample) {},   // { t: 초(첫 값부터), values: { temp: 숫자|null } }
//       onStatus(text) {}, onState(connected) {},
//       onModel(info) {}       // (선택) 센서가 알려 준 모델 { code: 'WL100T', kind: 'temp', name: '온도', unit: '°C' }
//   });
//   s.connect(); s.disconnect(); s.setRate('500'); s.isConnected();
//
// 주고받는 방식 (엔트리 하드웨어 모듈 entrylabs/entry-hw app/modules/sciencecube.js, MIT 라이선스 를 참고해 새로 씀
//  + 선생님 SC:TEMP 실측 기록):
//  - 블루투스 통로: Microchip/ISSC 직렬 통로 서비스. 받기(알림) 특성 ·1e4d…, 보내기(쓰기) 특성 ·8841…
//  - 한 묶음 = '{{' + Base64(12바이트) + '}}'. 12바이트의 맨 끝은 앞 11바이트를 더한 값의 아래 8비트(합계 확인).
//  - 'N' 을 보내면 모델 이름(예: WL100T)이 담긴 답, 'S' 를 보내면 첫 바이트 's' 인 값 답(2번째 바이트부터 float32, 작은 끝).
//  - 온도 센서는 묻지 않아도 1초마다 첫 바이트 't' 인 묶음(4번째 바이트부터 float32)을 보낸다(실측).
// 실제 센서로 확인한 것은 SC:TEMP(WL100T) 뿐. 전압·전류·운동(거리)은 공개 코드와 카탈로그 범위로 만든 것이라
// 실제 센서로 한 번 확인해야 한다(값의 단위·범위가 맞는지, 다른 바이트 자리를 쓰는지).
(function (root) {
    'use strict';
    const SERVICE = '49535343-fe7d-4ae5-8fa9-9fafd205e455';
    const NOTIFY = '49535343-1e4d-4bd9-ba61-23c647249616';
    const WRITE = '49535343-8841-43f4-a8d4-ecbe34729bb3';
    const SILENCE_MS = 15000;
    const MODEL_WAIT_MS = 3000;

    // 지금 쓸 수 있게 만든 센서 (모드 이름 → 모델·값). range = 카탈로그(2026.03 Ver9.0)의 측정 범위
    const KINDS = {
        'sc-temp': { model: 'WL100T', key: 'temp', name: '온도', unit: '°C', digits: 2, range: [-40, 125], label: '온도 센서' },
        'sc-volt': { model: 'WL101V', key: 'voltage', name: '전압', unit: 'V', digits: 3, range: [-15, 15], label: '전압 센서' },
        'sc-current': { model: 'WL102C', key: 'current', name: '전류', unit: 'A', digits: 3, range: [-3, 3], label: '전류 센서' },
        'sc-distance': { model: 'WL106M', key: 'distance', name: '거리', unit: 'm', digits: 3, range: [0.15, 6.5], label: '운동 센서(초음파 거리)' }
    };
    // 공개 코드에 나온 다른 모델 — 연결한 센서가 무엇인지 알려 줄 때만 쓴다
    const OTHER_MODELS = { WL103P: '압력 센서', WL104P: 'pH 센서', WL105F: '힘 센서' };

    function modeOfModel(code) {
        return Object.keys(KINDS).find(m => KINDS[m].model === code) || null;
    }
    function modelLabel(code) {
        const m = modeOfModel(code);
        return m ? KINDS[m].label : (OTHER_MODELS[code] || code);
    }

    // ---------- 묶음 만들기·풀기 (Node 시험에서도 씀) ----------
    const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
    function toBase64(bytes) {
        let out = '';
        for (let i = 0; i < bytes.length; i += 3) {
            const a = bytes[i], b = bytes[i + 1], c = bytes[i + 2];
            out += B64[a >> 2] + B64[((a & 3) << 4) | ((b || 0) >> 4)]
                + (b === undefined ? '=' : B64[((b & 15) << 2) | ((c || 0) >> 6)])
                + (c === undefined ? '=' : B64[c & 63]);
        }
        return out;
    }
    function fromBase64(text) {
        const clean = String(text).replace(/[^A-Za-z0-9+/]/g, '');
        const out = [];
        for (let i = 0; i + 1 < clean.length; i += 4) {
            const n = [0, 1, 2, 3].map(k => (i + k < clean.length ? B64.indexOf(clean[i + k]) : -1));
            out.push((n[0] << 2) | (n[1] >> 4));
            if (n[2] >= 0) out.push(((n[1] & 15) << 4) | (n[2] >> 2));
            if (n[3] >= 0) out.push(((n[2] & 3) << 6) | n[3]);
        }
        return new Uint8Array(out);
    }
    function sum8(bytes, end) {
        let s = 0;
        for (let i = 0; i < end; i++) s = (s + bytes[i]) & 0xff;
        return s;
    }
    // 명령 한 글자 → 보낼 바이트 ('{{' + Base64 + '}}' 의 ASCII). 예: 'S' → {{UwAAAAAAAAAAAABT}}
    function commandFrame(letter) {
        const b = new Uint8Array(12);
        b[0] = letter.charCodeAt(0) & 0xff;
        b[11] = sum8(b, 11);
        const text = '{{' + toBase64(b) + '}}';
        return Uint8Array.from(text, ch => ch.charCodeAt(0));
    }
    // 받은 글자를 이어 붙여 둔 것에서 완성된 묶음을 꺼낸다. 반환 { packets: [Uint8Array(12)], rest: 남은 글자 }
    function takePackets(buffer) {
        const packets = [];
        let rest = String(buffer);
        for (;;) {
            const start = rest.indexOf('{{');
            if (start < 0) { rest = rest.slice(-1) === '{' ? '{' : ''; break; }
            const end = rest.indexOf('}}', start + 2);
            if (end < 0) { rest = rest.slice(start); break; }
            const bytes = fromBase64(rest.slice(start + 2, end));
            if (bytes.length === 12 && sum8(bytes, 11) === bytes[11]) packets.push(bytes);
            rest = rest.slice(end + 2);
        }
        if (rest.length > 200) rest = rest.slice(-40);   // 깨진 글자가 쌓이지 않게
        return { packets, rest };
    }
    // 모델 답에서 'WL…' 이름을 찾는다 (없으면 null)
    function modelFrom(bytes) {
        let text = '';
        for (let i = 0; i < bytes.length - 1; i++) text += bytes[i] >= 32 && bytes[i] < 127 ? String.fromCharCode(bytes[i]) : ' ';
        const hit = /WL ?\d{3}[A-Z0-9]*/.exec(text);
        if (!hit) return null;
        const code = hit[0].replace(' ', '');
        // 'WL104PH' 처럼 긴 이름도 알려진 모델 이름으로 맞춘다
        const known = Object.values(KINDS).map(k => k.model).concat(Object.keys(OTHER_MODELS));
        return known.find(k => code.startsWith(k)) || code;
    }
    // 값 묶음 → 숫자 (값 묶음이 아니면 null)
    function valueFrom(bytes, model) {
        if (!bytes || bytes.length < 12) return null;
        const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
        let v = null;
        if (bytes[0] === 0x73) v = model === 'WL105F' ? dv.getInt16(2, true) / 100 : dv.getFloat32(2, true);   // 's'
        else if (bytes[0] === 0x74 && (model === 'WL100T' || !model)) v = dv.getFloat32(4, true);              // 't' (온도 실측)
        return typeof v === 'number' && isFinite(v) ? v : null;
    }
    // 카탈로그 범위를 크게 벗어나면 단위·자리가 다를 수 있다는 표시 (범위 폭의 20% 여유)
    function outOfRange(mode, value) {
        const k = KINDS[mode];
        if (!k || typeof value !== 'number') return false;
        const pad = (k.range[1] - k.range[0]) * 0.2;
        return value < k.range[0] - pad || value > k.range[1] + pad;
    }

    function unsupportedReason() {
        if (!root.isSecureContext || !root.navigator || !root.navigator.bluetooth) {
            return '이 브라우저에서는 블루투스 센서를 연결할 수 없습니다. PC·크롬북·안드로이드의 크롬·엣지로 https 주소에서 여세요. (아이폰·아이패드 사파리는 지원하지 않습니다)';
        }
        return '';
    }

    function create(options) {
        const mode = options.mode;
        const kind = KINDS[mode];
        if (!kind) throw new Error('알 수 없는 사이언스큐브 센서: ' + mode);
        const onSample = options.onSample || function () {};
        const onStatus = options.onStatus || function () {};
        const onState = options.onState || function () {};
        const onModel = options.onModel || function () {};
        let rate = String(options.rate || '1000');
        let device = null, rx = null, tx = null, pollTimer = null, waitModel = null;
        let buffer = '', model = null, firstAt = null, lastSampleAt = null, gotPolled = false;
        let connecting = false, leaving = false, connectedAt = null, writing = false, pollToken = 0;
        let arrivals = [], lastStatusAt = 0;

        function emit(value) {
            const now = performance.now();
            if (firstAt === null) firstAt = now;
            lastSampleAt = now;
            arrivals.push(now);
            while (arrivals.length && now - arrivals[0] > 2000) arrivals.shift();
            const warn = outOfRange(mode, value) ? ' — ⚠ 값이 센서 범위(' + kind.range[0] + '~' + kind.range[1] + ' ' + kind.unit + ')를 벗어났어요. 센서 종류를 확인하세요' : '';
            // 상태 글은 0.5초에 한 번만 바꾼다 (1초에 100번 받을 때 화면이 바빠지지 않게). ⚠ 는 바로
            if (warn || now - lastStatusAt > 500) {
                lastStatusAt = now;
                onStatus('연결됨 — 값을 받는 중' + rateText() + warn);
            }
            onSample({ t: Math.round(now - firstAt) / 1000, values: { [kind.key]: value } });
        }
        function onNotify(event) {
            const dv = event.target.value;
            let text = '';
            for (let i = 0; i < dv.byteLength; i++) text += String.fromCharCode(dv.getUint8(i));
            const r = takePackets(buffer + text);
            buffer = r.rest;
            r.packets.forEach(p => {
                if (p[0] !== 0x73 && p[0] !== 0x74) {
                    const code = modelFrom(p);
                    if (code && waitModel) waitModel(code);
                    return;
                }
                if (p[0] === 0x73) gotPolled = true;
                else if (gotPolled) return;   // 묻는 값이 오기 시작하면 저절로 오는 't' 는 쓰지 않는다
                const v = valueFrom(p, model || kind.model);
                if (v !== null) emit(v);
            });
        }
        // 실제로 받은 빠르기 (최근 2초): ' (실제 약 98 Hz)'
        function rateText() {
            if (arrivals.length < 3) return '';
            const span = (arrivals[arrivals.length - 1] - arrivals[0]) / 1000;
            if (span <= 0) return '';
            const hz = (arrivals.length - 1) / span;
            return ' (실제 1초에 약 ' + (hz >= 10 ? Math.round(hz) : hz.toFixed(1)) + '번)';
        }
        async function send(letter) {
            if (!tx || writing) return;
            writing = true;
            try {
                const bytes = commandFrame(letter);
                const props = tx.properties || {};
                // 빠르게 물을 때는 답을 기다리지 않는 쓰기가 빠르다 (블루투스 한 번 왕복을 아낌)
                if (props.writeWithoutResponse && tx.writeValueWithoutResponse) await tx.writeValueWithoutResponse(bytes);
                else if (tx.writeValueWithResponse) await tx.writeValueWithResponse(bytes);
                else await tx.writeValue(bytes);
            } finally { writing = false; }
        }
        // 값 묻기: 보내기가 끝난 뒤 남은 시간만 기다렸다 다시 묻는다 (1초에 100번 = 10 ms 마다)
        function startPolling() {
            clearTimeout(pollTimer);
            const ms = Math.max(10, Number(rate) || 1000);
            const token = ++pollToken;
            arrivals = [];
            const tick = async () => {
                if (token !== pollToken || !device) return;
                const t0 = performance.now();
                try { await send('S'); } catch (e) { /* 다음 번에 다시 */ }
                if (token !== pollToken || !device) return;
                pollTimer = setTimeout(tick, Math.max(0, ms - (performance.now() - t0)));
            };
            tick();
        }
        function askModel() {
            return new Promise(resolve => {
                const timer = setTimeout(() => { waitModel = null; resolve(null); }, MODEL_WAIT_MS);
                waitModel = code => { clearTimeout(timer); waitModel = null; resolve(code); };
                send('N').catch(() => {});
            });
        }
        function clean() {
            clearTimeout(pollTimer); pollTimer = null; pollToken++; arrivals = [];
            waitModel = null;
            const d = device;
            device = null;
            if (rx) { try { rx.removeEventListener('characteristicvaluechanged', onNotify); } catch (e) { /* 무시 */ } }
            rx = null; tx = null; buffer = ''; model = null; firstAt = null; lastSampleAt = null; gotPolled = false;
            if (d) {
                try { d.removeEventListener('gattserverdisconnected', onGone); } catch (e) { /* 무시 */ }
                try { if (d.gatt && d.gatt.connected) d.gatt.disconnect(); } catch (e) { /* 무시 */ }
                onState(false);
            }
        }
        function onGone() {
            const after = connectedAt !== null ? ((performance.now() - connectedAt) / 1000).toFixed(1) + '초 만에 ' : '';
            clean();
            onStatus('⚠ 끊김: ' + after + '(' + new Date().toLocaleTimeString() + ') — 기록한 값은 그대로 있습니다. "센서 연결"을 다시 누르세요.');
        }
        function fail(error) {
            clean();
            onStatus('⚠ ' + ((error && error.message) || String(error)));
        }

        async function connect() {
            if (connecting) return;
            const reason = unsupportedReason();
            if (reason) { onStatus('⚠ ' + reason); return; }
            connecting = true;
            clean();
            try {
                onStatus('장치 선택 — 목록에서 SC 로 시작하는 이름을 고르세요. (센서 전원을 켜 두세요)');
                const d = await root.navigator.bluetooth.requestDevice({
                    filters: [{ namePrefix: 'SC' }, { namePrefix: 'sc' }], optionalServices: [SERVICE]
                });
                if (leaving) return;
                onStatus((d.name || '사이언스큐브 센서') + ' 연결하는 중…');
                const server = await d.gatt.connect();
                const svc = await server.getPrimaryService(SERVICE);
                const r = await svc.getCharacteristic(NOTIFY);
                const w = await svc.getCharacteristic(WRITE);
                device = d; rx = r; tx = w;
                connectedAt = performance.now();
                d.addEventListener('gattserverdisconnected', onGone);
                r.addEventListener('characteristicvaluechanged', onNotify);
                await r.startNotifications();
                onState(true);
                onStatus((d.name || '사이언스큐브 센서') + ' 연결됨 — 어떤 센서인지 묻는 중');
                const code = await askModel();
                if (!device) return;
                if (code && code !== kind.model) {
                    const name = modelLabel(code);
                    clean();
                    onStatus('⚠ 연결한 센서는 ' + name + '(' + code + ')예요. 이 실험은 ' + kind.label + '(' + kind.model + ')를 써요. 맞는 센서를 골라 다시 연결하세요.');
                    return;
                }
                model = code || kind.model;
                onModel({ code: code || '', kind: kind.key, name: kind.name, unit: kind.unit });
                onStatus((d.name || '사이언스큐브 센서') + ' 연결됨' + (code ? ' (' + code + ')' : ' — 모델을 확인하지 못해 ' + kind.label + '로 봅니다') + ', 첫 값을 기다리는 중');
                lastSampleAt = performance.now();
                startPolling();
            } catch (error) {
                if (error && (error.name === 'NotFoundError' || /cancel|No device selected/i.test(error.message || ''))) {
                    clean();
                    onStatus('장치를 고르지 않았습니다. 다시 "센서 연결"을 누르세요.');
                } else fail(error);
            } finally {
                connecting = false;
            }
        }

        const timer = setInterval(() => {
            if (device && lastSampleAt !== null && performance.now() - lastSampleAt > SILENCE_MS) {
                fail(new Error('15초 동안 센서 값이 오지 않았습니다. 센서 전원과 배터리를 확인하세요.'));
            }
        }, 1000);
        const onHide = () => { leaving = true; clean(); };
        const onShow = () => { leaving = false; };
        root.addEventListener('pagehide', onHide);
        root.addEventListener('pageshow', onShow);

        return {
            connect,
            setRate(value) { rate = String(value); if (device && model) startPolling(); },
            setMapping() { /* 버니어와 모양을 맞추려고 둠: 사이언스큐브는 센서 하나에 값 하나 */ },
            disconnect() { if (device) { clean(); onStatus('연결 해제됨 — 기록한 값은 그대로 있습니다.'); } },
            isConnected() { return !!device; },
            model() { return model; },
            destroy() { clearInterval(timer); root.removeEventListener('pagehide', onHide); root.removeEventListener('pageshow', onShow); clean(); }
        };
    }

    const api = {
        SERVICE, NOTIFY, WRITE, KINDS, OTHER_MODELS,
        commandFrame, takePackets, modelFrom, valueFrom, outOfRange, modeOfModel, modelLabel, toBase64, fromBase64,
        create, unsupportedReason
    };
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
    else root.ScienceCubeSensor = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
