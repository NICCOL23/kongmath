import {availableTrend,trendURL,watchAutoTrends} from './auto-exam-trends.js?v=1';
function setupHomePractice() {
  const school = document.getElementById('home-report-school');
  const grade = document.getElementById('home-report-grade');
  const form = school?.closest('form');
  if (!school || !grade || !form) return;
  const link = document.createElement('a');
  link.className = 'home-practice-link'; link.hidden = true;
  link.dataset.homePracticeLink = '';
  const group = document.createElement('div'); group.className = 'home-learning-links'; group.hidden = true;
  const compare = document.createElement('a'); compare.className = 'home-comparison-link'; compare.dataset.homeComparisonLink = '';
  const trend = document.createElement('a'); trend.className = 'home-trend-link'; trend.dataset.homeTrendLink = ''; trend.hidden = true;
  trend.href = 'exam-trend.html?school=항도중&grade=중1&year=2026&v=1';
  trend.textContent = '지난 시험 변화 비교 →';
  trend.setAttribute('aria-label','항도중 중1 지난 시험 변화 비교');
  group.append(link,compare,trend); form.append(group);
  function update() {
    const name = school.value.trim().replace(/\s+/g,'').normalize('NFC');
    const middle = ['덕명여중','부산덕명여중','덕명여자중학교'].includes(name) && grade.value === '중2';
    const high = ['양정고','부산양정고','양정고등학교'].includes(name) && grade.value === '고1';
    const pair = availableTrend(school.value,grade.value);
    link.hidden = !(middle || high);
    trend.hidden = !pair;
    group.style.flexWrap = pair && (middle || high) ? 'wrap' : '';
    trend.style.flexBasis = pair && (middle || high) ? '100%' : '';
    if(pair){trend.href=trendURL(pair);trend.setAttribute('aria-label',pair.school+' '+pair.grade+' 지난 시험 변화 비교');}
    group.hidden = link.hidden && trend.hidden; compare.hidden = link.hidden;
    if (link.hidden) return;
    const set = middle ? 'middle' : 'high';
    compare.href = 'solution-compare.html?set=' + set + '&v=entry-20261217';
    compare.textContent = '풀이 비교 →';
    compare.setAttribute('aria-label',(middle ? '덕명여중 중2' : '양정고 고1') + ' 서술형 풀이 비교');
    link.href = 'practice-sample.html?set=' + (middle ? 'middle' : 'high') + '&v=retry-20261217';
    link.setAttribute('aria-label',(middle ? '덕명여중 중2' : '양정고 고1') + ' 연습문제 5개 정답·해설 보기');
    link.textContent = '연습문제 5개 →';
  }
  school.addEventListener('change',update);
  grade.addEventListener('change',update);
  form.addEventListener('submit',update);
  window.addEventListener('pageshow',update);
  watchAutoTrends(update); update();
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',setupHomePractice,{once:true});
else setupHomePractice();
