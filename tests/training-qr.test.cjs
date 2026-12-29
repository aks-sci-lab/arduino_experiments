// 교사 연수 마지막 설명 장('가져갈 자료')의 QR 두 개가 정말 그 주소를 담는지 (2026-12-28)
// 왜: QR 은 눈으로 보아서는 어느 주소인지 알 수 없음. 페이지 이름을 바꾸거나 그림을 잘못 붙여도 화면은 멀쩡해 보이므로,
//     시험이 그림을 QR 규격대로 다시 읽어(tests/qr-read.cjs) ① 담긴 주소 ② 둘레 여백 ③ 그 주소의 파일이 사이트에 올라가는지 봄.
// QR 그림은 js/lesson-content/training.js 의 FIG.site · FIG.start (qrcode-generator 로 한 번 뽑아 붙인 것).
//   주소를 바꾸면 그림도 새로 뽑아 붙여야 이 시험이 통과함.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ROOT = path.join(__dirname, '..');
const QR = require('./qr-read.cjs');
const { lesson } = require('../js/lesson-content/training.js');

const HOSTING = JSON.parse(fs.readFileSync(path.join(ROOT, 'firebase.json'), 'utf8')).hosting;
const SITE = 'https://' + HOSTING.site + '.web.app';
const START = SITE + '/projects/claude-code-start.html';

const slide = lesson.stages.wrap.find(s => s.key === 'tr-tab-mine');
const card = name => (slide.flow.find(f => f.n === name) || {}).img || '';

test('가져갈 자료 장에 QR 카드가 둘: 사이트 · 시작 안내', () => {
    assert.ok(slide, '마무리의 가져갈 자료 장(tr-tab-mine)');
    const qrs = slide.flow.filter(f => /의 QR"/.test(f.img));
    assert.deepEqual(qrs.map(f => f.n), ['사이트', '시작 안내']);
    // 그림 아래 글이 어느 QR 인지 말해 줌(글 없이 QR 만 두면 무엇을 여는지 알 수 없음)
    assert.match(qrs[0].t.replace(/<br>/g, ''), /aks-sci-lab\.web\.app/);
    assert.match(qrs[1].t.replace(/<br>/g, ' '), /Claude Code 시작 안내/);
});

test("'사이트' QR 을 읽으면 사이트 주소", () => {
    const m = QR.fromSvg(card('사이트'));
    const r = QR.read(m.cells);
    assert.equal(r.text, SITE);
    assert.equal(SITE, 'https://aks-sci-lab.web.app', 'firebase.json 의 호스팅 사이트 이름');
    assert.ok(m.quiet >= 4, 'QR 둘레 흰 여백은 네 칸 이상(없으면 카메라가 못 읽음): ' + m.quiet);
    assert.notEqual(r.level, 'L', '전자칠판을 찍으므로 오류 정정 수준은 M 이상');
});

test("'시작 안내' QR 을 읽으면 Claude Code 시작 안내 페이지 주소, 그 파일이 사이트에 올라감", () => {
    const m = QR.fromSvg(card('시작 안내'));
    const r = QR.read(m.cells);
    assert.equal(r.text, START);
    assert.ok(m.quiet >= 4, 'QR 둘레 흰 여백은 네 칸 이상: ' + m.quiet);
    assert.notEqual(r.level, 'L', '전자칠판을 찍으므로 오류 정정 수준은 M 이상');
    // 주소의 파일이 저장소에 있고(머지 = 배포), 호스팅에서 빼는 목록에 걸리지 않음
    const rel = new URL(r.text).pathname.slice(1);
    assert.ok(fs.existsSync(path.join(ROOT, rel)), rel + ' 파일이 있어야 함');
    assert.equal(HOSTING.public, '.', '저장소 맨 위가 그대로 사이트');
    assert.ok(!HOSTING.ignore.some(g => g === rel || (g.endsWith('/**') && rel.startsWith(g.slice(0, -2)))), '호스팅에서 빼는 폴더가 아님');
    // 참여 화면에서도 같은 페이지로 감(QR 을 못 찍은 사람)
    const page = fs.readFileSync(path.join(ROOT, 'projects/training.html'), 'utf8');
    assert.match(page, /href="claude-code-start\.html"/);
});

test('QR 그림이 한 칸이라도 어긋나면 읽기 도우미가 알아챔', () => {
    const m = QR.fromSvg(card('시작 안내'));
    const flip = (r, c) => { const cells = m.cells.map(x => x.slice()); cells[r][c] = !cells[r][c]; return () => QR.read(cells); };
    assert.throws(flip(3, 3), /고정 무늬/);            // 위치 찾기 무늬
    assert.throws(flip(8, 2), /형식 정보/);            // 형식 정보
    assert.throws(flip(20, 20), /오류 정정 부호/);     // 데이터 칸
});
