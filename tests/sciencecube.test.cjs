// 사이언스큐브 무선 센서 주고받는 방식 (js/sciencecube.js) 계산 시험
const test = require('node:test');
const assert = require('node:assert/strict');
const SC = require('../js/sciencecube.js');

const text = bytes => String.fromCharCode(...bytes);
function packet(first, fill) {
    const b = new Uint8Array(12);
    b[0] = first;
    if (fill) fill(new DataView(b.buffer), b);
    let s = 0; for (let i = 0; i < 11; i++) s = (s + b[i]) & 0xff; b[11] = s;
    return '{{' + SC.toBase64(b) + '}}';
}

test('명령 묶음은 공개 코드(엔트리)와 같은 글자', () => {
    assert.equal(text(SC.commandFrame('S')), '{{UwAAAAAAAAAAAABT}}');
    assert.equal(text(SC.commandFrame('N')), '{{TgAAAAAAAAAAAABO}}');
});

test('조각난 글자를 이어 붙여 묶음을 꺼내고, 합계가 틀린 묶음은 버림', () => {
    const p = packet(0x73, dv => dv.setFloat32(2, 3.25, true));
    let r = SC.takePackets('잡음' + p.slice(0, 7));
    assert.equal(r.packets.length, 0);
    r = SC.takePackets(r.rest + p.slice(7) + p);
    assert.equal(r.packets.length, 2);
    assert.equal(SC.valueFrom(r.packets[0], 'WL101V'), 3.25);
    // 합계 바이트를 바꾸면 버림
    const bad = SC.fromBase64(p.slice(2, -2)); bad[11] ^= 1;
    assert.equal(SC.takePackets('{{' + SC.toBase64(bad) + '}}').packets.length, 0);
});

test('모델 답에서 모델 이름을 찾고, 모드로 바꿈', () => {
    const b = SC.fromBase64(packet(0x6e, (dv, u) => { 'WL106M'.split('').forEach((c, i) => { u[2 + i] = c.charCodeAt(0); }); }).slice(2, -2));
    assert.equal(SC.modelFrom(b), 'WL106M');
    assert.equal(SC.modeOfModel('WL106M'), 'sc-distance');
    assert.equal(SC.modelLabel('WL105F'), '힘 센서');
    assert.equal(SC.modelFrom(new Uint8Array(12)), null);
});

test('값: s 묶음 float32(힘은 int16÷100), 온도 t 묶음은 4번째 바이트부터', () => {
    const s = SC.fromBase64(packet(0x73, dv => dv.setFloat32(2, -1.5, true)).slice(2, -2));
    assert.equal(SC.valueFrom(s, 'WL102C'), -1.5);
    const f = SC.fromBase64(packet(0x73, dv => dv.setInt16(2, 1234, true)).slice(2, -2));
    assert.equal(SC.valueFrom(f, 'WL105F'), 12.34);
    const t = SC.fromBase64(packet(0x74, dv => dv.setFloat32(4, 24.5, true)).slice(2, -2));
    assert.equal(SC.valueFrom(t, 'WL100T'), 24.5);
    assert.equal(SC.valueFrom(t, 'WL101V'), null, 't 묶음은 온도 센서에서만 확인됨');
});

test('카탈로그 범위를 크게 벗어나면 표시', () => {
    assert.equal(SC.outOfRange('sc-distance', 1.2), false);
    assert.equal(SC.outOfRange('sc-distance', 120), true, 'cm 로 온다면 알아챔');
    assert.equal(SC.outOfRange('sc-temp', 300), true);
    assert.deepEqual(Object.keys(SC.KINDS), ['sc-temp', 'sc-volt', 'sc-current', 'sc-distance']);
});
