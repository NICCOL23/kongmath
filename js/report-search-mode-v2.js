(() => {
  'use strict';
  const form = document.querySelector('#exam-report-search');
  const results = document.querySelector('#school-calendar-results');
  if (!form || !results) return;
  const schoolInput = document.querySelector('#report-school');
  const gradeInput = document.querySelector('#report-grade');
  const yearInput = document.querySelector('#report-year');
  const semesterInput = document.querySelector('#report-schedule-term');
  const body = document.querySelector('#school-calendar-results-body');
  const summary = document.querySelector('#school-calendar-results-summary');
  const updated = document.querySelector('#school-calendar-results-updated');
  const status = document.querySelector('#school-calendar-results-status');
  const retry = document.querySelector('#school-calendar-retry');
  const modeButtons = [...document.querySelectorAll('[data-report-mode-button]')];
  const modeGroup = form.querySelector('.report-mode-dday');
  const modeSwitch = form.querySelector('.report-mode-switch');
  const ddayField = form.querySelector('#school-calendar');
  function normalizeVisibleReportSearchLabels() {
    const hiddenLabels = [
      '#exam-report-search > .report-school > label',
      '#exam-report-search > div:not(.report-mode-dday) > label',
      '#exam-report-search .report-mode-dday label'
    ].join(',');
    document.querySelectorAll(hiddenLabels).forEach(label => {
      label.style.setProperty('position','absolute','important');
      label.style.setProperty('width','1px','important');
      label.style.setProperty('height','1px','important');
      label.style.setProperty('padding','0','important');
      label.style.setProperty('margin','-1px','important');
      label.style.setProperty('overflow','hidden','important');
      label.style.setProperty('clip','rect(0,0,0,0)','important');
      label.style.setProperty('white-space','nowrap','important');
      label.style.setProperty('border','0','important');
    });
    ['#report-schedule-term','#report-term'].forEach(selector => {
      const option = form.querySelector(selector+' option[value=""]');
      if (option) option.textContent = '학기 선택';
    });
  }
  normalizeVisibleReportSearchLabels();
  function normalizeModeButtonLayout() {
    if (!modeGroup || !modeSwitch) return;
    // 이전 HTML에 D-day가 버튼 그룹 안에 남아 있어도 실행 시 분리합니다.
    if (ddayField && ddayField.parentElement === modeGroup) form.insertBefore(ddayField, modeGroup.nextSibling);
    const mobile = window.matchMedia('(max-width: 700px)').matches;
    modeGroup.style.setProperty('box-sizing','border-box');
    modeGroup.style.setProperty('min-width','0');
    modeGroup.style.setProperty('margin','0');
    modeGroup.style.setProperty('width', mobile ? '100%' : 'auto');
    modeGroup.style.setProperty('flex', mobile ? '1 1 100%' : '0 0 auto', 'important');
    modeSwitch.style.setProperty('box-sizing','border-box');
    modeSwitch.style.setProperty('width', mobile ? '100%' : 'auto');
    modeSwitch.style.setProperty('min-width', mobile ? '0' : '228px');
    modeSwitch.style.setProperty('display', mobile ? 'grid' : 'flex', 'important');
    modeSwitch.style.setProperty('grid-template-columns', mobile ? 'repeat(2,minmax(0,1fr))' : 'none');
    modeSwitch.style.setProperty('gap', mobile ? '8px' : '12px');
    modeButtons.forEach(button => {
      button.style.setProperty('box-sizing','border-box');
      button.style.setProperty('width', mobile ? '100%' : '108px');
      button.style.setProperty('min-width', mobile ? '0' : '108px');
      button.style.setProperty('height','56px');
      button.style.setProperty('min-height','56px');
      button.style.setProperty('margin','0');
    });
    if (ddayField) {
      ddayField.style.setProperty('flex', mobile ? '1 1 100%' : '0 0 72px', 'important');
      ddayField.style.setProperty('width', mobile ? '100%' : '72px');
      ddayField.style.setProperty('min-width', mobile ? '0' : '72px');
    }
  }
  normalizeModeButtonLayout();
  window.addEventListener('resize', normalizeModeButtonLayout);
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
  // 학년도 기준으로 조회합니다. 2학기는 다음 해 3월까지 이어집니다.
  const semesterBounds = (year, semester) => {
    if (semester === '1') return {from: year+'-03-01', to: year+'-08-31'};
    if (semester === '2') return {from: year+'-09-01', to: String(Number(year)+1)+'-03-31'};
    return yearBounds(year);
  };
  const majorCategory = row => {
    const name = String(row.EVENT_NM || '') + ' ' + String(row.EVENT_CNTNT || '');
    if (/중간고사|기말고사|고사|시험|지필/.test(name) && !/학력|모의|수능|듣기/.test(name)) return '시험';
    if (/방학식|방학/.test(name)) return '방학';
    if (/입학|개학|시업|종업|졸업/.test(name)) return '개학·입학·졸업';
    if (/학력평가|전국연합|모의고사|수능|영어듣기/.test(name)) return '학력평가';
    if (/개교기념|재량휴업|체험활동|학부모총회|축제|진로/.test(name)) return '학교 주요 행사';
    return '';
  };
  const compactName = value => String(value || '주요 일정').replace(/\([^)]*\)/g,'').replace(/\s+/g,' ').trim() || '주요 일정';
  const dayGap = (a,b) => Math.round((inputDate(String(b).slice(0,4)+'-'+String(b).slice(4,6)+'-'+String(b).slice(6,8)) - inputDate(String(a).slice(0,4)+'-'+String(a).slice(4,6)+'-'+String(a).slice(6,8))) / 86400000);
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
    return new URLSearchParams({Type:'json',pIndex:String(page || 1),pSize:'1000',ATPT_OFCDC_SC_CODE:'C10',SD_SCHUL_CODE:school[0],AA_FROM_YMD:dateKey(from),AA_TO_YMD:dateKey(to)});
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

  function splitScheduleRange(from, to) {
    const start = inputDate(from);
    const end = inputDate(to);
    const chunks = [];
    let cursor = start;
    while (cursor <= end) {
      const quarterEnd = new Date(Date.UTC(cursor.getUTCFullYear(), cursor.getUTCMonth() + 3, 0));
      const chunkEnd = quarterEnd < end ? quarterEnd : end;
      chunks.push({ from: isoDate(cursor), to: isoDate(chunkEnd) });
      cursor = new Date(chunkEnd.getTime() + 86400000);
    }
    return chunks;
  }
  async function fetchScheduleRows(school, from, to, signal) {
    const chunks = splitScheduleRange(from, to);
    const parts = await Promise.all(chunks.map(chunk => fetchRange(school, chunk.from, chunk.to, signal)));
    const seen = new Set();
    return parts.flat().filter(row => {
      const key = [row.SD_SCHUL_CODE, row.AA_YMD, row.EVENT_NM, row.EVENT_CNTNT, row.LOAD_DTM].join('|');
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }

  function renderRows(rows, school, grade) {
    const groups = [];
    for (const row of rows) {
      const category = majorCategory(row);
      if (!category) continue;
      const name = compactName(row.EVENT_NM || row.EVENT_CNTNT);
      const last = groups[groups.length - 1];
      if (last && last.category === category && last.name === name && dayGap(last.rows[last.rows.length - 1].AA_YMD,row.AA_YMD) <= 1) {
        last.rows.push(row);
      } else {
        groups.push({category,name,rows:[row]});
      }
    }
    body.replaceChildren();
    for (const group of groups) {
      const first = group.rows[0].AA_YMD;
      const last = group.rows[group.rows.length - 1].AA_YMD;
      const tr = document.createElement('tr');
      const date = document.createElement('td'); date.textContent = first === last ? formatDate(first) : formatDate(first)+' ~ '+formatDate(last);
      const name = document.createElement('td'); name.textContent = group.name;
      const content = document.createElement('td'); content.textContent = group.category + ' · '+group.rows.length+'일 일정';
      const target = document.createElement('td'); target.textContent = [...new Set(group.rows.map(row => schoolGrade(row,school,grade)).filter(Boolean))].join(', ') || '전교';
      const loaded = document.createElement('td'); loaded.textContent = group.rows.map(row => row.LOAD_DTM).filter(Boolean).sort().at(-1) || '—';
      tr.append(date,name,content,target,loaded); body.append(tr);
    }
    return groups;
  }
  function readQuery() {
    const year = /^\d{4}$/.test(yearInput.value) ? yearInput.value : String(new Date().getFullYear());
    const semester = semesterInput?.value || '';
    const bounds = semesterBounds(year, semester);
    return {school:findSchool(schoolInput.value.trim()),grade:gradeInput.value,year,semester,from:bounds.from,to:bounds.to};
  }
  async function load() {
    const query = readQuery();
    controller?.abort(); controller = new AbortController();
    body.replaceChildren(); updated.textContent = ''; retry.hidden = true; results.setAttribute('aria-busy','true');
    if (!query.school) { setStatus('학교명을 선택하면 NEIS 전체 일정을 확인할 수 있습니다.'); summary.textContent = ''; results.removeAttribute('aria-busy'); return; }
    if (query.from > query.to) { setStatus('조회 시작일이 종료일보다 늦습니다.'); results.removeAttribute('aria-busy'); return; }
    setStatus('NEIS 일정을 불러오는 중입니다.');
    try {
      let rows = await fetchScheduleRows(query.school,query.from,query.to,controller.signal);
      rows = rows.filter(row => {
        const grade = schoolGrade(row,query.school,query.grade);
        return grade;
      }).sort((a,b) => (a.AA_YMD || '').localeCompare(b.AA_YMD || '') || (a.EVENT_NM || '').localeCompare(b.EVENT_NM || ''));
      const majorRows = renderRows(rows,query.school,query.grade);
      const label = query.school[2] || query.school[1];
      const semesterLabel = query.semester ? ' · '+query.semester+'학기' : '';
      summary.textContent = label + (query.grade ? ' · '+query.grade : '') + ' · ' + query.year + '년' + semesterLabel + ' · 주요 일정 '+majorRows.length+'건';
      const stamps = rows.map(row => row.LOAD_DTM).filter(Boolean).sort();
      updated.textContent = stamps.length ? 'NEIS 수정일: ' + stamps[stamps.length-1] : 'NEIS 수정일: —';
      setStatus(rows.length ? 'NEIS 일정 '+rows.length+'건 중 시험·방학·개학 등 주요 일정만 묶어 표시합니다.' : '조건에 맞는 일정이 없습니다.');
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
      [['school',schoolInput.value.trim()],['grade',gradeInput.value],['year',query.year],['schedule_term',query.semester]].forEach(([key,value]) => value ? url.searchParams.set(key,value) : url.searchParams.delete(key));
      ['term','exam','keyword','schedule_type','schedule_from','schedule_to','schedule_keyword'].forEach(key => url.searchParams.delete(key));
    }
    history.replaceState(null,'',url.pathname+'?'+url.searchParams.toString()+(location.hash || ''));
  }
  function setMode(mode, submit = false) {
    const next = mode === 'exam' ? 'exam' : 'schedule';
    window.kmReportMode = next;
    window.dispatchEvent(new CustomEvent('km:report-mode-change', { detail: { mode: next } }));
    document.documentElement.dataset.reportMode = next;
    modeButtons.forEach(button => { const active = button.dataset.reportModeButton === next; button.setAttribute('aria-pressed',String(active)); });
    const examFields = [...form.querySelectorAll('[data-report-mode="exam"]')];
    for (const field of examFields) { field.hidden = next !== 'exam'; field.setAttribute('aria-hidden',String(next !== 'exam')); field.querySelectorAll('input,select,button').forEach(control => { control.disabled = next !== 'exam'; }); }
    const scheduleFields = [...form.querySelectorAll('[data-report-mode="schedule"]')];
    for (const field of scheduleFields) { field.hidden = next !== 'schedule'; field.setAttribute('aria-hidden',String(next !== 'schedule')); field.querySelectorAll('input,select,button').forEach(control => { control.disabled = next !== 'schedule'; }); }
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
  semesterInput?.addEventListener('change', () => { if (window.kmReportMode === 'schedule') { updateUrl('schedule'); load(); } }, true);
  const initialParams = new URL(location.href).searchParams;
  if (semesterInput && ['1','2'].includes(initialParams.get('schedule_term'))) semesterInput.value = initialParams.get('schedule_term');
  retry.addEventListener('click',load);
  const initialMode = initialParams.get('mode') === 'exam' ? 'exam' : 'schedule';
  setMode(initialMode,false);
})();