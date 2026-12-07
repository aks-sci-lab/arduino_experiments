// 교사: 팀 수업 만들기 → 🎬 발표 보기. 돌려주는 link 가 학생 폰이 'QR 로 찍는' 주소
const T = await S.teacher({ width: 1920, height: 1080 }, 1);
await T.goto(S.ROOT + 'projects/class-teacher.html');
await T.waitForSelector('#btnGoMake:visible', { timeout: 15000 });
await T.click('#btnGoMake'); await T.selectOption('#inExp', 'rocket');
await T.waitForSelector('#rowTeams:not([hidden])');
await T.fill('#inBan', '1'); await T.fill('#inTeams', String(Object.keys(S.phones).length + 2)); await T.click('#btnCreate');
await T.waitForSelector('#classOut:not([hidden])', { timeout: 15000 });
S.link = (await T.getAttribute('#outLink', 'href')).replace(/^https?:\/\/[^/]+\//, S.STU);
await T.click('#btnToRun');
await T.waitForSelector('#presentPane:not([hidden]) #pSlides .ls-slide', { timeout: 15000 });
return { link: S.link, title: await S.title(T) };
