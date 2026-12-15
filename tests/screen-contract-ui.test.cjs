// 화면 계약 시험 (리빌딩 0단계 ②, 2026-12-10) — Playwright, tools/screen-contract.cjs
// 보고서 실험을 모두, 단계 7개, 기기 네 종류(폰·태블릿·노트북·전자칠판)로 열어 잰다.
//  · 모든 실험: 단계가 다 열리고 페이지 오류가 없음. 이미 모든 실험이 지키는 항목(가로 스크롤 없음 · 쓰지 않는 말 없음)은 지켜야 함
//  · 새 실험 틀로 옮긴 실험(tools/screen-contract.cjs MIGRATED): 화면 계약 일곱 항목을 모두 지켜야 함
//  · 아직 안 옮긴 실험의 나머지 항목(머리 한 줄·한 화면 반·단추 44px·'다음' 자리·기본 알림 창)은 기록만 (docs/screen-contract.md)
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const SC = require('../tools/screen-contract.cjs');
let chromium = null; try { ({ chromium } = require('playwright')); } catch (e) { /* 없으면 건너뜀 */ }

for (const dev of Object.keys(SC.DEVICES)) {
    test('화면 계약: ' + SC.DEVICES[dev].label, { skip: !chromium && 'playwright 없음', timeout: 300000 }, async (t) => {
        const res = await SC.measureAll({ devices: [dev] });
        const summary = SC.summarize(res);
        assert.equal(res.rows.length, res.exps.length * SC.STEPS.length, '실험마다 단계 7개를 잼');
        assert.deepEqual(res.errors, [], '페이지 오류 없음');
        assert.deepEqual(SC.notOpened(summary), [], '단계가 모두 열림 (4. 과정의 변인 카드를 채운 뒤)');
        assert.deepEqual(res.rows.filter(r => r.hOver > 0).map(r => r.exp + ' ' + r.no + '단계 ' + r.hOver + 'px'), [], '가로 스크롤 없음');
        assert.deepEqual(res.rows.filter(r => r.banned.length).map(r => r.exp + ' ' + r.no + '단계 ' + r.banned.join(' ')), [], '보이는 글에 쓰지 않는 말 없음');
        assert.deepEqual(SC.violations(summary), [], '새 틀로 옮긴 실험은 화면 계약을 모두 지킴');
        // 그 기기에서 단계 화면을 보이지 않는 실험은 스마트폰 진자(폰 측정 · 노트북 분석의 노트북 페이지)뿐
        assert.deepEqual(summary.filter(s => s.na).map(s => s.exp), dev === 'phone' ? ['pendulum'] : []);
        t.diagnostic(SC.DEVICES[dev].name + ': 실험 ' + summary.length + '개 가운데 모두 지킨 것 ' + summary.filter(s => s.pass).length + '개, 한 화면 반을 넘는 단계 화면 ' + res.rows.filter(r => r.panelShown && r.screens > SC.RULES.screensMax).length + '개');
    });
}

