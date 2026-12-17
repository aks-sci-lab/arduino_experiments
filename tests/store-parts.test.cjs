// 저장소 부분 지킴이 (리빌딩 2단계 ②, 2026-12-16): js/lab-store.js 의 몸통(core)은 일 종류별 '부분' 함수(partXxx)로 나뉘어 있다.
//  부분 안의 함수는 그 부분에서만 보이므로, 다른 부분의 함수를 쓰려면 머리 줄에서 lend(K, '이름') 으로 빌리고
//  그 함수를 가진 부분이 꼬리 줄 share(K, {…}) 로 내어 줘야 한다. 빠뜨리면 그 줄이 실제로 돌 때에야 'is not defined' 로 터지므로
//  (요청별 시험이 지나가지 않는 갈래라면 사이트에서 처음 드러남) 여기서 글자로 미리 찾는다.
//  · 다른 부분의 함수 이름이 나오는데 빌리지 않았으면 실패 / 빌렸는데 내어 준 부분이 없으면 실패 / 내어 준 것이 그 부분의 함수가 아니면 실패
//  · 부분 안의 값(var)은 빌려 줄 수 없음 — 다른 부분에서 쓰려면 파일 수준으로 올린다
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const FILE = path.join(__dirname, '..', 'js', 'lab-store.js');

