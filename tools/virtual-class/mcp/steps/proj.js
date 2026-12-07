// 프로젝터에 보이는 글 ('🔧 선생님용' 접기는 뺌) — 학생 AI 에게 [프로젝터] 로 건넴
return await S.pages.T.evaluate(() => { const s = document.querySelector('#pSlides .ls-slide'); if (!s) return ''; const c = s.cloneNode(true); c.querySelectorAll('details').forEach(d => d.remove()); return c.innerText.replace(/\n{2,}/g, '\n').trim(); });
