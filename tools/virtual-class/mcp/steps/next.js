// 교사 ▶ 한 장. 단계 끝 '열까요?' 는 '예' (STOP_AT 단계 이름이 물음에 있으면 멈춤 — 기본 2차시)
const T = S.pages.T; let opened = null;
await T.click('#btnPNext'); await T.waitForTimeout(900);
if (await T.isVisible('#pOpenPop')) { const q = (await T.textContent('#pOpenPop .ct-openname')).trim(); if (q.includes(process.env.STOP_AT || '2차시')) return { stop: true, q }; await T.waitForTimeout(750); await T.click('#pOpenPop .kit-btn.primary'); await T.waitForTimeout(1500); opened = q; }
return { title: await S.title(T), opened };
