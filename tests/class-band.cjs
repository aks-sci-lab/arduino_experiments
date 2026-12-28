// 들어온 뒤 수업 띠는 단추(.cs-chip) + 팝업 (js/class-share.js chipDraw). 시험에서 팝업을 열고 닫는 도우미
'use strict';
async function openBand(page) {
    await page.click('.cs-chip', { timeout: 15000 });
    await page.waitForSelector('.cs-bar-pop #cs-cjoined', { state: 'visible', timeout: 5000 });
}
async function closeBand(page) {
    await page.click('.kit-popup:has(.cs-bar-pop) .kit-actions .kit-btn');
    await page.waitForFunction(() => !document.querySelector('.cs-bar-pop'), null, { timeout: 5000 });
}
module.exports = { openBand, closeBand };
