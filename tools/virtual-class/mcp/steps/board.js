// 프로젝터 답 모음 (폰이 보낸 뒤 몇 초)
const T = S.pages.T; await T.waitForTimeout(5000);
return { title: await S.title(T), answers: (await S.answers(T)).slice(0, 800), shot: await S.shot(T, 'board') };
