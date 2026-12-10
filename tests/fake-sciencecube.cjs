// 가짜 사이언스큐브 무선 센서 (블루투스). js/sciencecube.js 가 쓰는 주고받는 방식을 흉내 낸다.
// Playwright: page.addInitScript(fakeScienceCube, { model: 'WL101V', value: 1.234 })
//   → navigator.bluetooth.requestDevice 가 'SC:VOLT' 같은 이름의 기기를 돌려줌 (부를 때마다 새 기기)
// - 'N' 명령 → 모델 이름 답 (두 번에 나눠 보냄: 블루투스 조각 이어 붙이기 시험)
// - 'S' 명령 → 's' 값 답 (힘 센서 WL105F 만 int16 × 0.01, 나머지 float32)
// - cfg.auto: 온도 센서처럼 1초마다 묻지 않아도 't' 묶음을 보냄
// - cfg.noModel: 'N' 에 답하지 않음 (모델을 모르는 센서)
// 값 바꾸기: window.__sc.value = 2.5 / 지금 상태: window.__sc.commands, requestOpts, connects
function fakeScienceCube(cfg) {
    cfg = cfg || {};
    const g = typeof window !== 'undefined' ? window : globalThis;
    const SERVICE = '49535343-fe7d-4ae5-8fa9-9fafd205e455';
    const NOTIFY = '49535343-1e4d-4bd9-ba61-23c647249616';
    const WRITE = '49535343-8841-43f4-a8d4-ecbe34729bb3';
    const NAMES = { WL100T: 'SC:TEMP', WL101V: 'SC:VOLT', WL102C: 'SC:CURR', WL106M: 'SC:MOTION', WL105F: 'SC:FORCE' };
    const state = { value: cfg.value !== undefined ? cfg.value : 1.5, model: cfg.model || 'WL100T', commands: [], requestOpts: null, connects: 0 };
    const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
    const b64 = bytes => {
        let out = '';
        for (let i = 0; i < bytes.length; i += 3) {
            const a = bytes[i], b = bytes[i + 1], c = bytes[i + 2];
            out += B64[a >> 2] + B64[((a & 3) << 4) | (b >> 4)] + B64[((b & 15) << 2) | (c >> 6)] + B64[c & 63];
        }
        return out;
    };
    const frame = bytes => { let s = 0; for (let i = 0; i < 11; i++) s = (s + bytes[i]) & 0xff; bytes[11] = s; return '{{' + b64(bytes) + '}}'; };
    const ascii = text => Uint8Array.from(text, c => c.charCodeAt(0));

    function makeDevice() {
        const rx = {
            uuid: NOTIFY, properties: { notify: true }, l: [],
            addEventListener(n, f) { this.l.push(f); }, removeEventListener(n, f) { this.l = this.l.filter(x => x !== f); },
            async startNotifications() {}, async stopNotifications() {},
            emit(text) {
                const bytes = ascii(text);
                const ev = { target: { value: new DataView(bytes.buffer) } };
                this.l.slice().forEach(f => f(ev));
            }
        };
        const send = (text, split) => setTimeout(() => {
            if (!split) return rx.emit(text);
            rx.emit(text.slice(0, 10)); setTimeout(() => rx.emit(text.slice(10)), 5);
        }, 10);
        const tx = {
            uuid: WRITE, properties: { write: true, writeWithoutResponse: true },
            async writeValueWithResponse(bytes) { this.handle(bytes); },
            async writeValueWithoutResponse(bytes) { this.handle(bytes); },
            async writeValue(bytes) { this.handle(bytes); },
            handle(bytes) {
                const text = String.fromCharCode(...bytes);
                const m = /^\{\{(.+)\}\}$/.exec(text);
                if (!m) return;
                const letter = String.fromCharCode(B64.indexOf(m[1][0]) << 2 | B64.indexOf(m[1][1]) >> 4);
                state.commands.push(letter);
                if (!device.gatt.connected) return;
                if (letter === 'N' && !cfg.noModel) {
                    const b = new Uint8Array(12);
                    b[0] = 0x6e;   // 'n'
                    for (let i = 0; i < 6; i++) b[2 + i] = state.model.charCodeAt(i);
                    send(frame(b), true);
                } else if (letter === 'S') {
                    const b = new Uint8Array(12);
                    b[0] = 0x73;   // 's'
                    const dv = new DataView(b.buffer);
                    if (state.model === 'WL105F') dv.setInt16(2, Math.round(state.value * 100), true);
                    else dv.setFloat32(2, state.value, true);
                    send(frame(b));
                }
            }
        };
        let autoTimer = null;
        const listeners = [];
        const device = {
            name: cfg.name || NAMES[state.model] || 'SC:SENSOR', id: 'sc-' + Math.random().toString(36).slice(2),
            addEventListener(n, f) { if (n === 'gattserverdisconnected') listeners.push(f); },
            removeEventListener(n, f) { const i = listeners.indexOf(f); if (i >= 0) listeners.splice(i, 1); },
            gatt: {
                connected: false,
                async connect() {
                    this.connected = true; state.connects++;
                    if (cfg.auto) autoTimer = setInterval(() => {
                        const b = new Uint8Array(12); b[0] = 0x74;
                        new DataView(b.buffer).setFloat32(4, state.value, true);
                        rx.emit(frame(b));
                    }, 1000);
                    return {
                        async getPrimaryService(uuid) {
                            if (uuid !== SERVICE) throw new Error('없는 서비스');
                            return { async getCharacteristic(c) { if (c === NOTIFY) return rx; if (c === WRITE) return tx; throw new Error('없는 특성'); } };
                        }
                    };
                },
                disconnect() {
                    if (!this.connected) return;
                    this.connected = false; clearInterval(autoTimer);
                    listeners.slice().forEach(f => f({ target: device }));
                }
            }
        };
        return device;
    }
    g.__sc = state;
    Object.defineProperty(navigator, 'bluetooth', {
        value: { async requestDevice(opts) { state.requestOpts = opts; return makeDevice(); } }, configurable: true
    });
}

module.exports = { fakeScienceCube };
