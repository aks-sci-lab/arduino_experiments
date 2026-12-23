// 화면 맞춤 (3/4): 설명 장이 있는 실험을 끝까지 넘기며 전자칠판 · 옆 학생 화면 · 학생 노트북 · 폰에 보이는 것이 약속대로인지
// (무엇을 왜 재는지 · 실패하면 할 일은 tests/lesson-match-helper.cjs, 약속은 docs/ui-rules.md '화면 맞춤')
const test = require('node:test');
const { matchTest } = require('./lesson-match-helper.cjs');
matchTest(test, 2);
