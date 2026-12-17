(() => {
  'use strict';
  const panel = document.querySelector('#school-calendar');
  const schoolInput = document.querySelector('#report-school');
  if (!panel || !schoolInput) return;
  const form = document.querySelector('#exam-report-search');
  const controls = panel.querySelector('[data-calendar-controls]');
  const heading = panel.querySelector('[data-calendar-heading]');
  const nearest = document.createElement('div');
  nearest.className = 'school-calendar-nearest';
  nearest.dataset.calendarNearest = '';
  nearest.hidden = true;
  heading.after(nearest);
  function showSelectionHint() {
    nearest.replaceChildren();
    nearest.classList.remove('school-calendar-nearest--empty');
    const title = document.createElement('strong'); title.textContent = 'D-day';
    const hint = document.createElement('p'); hint.textContent = '학교·학년을 선택해 주세요';
    nearest.append(title, hint); nearest.hidden = false;
  }
  function renderNearest(rows, today, message) {
    nearest.replaceChildren();
    const upcoming = rows.filter(row => isExam(row) && row.AA_YMD >= today);
    const exam = upcoming[0];
    const value = document.createElement('strong');
    nearest.classList.toggle('school-calendar-nearest--empty', !exam);
    if (exam) {
      value.textContent = examCountdown(exam.AA_YMD, today).split(' · ')[0];
      const detail = document.createElement('p');
      detail.textContent = exam.AA_YMD.slice(0, 4) + '년 ' + Number(exam.AA_YMD.slice(4, 6)) + '월 ' + Number(exam.AA_YMD.slice(6)) + '일 · ' + exam.EVENT_NM + (exam.AA_YMD === today ? ' · 오늘 시험' : '');
      nearest.append(value, detail);
    } else {
      value.textContent = message || '일정 확인 중…';
      nearest.append(value);
    }
    nearest.hidden = false;
  }
  const status = panel.querySelector('[data-calendar-status]');
  const updated = document.createElement('p');
  updated.className = 'exam-prep__report-meta';
  updated.dataset.calendarUpdated = '';
  updated.hidden = true;
  status.after(updated);
  let updatedKey = '';
  function showUpdatedTime(key, time) {
    updatedKey = key;
    updated.textContent = '마지막 갱신: ' + new Date(time).toLocaleString('ko-KR', {
      timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
    }) + ' (한국 시간) · 5분마다 자동 확인';
    updated.hidden = false;
  }
  const list = panel.querySelector('[data-calendar-list]');
  const monthInput = panel.querySelector('[data-calendar-month]');
  const retry = panel.querySelector('[data-calendar-retry]');
  const note = panel.querySelector('[data-calendar-note]');
  const filters = [...panel.querySelectorAll('[data-calendar-filter]')];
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
  let renderedDay = '';
  let activeSchool = null;
  let activeRows = [];
  let complete = true;
  let loaded = false;
  let loadedKey = '';
  let examOnly = false;
  let controller;
  let requestId = 0;
  let inputTimer;
  const cache = new Map();
  monthInput.value = koreaToday().slice(0, 7);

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

  function visibleRows(sourceRows = activeRows, school = activeSchool, grade = document.querySelector('#report-grade').value, onlyExams = examOnly) {
    const field = { '1': 'ONE_GRADE_EVENT_YN', '2': 'TW_GRADE_EVENT_YN', '3': 'THREE_GRADE_EVENT_YN' }[grade.slice(-1)];
    const schoolLevel = school?.[0].startsWith('715') ? '고' : '중';
    const unique = new Map();
    for (const row of sourceRows) {
      if (onlyExams && !isExam(row)) continue;
      if (grade && grade[0] !== schoolLevel) continue;
      if (field && row[field] === 'N') continue;
      const key = [row.AA_YMD, row.EVENT_NM, row.EVENT_CNTNT,
        row.ONE_GRADE_EVENT_YN, row.TW_GRADE_EVENT_YN, row.THREE_GRADE_EVENT_YN].join('|');
      unique.set(key, row);
    }
    return [...unique.values()].sort((a, b) => a.AA_YMD.localeCompare(b.AA_YMD) || a.EVENT_NM.localeCompare(b.EVENT_NM, 'ko'));
  }


  let nearestController, nearestKey = '', nearestChecked = 0, nearestBusy = false;
  let nearestRows = [], nearestMessage = '';
  const futureCache = new Map();
  async function updateNearest(today) {
    const school = activeSchool;
    const grade = document.querySelector('#report-grade').value;
    if (!grade) { nearestController?.abort(); nearestKey = ''; showSelectionHint(); return; }
    const start = [monthInput.value, koreaToday().slice(0, 7)].sort().at(-1);
    const key = [school[0], grade, start, today].join(':');
    if (key === nearestKey && (nearestBusy || Date.now() - nearestChecked < 300000)) {
      renderNearest(nearestRows, today, nearestMessage); return;
    }
    nearestController?.abort();
    nearestController = new AbortController();
    const signal = nearestController.signal;
    nearestKey = key; nearestBusy = true; nearestRows = []; nearestMessage = '';
    renderNearest([], today);
    try {
      const [year, month] = start.split('-').map(Number);
      let endLabel = start;
      for (let offset = 0; offset < 12; offset++) {
        const from = new Date(Date.UTC(year, month - 1 + offset, 1));
        const to = new Date(Date.UTC(year, month + offset, 0));
        if (from.getUTCFullYear() > 2100) break;
        const ym = from.toISOString().slice(0, 7);
        endLabel = ym;
        const cacheKey = school[0] + ':' + ym;
        const saved = futureCache.get(cacheKey);
        const usingLoaded = ym === monthInput.value && loaded;
        const usingCache = !usingLoaded && saved && Date.now() - saved.time < 300000;
        const result = usingLoaded ? {rows: activeRows, complete} :
          usingCache ? saved.result : await queryRange(school, from, to, signal);
        if (signal.aborted || key !== nearestKey) return;
        if (!result.complete) throw new Error('일부 시험 일정 미제공');
        const checkedAt = usingLoaded ? (cache.get(cacheKey)?.time || Date.now()) : usingCache ? saved.time : Date.now();
        futureCache.set(cacheKey, {result, time: checkedAt});
        const candidates = visibleRows(result.rows, school, grade, true).filter(row => row.AA_YMD >= today);
        if (candidates.length) { nearestRows = candidates; break; }
      }
      if (signal.aborted || key !== nearestKey) return;
      nearestMessage = '예정 시험 없음';
      nearestChecked = Date.now();
      renderNearest(nearestRows, today, nearestMessage);
    } catch {
      if (signal.aborted || key !== nearestKey) return;
      nearestMessage = '일정을 불러오지 못했습니다';
      nearestChecked = Date.now();
      renderNearest([], today, nearestMessage);
    } finally { if (key === nearestKey && !signal.aborted) nearestBusy = false; }
  }

  function render() {
    list.replaceChildren();
    if (!loaded || !activeSchool) { if (!schoolInput.value.trim() || !document.querySelector('#report-grade').value) showSelectionHint(); return; }
    const rows = visibleRows();
    const [year, month] = monthInput.value.split('-');
    status.textContent = `${year}년 ${Number(month)}월 · ${examOnly ? '시험 일정' : '전체 일정'} ${rows.length}건`;
    if (!rows.length) {
      status.textContent = examOnly
        ? '선택한 월·학년에 공개된 내신시험 일정이 없습니다. 전체 일정이나 다른 월을 확인해 주세요.'
        : '선택한 월·학년에 공개된 학사일정이 없습니다. 다른 월을 확인해 주세요.';
    }
    const today = koreaToday().replaceAll('-', '');
    renderedDay = today;
    updateNearest(today);
    for (const row of rows) {
      const item = document.createElement('li');
      item.className = 'school-calendar-event';
      const date = document.createElement('time');
      date.dateTime = `${row.AA_YMD.slice(0, 4)}-${row.AA_YMD.slice(4, 6)}-${row.AA_YMD.slice(6)}`;
      const day = new Date(date.dateTime + 'T12:00:00Z');
      const weekday = new Intl.DateTimeFormat('ko-KR', { weekday: 'short', timeZone: 'Asia/Seoul' }).format(day);
      date.textContent = `${Number(row.AA_YMD.slice(4, 6))}.${Number(row.AA_YMD.slice(6))} (${weekday})`;
      if (row.AA_YMD === today) date.textContent += ' 오늘';
      const content = document.createElement('div');
      const title = document.createElement('strong');
      title.textContent = row.EVENT_NM;
      if (isExam(row)) title.textContent += ' · ' + examCountdown(row.AA_YMD, today);
      content.append(title);
      const grades = ['ONE_GRADE_EVENT_YN', 'TW_GRADE_EVENT_YN', 'THREE_GRADE_EVENT_YN']
        .flatMap((key, index) => row[key] === 'Y' ? [index + 1] : []);
      const description = document.createElement('p');
      description.textContent = (grades.length ? grades.join('·') + '학년' : '학년 구분 미제공') +
        (row.EVENT_CNTNT ? ' · ' + row.EVENT_CNTNT : '');
      content.append(description);
      item.append(date, content);
      if (isExam(row)) item.classList.add('school-calendar-exam');
      list.append(item);
    }
    note.textContent = (complete ? '' : '일부 날짜는 전체 일정이 제공되지 않았습니다. ') +
      '출처: 나이스 공개 학사일정 · 학교 사정에 따라 변경될 수 있습니다. 수학 과목별 시험일·범위는 학교의 최종 안내를 확인해 주세요.';
    note.hidden = false;
  }

  async function load(force = false) {
    const id = ++requestId;
    controller?.abort();
    controller = new AbortController();
    loaded = false;
    nearest.hidden = true;
    nearestController?.abort(); nearestKey = '';
    activeRows = [];
    list.replaceChildren();
    note.hidden = true;
    retry.hidden = true;
    panel.setAttribute('aria-busy', 'false');
    panel.hidden = false;
    activeSchool = findSchool(schoolInput.value.trim()) || null;
    heading.textContent = activeSchool ? activeSchool[1] + ' 시험·학사일정' : '학교 시험·학사일정';
    controls.hidden = !activeSchool;
    const requestedKey = activeSchool ? activeSchool[0] + ':' + monthInput.value : '';
    if (!requestedKey || requestedKey !== updatedKey) { updated.hidden = true; updated.textContent = ''; }
    if (!schoolInput.value.trim() || !document.querySelector('#report-grade').value) showSelectionHint();
    if (!activeSchool) {
      status.textContent = schoolInput.value.trim()
        ? '이 학교의 일정 연결 정보가 아직 없습니다. 학교 목록에서 등록된 학교를 선택해 주세요.'
        : '위에서 학교를 선택하면 시험·방학·개학 등 학사일정을 볼 수 있습니다.';
      return;
    }
    if (!/^\d{4}-\d{2}$/.test(monthInput.value) || monthInput.value < '2000-01' || monthInput.value > '2100-12') {
      status.textContent = '2000년 1월부터 2100년 12월 사이의 조회 월을 선택해 주세요.';
      return;
    }
    const [year, month] = monthInput.value.split('-').map(Number);
    if (month < 1 || month > 12) return;
    const school = activeSchool;
    const key = school[0] + ':' + monthInput.value;
    const saved = cache.get(key);
    panel.setAttribute('aria-busy', 'true');
    status.textContent = '학교 일정을 불러오는 중입니다.';
    try {
      const usingCache = !force && saved && Date.now() - saved.time < 600000;
      const result = usingCache ? saved.result :
        await queryRange(school, new Date(Date.UTC(year, month - 1, 1)), new Date(Date.UTC(year, month, 0)), controller.signal);
      if (id !== requestId) return;
      const checkedAt = usingCache ? saved.time : Date.now();
      cache.set(key, { result, time: checkedAt });
      showUpdatedTime(key, checkedAt);
      activeRows = result.rows;
      complete = result.complete;
      loaded = true;
      loadedKey = key;
      nearestChecked = 0;
      render();
    } catch {
      if (id !== requestId) return;
      status.textContent = '학교 일정을 불러오지 못했습니다. 잠시 후 다시 불러오기를 눌러 주세요. 아래 내신리포트는 계속 이용할 수 있습니다.';
      retry.hidden = false;
    } finally {
      if (id === requestId) panel.setAttribute('aria-busy', 'false');
    }
  }

  async function refresh() {
    // 숨겨진 탭과 진행 중인 조회는 추가 요청하지 않습니다.
    if (document.visibilityState !== 'visible' || panel.getAttribute('aria-busy') === 'true') return;
    const school = findSchool(schoolInput.value.trim());
    const value = monthInput.value;
    if (!school || !/^\d{4}-\d{2}$/.test(value) || value < '2000-01' || value > '2100-12') return;
    const [year, month] = value.split('-').map(Number);
    if (month < 1 || month > 12) return;
    const key = school[0] + ':' + value;
    if (!loaded || loadedKey !== key) { await load(true); return; }
    const id = ++requestId;
    controller?.abort();
    controller = new AbortController();
    panel.setAttribute('aria-busy', 'true');
    try {
      // 자동 갱신은 10분 캐시를 건너뛰어 공개 서버에서 다시 확인합니다.
      const result = await queryRange(school, new Date(Date.UTC(year, month - 1, 1)),
        new Date(Date.UTC(year, month, 0)), controller.signal);
      if (id !== requestId) return;
      const checkedAt = Date.now();
      cache.set(key, { result, time: checkedAt });
      showUpdatedTime(key, checkedAt);
      activeRows = result.rows;
      complete = result.complete;
      nearestChecked = 0;
      const scrollTop = list.scrollTop;
      const scrollLeft = window.scrollX;
      const scrollY = window.scrollY;
      render();
      list.scrollTop = scrollTop;
      window.scrollTo({ left: scrollLeft, top: scrollY, behavior: 'instant' });
      retry.hidden = true;
    } catch {
      if (id !== requestId) return;
      status.textContent = '일정 자동 갱신에 실패해 마지막으로 조회한 일정을 표시하고 있습니다. 잠시 후 다시 갱신합니다.';
      retry.hidden = false;
    } finally {
      if (id === requestId) panel.setAttribute('aria-busy', 'false');
    }
  }

  schoolInput.addEventListener('change', () => { clearTimeout(inputTimer); load(); });
  schoolInput.addEventListener('input', () => { clearTimeout(inputTimer); inputTimer = setTimeout(load, 400); });
  form.addEventListener('submit', () => { clearTimeout(inputTimer); load(); });
  form.addEventListener('reset', () => { clearTimeout(inputTimer); requestAnimationFrame(() => load()); });
  document.querySelector('#report-grade').addEventListener('change', render);
  monthInput.addEventListener('change', () => load());
  retry.addEventListener('click', () => load(true));
  for (const button of filters) button.addEventListener('click', () => {
    examOnly = button.dataset.calendarFilter === 'exams';
    filters.forEach(filter => filter.setAttribute('aria-pressed', String(filter === button)));
    render();
  });
  for (const button of panel.querySelectorAll('[data-calendar-step]')) button.addEventListener('click', () => {
    if (!/^\d{4}-\d{2}$/.test(monthInput.value)) monthInput.value = koreaToday().slice(0, 7);
    const [year, month] = monthInput.value.split('-').map(Number);
    const next = new Date(Date.UTC(year, month - 1 + Number(button.dataset.calendarStep), 1));
    if (next.getUTCFullYear() < 2000 || next.getUTCFullYear() > 2100) return;
    monthInput.value = next.toISOString().slice(0, 7);
    load();
  });
  document.querySelector('[data-calendar-shortcut]')?.addEventListener('click', () => {
    const hasSchool = Boolean(findSchool(schoolInput.value.trim()));
    const target = hasSchool ? panel : form;
    target.scrollIntoView({ block: 'start', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
    (hasSchool ? heading : schoolInput).focus({ preventScroll: true });
  });
  let refreshTimer;
  function startRefreshTimer() {
    clearInterval(refreshTimer);
    refreshTimer = setInterval(() => {
      if (document.visibilityState === 'visible' && loaded && renderedDay !== koreaToday().replaceAll('-', '')) {
        const top = list.scrollTop;
        render();
        list.scrollTop = top;
      }
      refresh();
    }, 5 * 60 * 1000);
  }
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') refresh();
  });
  window.addEventListener('online', refresh);
  window.addEventListener('pagehide', () => { clearInterval(refreshTimer); nearestController?.abort(); nearestKey = ''; });
  window.addEventListener('pageshow', event => {
    if (event.persisted) { startRefreshTimer(); refresh(); }
  });
  startRefreshTimer();
  load();
})();
