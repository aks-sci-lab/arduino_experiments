// 움직이는 그림(GIF) 만들기 js/gif-encode.js — 만든 바이트를 이 시험 안의 작은 풀개(디코더)로 다시 풀어
// 장면 수·지연·색이 넣은 것과 같은지 본다 (앞 장면과 같은 칸은 투명으로 두어도 보이는 그림은 같아야 함)
const test = require('node:test');
const assert = require('node:assert/strict');
const G = require('../js/gif-encode.js');

function decode(b) {
    let p = 0;
    const u8 = () => b[p++], u16 = () => { const v = b[p] | (b[p + 1] << 8); p += 2; return v; };
    assert.equal(String.fromCharCode(...b.slice(0, 6)), 'GIF89a'); p = 6;
    const w = u16(), h = u16(), packed = u8(); u8(); u8();
    const gct = packed & 0x80 ? b.slice(p, p += 3 * (1 << ((packed & 7) + 1))) : null;
    const screen = new Int16Array(w * h).fill(-1), frames = []; let gce = null, loop = null;
    for (;;) {
        const t = u8();
        if (t === 0x3B) break;
        if (t === 0x21) {
            const label = u8();
            const blocks = []; for (let n = u8(); n; n = u8()) { blocks.push(b.slice(p, p + n)); p += n; }
            if (label === 0xF9) { const d = blocks[0]; gce = { trans: d[0] & 1 ? d[3] : -1, delay: d[1] | (d[2] << 8), disposal: (d[0] >> 2) & 7 }; }
            if (label === 0xFF && blocks[1]) loop = blocks[1][1] | (blocks[1][2] << 8);
            continue;
        }
        assert.equal(t, 0x2C, '그림 덩어리');
        const x = u16(), y = u16(), fw = u16(), fh = u16(); u8();
        const min = u8(); let data = []; for (let n = u8(); n; n = u8()) { for (let i = 0; i < n; i++) data.push(b[p + i]); p += n; }
        // LZW 풀기
        const CLEAR = 1 << min, EOI = CLEAR + 1; let size = min + 1, dict = [], prev = null, bit = 0; const out = [];
        const reset = () => { dict = []; for (let i = 0; i < CLEAR; i++) dict[i] = [i]; dict[CLEAR] = []; dict[EOI] = null; size = min + 1; prev = null; };
        reset();
        for (;;) {
            let code = 0; for (let i = 0; i < size; i++, bit++) code |= ((data[bit >> 3] >> (bit & 7)) & 1) << i;
            if (code === CLEAR) { reset(); continue; }
            if (code === EOI) break;
            let ent;
            if (code < dict.length && dict[code]) ent = dict[code];
            else if (prev && code === dict.length) ent = prev.concat([prev[0]]);
            else throw new Error('잘못된 코드 ' + code);
            out.push(...ent);
            if (prev) dict.push(prev.concat([ent[0]]));
            prev = ent;
            if (dict.length === (1 << size) && size < 12) size++;
        }
        assert.equal(out.length, fw * fh, '칸 수');
        for (let i = 0; i < out.length; i++) if (out[i] !== gce.trans) screen[(y + Math.floor(i / fw)) * w + x + (i % fw)] = out[i];
        frames.push({ px: Array.from(screen), delay: gce.delay });
    }
    return { w, h, frames, loop, gct };
}

test('GIF: 장면 수·지연·색이 그대로, 앞 장면과 같은 칸은 투명', () => {
    const w = 37, h = 23, N = 5, frames = [];
    for (let f = 0; f < N; f++) {
        const a = new Uint8ClampedArray(w * h * 4);
        for (let i = 0; i < w * h; i++) {
            const x = i % w, y = Math.floor(i / w), box = x >= f * 6 && x < f * 6 + 8 && y > 5 && y < 15;
            a[i * 4] = box ? 250 : (x * 7) % 256; a[i * 4 + 1] = box ? 20 : (y * 11) % 256; a[i * 4 + 2] = box ? 30 : ((x + y) * 5) % 256; a[i * 4 + 3] = 255;
        }
        frames.push({ rgba: a, delay: 7 });
    }
    const bytes = G.encode(frames, w, h);
    const d = decode(bytes);
    assert.equal(d.w, w); assert.equal(d.h, h); assert.equal(d.loop, 0, '끝없이 되풀이');
    assert.equal(d.frames.length, N);
    d.frames.forEach((fr, f) => {
        assert.equal(fr.delay, 7);
        const want = []; const a = frames[f].rgba;
        for (let i = 0; i < w * h; i++) want.push(G.index(a[i * 4], a[i * 4 + 1], a[i * 4 + 2]));
        assert.deepEqual(fr.px, want, f + '번째 장면');
    });
    // 색표의 색은 색인과 맞음
    const i = G.index(250, 20, 30); assert.ok(Math.abs(d.gct[i * 3] - 250) <= 26 && d.gct[i * 3 + 1] < 45 && d.gct[i * 3 + 2] < 60);
    assert.match(G.dataUrl(bytes), /^data:image\/gif;base64,R0lGODlh/);
});

test('GIF: 큰 그림(코드표 4096 넘김)도 풀림, 움직임 적은 영상은 작아짐', () => {
    const w = 200, h = 150, frames = [];
    let seed = 7; const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
    const base = new Uint8ClampedArray(w * h * 4);
    for (let i = 0; i < base.length; i += 4) { base[i] = rnd() * 255; base[i + 1] = rnd() * 255; base[i + 2] = rnd() * 255; base[i + 3] = 255; }
    for (let f = 0; f < 4; f++) { const a = base.slice(); for (let y = 60; y < 80; y++) for (let x = f * 20; x < f * 20 + 20; x++) { const k = (y * w + x) * 4; a[k] = 255; a[k + 1] = a[k + 2] = 0; } frames.push({ rgba: a, delay: 4 }); }
    const bytes = G.encode(frames, w, h);
    const d = decode(bytes);
    assert.equal(d.frames.length, 4);
    const last = frames[3].rgba, want = []; for (let i = 0; i < w * h; i++) want.push(G.index(last[i * 4], last[i * 4 + 1], last[i * 4 + 2]));
    assert.deepEqual(d.frames[3].px, want);
    const one = G.encode([frames[0]], w, h).length;
    assert.ok(bytes.length < one * 1.6, '같은 칸이 많은 뒤 장면들은 작음: ' + bytes.length + ' vs 한 장 ' + one);
});
