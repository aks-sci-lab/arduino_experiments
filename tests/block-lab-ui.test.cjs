// 메뉴·블록 조립형 시범 실행 화면 시험 (projects/block-lab.html?exp=vrocket-blocks)
// 단계 이동 · 변인 카드 · 표 입력 회차 저장 · 수식 자동 계산 · LabKit 회차 목록 · LabChart 그래프 · 반복 오차 판정 · 375px·44px
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), http = require('node:http');
const pickVars = require('./vars-pick.cjs');
let chromium = null; try { ({ chromium } = require('playwright')); } catch (e) { /* 없으면 건너뜀 */ }
const REPO = path.join(__dirname, '..');

test('블록 실험 실행: vrocket-blocks 단계·측정·수식·회차·그래프·반복 오차 (375px)', { skip: !chromium && 'playwright 없음', timeout: 120000 }, async () => {
    const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json' };
    const stat = http.createServer((req, res) => {
        const p = path.join(REPO, decodeURIComponent(new URL(req.url, 'http://x').pathname));
        fs.readFile(p, (e, d) => {
            if (e) { res.writeHead(404); return res.end(); }
            res.writeHead(200, { 'Content-Type': (types[path.extname(p)] || 'text/plain') + '; charset=utf-8' });
            res.end(d);
        });
    });
    await new Promise(r => stat.listen(0, r));
    const ROOT = 'http://127.0.0.1:' + stat.address().port + '/';
    const browser = await chromium.launch();
    const errors = [];
    try {
        const ctx = await browser.newContext({ viewport: { width: 375, height: 800 } });
        await ctx.route('**/js/pendulum-config.js', r => r.fulfill({ contentType: 'text/javascript', body: 'window.PENDULUM_CONFIG={};' }));
        await ctx.route(/gstatic|accounts\.google|cdn\.jsdelivr|cdnjs/, r => r.abort());
        const pg = await ctx.newPage();
        pg.on('pageerror', e => errors.push(e.message));
        await pg.goto(ROOT + 'projects/block-lab.html?exp=vrocket-blocks');
        await pg.waitForSelector('nav.steps button[data-step]');

        // 변인 카드('골라야 다음', 4단계 숨은 패널 안)가 붙을 때까지 기다린 뒤 채우기
        await pg.waitForSelector('.rai-inline.rai-vc', { state: 'attached' });
        assert.equal(await pickVars(pg), true, '변인 카드가 나타나야 함');

        // 7단계/가설연역 전환 및 5. 데이터 단계 이동
        await pg.click('nav.steps button[data-step="data"], nav.steps button[data-step="perform"]');
        await pg.waitForSelector('[data-ti-save]', { state: 'visible' });

        // 표 입력 블록으로 2가지 조건 × 2회 반복 저장 (총 4회차)
        const add = async (water, tl, ta) => {
            await pg.selectOption('[data-block-type="tableInput"] [data-cond="water"]', String(water));
            await pg.fill('[data-block-type="tableInput"] [data-val="t_launch"]', String(tl));
            await pg.fill('[data-block-type="tableInput"] [data-val="t_air"]', String(ta));
            await pg.click('[data-ti-save]');
        };
        await add(5, 18.0, 1.2);
        await add(5, 18.4, 1.2);
        await add(15, 9.2, 1.4);
        await add(15, 9.6, 1.4);

        // LabKit 회차 카드 4개 + 수식 자동 계산(height = g*t_air^2/8) 확인
        await pg.waitForFunction(() => document.querySelectorAll('.kit-run').length === 4);
        const saved = await pg.evaluate(() => window.app.classLab.getRuns());
        assert.equal(saved.length, 4);
        assert.equal(saved[0].values.height, 1.76);

        // 6. 결과 단계 → 그래프 + 반복 오차 '뚜렷한 차이' 판정
        await pg.click('nav.steps button[data-step="result"], nav.steps button[data-step="interpret"]');
        await pg.waitForSelector('.ls-verdict.clear', { state: 'visible' });
        assert.match(await pg.textContent('.ls-verdict'), /뚜렷한 차이/);
        assert.match(await pg.textContent('[data-ch-info]'), /R²/);

        // 375px 가로 스크롤 0 + 44px 버튼 크기 확인
        assert.equal(await pg.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0, '375px 가로 스크롤');
        const small = await pg.evaluate(() => [...document.querySelectorAll('.ls-btn, .ls-sw-btn')].filter(e => e.offsetParent && e.getBoundingClientRect().height < 43.5).map(e => e.textContent.trim()));
        assert.deepEqual(small, [], '44px 보다 작은 단추');
        assert.deepEqual(errors, []);
    } finally {
        await browser.close();
        stat.close();
    }
});

