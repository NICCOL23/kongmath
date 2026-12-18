(() => {
  'use strict';
  const form = document.querySelector('#exam-report-search');
  const results = document.querySelector('#school-calendar-results');
  if (!form || !results) return;
  const schoolInput = document.querySelector('#report-school');
  const gradeInput = document.querySelector('#report-grade');
  const yearInput = document.querySelector('#report-year');
  const body = document.querySelector('#school-calendar-results-body');
  const summary = document.querySelector('#school-calendar-results-summary');
  const updated = document.querySelector('#school-calendar-results-updated');
  const status = document.querySelector('#school-calendar-results-status');
  const retry = document.querySelector('#school-calendar-retry');
  const modeButtons = [...document.querySelectorAll('[data-report-mode-button]')];
  const schools = [
    ['7181070','가야여자중학교','가야여중'],['7181084','부산개성중학교','개성중','부산개성중'],
    ['7181101','덕명여자중학교','덕명여중','부산덕명여중'],['7181105','부산동중학교','동중','부산동중'],
    ['7150084','개금고등학교','부산개금고','개금고'],['7150131','데레사여자고등학교','부산데레사여고','데레사여고'],
    ['7150138','부산동고등학교','부산동고','동고'],['7150098','문현여자고등학교','부산문현여고','문현여고'],
    ['7150149','성모여자고등학교','부산성모여고','성모여고'],['7150142','부산진여자고등학교','부산진여고','진여고'],
    ['7181108','항도중학교','부산항도중','항도중'],['7150152','양정고등학교','양정고','부산양정고'],
    ['7181089','부산진여자중학교','진여중','부산진여중']
  ];
  const normalize = value => String(value || '').replace(/\s+/g,'').normalize('NFC');
  const findSchool = value => schools.find(([,name,...aliases]) => [name,...aliases].some(alias => normalize(alias) === normalize(value)));
  const formatDate = value => /^\d{8}$/.test(value) ? value.slice(0,4)+'.'+value.slice(4,6)+'.'+value.slice(6,8) : value || '—';
  const dateKey = value => String(value || '').replaceAll('-','');
  const inputDate = value => new Date(Date.UTC(Number(value.slice(0,4)),Number(value.slice(5,7))-1,Number(value.slice(8,10))));
  const isoDate = date => date.toISOString().slice(0,10);
  const yearBounds = year => ({from: year+'-01-01', to: year+'-12-31'});
  const schoolGrade = (row, school, selected) => {
    const flags = {1:'ONE_GRADE_EVENT_YN',2:'TW_GRADE_EVENT_YN',3:'THREE_GRADE_EVENT_YN'};
    if (!selected) return '전교';
    const field = flags[selected.slice(-1)];
    return row[field] === 'N' ? '' : selected;
  };
  const eventMatch = (row,type) => {
    const name = (row.EVENT_NM || '') + ' ' + (row.EVENT_CNTNT || '');
    if (!type) return true;
    if (type === 'exam') return /고사|시험|지필/.test(name);
    if (type === 'vacation') return /방학/.test(name);
    if (type === 'school') return /개학|입학|졸업|종업/.test(name);
    if (type === 'holiday') return /휴업|재량|휴일|공휴일/.test(name);
    return true;
  };
  let controller;
  function setStatus(text) { status.textContent = text; }
  function queryParams(school, from, to, page) {
    return new URLSearchParams({Type:'json',pIndex:String(page || 1),pSize:'100',ATPT_OFCDC_SC_CODE:'C10',SD_SCHUL_CODE:school[0],AA_FROM_YMD:dateKey(from),AA_TO_YMD:dateKey(to)});
  }
  async function fetchRange(school, from, to, signal) {
    const response = await fetch('https://open.neis.go.kr/hub/SchoolSchedule?' + queryParams(school,from,to,1), {credentials:'omit',cache:'no-store',signal:AbortSignal.any([signal,AbortSignal.timeout(15000)])});
    if (!response.ok) throw new Error('NEIS 응답 오류');
    const data = await response.json();
    if (data.RESULT?.CODE === 'INFO-200') return [];
    const head = data.SchoolSchedule?.[0]?.head;
    const count = Number(head?.[0]?.list_total_count);
    const rows = data.SchoolSchedule?.[1]?.row;
    if (!Number.isInteger(count) || !Array.isArray(rows)) throw new Error('NEIS 일정 형식 오류');
    if (!count) return [];
    const valid = rows.filter(row => row.SD_SCHUL_CODE === school[0] && /^\d{8}$/.test(row.AA_YMD));
    if (count > valid.length && from !== to) {
      const start = inputDate(from); const end = inputDate(to);
      const middle = new Date(start.getTime() + Math.floor((end - start) / 2 / 86400000) * 86400000);
      const leftTo = isoDate(middle);
      const rightFrom = isoDate(new Date(middle.getTime() + 86400000));
      const left = await fetchRange(school,from,leftTo,signal);
      const right = await fetchRange(school,rightFrom,to,signal);
      return [...left,...right];
    }
    return valid;
  }
  function renderRows(rows, school, grade) {
    body.replaceChildren();
    for (const row of rows) {
      const tr = document.createElement('tr');
      const date = document.createElement('td'); date.textContent = formatDate(row.AA_YMD);
      const name = document.createElement('td'); name.textContent = row.EVENT_NM || '일정';
      const content = document.createElement('td'); content.textContent = row.EVENT_CNTNT || '—';
      const target = document.createElement('td'); target.textContent = schoolGrade(row,school,grade) || '해당 없음';
      const loaded = document.createElement('td'); loaded.textContent = row.LOAD_DTM || '—';
      tr.append(date,name,content,target,loaded); body.append(tr);
    }
  }
  function readQuery() {
    const year = /^\d{4}$/.test(yearInput.value) ? yearInput.value : String(new Date().getFullYear());
    return {school:findSchool(schoolInput.value.trim()),grade:gradeInput.value,year,from:year+'-01-01',to:year+'-12-31'};
  }
  async function load() {
    const query = readQuery();
    controller?.abort(); controller = new AbortController();
    body.replaceChildren(); updated.textContent = ''; retry.hidden = true; results.setAttribute('aria-busy','true');
    if (!query.school) { setStatus('학교명을 선택하면 NEIS 전체 일정을 확인할 수 있습니다.'); summary.textContent = ''; results.removeAttribute('aria-busy'); return; }
    if (query.from > query.to) { setStatus('조회 시작일이 종료일보다 늦습니다.'); results.removeAttribute('aria-busy'); return; }
    setStatus('NEIS 일정을 불러오는 중입니다.');
    try {
      let rows = await fetchRange(query.school,query.from,query.to,controller.signal);
      rows = rows.filter(row => {
        const grade = schoolGrade(row,query.school,query.grade);
        return grade && eventMatch(row,query.type) && (!query.keyword || ((row.EVENT_NM || '')+' '+(row.EVENT_CNTNT || '')).toLocaleLowerCase().includes(query.keyword.toLocaleLowerCase()));
      }).sort((a,b) => (a.AA_YMD || '').localeCompare(b.AA_YMD || '') || (a.EVENT_NM || '').localeCompare(b.EVENT_NM || ''));
      renderRows(rows,query.school,query.grade);
      const label = query.school[2] || query.school[1];
      summary.textContent = label + (query.grade ? ' · '+query.grade : '') + ' · ' + query.year + '년 · 전체 일정 '+rows.length+'건';
      const stamps = rows.map(row => row.LOAD_DTM).filter(Boolean).sort();
      updated.textContent = stamps.length ? 'NEIS 수정일: ' + stamps[stamps.length-1] : 'NEIS 수정일: —';
      setStatus(rows.length ? 'NEIS가 제공한 일정을 모두 표시합니다.' : '조건에 맞는 일정이 없습니다.');
    } catch (error) {
      if (error.name === 'AbortError') return;
      setStatus('일정을 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.');
      retry.hidden = false;
    } finally {
      results.removeAttribute('aria-busy');
    }
  }
  function updateUrl(mode) {
    const url = new URL(location.href);
    url.searchParams.set('mode',mode);
    if (mode === 'schedule') {
      const query = readQuery();
      [['school',schoolInput.value.trim()],['grade',gradeInput.value],['year',query.year]].forEach(([key,value]) => value ? url.searchParams.set(key,value) : url.searchParams.delete(key));
      ['term','exam','keyword','schedule_type','schedule_from','schedule_to','schedule_keyword'].forEach(key => url.searchParams.delete(key));
    }
    history.replaceState(null,'',url.pathname+'?'+url.searchParams.toString()+(location.hash || ''));
  }
  function setMode(mode, submit = false) {
    const next = mode === 'exam' ? 'exam' : 'schedule';
    window.kmReportMode = next;
    document.documentElement.dataset.reportMode = next;
    modeButtons.forEach(button => { const active = button.dataset.reportModeButton === next; button.setAttribute('aria-pressed',String(active)); });
    const examFields = [...form.querySelectorAll('[data-report-mode="exam"]')];
    for (const field of examFields) { field.hidden = next !== 'exam'; field.setAttribute('aria-hidden',String(next !== 'exam')); field.querySelectorAll('input,select,button').forEach(control => { control.disabled = next !== 'exam'; }); }
    const examExtraFields = [form.querySelector('.report-keyword')].filter(Boolean);
    examExtraFields.forEach(field => { field.hidden = true; field.setAttribute('aria-hidden','true'); field.querySelectorAll('input,select,button').forEach(control => { control.disabled = true; }); });
    const keywordChoiceField = form.querySelector('.report-keyword-choice-field');
    if (keywordChoiceField) {
      keywordChoiceField.hidden = true;
      keywordChoiceField.setAttribute('aria-hidden','true');
      keywordChoiceField.querySelectorAll('input,select,button').forEach(control => { control.disabled = true; });
    }
    const quickFields = form.querySelector('.report-quick-fields');
    if (quickFields) {
      quickFields.hidden = next !== 'exam';
      quickFields.setAttribute('aria-hidden',String(next !== 'exam'));
    }
    const ddayField = form.querySelector('#school-calendar');
    if (ddayField) {
      ddayField.hidden = next !== 'exam';
      ddayField.setAttribute('aria-hidden',String(next !== 'exam'));
    }
    const examOutput = [document.querySelector('#exam-report-results'),document.querySelector('#exam-report-paging'),document.querySelector('#exam-report-status'),document.querySelector('#exam-report-retry'),document.querySelector('#exam-prep-checklist'),document.querySelector('#report-practice-entry')].filter(Boolean);
    examOutput.forEach(element => { element.hidden = next !== 'exam'; element.setAttribute('aria-hidden',String(next !== 'exam')); });
    results.hidden = next !== 'schedule'; results.setAttribute('aria-hidden',String(next !== 'schedule'));
    const formActions = [...form.querySelectorAll('button[type="submit"],button[type="reset"]')];
    formActions.forEach(control => { control.hidden = true; control.setAttribute('aria-hidden','true'); control.disabled = true; });
    if (next === 'schedule') { updateUrl('schedule'); load(); }
    else { updateUrl('exam'); if (submit) setTimeout(() => form.requestSubmit(),0); }
  }
  modeButtons.forEach(button => button.addEventListener('click',() => setMode(button.dataset.reportModeButton,true)));
  form.addEventListener('submit',event => { if (window.kmReportMode !== 'schedule') return; event.preventDefault(); event.stopImmediatePropagation(); updateUrl('schedule'); load(); },true);
  schoolInput.addEventListener('change',event => { if (window.kmReportMode === 'schedule') { event.stopImmediatePropagation(); load(); } },true);
  for (const control of [gradeInput, yearInput]) control.addEventListener('change', () => { if (window.kmReportMode === 'schedule') load(); else form.requestSubmit(); }, true);
  for (const control of [document.querySelector('#report-term'), document.querySelector('#report-exam')].filter(Boolean)) {
    control.addEventListener('change', () => { if (window.kmReportMode === 'exam') form.requestSubmit(); }, true);
  }
  retry.addEventListener('click',load);
  const initialMode = new URL(location.href).searchParams.get('mode') === 'exam' ? 'exam' : 'schedule';
  setMode(initialMode,false);
})();