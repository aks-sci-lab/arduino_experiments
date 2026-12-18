// 메인 입구(#makerEntry) · 제작기 → 수업 만들기(?new=custom:blk_…&u=…) → 학생 QR 커스텀 주소 · block-lab ?local= 화면 시험
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), http = require('node:http');
const { loadLabStore, labServer, configJs } = require('./fake-lab-store.cjs');
let chromium = null; try { ({ chromium } = require('playwright')); } catch (e) { /* 없으면 건너뜀 */ }
const REPO = path.join(__dirname, '..');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json' };
const QR = 'window.qrcode=function(){return{addData(t){this.t=t;},make(){},createSvgTag(){return "<svg data-qr=\\"" + String(this.t||"").replace(/"/g,"") + "\\" viewBox=\\"0 0 10 10\\"></svg>";}}};';

test('메인 교사 입구 → 제작기 → 커스텀 주소 수업 만들기 → QR 주소 변경 및 ?local= 열기', { skip: !chromium && 'playwright 없음', timeout: 120000 }, async () => {
    const app = loadLabStore(), api = labServer(app);
    const stat = http.createServer((req, res) => {
        const p = path.join(REPO, decodeURIComponent(new URL(req.url, 'http://x').pathname));
        fs.readFile(p, (e, d) => {
            if (e) { res.writeHead(404); return res.end(); }
            res.writeHead(200, { 'Content-Type': (MIME[path.extname(p)] || 'text/plain') + '; charset=utf-8' });
            res.end(d);
        });
    });
    await new Promise(r => api.listen(0, r));
    await new Promise(r => stat.listen(0, r));
    const API = 'http://127.0.0.1:' + api.address().port + '/exec';
    const ROOT = 'http://127.0.0.1:' + stat.address().port + '/';
    const browser = await chromium.launch();
    const errors = [];
    try {
        const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 } });
        await ctx.route('**/js/pendulum-config.js', r => r.fulfill({ contentType: 'text/javascript', body: configJs(API) }));
        await ctx.route(/cdn\.jsdelivr/, r => r.fulfill({ contentType: 'text/javascript', body: /qrcode/.test(r.request().url()) ? QR : '' }));
        await ctx.route(/gstatic/, r => r.abort());
        await ctx.addInitScript(() => {
            localStorage.setItem('home-role:v1', 'teacher');
            localStorage.setItem('lab-store:fake-user', JSON.stringify({ uid: 'teacher-1', google: true, email: 't@school.kr', name: '김선생' }));
        });
        const pg = await ctx.newPage();
        pg.on('pageerror', e => errors.push(e.message));

        // 1) 메인 교사 화면에서 🧩 블록 실험 제작기 입구 확인 후 클릭
        await pg.goto(ROOT + 'index.html');
        assert.equal(await pg.isVisible('#makerEntry'), true, '교사 화면에 블록 실험 제작기 카드 보임');
        await Promise.all([pg.waitForURL(/projects\/lab-maker\.html/), pg.click('#makerEntry')]);

        // 2) 공식 실험 가져와 커스텀 배포 주소를 넣고 [이 실험으로 수업 만들기]
        await pg.waitForSelector('[data-clone-official="vrocket-blocks"]');
        await pg.click('[data-clone-official="vrocket-blocks"]');
        await pg.waitForSelector('#lmBlockList .lm-item');
        await pg.click('[data-mtab="preview"]');
        await pg.waitForSelector('#lmDeployUrl');
        await pg.fill('#lmDeployUrl', 'https://teacher.example.com/my-rocket.html');

        // 저장된 로컬 프로젝트 ID 확인 후 ?local= 로 열 수 있는지 먼저 별도 탭에서 검증
        const localId = await pg.evaluate(async () => {
            const list = await window.LabMakerStore.list();
            return list[0] && list[0].id;
        });
        assert.ok(localId, '로컬 프로젝트 저장됨');
        const locPg = await ctx.newPage();
        locPg.on('pageerror', e => errors.push('local: ' + e.message));
        await locPg.goto(ROOT + 'projects/block-lab.html?local=' + encodeURIComponent(localId));
        await locPg.waitForSelector('.kit-head h1');
        assert.match(await locPg.textContent('.kit-head h1'), /발포 비타민 로켓/);
        await locPg.close();

        // 3) 수업 만들기 이동 → 팝업 자동 열림 → 수업 생성 → 커스텀 URL QR 확인
        await Promise.all([pg.waitForURL(/projects\/class-teacher\.html\?new=custom%3Ablk_/), pg.click('#lmStartClass')]);
        await pg.waitForSelector('#makeSheet:not([hidden])');
        assert.match(await pg.textContent('#customCheck'), /올린 주소/);
        await pg.click('#btnCreate');
        await pg.waitForSelector('#classOut:not([hidden])');
        const link1 = await pg.getAttribute('#outLink', 'href');
        assert.match(link1, /^https:\/\/teacher\.example\.com\/my-rocket\.html\?c=\d+-\d{4}&s=c[a-z0-9]{23}$/);

        // 4) 선생님용 칸에서 '기본 주소로' 누르면 projects/block-lab.html 로 돌아감
        await pg.click('#classOut details.ct-teach summary');
        await pg.waitForSelector('#blockUrlBox:not([hidden])');
        await pg.click('#btnBlockUrlClear');
        const link2 = await pg.getAttribute('#outLink', 'href');
        assert.match(link2, /projects\/block-lab\.html\?exp=vrocket-blocks&c=\d+-\d{4}&s=c[a-z0-9]{23}$/);

        assert.deepEqual(errors, []);
    } finally {
        await browser.close();
        api.close();
        stat.close();
    }
});