// 2단계 '바꾸기 전 · 후 화면 사진이 한 점도 다르지 않다'를 재는 바탕 (2026-12-15): 같은 코드로 두 번 찍으면 같은 사진, 화면이 달라지면 알려 줌
test('화면 사진 견주기: 두 번 찍으면 같고(다름 0장), 점을 바꾸거나 화면 길이가 달라지면 다르다고 알려 줌', { skip: !chromium && 'playwright 없음', timeout: 300000 }, async () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'shots-')), A = path.join(tmp, 'a'), B = path.join(tmp, 'b'), C = path.join(tmp, 'c'), OUT = path.join(tmp, 'out');
    const browser = await chromium.launch();
    try {
        const e = SC.reportExps().find(x => x.exp === 'vrocket'), teacher = SC.moreScreens().find(m => m.name === 'teacher-run-planck');
        for (const dir of [A, B]) {
            for (const dev of ['phone', 'tablet']) {
                const r = await SC.measureExp(browser, e, dev, { shots: dir });
                assert.deepEqual(r.errors, []);
                const m = await SC.shootMore(browser, teacher, dev, { shots: dir });
                assert.equal(m.hOver, 0, '교사 진행 보기 가로 스크롤 없음');
            }
        }
        const files = SC.listPngs(A);
        assert.equal(files.length, 16, '기기 둘 × (단계 7 + 교사 진행 보기 1)');
        assert.ok(files.includes('phone/vrocket/5-data.png') && files.includes('tablet/_more/teacher-run-planck.png'));
        let c = await SC.compareShots(A, B, { browser });
        assert.deepEqual(c.diff, [], '같은 코드로 두 번 찍으면 다른 사진이 없음');
        assert.equal(c.same + c.noise.length, 16); assert.equal(c.ok, true);
        assert.ok(c.same >= 12, '거의 모두 파일까지 같음: ' + c.same + ' / 16');

        // 뒤 묶음을 일부러 바꿈: ① 한 장에 작은 네모를 그림 ② 한 장은 다른 단계 사진(길이가 다름) ③ 한 장은 없앰 ④ 한 장은 색을 1 만큼만 몇 점 바꿈(그리기 잡음)
        fs.cpSync(B, C, { recursive: true });
        const page = await browser.newPage();
        const paint = (file, how) => page.evaluate(async ([b64, how]) => {
            const i = new Image(); await new Promise(ok => { i.onload = ok; i.src = 'data:image/png;base64,' + b64; });
            const cv = document.createElement('canvas'); cv.width = i.width; cv.height = i.height; const g = cv.getContext('2d'); g.drawImage(i, 0, 0);
            if (how === 'box') { g.fillStyle = '#d00'; g.fillRect(30, 40, 12, 8); }
            else { const d = g.getImageData(5, 5, 6, 1); for (let k = 0; k < d.data.length; k += 4) d.data[k] = d.data[k] > 127 ? d.data[k] - 1 : d.data[k] + 1; g.putImageData(d, 5, 5); }
            return cv.toDataURL('image/png').split(',')[1];
        }, [fs.readFileSync(path.join(C, file)).toString('base64'), how]).then(b64 => fs.writeFileSync(path.join(C, file), Buffer.from(b64, 'base64')));
        await paint('phone/vrocket/1-purpose.png', 'box');
        await paint('tablet/vrocket/2-theory.png', 'tint');
        await page.close();
        fs.copyFileSync(path.join(B, 'phone/vrocket/7-conclusion.png'), path.join(C, 'phone/vrocket/3-materials.png'));
        fs.rmSync(path.join(C, 'tablet/vrocket/6-result.png'));
        c = await SC.compareShots(A, C, { browser, out: OUT });
        assert.equal(c.ok, false);
        const box = c.diff.find(r => r.file === 'phone/vrocket/1-purpose.png');
        assert.ok(box, '네모를 그린 사진은 다름');
        assert.ok(box.n > 0 && box.n <= 96 && box.max > 50, JSON.stringify(box));
        assert.ok(box.box[0] >= 30 && box.box[1] >= 40 && box.box[2] <= 41 && box.box[3] <= 47, '다른 곳의 자리: ' + box.box);
        assert.ok(c.diff.find(r => r.file === 'phone/vrocket/3-materials.png' && r.size), '화면 길이가 다른 사진은 다름');
        assert.deepEqual(c.diff.map(r => r.file).sort(), ['phone/vrocket/1-purpose.png', 'phone/vrocket/3-materials.png']);
        const tint = c.noise.find(r => r.file === 'tablet/vrocket/2-theory.png');
        assert.ok(tint && tint.max === 1 && tint.n === 6, '색을 1 만큼 여섯 점만 바꾼 사진은 그리기 잡음: ' + JSON.stringify(tint));
        assert.deepEqual(c.onlyA, ['tablet/vrocket/6-result.png']); assert.deepEqual(c.onlyB, []);
        assert.ok(fs.existsSync(path.join(OUT, 'index.html')) && fs.existsSync(path.join(OUT, 'diff/phone/vrocket/1-purpose.png')), '나란히 보는 페이지와 다른 곳 그림');
        assert.match(fs.readFileSync(path.join(OUT, 'index.html'), 'utf8'), /달라진 화면이 있어요/);
    } finally { await browser.close(); fs.rmSync(tmp, { recursive: true, force: true }); }
});
