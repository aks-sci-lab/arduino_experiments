// 진짜 Firestore(에뮬레이터)로: 교사 발표 보기에서 ▶ → 폰이 새로고침 없이 따라가는지
const { chromium, devices } = require('playwright');
const fs = require('fs');
const FB = process.env.FB_DIR || '/tmp/emu/node_modules/firebase/';
const HOOK = `;(function(){var oi=firebase.initializeApp;firebase.initializeApp=function(c,n){var a=oi.apply(this,arguments);try{a.firestore().useEmulator('localhost',8080);a.auth().useEmulator('http://localhost:9099',{disableWarnings:true});}catch(e){console.log('emu hook',e)}return a;};})();`;
const ROOT = 'http://localhost:8000/';
const QR = 'window.qrcode=function(){return{addData(){},make(){},createSvgTag(){return "<svg viewBox=\\"0 0 10 10\\"></svg>"}}};';
async function ctx(browser, opt, name, log) {
  const c = await browser.newContext(opt);
  await c.route(/gstatic\.com\/firebasejs/, r => {
    const f = r.request().url().split('/').pop();
    let body = fs.readFileSync(FB + f, 'utf8'); if (f === 'firebase-firestore-compat.js') body += HOOK;
    r.fulfill({ contentType: 'text/javascript', body });
  });
  await c.route(/cdn\.jsdelivr|cdnjs/, r => r.fulfill({ contentType: 'text/javascript', body: /qrcode/.test(r.request().url()) ? QR : '' }));
  await c.route(/fonts\.g/, r => r.abort());
  if (process.env.BUFFER && name === 'A') await c.route(/Listen\/channel/, async r => { if (r.request().method() !== 'GET') return r.continue(); try { const res = await r.fetch({ timeout: 0 }); await r.fulfill({ response: res }); } catch (e) { r.abort().catch(()=>{}); } });
  await c.route(/firestore\.googleapis\.com\/v1\//, async r => { const u = r.request().url().replace('https://firestore.googleapis.com', 'http://localhost:8080'); try { const res = await r.fetch({ url: u }); await r.fulfill({ response: res, headers: Object.assign({}, res.headers(), { 'access-control-allow-origin': '*' }) }); } catch (e) { r.abort().catch(()=>{}); } });
  const pg = await c.newPage();
  pg.on('pageerror', e => log.push(name + ' ERR ' + e.message));
  pg.on('console', m => { if (/error|warn/i.test(m.type()) || /emu|Firestore/.test(m.text())) log.push(name + ' ' + m.type() + ' ' + m.text().slice(0, 300)); });
  pg.on('dialog', d => d.accept());
  return pg;
}
(async () => {
  const log = [], browser = await chromium.launch();
  const T = await ctx(browser, { viewport: { width: 1600, height: 900 } }, 'T', log);
  await T.goto(ROOT + 'projects/class-teacher.html');
  const made = await T.evaluate(async () => {
    await LabStore.currentUser();
    const a = firebase.app('lab-store');
    await a.auth().signInWithCredential(firebase.auth.GoogleAuthProvider.credential('{"sub":"teacher1","email":"t@example.com","email_verified":true,"name":"T"}'));
    return LabStore.call('lab:', { action: 'createClass', ban: 3, mode: 'team', nTeams: 4, exp: 'rocket', stage: 1 });
  });
  console.log('class', JSON.stringify(made).slice(0, 200));
  const url = ROOT + 'projects/film-rocket.html?c=' + made.classCode + '&s=' + made.space;
  const A = await ctx(browser, devices['iPhone 13'], 'A', log);
  await A.goto(url); await A.waitForSelector('#ev-app[data-screen="enter"]');
  await A.fill('#ev-name', '별빛가족'); await A.click('#ev-start');
  await A.waitForFunction(() => document.querySelector('#ev-app').dataset.screen !== 'enter', null, { timeout: 20000 });
  console.log('A after join', await A.getAttribute('#ev-app', 'data-screen'));
  if (process.env.BREAK) { await A.evaluate(() => firebase.app('lab-store').firestore().disableNetwork()); console.log('phone live connection silently dead'); }
  await T.goto(ROOT + 'projects/class-teacher.html#class=' + made.space + '&view=present'); await T.reload();
  try { await T.waitForSelector('#pSlides .ls-slide', { timeout: 30000 }); } catch (e) { await T.screenshot({ path: '/tmp/live/T-fail.png' }); console.log(log.join('\n')); console.log((await T.textContent('body')).replace(/\s+/g,' ').slice(0,600)); throw e; }
  const scr = () => A.getAttribute('#ev-app', 'data-screen');
  for (let i = 0; i < +(process.env.N||12); i++) {
    await T.waitForTimeout(+(process.env.WAIT || 3000));
    const slide = await T.evaluate(() => { const s = document.querySelector('#pSlides .ls-slide.on, #pSlides .ls-slide:not([hidden])'); return (document.querySelector('#pCount, .p-count') || {}).textContent || (s && s.getAttribute('data-key')) || ''; });
    const docr = await (await fetch('http://localhost:8080/v1/projects/web-experiment-f9b24/databases/(default)/documents/labClasses/' + made.space, { headers: { Authorization: 'Bearer owner' } })).json();
    const L = docr.fields.lesson ? docr.fields.lesson.mapValue.fields : {};
    console.log('step', i, 'DOC key', L.key && L.key.stringValue, 'mode', L.mode && L.mode.stringValue, 'stage', docr.fields.stage.integerValue);
    const lk = await A.evaluate(() => { const e = document.querySelector('.ev-screen'); return (e ? e.innerText : '').replace(/\s+/g, ' ').slice(0, 30); });
    console.log('step', i, 'text', lk);
    console.log('step', i, 'teacher', slide.trim().slice(0, 40), '| phone', await scr(), '| band', (await A.evaluate(() => (document.querySelector('.cs-look-band') || {}).textContent || '')).slice(0, 30));
    await A.screenshot({ path: '/tmp/live/A-' + i + '.png' });
    const ch = A.locator('.ev-screen .ev-choice:not([disabled]):visible').first();
    if (process.env.ANSWER && await ch.count()) { await ch.click(); await A.waitForTimeout(800); const nx = A.locator('.ev-screen button.ev-next:visible, .ev-screen [data-act=send]:visible').first(); if (await nx.count()) await nx.click().catch(()=>{}); await A.waitForTimeout(1500); console.log('  answered ->', await scr()); }
    await T.click('#btnPNext');
  }
  await A.reload(); await A.waitForTimeout(5000); console.log('after reload', await scr(), (await A.evaluate(() => document.querySelector('.ev-screen').innerText.replace(/\s+/g,' ').slice(0,90))));
  console.log(log.slice(0, 40).join('\n'));
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
