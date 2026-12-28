// QR 읽기(시험용 도우미) — 설명 장에 그려 둔 QR 그림(SVG)을 다시 읽어, 담긴 주소가 맞는지 볼 때 씀.
//   QR 은 눈으로 보아서는 무슨 주소인지 알 수 없으므로, 그림이 바뀌거나 주소가 바뀌면 시험이 알려 주어야 함.
//   라이브러리 없이 QR 규격(ISO/IEC 18004)을 그대로 따름:
//     ① 고정 무늬(위치 찾기 · 타이밍 · 정렬 · 어두운 칸)가 제대로 그려졌는지
//     ② 형식 정보(오류 정정 수준 · 마스크) 두 벌이 같고 BCH 부호가 맞는지
//     ③ 마스크를 풀고 지그재그로 읽어 블록으로 나눈 뒤, 블록마다 오류 정정 부호가 맞는지(신드롬이 모두 0)
//     ④ 바이트 방식으로 적힌 글자
//   하나라도 어긋나면 Error 를 던짐(= 폰 카메라가 못 읽거나 틀리게 읽을 그림).
//   버전 1~6(21~41칸)만 다룸 — 이 저장소의 QR 은 버전 3 · 4 임.
//
//   const QR = require('./qr-read.cjs');
//   const m = QR.fromSvg(svgString);   // { n, quiet, cells }  cells[r][c] = true(어두운 칸)
//   const r = QR.read(m.cells);        // { version, level, mask, text }
'use strict';

const LEVELS = ['M', 'L', 'H', 'Q'];   // 형식 정보의 수준 두 비트 0~3 이 뜻하는 것
// 버전: [전체 코드워드 수, { 수준: [블록마다 오류 정정 코드워드 수, [블록 수, 블록마다 데이터 코드워드 수], …] }]
const TABLE = {
    1: [26, { L: [7, [1, 19]], M: [10, [1, 16]], Q: [13, [1, 13]], H: [17, [1, 9]] }],
    2: [44, { L: [10, [1, 34]], M: [16, [1, 28]], Q: [22, [1, 22]], H: [28, [1, 16]] }],
    3: [70, { L: [15, [1, 55]], M: [26, [1, 44]], Q: [18, [2, 17]], H: [22, [2, 13]] }],
    4: [100, { L: [20, [1, 80]], M: [18, [2, 32]], Q: [26, [2, 24]], H: [16, [4, 9]] }],
    5: [134, { L: [26, [1, 108]], M: [24, [2, 43]], Q: [18, [2, 15], [2, 16]], H: [22, [2, 11], [2, 12]] }],
    6: [172, { L: [18, [2, 68]], M: [16, [4, 27]], Q: [24, [4, 19]], H: [28, [4, 15]] }]
};
const MASKS = [
    (i, j) => (i + j) % 2 === 0,
    (i, j) => i % 2 === 0,
    (i, j) => j % 3 === 0,
    (i, j) => (i + j) % 3 === 0,
    (i, j) => (Math.floor(i / 2) + Math.floor(j / 3)) % 2 === 0,
    (i, j) => (i * j) % 2 + (i * j) % 3 === 0,
    (i, j) => ((i * j) % 2 + (i * j) % 3) % 2 === 0,
    (i, j) => ((i * j) % 3 + (i + j) % 2) % 2 === 0
];

