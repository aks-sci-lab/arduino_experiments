// 화면 시험 도우미: 화면 크기를 바꾼 뒤 페이지가 새 크기에 맞출 때까지 기다린다.
//  브라우저는 크기가 바뀐 것(resize)을 '다음 화면 그리기' 때 페이지에 알린다. 페이지가 스크립트로 맞추는 크기
//  (예: 🎬 발표 보기의 학생 화면 칸 폭 --fw, js/class-teacher.js sizeFrame)는 그때 바뀌므로, 바꾸자마자 재면
//  앞 크기에 맞춘 값이 남아 결과가 달라진다.
//  2026-12-10 PR 자동 시험: 양자점 설명 장을 2560×1440 으로 바꾼 직후에 재서, 4K 때의 칸 폭(952px)이 남아
//  설명 장이 좁게(1474px) 재어지고 글자 배율이 0.92 가 아니라 0.846 으로 나와 가끔 실패했다.
'use strict';

// 화면을 두 번 그릴 때까지 기다림: 첫 그리기에서 resize 알림·크기 지켜보기(ResizeObserver)가 돌고, 두 번째에는 그 결과가 반영돼 있다
async function settle(page) {
    await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
}
// 화면 크기를 바꾸고, 페이지가 맞출 때까지 기다림
async function resize(page, width, height) {
    await page.setViewportSize({ width, height });
    await settle(page);
}

module.exports = { resize, settle };