test('블록 실험 실행: pendulum-blocks · thermal-blocks 열기·수식 자동 계산·그래프·375px', { skip: !chromium && 'playwright 없음', timeout: 120000 }, async () => {
    const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json' };
    const stat = http.createServer((req, res) => {
        const p = path.join(REPO, decodeURIComponent(new URL(req.url, 'http://x').pathname));
        fs.readFile(p, (e, d) => {
            if (e) { res.writeHead(404); return res.end(); }
            res.writeHead(200, { 'Content-Type': (types[path.extname(p)] || 'text/plain') + '; charset=utf-8' });
            res.end(d);
        });
    });
    await new Promise(r => stat.listen(0, r));
    const ROOT = 'http://127.0.0.1:' + stat.address().port + '/';
    const browser = await chromium.launch();
    const errors = [];
    try {
        const ctx = await browser.newContext({ viewport: { width: 375, height: 800 } });
        await ctx.route('**/js/pendulum-config.js', r => r.fulfill({ contentType: 'text/javascript', body: 'window.PENDULUM_CONFIG={};' }));
        await ctx.route(/gstatic|accounts\.google|cdn\.jsdelivr|cdnjs/, r => r.abort());
        // 시험용 headless 브라우저는 DeviceMotionEvent.requestPermission 이 늘 'denied' 라 허용으로 맞춰 둠 (accelerometer-ui-helpers.cjs 와 같음)
        await ctx.addInitScript(() => {
            if (typeof window.DeviceMotionEvent === 'undefined') window.DeviceMotionEvent = class extends Event {};
            if (typeof window.DeviceMotionEvent.requestPermission === 'function') window.DeviceMotionEvent.requestPermission = async () => 'granted';
        });
        const pg = await ctx.newPage();
        pg.on('pageerror', e => errors.push(e.message));

        // 1) 스마트폰 진자 블록 설계도
        await pg.goto(ROOT + 'projects/block-lab.html?exp=pendulum-blocks');
        await pg.waitForSelector('.rai-inline.rai-vc', { state: 'attached' });
        assert.equal(await pickVars(pg), true);
        await pg.click('nav.steps button[data-step="data"]');
        await pg.waitForSelector('[data-ti-save]', { state: 'visible' });
        await pg.selectOption('[data-block-type="tableInput"] [data-cond="L"]', '1');
        await pg.fill('[data-block-type="tableInput"] [data-val="T_10"]', '20.07');
        await pg.click('[data-ti-save]');
        await pg.selectOption('[data-block-type="tableInput"] [data-cond="L"]', '0.6');
        await pg.fill('[data-block-type="tableInput"] [data-val="T_10"]', '15.55');
        await pg.click('[data-ti-save]');
        const pdRuns = await pg.evaluate(() => window.app.classLab.getRuns());
        assert.equal(pdRuns.length, 2);
        assert.equal(pdRuns[0].values.T, 2.007);
        assert.ok(Math.abs(pdRuns[0].values.g_est - 9.8) < 0.05);
        await pg.click('nav.steps button[data-step="result"]');
        await pg.waitForSelector('[data-ch-info]', { state: 'visible' });
        assert.equal(await pg.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0, '진자 375px 가로 스크롤');

        // 2) 열평형 블록 설계도
        await pg.goto(ROOT + 'projects/block-lab.html?exp=thermal-blocks');
        await pg.waitForSelector('.rai-inline.rai-vc', { state: 'attached' });
        assert.equal(await pickVars(pg), true);
        await pg.click('nav.steps button[data-step="data"]');
        await pg.waitForSelector('[data-ti-save]', { state: 'visible' });
        await pg.selectOption('[data-block-type="tableInput"] [data-cond="m_hot"]', '100');
        await pg.selectOption('[data-block-type="tableInput"] [data-cond="m_cold"]', '100');
        await pg.selectOption('[data-block-type="tableInput"] [data-cond="T_hot"]', '60');
        await pg.selectOption('[data-block-type="tableInput"] [data-cond="T_cold"]', '20');
        await pg.fill('[data-block-type="tableInput"] [data-val="T_eq"]', '38.5');
        await pg.click('[data-ti-save]');
        const thRuns = await pg.evaluate(() => window.app.classLab.getRuns());
        assert.equal(thRuns.length, 1);
        assert.equal(thRuns[0].values.T_theory, 40);
        assert.equal(thRuns[0].values.T_diff, -1.5);
        assert.equal(await pg.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0, '열평형 375px 가로 스크롤');

        // 3) 말루스 법칙 블록 설계도 + 무선 센서 종류(Pico · 버니어 Go Direct · 사이언스큐브) 선택 및 실시간 값 수신 확인
        await pg.goto(ROOT + 'projects/block-lab.html?exp=malus-blocks');
        await pg.waitForSelector('.rai-inline.rai-vc', { state: 'attached' });
        assert.equal(await pickVars(pg), true);
        await pg.click('nav.steps button[data-step="data"]');
        await pg.waitForSelector('[data-s-driver]', { state: 'visible' });
        const hasDrivers = await pg.evaluate(() => !!(window.CustomLabSensor && window.VernierSensor && window.ScienceCubeSensor));
        assert.equal(hasDrivers, true, '블루투스 3종 센서 드라이버 스크립트 로드');
        await pg.evaluate(() => {
            window.VernierSensor = {
                unsupportedReason: () => '',
                create: (o) => ({
                    connect: () => { o.onState(true); o.onStatus('버니어 연결됨'); o.onSample({ t: 0, values: { ch1: 42.3 } }); },
                    disconnect: () => { o.onState(false); }
                })
            };
            window.ScienceCubeSensor = {
                unsupportedReason: () => '',
                create: (o) => ({
                    connect: () => { o.onState(true); o.onStatus('SC 연결됨'); o.onSample({ t: 0, values: { temp: 24.5 } }); },
                    disconnect: () => { o.onState(false); }
                })
            };
        });
        await pg.selectOption('[data-s-driver]', 'godirect');
        await pg.click('[data-s-real]');
        assert.match(await pg.textContent('[data-s-val]'), /42\.3/);
        await pg.click('[data-s-real]'); // 연결 끊기
        await pg.selectOption('[data-s-driver]', 'sciencecube');
        await pg.click('[data-s-real]');
        assert.match(await pg.textContent('[data-s-val]'), /24\.5/);
        await pg.click('[data-s-real]'); // 연결 끊기
        await pg.selectOption('[data-s-driver]', 'pico');
        await pg.selectOption('[data-block-type="tableInput"] [data-cond="angle"]', '60');
        await pg.fill('[data-block-type="tableInput"] [data-val="I"]', '25');
        await pg.click('[data-ti-save]');
        const mlRuns = await pg.evaluate(() => window.app.classLab.getRuns());
        assert.equal(mlRuns[0].values.cos2, 0.25);
        assert.equal(mlRuns[0].values.I_ratio, 0.25);
        assert.equal(await pg.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0, '말루스 375px 가로 스크롤');

        // 4) 이상기체 & 자유낙하 (h – t² 조건 Y축 그래프 포함) + 휴대폰 움직임 센서 이벤트
        await pg.goto(ROOT + 'projects/block-lab.html?exp=idealgas-blocks');
        await pg.waitForSelector('.rai-inline.rai-vc', { state: 'attached' });
        assert.equal(await pickVars(pg), true);
        await pg.click('nav.steps button[data-step="data"]');
        await pg.selectOption('[data-block-type="tableInput"] [data-cond="V"]', '40');
        await pg.fill('[data-block-type="tableInput"] [data-val="P"]', '101.5');
        await pg.click('[data-ti-save]');
        const igRuns = await pg.evaluate(() => window.app.classLab.getRuns());
        assert.equal(igRuns[0].values.PV, 4060);

        await pg.goto(ROOT + 'projects/block-lab.html?exp=freefall-blocks');
        await pg.waitForSelector('.rai-inline.rai-vc', { state: 'attached' });
        assert.equal(await pickVars(pg), true);
        await pg.click('nav.steps button[data-step="data"]');
        await pg.selectOption('[data-block-type="tableInput"] [data-cond="h"]', '1');
        await pg.fill('[data-block-type="tableInput"] [data-val="t_fall"]', '0.452');
        await pg.click('[data-ti-save]');
        await pg.selectOption('[data-block-type="tableInput"] [data-cond="h"]', '2');
        await pg.fill('[data-block-type="tableInput"] [data-val="t_fall"]', '0.639');
        await pg.click('[data-ti-save]');
        await pg.click('nav.steps button[data-step="result"]');
        await pg.waitForSelector('[data-ch-info]', { state: 'visible' });
        assert.match(await pg.textContent('[data-ch-info]'), /R²/);
        assert.equal(await pg.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0, '자유낙하 375px 가로 스크롤');

        // 4-2) 플랑크 상수(LED) · 전자기 유도 · 탄소 양자점 — 표 입력 → 자동 수식 → 375px
        await pg.goto(ROOT + 'projects/block-lab.html?exp=planck-blocks');
        await pg.waitForSelector('.rai-inline.rai-vc', { state: 'attached' });
        assert.equal(await pickVars(pg), true);
        await pg.click('nav.steps button[data-step="data"]');
        await pg.selectOption('[data-block-type="tableInput"] [data-cond="lambda"]', '625');
        await pg.fill('[data-block-type="tableInput"] [data-val="V0"]', '1.98');
        await pg.click('[data-ti-save]');
        await pg.selectOption('[data-block-type="tableInput"] [data-cond="lambda"]', '470');
        await pg.fill('[data-block-type="tableInput"] [data-val="V0"]', '2.62');
        await pg.click('[data-ti-save]');
        const plRuns = await pg.evaluate(() => window.app.classLab.getRuns());
        assert.equal(plRuns.length, 2);
        assert.ok(plRuns.some(r => r.values.f14 === 4.8 && r.values.E_eV === 1.98), JSON.stringify(plRuns));
        await pg.click('nav.steps button[data-step="result"]');
        await pg.waitForSelector('[data-ch-info]', { state: 'visible' });
        assert.match(await pg.textContent('[data-ch-info]'), /R²/);
        assert.equal(await pg.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0, '플랑크 375px 가로 스크롤');

        await pg.goto(ROOT + 'projects/block-lab.html?exp=eminduction-blocks');
        await pg.waitForSelector('.rai-inline.rai-vc', { state: 'attached' });
        assert.equal(await pickVars(pg), true);
        await pg.click('nav.steps button[data-step="data"]');
        assert.equal(await pg.inputValue('[data-s-driver]'), 'sciencecube', '전자기 유도 기본 센서는 사이언스큐브');
        await pg.selectOption('[data-block-type="tableInput"] [data-cond="N"]', '200');
        await pg.fill('[data-block-type="tableInput"] [data-val="Vpk"]', '0.5');
        await pg.click('[data-ti-save]');
        const emRuns = await pg.evaluate(() => window.app.classLab.getRuns());
        assert.equal(emRuns[0].values.Vper, 2.5);
        assert.equal(emRuns[0].values.speed, 1.98);
        assert.equal(await pg.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0, '전자기 유도 375px 가로 스크롤');

        await pg.goto(ROOT + 'projects/block-lab.html?exp=qdot-blocks');
        await pg.waitForSelector('.rai-inline.rai-vc', { state: 'attached' });
        assert.equal(await pickVars(pg), true);
        await pg.click('nav.steps button[data-step="data"]');
        await pg.selectOption('[data-block-type="tableInput"] [data-cond="t"]', '6');
        await pg.fill('[data-block-type="tableInput"] [data-val="L"]', '120');
        await pg.fill('[data-block-type="tableInput"] [data-val="L0"]', '15');
        await pg.click('[data-ti-save]');
        const qdRuns = await pg.evaluate(() => window.app.classLab.getRuns());
        assert.equal(qdRuns[0].values.dL, 105);
        assert.equal(qdRuns[0].values.Euv, 3.4);
        const btnCheck = await pg.evaluate(() => {
            const shown = [...document.querySelectorAll('[data-block-type="tableInput"] button, [data-block-type="sensor"] button')]
                .filter(b => b.offsetParent);
            return { n: shown.length, small: shown.filter(b => b.getBoundingClientRect().height < 44).map(b => b.textContent.trim()) };
        });
        assert.ok(btnCheck.n > 0, '탄소 양자점 측정 단추가 보임');
        assert.deepEqual(btnCheck.small, [], '탄소 양자점 측정 단추 44px 이상');
        assert.equal(await pg.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0, '탄소 양자점 375px 가로 스크롤');

        // 5) 진자 화면의 phoneSensor 실제 폰 센서 켜기 → devicemotion 이벤트 수신·저장
        await pg.goto(ROOT + 'projects/block-lab.html?exp=pendulum-blocks');
        await pg.waitForSelector('.rai-inline.rai-vc', { state: 'attached' });
        assert.equal(await pickVars(pg), true);
        await pg.click('nav.steps button[data-step="data"]');
        await pg.click('[data-block-type="phoneSensor"] [data-s-real]');
        await pg.waitForFunction(() => /멈추기/.test(document.querySelector('[data-block-type="phoneSensor"] [data-s-real]').textContent));
        await pg.evaluate(() => {
            const ev = new Event('devicemotion');
            ev.accelerationIncludingGravity = { x: 0, y: 0, z: 9.81 };
            window.dispatchEvent(ev);
        });
        assert.match(await pg.textContent('[data-block-type="phoneSensor"] [data-s-val]'), /9\.81/);
        assert.deepEqual(errors, []);
    } finally {
        await browser.close();
        stat.close();
    }
});