// SVG 한 장 → 칸 배열. 이 저장소의 QR 그림은 흰 바탕 + path 하나(M열 행 h폭 v1 h-폭 z 를 이어 붙인 것)
function fromSvg(svg) {
    const vb = /viewBox="0 0 (\d+) (\d+)"/.exec(svg);
    const tr = /<path[^>]*transform="translate\((\d+)[ ,]+(\d+)\)"/.exec(svg);
    const d = /<path[^>]*\sd="([^"]+)"/.exec(svg);
    if (!vb || !tr || !d) throw new Error('QR 그림 모양이 아님(viewBox · translate · path d 가 있어야 함)');
    if (vb[1] !== vb[2] || tr[1] !== tr[2]) throw new Error('QR 그림이 정사각형이 아님');
    const quiet = Number(tr[1]), n = Number(vb[1]) - 2 * quiet;
    const cells = Array.from({ length: n }, () => new Array(n).fill(false));
    const re = /M(\d+) (\d+)h(\d+)v1h-(\d+)z/g;
    let m, used = 0;
    while ((m = re.exec(d[1]))) {
        const c = Number(m[1]), r = Number(m[2]), w = Number(m[3]);
        if (m[3] !== m[4] || r >= n || c + w > n) throw new Error('QR 그림의 칸이 틀 밖으로 나감: ' + m[0]);
        for (let k = 0; k < w; k++) cells[r][c + k] = true;
        used += m[0].length;
    }
    if (used !== d[1].length) throw new Error('QR 그림의 path 에 읽지 못한 조각이 있음');
    return { n, quiet, cells };
}

// 고정 무늬 자리인지, 그리고 그 자리가 어두워야 하는지(null = 형식 정보 자리라 값이 정해져 있지 않음)
function fixed(n, r, c) {
    const finder = (r0, c0) => {       // 7×7 위치 찾기 무늬 + 둘레 한 줄(흰 띠)
        const dr = r - r0, dc = c - c0;
        if (dr < -1 || dr > 7 || dc < -1 || dc > 7) return undefined;
        if (dr < 0 || dr > 6 || dc < 0 || dc > 6) return false;
        const ring = Math.max(Math.abs(dr - 3), Math.abs(dc - 3));
        return ring !== 2;
    };
    for (const [r0, c0] of [[0, 0], [0, n - 7], [n - 7, 0]]) {
        const f = finder(r0, c0);
        if (f !== undefined) return { dark: f };
    }
    if (r === n - 8 && c === 8) return { dark: true };                      // 늘 어두운 칸
    if ((r === 8 && (c <= 8 || c >= n - 8)) || (c === 8 && (r <= 8 || r >= n - 8))) {
        if (r === 6 || c === 6) return { dark: (r + c) % 2 === 0 };          // 타이밍 줄과 만나는 칸
        return { dark: null };                                              // 형식 정보
    }
    if (r === 6 || c === 6) return { dark: (r + c) % 2 === 0 };             // 타이밍 줄
    if (n > 21) {                                                           // 정렬 무늬(버전 2~6 은 하나)
        const a = n - 7, ring = Math.max(Math.abs(r - a), Math.abs(c - a));
        if (ring <= 2) return { dark: ring !== 1 };
    }
    return null;
}

// 형식 정보 15비트의 BCH 부호(생성 다항식 0x537)
function bch15(data) {
    let d = data << 10;
    for (let i = 14; i >= 10; i--) if ((d >> i) & 1) d ^= 0x537 << (i - 10);
    return (data << 10) | d;
}

// GF(256) (원시 다항식 0x11d) — 오류 정정 부호가 맞는지 볼 때 씀
const EXP = new Array(512), LOG = new Array(256);
(function () { let x = 1; for (let i = 0; i < 255; i++) { EXP[i] = x; LOG[x] = i; x <<= 1; if (x & 0x100) x ^= 0x11d; } for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255]; })();
function syndromesZero(block, ec) {
    for (let i = 0; i < ec; i++) {
        let v = 0;
        for (const b of block) v = (v === 0 ? 0 : EXP[LOG[v] + i]) ^ b;   // 호너 방법으로 α^i 에서의 값
        if (v !== 0) return false;
    }
    return true;
}

