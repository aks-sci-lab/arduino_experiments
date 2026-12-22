// 🧪 개발자 모드 (class-teacher.html?demo=1, 2026-12-09 선생님 "개발자모드 만들어서 선생님 발표보기 볼수있게해")
// 로그인 없이 예시 수업만, Firebase 를 아예 부르지 않음(진짜 수업·학생 자료에 닿지 않음), 발표 보기·옆 학생 화면·응답 모음이 메모리 저장소로 돌아감
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
let chromium = null; try { ({ chromium } = require('playwright')); } catch (e) { /* 없으면 건너뜀 */ }

const ROOT = path.join(__dirname, '..');
const ORIGIN = 'https://lab.test';
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png' };
const QR = 'window.qrcode=function(){return{addData(){},make(){},createSvgTag(){return "<svg viewBox=\\"0 0 10 10\\"></svg>"}}};';

async function open(browser, url, vp) {
    const ctx = await browser.newContext({ viewport: vp || { width: 1920, height: 1080 } });
    const outside = [];
    await ctx.route('**/*', async route => {
        const u = new URL(route.request().url());
        if (/cdn\.jsdelivr|cdnjs/.test(u.hostname)) return route.fulfill({ contentType: 'application/javascript', body: /qrcode/.test(u.pathname) ? QR : '' });
        if (u.origin !== ORIGIN) { outside.push(u.href); return route.abort(); }
        const file = path.join(ROOT, decodeURIComponent(u.pathname));
        if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return route.fulfill({ status: 404, body: '' });
        return route.fulfill({ contentType: TYPES[path.extname(file)] || 'application/octet-stream', body: fs.readFileSync(file) });
    });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('dialog', d => d.accept());
    await page.goto(ORIGIN + url);
    return { page, errors, outside, ctx };
}

test('개발자 모드: 로그인 없이 예시 수업 → 🎬 발표 보기 · 응답 모음, Firebase 요청 없음', { skip: !chromium && 'playwright 없음', timeout: 180000 }, async () => {
    const browser = await chromium.launch();
    try {
        const T = await open(browser, '/projects/class-teacher.html?demo=1');
        const p = T.page;
        await p.waitForSelector('#demoBadge:not([hidden])');
        await p.waitForSelector('#viewMain:not([hidden])', { timeout: 15000 });
        const list = await p.textContent('#viewMain');
        for (const nm of ['플랑크', '양자점', '열평형', '로켓', '이상기체']) assert.match(list, new RegExp(nm), '예시 수업 ' + nm);
        assert.equal(await p.isVisible('#loginCard'), false, '로그인 칸 없음');

        // 플랑크 예시 수업 → 발표 보기 첫 장(응답 물음) → 예시 학생 답이 들어옴
        await p.goto(ORIGIN + '/projects/class-teacher.html?demo=1#class=cdemoplanck0000000000000&view=present');
        await p.waitForFunction(() => document.querySelector('#presentPane.ls-on #pSlides .ls-choices'), null, { timeout: 20000 });
        assert.match(await p.textContent('#pSlides .ls-title'), /먼저 켜질까/);
        await p.waitForFunction(() => [...document.querySelectorAll('#pSlides .ls-choices .ls-cnt')].reduce((s, e) => s + (Number(e.textContent) || 0), 0) >= 5, null, { timeout: 20000 });
        // 옆 학생 화면(iframe)도 같은 메모리 저장소로 열림
        const fr = p.frames().find(f => /planck-led\.html/.test(f.url()));
        assert.ok(fr, '옆 학생 화면');
        await fr.waitForSelector('nav.steps', { timeout: 15000 });
        await p.keyboard.press('ArrowRight');
        await p.waitForSelector('#pSlides .ls-choices li.ok');

        // 양자점 발표 보기
        await p.goto(ORIGIN + '/projects/class-teacher.html?demo=1#class=cdemoqdot000000000000000&view=present');
        await p.waitForSelector('#presentPane.ls-on #pSlides .ls-slide', { timeout: 20000 });
        assert.ok((await p.textContent('#pSlides .ls-title')).length > 0);

        // ⚙ 설정 → 🤖 보고서 AI: 수업 고르는 칸에 예시 수업이 들어 있음 (2026-12-22 교사 연수 3교시 점검: 개발자 모드에서는 칸이 비고 '수업을 먼저 만들어 주세요' 만 보였음)
        await p.goto(ORIGIN + '/projects/class-teacher.html?demo=1');
        await p.waitForSelector('#viewMain:not([hidden])', { timeout: 15000 });
        assert.ok(await p.evaluate(() => document.querySelectorAll('#aiView option').length) >= 5, '보고서 AI 수업 목록');
        assert.match(await p.evaluate(() => [...document.querySelectorAll('#aiView option')].map(o => o.textContent).join(' | ')), /플랑크/);
        // 교사 연수 예시 수업(측정값 없음): 발표 보기 아래 띠에 빈 화면만 나오던 🧩 모아 보기 단추가 없음, 플랑크에는 있음
        await p.goto(ORIGIN + '/projects/class-teacher.html?demo=1#class=cdemotraining00000000000&view=present');
        await p.waitForSelector('#presentPane.ls-on #pSlides .ls-slide', { timeout: 20000 });
        assert.match(await p.textContent('#pSlides .ls-title'), /웹앱 하나로/);
        assert.match(await p.textContent('#pSlides .ls-kicker'), /교사 연수/, '연수 장의 머리말');
        assert.equal(await p.evaluate(() => document.getElementById('btnPGather').hidden), true, '연수 수업엔 🧩 모아 보기 없음');
        await p.goto(ORIGIN + '/projects/class-teacher.html?demo=1#class=cdemoplanck0000000000000&view=present');
        await p.waitForSelector('#presentPane.ls-on #pSlides .ls-slide', { timeout: 20000 });
        assert.equal(await p.evaluate(() => document.getElementById('btnPGather').hidden), false, '플랑크 수업엔 🧩 모아 보기 있음');

        // 만들기·지우기는 막힘
        const r = await p.evaluate(() => LabStore.call('lab:', { action: 'createClass', ban: 1, nStudents: 4, groupSize: 2, exp: 'planck' }));
        assert.equal(r.ok, false); assert.match(r.error, /개발자 모드/);

        assert.deepEqual(T.outside.filter(u => /gstatic|googleapis|firebase/.test(u)), [], 'Firebase 를 부르지 않음');
        assert.deepEqual(T.errors, []);

        // demo 없는 주소는 예전처럼 (실험 페이지에 ?demo=1 을 붙여도 개발자 모드가 아님)
        const S = await open(browser, '/projects/planck-led.html?demo=1');
        assert.equal(await S.page.evaluate(() => LabStore.demo.on), false);
    } finally {
        await browser.close();
    }
});
