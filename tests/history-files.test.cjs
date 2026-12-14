// 진행 기록은 docs/history/ 에 PR 마다 파일 하나 (리빌딩 0단계 ③, 2026-12-10)
// 왜: 모든 PR 이 docs/HISTORY.md 맨 아래 같은 자리에 한 줄씩 더해 번번이 충돌했다. 쓰는 법은 docs/history/README.md
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const REPO = path.join(__dirname, '..');
const DIR = path.join(REPO, 'docs/history');
const NAME_RE = /^(\d{4})-(\d{2})-(\d{2})-[a-z0-9]+(?:-[a-z0-9]+)*\.md$/;
const END = '<!-- 여기 아래에 더 적지 않습니다. 새 기록은 docs/history/ 에 PR 마다 파일 하나 (docs/history/README.md) -->';

const files = () => fs.readdirSync(DIR).filter(f => f !== 'README.md').sort();

test('docs/HISTORY.md 에는 더 적지 않는다 (새 기록은 docs/history/ 에 파일 하나)', () => {
    const lines = fs.readFileSync(path.join(REPO, 'docs/HISTORY.md'), 'utf8').split('\n').filter(l => l.trim());
    assert.equal(lines[lines.length - 1], END,
        'docs/HISTORY.md 맨 아래에 새 줄이 더해졌어요. 그 줄을 docs/history/날짜-짧은-이름.md 파일로 옮겨 주세요 (docs/history/README.md)');
    assert.equal(lines.filter(l => l === END).length, 1);
});

test('docs/history/ 파일 이름은 날짜-짧은-이름.md, 첫 줄은 같은 날짜로 시작', () => {
    const list = files();
    assert.ok(list.length >= 1, '기록 파일이 하나는 있어야 함');
    assert.ok(fs.existsSync(path.join(DIR, 'README.md')), '쓰는 법 안내');
    for (const f of list) {
        const m = NAME_RE.exec(f);
        assert.ok(m, f + ': 파일 이름은 2026-12-10-short-name.md 모양 (영문 소문자·숫자·붙임표)');
        const date = m[1] + '-' + m[2] + '-' + m[3], d = new Date(date + 'T00:00:00Z');
        assert.ok(!isNaN(d) && d.toISOString().slice(0, 10) === date, f + ': 없는 날짜');
        assert.ok(date >= '2026-12-10', f + ': 2026-12-10 전 기록은 docs/HISTORY.md 에 있음');
        const text = fs.readFileSync(path.join(DIR, f), 'utf8'), first = text.split('\n').find(l => l.trim()) || '';
        assert.ok(first.startsWith('- ' + date + ': '), f + ': 첫 줄은 "- ' + date + ': 한 일 …" 로 시작');
        assert.ok(first.length >= 40, f + ': 한 일과 까닭을 적어 주세요');
        assert.ok(!/<<<<<<<|>>>>>>>/.test(text), f + ': 충돌 표시가 남아 있음');
    }
});

test('작업 안내가 새 방식을 가리킴', () => {
    const agents = fs.readFileSync(path.join(REPO, 'AGENTS.md'), 'utf8');
    assert.match(agents, /docs\/history\//);
    assert.ok(!/`docs\/HISTORY\.md` 맨 아래에 한 줄/.test(agents), "AGENTS.md 에 예전 방식('docs/HISTORY.md 맨 아래에 한 줄')이 남아 있음");
});

// 2026-12-15: 나누기(#260) 전에 갈라진 PR 을 합치다 예전 AGENTS.md(240KB — 구조 표·예전 규칙·진행 기록)가 통째로 되살아났다.
// 모든 대화가 먼저 읽는 파일이라 길어지면 대화마다 느려지고, 예전 규칙이 지금 규칙과 어긋난다 → 다시 길어지면 여기서 막는다.
test('AGENTS.md 는 짧게 둔다: 진행 기록 · 구조 표 · 같은 제목 두 번 없음', () => {
    const agents = fs.readFileSync(path.join(REPO, 'AGENTS.md'), 'utf8');
    const lines = agents.split('\n'), kb = Buffer.byteLength(agents) / 1000;
    const how = ' — 긴 설명은 docs/STRUCTURE.md · docs/ui-rules.md 로, 진행 기록은 docs/history/ 로 옮겨 주세요.'
        + ' 오래된 브랜치에 main 을 합치다 겹쳤으면 main 의 AGENTS.md 를 그대로 받고 자기 줄(파일 목록 한 줄)만 더합니다.';
    assert.ok(lines.length <= 200, 'AGENTS.md 가 ' + lines.length + '줄 (200줄 안이어야 함)' + how);
    assert.ok(kb <= 30, 'AGENTS.md 가 ' + kb.toFixed(0) + 'KB (30KB 안이어야 함)' + how);
    const records = lines.filter(l => /^\s*- 20\d\d-\d\d(-\d\d)?[~:]/.test(l));
    assert.deepEqual(records.map(l => l.slice(0, 60)), [], 'AGENTS.md 에 진행 기록 줄이 있음' + how);
    assert.ok(!/^#+ 진행 기록/m.test(agents), "AGENTS.md 에 '진행 기록' 제목이 있음" + how);
    const long = lines.filter(l => l.length > 1500);
    assert.deepEqual(long.map(l => l.slice(0, 60)), [], 'AGENTS.md 에 1500자를 넘는 줄(구조 표의 긴 설명)이 있음' + how);
    const heads = lines.filter(l => /^#{1,3} /.test(l)).map(l => l.replace(/\s*\(.*$/, '').trim());
    const twice = heads.filter((h, i) => heads.indexOf(h) !== i);
    assert.deepEqual(twice, [], 'AGENTS.md 에 같은 제목이 두 번 나옴 (예전 내용이 덧붙었는지 확인)' + how);
});
