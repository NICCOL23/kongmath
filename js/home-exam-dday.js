// 내신리포트에서 검증한 나이스 학교 연결·조회·시험 판정 로직을 동일하게 사용합니다.
const select = document.getElementById('home-report-school');
const box = select?.closest('.home-school-calendar');
if (box) setup();
function setup() {
  const schools = [
    ['7181070', '가야여자중학교', '가야여중'],
    ['7181084', '부산개성중학교', '개성중', '부산개성중'],
    ['7181101', '덕명여자중학교', '덕명여중', '부산덕명여중'],
    ['7181105', '부산동중학교', '동중', '부산동중'],
    ['7150084', '개금고등학교', '부산개금고', '개금고'],
    ['7150131', '데레사여자고등학교', '부산데레사여고', '데레사여고'],
    ['7150138', '부산동고등학교', '부산동고', '동고'],
    ['7150098', '문현여자고등학교', '부산문현여고', '문현여고'],
    ['7150149', '성모여자고등학교', '부산성모여고', '성모여고'],
    ['7150142', '부산진여자고등학교', '부산진여고', '진여고'],
    ['7181108', '항도중학교', '부산항도중', '항도중'],
    ['7150152', '양정고등학교', '양정고', '부산양정고'],
    ['7181089', '부산진여자중학교', '진여중', '부산진여중'],
  ];
  const normalize = value => value.replace(/\s+/g, '').normalize('NFC');
  const findSchool = value => schools.find(([, name, ...aliases]) =>
    [name, ...aliases].some(alias => normalize(alias) === normalize(value)));
  const koreaToday = () => new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(new Date());
  const calendarDate = date => date.toISOString().slice(0, 10).replaceAll('-', '');
  const isExam = row => /고사|지필|정기시험/.test(row.EVENT_NM) &&
    !/모의|학력|수능|대학수학능력|듣기/.test(row.EVENT_NM);
  function examCountdown(date, today) {
    const day = value => Date.UTC(Number(value.slice(0, 4)), Number(value.slice(4, 6)) - 1, Number(value.slice(6, 8)));
    const days = Math.round((day(date) - day(today)) / 86400000);
    return days > 0 ? 'D-' + days + ' · ' + days + '일 남음' : days === 0 ? 'D-day · 오늘 시험' : '지난 시험 일정';
  }

  async function queryRange(school, from, to, signal) {
    const params = new URLSearchParams({ Type: 'json', ATPT_OFCDC_SC_CODE: 'C10',
      SD_SCHUL_CODE: school[0], AA_FROM_YMD: calendarDate(from), AA_TO_YMD: calendarDate(to) });
    const response = await fetch('https://open.neis.go.kr/hub/SchoolSchedule?' + params,
      { credentials: 'omit', cache: 'no-store', signal: AbortSignal.any([signal, AbortSignal.timeout(15000)]) });
    if (!response.ok) throw new Error('일정 서버 응답 오류');
    const data = await response.json();
    if (data.RESULT?.CODE === 'INFO-200') return { rows: [], complete: true };
    const head = data.SchoolSchedule?.[0]?.head;
    const count = head?.[0]?.list_total_count;
    const rows = data.SchoolSchedule?.[1]?.row;
    if (head?.[1]?.RESULT?.CODE !== 'INFO-000' || !Number.isInteger(count) ||
        !Array.isArray(rows) || rows.some(row => row.SD_SCHUL_CODE !== school[0] ||
          row.ATPT_OFCDC_SC_CODE !== 'C10' || typeof row.EVENT_NM !== 'string' ||
          !/^\d{8}$/.test(row.AA_YMD) || row.AA_YMD < calendarDate(from) || row.AA_YMD > calendarDate(to))) {
      throw new Error('일정 형식 확인 필요');
    }
    // 공개 미리보기 응답의 5행 제한은 날짜 범위를 나누어 보완합니다.
    if (count > rows.length && from.getTime() !== to.getTime()) {
      const days = Math.round((to - from) / 86400000);
      const middle = new Date(from.getTime() + Math.floor(days / 2) * 86400000);
      const left = await queryRange(school, from, middle, signal);
      const right = await queryRange(school, new Date(middle.getTime() + 86400000), to, signal);
      return { rows: [...left.rows, ...right.rows], complete: left.complete && right.complete };
    }
    return { rows, complete: count === rows.length };
  }


  const preferenceKey = 'km.reportSchoolGrade.v1';
  const form = select.closest('form');
  const gradeField = document.getElementById('home-report-grade');
  const card = document.createElement('div'); card.className = 'home-exam-dday';
  card.dataset.homeExamDday = ''; card.hidden = true; box.append(card);
  let controller, version = 0, timer;
  function preference() {
    try {
      const saved = JSON.parse(localStorage.getItem(preferenceKey) || 'null');
      if (saved && typeof saved.school === 'string' && saved.school.length <= 80 && (saved.grade === '' || /^(고|중)[123]$/.test(saved.grade))) return saved;
    } catch {}
    return null;
  }
  function syncGrades() {
    const school = findSchool(select.value);
    const level = school ? (school[0].startsWith('715') ? '고' : '중') : '';
    for (const option of gradeField.options) {
      option.disabled = Boolean(option.value && level && option.value[0] !== level);
      option.hidden = option.disabled;
    }
    if (gradeField.value && level && gradeField.value[0] !== level) gradeField.value = '';
  }
  function remember() {
    try {
      if (!select.value && !gradeField.value) localStorage.removeItem(preferenceKey);
      else localStorage.setItem(preferenceKey,JSON.stringify({school:select.value,grade:gradeField.value}));
    } catch {}
  }
  function state() {
    return {school:findSchool(select.value),grade:/^(고|중)[123]$/.test(gradeField.value) ? gradeField.value : ''};
  }
  function show(school, grade, exam, message, checked = false) {
    card.replaceChildren();
    const label = document.createElement('p');
    label.textContent = school[1] + ' · ' + grade + ' · 가장 가까운 시험';
    const value = document.createElement('strong');
    value.textContent = exam ? examCountdown(exam.AA_YMD, koreaToday().replaceAll('-', '')) : message;
    card.classList.toggle('home-exam-dday--message', !exam);
    card.append(label, value);
    if (exam) {
      const detail = document.createElement('p');
      detail.textContent = exam.AA_YMD.slice(0,4) + '년 ' + Number(exam.AA_YMD.slice(4,6)) + '월 ' + Number(exam.AA_YMD.slice(6)) + '일 · ' + exam.EVENT_NM;
      card.append(detail);
    }
    if (checked) {
      const note = document.createElement('p'); note.className = 'home-exam-dday__note';
      note.textContent = '마지막 확인: ' + new Date().toLocaleString('ko-KR', {timeZone:'Asia/Seoul',hourCycle:'h23'}) + ' (한국 시간) · 5분마다 자동 확인';
      card.append(note);
    }
    const source = document.createElement('p'); source.className = 'home-exam-dday__note';
    source.textContent = '학교 공개 시험 일정 기준 · 수학 과목별 시험일은 학교의 최종 안내를 확인해 주세요.';
    card.append(source); card.hidden = false;
  }
  async function load() {
    const id = ++version; controller?.abort(); controller = new AbortController();
    const signal = controller.signal;
    const {school, grade} = state();
    if (!school || !grade) { card.hidden = true; return; }
    if (grade[0] !== (school[0].startsWith('715') ? '고' : '중')) { card.hidden = true; gradeField.value = ''; return; }
    show(school,grade,null,'다음 시험 일정을 확인하고 있습니다.');
    const today = koreaToday().replaceAll('-', '');
    const [year,month] = koreaToday().slice(0,7).split('-').map(Number);
    const field = {1:'ONE_GRADE_EVENT_YN',2:'TW_GRADE_EVENT_YN',3:'THREE_GRADE_EVENT_YN'}[grade.slice(-1)];
    try {
      for (let offset=0;offset<12;offset++) {
        const result = await queryRange(school,new Date(Date.UTC(year,month-1+offset,1)),new Date(Date.UTC(year,month+offset,0)),signal);
        if (signal.aborted || id !== version) return;
        if (!result.complete) throw new Error('부분 일정');
        const exams = result.rows.filter(row=>isExam(row) && row.AA_YMD >= today && row[field] !== 'N').sort((a,b)=>a.AA_YMD.localeCompare(b.AA_YMD));
        if (exams.length) { show(school,grade,exams[0],'',true); return; }
      }
      if (id === version) show(school,grade,null,'앞으로 12개월에 공개된 예정 시험 일정이 없습니다.',true);
    } catch {
      if (!signal.aborted && id === version) show(school,grade,null,'시험 일정을 확인하지 못했습니다. 잠시 후 자동으로 다시 확인합니다.');
    }
  }
  function restore() {
    const saved = preference();
    const school = saved && findSchool(saved.school);
    const option = school && [...select.options].find(option=>findSchool(option.value)?.[0] === school[0]);
    if (option) { select.value = option.value; gradeField.value = saved.grade; select.dispatchEvent(new Event('change',{bubbles:true})); }
    else { syncGrades(); load(); }
  }
  select.addEventListener('change',()=>{syncGrades();remember();load();});
  gradeField.addEventListener('change',()=>{syncGrades();remember();load();});
  form.addEventListener('submit',remember);
  window.addEventListener('storage',event=>{if(event.key===preferenceKey || event.key===null){if(event.newValue===null){select.value='';gradeField.value='';select.dispatchEvent(new Event('change',{bubbles:true}));}else restore();}});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)restore();});
  window.addEventListener('online',load);
  function start(){clearInterval(timer);timer=setInterval(()=>{if(!document.hidden)load();},300000);}
  window.addEventListener('pagehide',()=>{clearInterval(timer);controller?.abort();});
  window.addEventListener('pageshow',event=>{if(event.persisted){start();restore();}});
  start();restore();
}
