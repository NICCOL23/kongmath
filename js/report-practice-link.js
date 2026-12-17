function setupPracticeLink() {
  const entry = document.getElementById('report-practice-entry');
  const school = document.getElementById('report-school');
  const grade = document.getElementById('report-grade');
  const form = document.getElementById('exam-report-search');
  if (!entry || !school || !grade || !form) return;
  const link = entry.querySelector('[data-practice-link]');
  const compare = document.createElement('a'); compare.dataset.comparisonLink = ''; entry.append(compare);
  const trend = document.createElement('a'); trend.dataset.examTrendLink = ''; trend.textContent = '지난 시험 변화 비교 →'; entry.append(trend);
  function update() {
    const name = school.value.trim().replace(/\s+/g,'').normalize('NFC');
    const middle = ['덕명여중','부산덕명여중','덕명여자중학교'].includes(name) && grade.value === '중2';
    const high = ['양정고','부산양정고','양정고등학교'].includes(name) && grade.value === '고1';
    const hasTrend = ['항도중','부산항도중','항도중학교'].includes(name) && grade.value === '중1';
    entry.hidden = !(middle || high || hasTrend);
    link.hidden = !(middle || high); compare.hidden = link.hidden; trend.hidden = !hasTrend;
    if (entry.hidden) return;
    if (hasTrend) { trend.href = 'exam-trend.html?school=항도중&grade=중1&year=2026&v=1'; return; }
    const set = middle ? 'middle' : 'high';
    compare.href = 'solution-compare.html?set=' + set + '&v=entry-20261217';
    compare.textContent = '서술형 풀이 비교 →';
    compare.setAttribute('aria-label',(middle ? '덕명여중 중2' : '양정고 고1') + ' 서술형 풀이 비교');
    link.href = 'practice-sample.html?set=' + set + '&v=retry-20261217';
    link.textContent = (middle ? '덕명여중 중2' : '양정고 고1') + ' 연습문제 5개 · 정답·해설 보기 →';
  }
  school.addEventListener('change',update);
  school.addEventListener('input',update);
  grade.addEventListener('change',update);
  form.addEventListener('submit',update);
  form.addEventListener('reset',()=>requestAnimationFrame(update));
  window.addEventListener('pageshow',update);
  update();
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded',setupPracticeLink,{once:true});
else setupPracticeLink();