test('블록 실험 수업: 회차 저장 → 저절로 보냄 → 같은 조 다른 노트북이 받음, 수업 없이 열면 조 공유 칸 숨김', { skip: !chromium && 'playwright 없음', timeout: 120000 }, async () => {
    const { loadLabStore } = require('./fake-lab-store.cjs');
    const app = loadLabStore();
    const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json' };
    const stat = http.createServer((req, res) => {
        const p = path.join(REPO, decodeURIComponent(new URL(req.url, 'http://x').pathname));
        fs.readFile(p, (e, d) => {
            if (e) { res.writeHead(404); return res.end(); }
            res.writeHead(200, { 'Content-Type': (types[path.extname(p)] || 'text/plain') + '; charset=utf-8' });
            res.end(d);
        });
    });
    await new Promise(r => stat.listen(0, r));
    const ROOT = 'http://127.0.0.1:' + stat.address().port + '/';
    const browser = await chromium.launch();
    const errors = [];
    const open = async (url) => {
        const ctx = await browser.newContext({ viewport: { width: 375, height: 800 } });
        await ctx.route('**/js/pendulum-config.js', r => r.fulfill({ contentType: 'text/javascript', body: 'window.PENDULUM_CONFIG={};' }));
        await ctx.route(/gstatic|accounts\.google|cdn\.jsdelivr|cdnjs/, r => r.abort());
        const pg = await ctx.newPage();
        pg.on('pageerror', e => errors.push(e.message));
        await pg.addInitScript(() => { window.LAB_STORE_FAKE_URL = 'https://script.google.com/macros/s/FAKE/exec'; });
        await pg.route('https://script.google.com/**', async rt => {
            const q = rt.request();
            const out = q.method() === 'POST' ? await app.post(q.postData() || '{}') : await app.get(Object.fromEntries(new URL(q.url()).searchParams));
            await rt.fulfill({ contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: JSON.stringify(out) });
        });
        await pg.goto(url);
        await pg.waitForSelector('nav.steps button[data-step]', { state: 'attached' });
        return pg;
    };
    const join = async (pg, num) => {
        await pg.waitForSelector('#cs-cpick:not([hidden])');
        await pg.selectOption('#cs-cjo', '1');
        await pg.selectOption('#cs-cnum', String(num));
        await pg.click('#cs-cjoin');
        await pg.waitForSelector('.cs-chip:visible, #cs-cjoined:visible');
    };
    try {
        // 수업 없이 연 화면: 조 공유 칸·'불러온 값 지우기' 없음
        const solo = await open(ROOT + 'projects/block-lab.html?exp=thermal-blocks');
        assert.equal(await solo.$('#cs-share'), null, '수업 없이 열면 조 공유 칸이 없어야 함');
        assert.equal(await solo.$('#cs-clear'), null);

        const cls = await app.post({ action: 'createClass', ban: 2, nStudents: 8, groupSize: 4, exp: 'custom:blk_thermal-blocks' });
        assert.ok(cls.ok, cls.error);
        const url = ROOT + 'projects/block-lab.html?exp=thermal-blocks&c=' + cls.classCode;
        const A = await open(url);
        await join(A, 1);
        await A.waitForSelector('#cs-share', { state: 'attached' });
        await A.evaluate(() => window.app.classLab.saveRun({ title: '1회', conditions: {}, values: { a: 1.5 } }));
        await A.waitForFunction(() => /보냄/.test(document.getElementById('cs-status').textContent));
        assert.equal(await A.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0, '수업 375px 가로 스크롤');

        const B = await open(url);
        await join(B, 2);
        await B.waitForFunction(() => window.app.classLab.getRuns().some(r => r.mine === false && r.title === '1회'));
        assert.deepEqual(errors, []);
    } finally {
        await browser.close();
        stat.close();
    }
});