// 주석 · 글자열 · 정규식을 빈칸으로 (이름만 남김). 길이와 줄은 그대로
function strip(src) {
    const out = src.split(''); let i = 0, prev = '';   // prev: 바로 앞의 뜻 있는 글자(또는 낱말)
    const blank = (a, b) => { for (let k = a; k < b; k++) if (out[k] !== '\n') out[k] = ' '; };
    const REGEX_AFTER = /^(|[(,=:\[!&|?{};+\-*%<>~^]|return|typeof|case|in|of|delete|void|throw|new|else)$/;
    while (i < src.length) {
        const c = src[i], d = src[i + 1];
        if (c === '/' && d === '/') { const e = src.indexOf('\n', i); const end = e < 0 ? src.length : e; blank(i, end); i = end; continue; }
        if (c === '/' && d === '*') { const e = src.indexOf('*/', i + 2); const end = e < 0 ? src.length : e + 2; blank(i, end); i = end; continue; }
        if (c === '"' || c === "'" || c === '`') {
            let j = i + 1;
            while (j < src.length && src[j] !== c) { if (src[j] === '\\') j++; j++; }
            blank(i, j + 1); i = j + 1; prev = 'x'; continue;   // (템플릿 글자열 안의 ${…} 는 이 파일의 부분들이 쓰지 않음)
        }
        if (c === '/' && REGEX_AFTER.test(prev)) {
            let j = i + 1, cls = false;
            while (j < src.length && (cls || src[j] !== '/')) { if (src[j] === '\\') j++; else if (src[j] === '[') cls = true; else if (src[j] === ']') cls = false; j++; }
            j++; while (/[a-z]/.test(src[j] || '')) j++;
            blank(i, j); i = j; prev = 'x'; continue;
        }
        if (/[A-Za-z_$]/.test(c)) { let j = i; while (/[\w$]/.test(src[j] || '')) j++; prev = src.slice(i, j); i = j; continue; }
        if (!/\s/.test(c)) prev = c;
        i++;
    }
    return out.join('');
}
// 이름이 '쓰는 자리'에 나오는가: '.' 뒤(속성 이름)와 { 이름: 값 } 의 칸 이름은 세지 않음
function uses(code, name) {
    const re = new RegExp('(^|[^.\\w$])' + name.replace(/\$/g, '\\$') + '(?![\\w$])', 'g');
    for (let m; (m = re.exec(code));) {
        const at = m.index + m[1].length, before = code.slice(0, at).replace(/\s+$/, '').slice(-1), after = code.slice(at + name.length).replace(/^\s+/, '')[0];
        if (before === '.') continue;                                         // a  .이름
        if (after === ':' && (before === '{' || before === ',')) continue;    // { 이름: 값 }
        return true;
    }
    return false;
}

function readParts() {
    const lines = fs.readFileSync(FILE, 'utf8').split('\n'), parts = [];
    for (let i = 0; i < lines.length; i++) {
        const m = /^ {4}function (part[A-Z]\w*)\(K\) \{$/.exec(lines[i]);
        if (!m) continue;
        let j = i + 1; while (j < lines.length && lines[j] !== '    }') j++;
        assert.ok(j < lines.length, m[1] + ' 의 닫는 줄');
        const body = lines.slice(i + 1, j).join('\n'), code = strip(body);
        const defs = [...code.matchAll(/^ {8}(?:async )?function ([\w$]+)\(/gm)].map(x => x[1]);
        const vars = [...code.matchAll(/^ {8}var ([^;]+);/gm)].flatMap(x => x[1].includes('lend(') ? [] : [...x[1].matchAll(/(?:^|,\s*)([A-Za-z_$][\w$]*)\s*=/g)].map(y => y[1])).filter(n => n !== 'db');
        const lendPairs = [...body.matchAll(/([\w$]+) = lend\(K, '([\w$]+)'\)/g)].map(x => [x[1], x[2]]);
        const sh = /share\(K, \{([^}]*)\}\);/.exec(body);
        const shares = sh ? [...sh[1].matchAll(/([\w$]+): ([\w$]+)/g)].map(x => [x[1], x[2]]) : [];
        parts.push({ name: m[1], line: i + 1, body, code, defs, vars, lendPairs, shares });
        i = j;
    }
    return { parts, text: lines.join('\n') };
}

test('부분 목록(PARTS)이 파일의 부분 함수와 같고, core 는 부분을 모아 handle 을 돌려줌', () => {
    const { parts, text } = readParts();
    assert.ok(parts.length >= 10, '부분 ' + parts.length + '개');
    const m = /var PARTS = \[([^\]]+)\];/.exec(text);
    assert.ok(m, 'PARTS 목록');
    assert.deepEqual(m[1].split(',').map(s => s.trim()), parts.map(p => p.name), 'PARTS 는 파일에 적힌 차례 그대로');
    assert.match(text, /function core\(db\) \{\s+var K = \{ db: db \};[^\n]*\n\s+PARTS\.forEach\(function \(part\) \{ part\(K\); \}\);\s+return \{ handle: K\.handle \};\s+\}/);
    const core = require(FILE).core({});   // 부분을 모으기만 하고 DB 는 건드리지 않음
    assert.equal(typeof core.handle, 'function');
});

test('빌려 쓰기 · 내어 주기가 빠짐없이 맞음', () => {
    const { parts } = readParts();
    const owner = new Map(), bad = [];
    for (const p of parts) for (const n of p.defs) { if (owner.has(n)) bad.push(n + ': ' + owner.get(n) + ' 와 ' + p.name + ' 두 곳에 같은 이름의 함수'); owner.set(n, p.name); }
    const varOwner = new Map(); for (const p of parts) for (const n of p.vars) varOwner.set(n, p.name);
    const shared = new Map();
    for (const p of parts) for (const [k, v] of p.shares) {
        if (k !== v) bad.push(p.name + ': share 의 ' + k + ': ' + v + ' — 같은 이름으로 내어 줄 것');
        if (!p.defs.includes(v)) bad.push(p.name + ': ' + v + ' 는 이 부분의 함수가 아닌데 내어 줌');
        shared.set(k, p.name);
    }
    for (const p of parts) {
        const lent = new Set();
        for (const [a, b] of p.lendPairs) {
            if (a !== b) bad.push(p.name + ': ' + a + " = lend(K, '" + b + "') — 같은 이름으로 빌릴 것");
            if (p.defs.includes(a)) bad.push(p.name + ': ' + a + ' 는 이 부분에 있는 함수인데 빌림');
            if (!shared.has(b)) bad.push(p.name + ': ' + b + ' 를 빌리는데 내어 주는 부분이 없음' + (owner.has(b) ? ' → ' + owner.get(b) + ' 의 share 에 더하기' : ''));
            lent.add(a);
        }
        // 머리(lend) · 꼬리(share) 줄을 뺀 몸통에서 다른 부분의 이름 찾기
        const bodyCode = p.code.split('\n').filter(l => !/lend\(K,|^ {8}share\(K,|^ {12}[\w$]+: [\w$]+,?/.test(l) || /function /.test(l)).join('\n');
        for (const [n, o] of owner) if (o !== p.name && uses(bodyCode, n) && !lent.has(n)) bad.push(p.name + ': ' + o + ' 의 ' + n + ' 를 쓰는데 빌리지 않음 → 머리 줄에 ' + n + " = lend(K, '" + n + "')");
        for (const [n, o] of varOwner) if (o !== p.name && uses(bodyCode, n) && !p.vars.includes(n) && !p.defs.includes(n)) bad.push(p.name + ': ' + o + ' 안의 값 ' + n + ' 를 씀 — 부분 안의 값은 빌릴 수 없음(파일 수준으로 올리기)');
        for (const n of lent) if (!uses(bodyCode, n)) bad.push(p.name + ': ' + n + ' 를 빌렸지만 쓰지 않음');
    }
    assert.deepEqual(bad, [], '\n' + bad.join('\n') + '\n');
});

test('이 지킴이가 실제로 잡아내는지 (글자 지우개 · 이름 찾기)', () => {
    const code = strip("var a = 'findClass'; // findClass\n/* findClass */ var re = /find'Class/g, x = b / findClass(1) / 2; y.findClass();");
    assert.equal((code.match(/findClass/g) || []).length, 2, '글자열 · 주석 · 정규식 안의 이름은 지움: ' + code);
    assert.equal(uses('x = findClass(1)', 'findClass'), true);
    assert.equal(uses('x = y.findClass(1)', 'findClass'), false, '속성 이름은 세지 않음');
    assert.equal(uses('x = myfindClass(1) + findClassB()', 'findClass'), false, '다른 이름의 일부는 세지 않음');
    assert.equal(uses('db.set(p, { a: 1, expireAt: classExpire(c) })', 'expireAt'), false, '칸 이름은 세지 않음');
    assert.equal(uses('db.set(p, { expireAt: expireAt() })', 'expireAt'), true, '칸 이름 뒤의 값은 셈');
    assert.equal(uses('x = ok ? expireAt : null', 'expireAt'), true, '조건식 가운데 값은 셈');
});