function read(cells) {
    const n = cells.length;
    const version = (n - 17) / 4;
    if (!TABLE[version]) throw new Error('다루지 않는 QR 크기: ' + n + '칸');
    if (cells.some(row => row.length !== n)) throw new Error('QR 이 정사각형이 아님');

    // ① 고정 무늬
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
        const f = fixed(n, r, c);
        if (f && f.dark !== null && cells[r][c] !== f.dark) throw new Error('고정 무늬가 어긋남: ' + r + '행 ' + c + '열');
    }

    // ② 형식 정보 두 벌
    let a = 0, b = 0;
    for (let i = 0; i < 15; i++) {
        const r1 = i < 6 ? i : i < 8 ? i + 1 : n - 15 + i;                 // 세로(왼쪽 위 → 왼쪽 아래)
        if (cells[r1][8]) a |= 1 << i;
        const c2 = i < 8 ? n - i - 1 : i < 9 ? 7 : 15 - i - 1;             // 가로(오른쪽 위 → 왼쪽 위)
        if (cells[8][c2]) b |= 1 << i;
    }
    if (a !== b) throw new Error('형식 정보 두 벌이 서로 다름');
    const fmt = a ^ 0x5412, data = fmt >> 10;
    if (bch15(data) !== fmt) throw new Error('형식 정보의 BCH 부호가 어긋남');
    const level = LEVELS[data >> 3], mask = data & 7;

    // ③ 지그재그로 읽기(오른쪽 아래에서 두 열씩 위아래로, 6열은 건너뜀)
    const bits = [];
    let row = n - 1, inc = -1;
    for (let col = n - 1; col > 0; col -= 2) {
        if (col === 6) col -= 1;
        for (;;) {
            for (let k = 0; k < 2; k++) {
                const c = col - k;
                if (!fixed(n, row, c)) bits.push(cells[row][c] !== MASKS[mask](row, c) ? 1 : 0);
            }
            row += inc;
            if (row < 0 || row >= n) { row -= inc; inc = -inc; break; }
        }
    }
    const total = TABLE[version][0];
    if (bits.length !== total * 8 + (version === 1 ? 0 : 7)) throw new Error('데이터 칸 수가 규격과 다름: ' + bits.length);
    const words = [];
    for (let i = 0; i < total; i++) { let v = 0; for (let k = 0; k < 8; k++) v = (v << 1) | bits[i * 8 + k]; words.push(v); }

    // 블록으로 나누기(데이터 코드워드를 블록마다 하나씩 돌려 가며, 이어서 오류 정정 코드워드도 같은 식으로)
    const spec = TABLE[version][1][level], ec = spec[0];
    const blocks = [];
    spec.slice(1).forEach(g => { for (let i = 0; i < g[0]; i++) blocks.push({ len: g[1], data: [], ec: [] }); });
    let p = 0;
    const longest = Math.max.apply(null, blocks.map(x => x.len));
    for (let i = 0; i < longest; i++) blocks.forEach(x => { if (i < x.len) x.data.push(words[p++]); });
    for (let i = 0; i < ec; i++) blocks.forEach(x => x.ec.push(words[p++]));
    if (p !== total) throw new Error('코드워드 수가 규격과 다름');
    blocks.forEach((x, i) => { if (!syndromesZero(x.data.concat(x.ec), ec)) throw new Error('오류 정정 부호가 어긋남: 블록 ' + (i + 1)); });

    // ④ 바이트 방식 글자
    const stream = [];
    blocks.forEach(x => x.data.forEach(w => { for (let k = 7; k >= 0; k--) stream.push((w >> k) & 1); }));
    let q = 0;
    const take = k => { let v = 0; for (let i = 0; i < k; i++) v = (v << 1) | (stream[q++] || 0); return v; };
    const bytes = [];
    while (q + 4 <= stream.length) {
        const mode = take(4);
        if (mode === 0) break;
        if (mode !== 4) throw new Error('바이트 방식이 아닌 QR 은 다루지 않음(방식 ' + mode + ')');
        const count = take(8);
        for (let i = 0; i < count; i++) bytes.push(take(8));
    }
    return { version, level, mask, text: Buffer.from(bytes).toString('utf8') };
}

module.exports = { fromSvg, read };
