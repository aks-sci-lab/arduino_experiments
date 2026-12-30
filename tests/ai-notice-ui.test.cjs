// 학생 AI 안내문 예시(projects/ai-notice.html): 폰 가로 스크롤 없음 · 버튼 44px · 복사, 적은 사실이 코드와 같은지
'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
let chromium = null; try { ({ chromium } = require('playwright')); } catch (e) { /* 없으면 건너뜀 */ }
const REPO = path.join(__dirname, '..'), read = f => fs.readFileSync(path.join(REPO, f), 'utf8');
const html = read('projects/ai-notice.html');

test('안내문에 적은 사실이 코드와 같음 · 단정하지 않음', () => {
    const days = /TTL_DAYS = (\d+)/.exec(read('js/lab-store.js'))[1];
    assert.ok(html.includes(days + '일 뒤 삭제'), '보관 기간');
    const { maskPersonal } = require('../js/report-ai.js');
    assert.equal(/홍길동|010-1234|1234567|a@b\.kr/.test(maskPersonal('이름: 홍길동 010-1234-5678 학번: 1234567 a@b.kr')), false, '지운다고 적은 네 가지');
    assert.match(html, /문장 속에 쓴 이름은 지우지 못하므로/);
    assert.match(html, /법률 검토를 받은 양식이 아님/);
    assert.match(read('projects/class-teacher.html'), /href="ai-notice\.html"/);
});

test('폰 · 노트북 화면', { skip: !chromium && 'playwright 없음', timeout: 60000 }, async () => {
    const b = await chromium.launch();
    try {
        for (const [width, height] of [[375, 667], [1366, 768]]) {
            const p = await b.newPage({ viewport: { width, height } }), errs = [];
            p.on('pageerror', e => errs.push(e.message));
            await p.goto('file://' + path.join(REPO, 'projects/ai-notice.html'));
            assert.ok(await p.evaluate(() => document.documentElement.scrollWidth - innerWidth) <= 0, width + ' 가로 스크롤');
            assert.ok(await p.evaluate(() => [...document.querySelectorAll('button,.back')].every(e => e.getBoundingClientRect().height >= 44)), '버튼 44px');
            await p.click('#an-copy');
            await p.waitForFunction(() => document.getElementById('an-msg').textContent);
            assert.deepEqual(errs, []);
        }
    } finally { await b.close(); }
});
