// 자유낙하 웹앱 촬영(js/free-fall-camera.js)의 계산 도우미: 시계 고르기·실제 fps·메모리 장 수·짧은 노출·쉬운 말 오류
const test = require('node:test');
const assert = require('node:assert/strict');
const C = require('../js/free-fall-camera.js');

test('프레임 시각: captureTime → mediaTime → expectedDisplayTime → performance.now 차례로', () => {
    assert.equal(C.pickClock({ captureTime: 1000, mediaTime: 2, expectedDisplayTime: 3 }), 'captureTime');
    assert.equal(C.pickClock({ mediaTime: 2.5, expectedDisplayTime: 3 }), 'mediaTime');
    assert.equal(C.pickClock({ mediaTime: 0, expectedDisplayTime: 3 }), 'expectedDisplayTime');
    assert.equal(C.pickClock(null), 'now');
    assert.equal(C.frameMs('mediaTime', { mediaTime: 1.5 }, 9), 1500, 'mediaTime 은 초 → ms');
    assert.equal(C.frameMs('captureTime', { captureTime: 123.4 }, 9), 123.4);
    assert.equal(C.frameMs('captureTime', {}, 9), 9, '값이 빠진 프레임은 지금 시각');
    assert.equal(C.frameMs('now', null, 7), 7);
});

test('실제 fps 는 프레임 시각으로 잼 (간격이 들쭉날쭉해도)', () => {
    const t = [0, 1 / 60, 2.2 / 60, 3 / 60, 4.1 / 60, 5 / 60];
    assert.ok(Math.abs(C.measuredFps(t) - 60) < 1e-9);
    assert.equal(C.measuredFps([0]), null);
    assert.equal(C.measuredFps([1, 1]), null);
});

test('줄인 그림 크기·메모리에 맞춘 장 수', () => {
    assert.deepEqual(C.scaledSize(1280, 720, 640), { w: 640, h: 360 });
    assert.deepEqual(C.scaledSize(720, 1280, 640), { w: 360, h: 640 });
    assert.deepEqual(C.scaledSize(320, 240, 640), { w: 320, h: 240 }, '작으면 그대로');
    assert.equal(C.frameBudget(2).side, 480, '메모리 2 GB 이하는 더 작게');
    assert.equal(C.frameBudget(undefined).side, 640);
    const n = C.maxFrames(640, 360, C.frameBudget(undefined).mb);
    assert.ok(n >= 60 && n <= C.MAX_SECONDS * C.WANT_FPS, 'n ' + n);
    assert.equal(C.maxFrames(10, 10, 999), C.MAX_SECONDS * C.WANT_FPS, '최대 5초 × 120');
    assert.equal(C.maxFrames(4000, 4000, 1), 60, '최소 60장');
});

test('짧은 노출: 1/250초보다 길면 줄이고 ISO 를 그만큼 올림, 기기 범위에 맞춤', () => {
    const caps = { exposureTime: { min: 1, max: 1250, step: 1 }, iso: { min: 50, max: 1600, step: 1 } };
    assert.deepEqual(C.shortExposure({ exposureTime: 160, iso: 100 }, caps), { exposureTime: 40, iso: 400 });
    assert.deepEqual(C.shortExposure({ exposureTime: 20, iso: 100 }, caps), { exposureTime: 20, iso: 100 }, '이미 짧으면 그대로');
    assert.deepEqual(C.shortExposure({ exposureTime: 333, iso: 800 }, caps), { exposureTime: 40, iso: 1600 }, 'ISO 는 기기 최대까지');
    assert.deepEqual(C.shortExposure({ exposureTime: 160, iso: 100 }, { exposureTime: { min: 80, max: 1000, step: 10 } }), { exposureTime: 80 }, '기기 최소 노출에 맞춤, ISO 범위 모르면 안 건드림');
    assert.deepEqual(C.shortExposure({ exposureTime: 160 }, {}), {}, '노출 시간 범위를 모르면 모드만');
});

test('카메라를 못 켤 때 쉬운 말', () => {
    assert.match(C.errorText({ name: 'NotAllowedError' }), /허용/);
    assert.match(C.errorText({ name: 'NotFoundError' }), /카메라를 찾지 못했어요/);
    assert.match(C.errorText({ name: 'NotReadableError' }), /다른 앱/);
    assert.match(C.errorText(null, { insecure: true }), /https/);
    assert.match(C.errorText(null, { noApi: true }), /브라우저/);
});
