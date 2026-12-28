// 시험 도우미: 물음 팝업(js/kit/popup.js)에서 '하기' 쪽 단추를 누른다 (예전 page.on('dialog', d => d.accept()) 자리)
//   await yes(page, /다시 잠글까/)   → 그 제목의 팝업이 떴는지 보고, 주 단추(또는 지우기 단추)를 누르고, 닫힐 때까지 기다림
'use strict';
async function yes(page, title) {
    const box = page.locator('.kit-popup').filter({ has: page.locator('.kit-title', { hasText: title }) });
    await box.locator('.kit-btn.primary, .kit-btn.danger').click();
    await box.waitFor({ state: 'detached' });
}
module.exports = { yes };
