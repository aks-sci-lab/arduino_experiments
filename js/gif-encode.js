/* 움직이는 그림(GIF) 만들기 — 바깥 부품 없이 (브라우저·Node 공용, 시험 tests/gif-encode.test.cjs)
   2026-12-11 선생님 '최대 프레임으로 찍도록 하고 결과화면에서 뚜껑이 열리는 시점 부근에서 gif로 추출하도록'
   - 색: 정해 둔 252색(빨강·초록·파랑 6단계씩 216색 + 회색 36단계)으로 줄임. 회색 칸을 따로 두어 회색 바탕이 보랏빛으로 바뀌지 않음.
     학교 망에서 막히지 않게 바깥 부품을 쓰지 않음
   - 크기 줄이기: 앞 장면과 같은 색인 칸은 '투명'으로 두어(앞 장면을 그대로 둠) 세워 둔 폰으로 찍은 영상이 작아짐
   const bytes = GifEncode.encode([{ rgba: Uint8ClampedArray(w*h*4), delay: 7 }, …], w, h)   // delay = 1/100 초 단위 */
(function (root, factory) {
    if (typeof module === 'object' && module.exports) module.exports = factory();
    else root.GifEncode = factory();
})(typeof self !== 'undefined' ? self : this, function () {
    'use strict';
    var N = 6, CUBE = N * N * N, GRAYS = 36, TRANS = CUBE + GRAYS;   // 252 = 투명 칸 색인
    var GRAY_GAP = 20;   // 빨강·초록·파랑 차이가 이보다 작으면 회색 칸으로

    function palette() {
        var p = new Uint8Array(256 * 3);
        for (var r = 0; r < N; r++) for (var g = 0; g < N; g++) for (var b = 0; b < N; b++) {
            var i = (r * N + g) * N + b;
            p[i * 3] = r * 51; p[i * 3 + 1] = g * 51; p[i * 3 + 2] = b * 51;
        }
        for (var k = 0; k < GRAYS; k++) { var v = Math.round(k * 255 / (GRAYS - 1)), j = (CUBE + k) * 3; p[j] = p[j + 1] = p[j + 2] = v; }
        return p;
    }
    // 한 칸의 색 → 색인 (0~251)
    function index(r, g, b) {
        var hi = Math.max(r, g, b), lo = Math.min(r, g, b);
        if (hi - lo < GRAY_GAP) return CUBE + Math.round((r + g + b) / 3 * (GRAYS - 1) / 255);
        return (Math.round(r / 51) * N + Math.round(g / 51)) * N + Math.round(b / 51);
    }
    function quantize(rgba, n) {
        var out = new Uint8Array(n);
        for (var i = 0, j = 0; i < n; i++, j += 4) out[i] = index(rgba[j], rgba[j + 1], rgba[j + 2]);
        return out;
    }

    // 바이트 모음 (자라는 배열)
    function Bytes() { this.a = new Uint8Array(1 << 16); this.n = 0; }
    Bytes.prototype.byte = function (v) {
        if (this.n >= this.a.length) { var b = new Uint8Array(this.a.length * 2); b.set(this.a); this.a = b; }
        this.a[this.n++] = v & 255;
    };
    Bytes.prototype.word = function (v) { this.byte(v); this.byte(v >> 8); };
    Bytes.prototype.str = function (s) { for (var i = 0; i < s.length; i++) this.byte(s.charCodeAt(i)); };
    Bytes.prototype.bytes = function (arr) { for (var i = 0; i < arr.length; i++) this.byte(arr[i]); };
    Bytes.prototype.out = function () { return this.a.slice(0, this.n); };

    // LZW 압축 (GIF 규칙: 최소 코드 8비트, 코드는 낮은 비트부터) → 255바이트 덩어리로 씀
    function lzw(out, idx) {
        var MIN = 8, CLEAR = 1 << MIN, EOI = CLEAR + 1;
        var size = MIN + 1, next = EOI + 1, dict = new Map();
        var buf = 0, nbits = 0, block = [];
        function flushBlock() { if (block.length) { out.byte(block.length); out.bytes(block); block = []; } }
        function emit(code) {
            buf |= code << nbits; nbits += size;
            while (nbits >= 8) { block.push(buf & 255); buf >>>= 8; nbits -= 8; if (block.length === 255) flushBlock(); }
        }
        out.byte(MIN);
        emit(CLEAR);
        var prefix = idx[0];
        for (var i = 1; i < idx.length; i++) {
            var k = idx[i], key = prefix * 256 + k, hit = dict.get(key);
            if (hit !== undefined) { prefix = hit; continue; }
            emit(prefix);
            if (next === 4096) { emit(CLEAR); dict.clear(); next = EOI + 1; size = MIN + 1; }
            else { if (next >= (1 << size)) size++; dict.set(key, next++); }
            prefix = k;
        }
        emit(prefix);
        emit(EOI);
        if (nbits > 0) { block.push(buf & 255); if (block.length === 255) flushBlock(); }
        flushBlock();
        out.byte(0);
    }

    function encode(frames, w, h, opt) {
        opt = opt || {};
        if (!frames || !frames.length || !(w > 0) || !(h > 0)) throw new Error('장면이 없어요');
        var o = new Bytes(), n = w * h, prev = null;
        o.str('GIF89a'); o.word(w); o.word(h);
        o.byte(0xF7); o.byte(0); o.byte(0);   // 256색 표, 바탕색 0
        o.bytes(palette());
        // 되풀이 재생 (NETSCAPE2.0, 0 = 끝없이)
        o.byte(0x21); o.byte(0xFF); o.byte(11); o.str('NETSCAPE2.0'); o.byte(3); o.byte(1); o.word(opt.loop == null ? 0 : opt.loop); o.byte(0);
        frames.forEach(function (f, fi) {
            var idx = quantize(f.rgba, n), draw = idx;
            if (prev) {   // 앞 장면과 같은 색인 = 투명 (앞 장면을 그대로 둠)
                draw = new Uint8Array(n);
                for (var i = 0; i < n; i++) draw[i] = idx[i] === prev[i] ? TRANS : idx[i];
            }
            o.byte(0x21); o.byte(0xF9); o.byte(4);
            o.byte((1 << 2) | (prev ? 1 : 0));   // 그대로 두기 + (둘째 장면부터) 투명 칸 씀
            o.word(Math.max(2, Math.round(f.delay || 10))); o.byte(TRANS); o.byte(0);
            o.byte(0x2C); o.word(0); o.word(0); o.word(w); o.word(h); o.byte(0);
            lzw(o, draw);
            prev = idx;
            if (opt.onFrame) opt.onFrame(fi + 1, frames.length);
        });
        o.byte(0x3B);
        return o.out();
    }
    function toBase64(bytes) {
        if (typeof Buffer !== 'undefined' && typeof window === 'undefined') return Buffer.from(bytes).toString('base64');
        var s = '', CH = 0x8000;
        for (var i = 0; i < bytes.length; i += CH) s += String.fromCharCode.apply(null, bytes.subarray(i, i + CH));
        return btoa(s);
    }
    function dataUrl(bytes) { return 'data:image/gif;base64,' + toBase64(bytes); }

    return { encode: encode, dataUrl: dataUrl, index: index, palette: palette, TRANS: TRANS };
});
