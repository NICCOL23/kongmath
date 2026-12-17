(() => {
  const form = document.querySelector('#exam-report-search');
  const list = document.querySelector('#exam-report-results');
  const status = document.querySelector('#exam-report-status');
  const paging = document.querySelector('#exam-report-paging');
  const retry = document.querySelector('#exam-report-retry');
  const schoolSelect = document.querySelector('#report-school');
  const schoolOptions = document.querySelector('#report-school-options');
  const schoolToggle = document.querySelector('#report-school-toggle');
  let schools = [];
  const schoolGroups = [
    { label: '덕명여중', reportNames: ['덕명여중', '부산덕명여중'], aliases: ['덕명여중', '부산덕명여중', '덕명여자중학교'] },
    { label: '항도중', reportNames: ['항도중', '부산항도중'], aliases: ['항도중', '부산항도중', '항도중학교'] },
  ];
  const schoolKey = value => value.trim().replace(/\s+/g, '').normalize('NFC');
  const schoolGroup = value => schoolGroups.find(group => group.aliases.some(name => schoolKey(name) === schoolKey(value)));
  const canonicalSchool = value => schoolGroup(value)?.label || value.trim();
  let activeSchool = -1;
  let filterSchools = false;
  const schoolWrapper = schoolSelect.closest('.school-combobox');
  const schoolPanel = document.createElement('div');
  schoolPanel.id = 'report-school-panel';
  schoolPanel.className = 'report-school-panel';
  schoolPanel.hidden = true;
  schoolPanel.setAttribute('role', 'dialog');
  schoolPanel.setAttribute('aria-labelledby', 'report-school-panel-title');
  const topLayer = typeof schoolPanel.showPopover === 'function';
  if (topLayer) { schoolPanel.setAttribute('popover', 'manual'); schoolPanel.classList.add('report-school-panel--top-layer'); }
  const schoolHeader = document.createElement('div');
  schoolHeader.className = 'report-school-panel__header';
  const schoolTitle = document.createElement('h4');
  schoolTitle.id = 'report-school-panel-title';
  schoolTitle.textContent = '학교 선택';
  const schoolCount = document.createElement('span');
  schoolCount.className = 'report-school-panel__count';
  const schoolClose = document.createElement('button');
  schoolClose.type = 'button';
  schoolClose.className = 'report-school-panel__close';
  schoolClose.setAttribute('aria-label', '학교 선택 닫기');
  schoolClose.textContent = '×';
  schoolHeader.append(schoolTitle, schoolCount, schoolClose);
  schoolOptions.before(schoolPanel);
  schoolPanel.append(schoolHeader, schoolOptions);
  for (const control of [schoolSelect, schoolToggle]) {
    control.setAttribute('aria-haspopup', 'dialog');
    control.setAttribute('aria-controls', schoolPanel.id);
  }
  function positionSchools() {
    const rect = schoolWrapper.getBoundingClientRect();
    schoolPanel.style.maxHeight = Math.max(120, Math.min(420, innerHeight - rect.bottom - 16)) + 'px';
    if (topLayer) {
      schoolPanel.style.width = Math.min(560, innerWidth - 32) + 'px';
      const width = schoolPanel.getBoundingClientRect().width;
      schoolPanel.style.left = Math.max(16, Math.min(rect.left, innerWidth - width - 16)) + 'px';
      schoolPanel.style.top = rect.bottom + 8 + 'px';
    }
  }
  function chooseSchool(value) {
    const direct = value === '__direct';
    schoolSelect.value = direct ? '' : canonicalSchool(value);
    schoolSelect.dispatchEvent(new Event('change', { bubbles: true }));
    schoolSelect.placeholder = direct ? '학교명 직접 입력' : '전체 학교';
    closeSchools();
    schoolSelect.focus({ preventScroll: true });
  }
  function closeSchools() {
    if (topLayer && schoolPanel.matches(':popover-open')) schoolPanel.hidePopover();
    schoolPanel.hidden = true;
    schoolOptions.hidden = true;
    schoolSelect.setAttribute('aria-expanded', 'false');
    schoolToggle.setAttribute('aria-expanded', 'false');
    schoolToggle.setAttribute('aria-label', '학교 목록 열기');
    schoolSelect.removeAttribute('aria-activedescendant');
    activeSchool = -1;
  }
  function showSchools(filter = false) {
    const wasClosed = schoolPanel.hidden;
    filterSchools = filter;
    const query = filter ? schoolSelect.value.trim().toLocaleLowerCase() : '';
    const matches = schools.filter(name => name.toLocaleLowerCase().includes(query) ||
      schoolGroup(name)?.aliases.some(alias => alias.toLocaleLowerCase().includes(query)));
    schoolCount.textContent = matches.length + '개 학교';
    schoolOptions.replaceChildren();
    const values = query ? matches.slice(0, 50) : ['', ...matches.slice(0, 50)];
    const selectedSchool = canonicalSchool(schoolSelect.value);
    for (const [index, name] of values.entries()) {
      const option = document.createElement('li');
      option.id = 'school-option-' + index;
      option.setAttribute('role', 'option');
      option.setAttribute('aria-selected', String(name === selectedSchool));
      option.dataset.value = name;
      option.textContent = name || '전체 학교';
      option.addEventListener('mousedown', event => event.preventDefault());
      option.addEventListener('click', () => chooseSchool(name));
      schoolOptions.append(option);
    }
    if (!matches.length || matches.length > 50) {
      const hint = document.createElement('li');
      hint.setAttribute('role', 'presentation');
      hint.className = 'school-options-hint';
      hint.textContent = matches.length > 50 ? '앞 50개 표시 · 학교명을 더 입력하세요.' : '일치하는 학교 없음 · 직접 입력해 검색하세요.';
      schoolOptions.append(hint);
    }
    const directOption = document.createElement('li');
    directOption.id = 'school-option-direct';
    directOption.setAttribute('role', 'option');
    directOption.setAttribute('aria-selected', 'false');
    directOption.dataset.value = '__direct';
    directOption.textContent = '직접 입력';
    directOption.addEventListener('mousedown', event => event.preventDefault());
    directOption.addEventListener('click', () => chooseSchool('__direct'));
    schoolOptions.append(directOption);
    activeSchool = -1;
    schoolSelect.removeAttribute('aria-activedescendant');
    if (wasClosed && innerHeight - schoolWrapper.getBoundingClientRect().bottom < 240) {
      schoolSelect.scrollIntoView({ block: 'center', behavior: 'instant' });
    }
    schoolPanel.hidden = false;
    schoolOptions.hidden = false;
    schoolSelect.setAttribute('aria-expanded', 'true');
    schoolToggle.setAttribute('aria-expanded', 'true');
    schoolToggle.setAttribute('aria-label', '학교 목록 닫기');
    if (topLayer && !schoolPanel.matches(':popover-open')) schoolPanel.showPopover();
    positionSchools();
  }
  schoolToggle.addEventListener('click', () => {
    if (schoolOptions.hidden) { schoolSelect.focus({ preventScroll: true }); showSchools(); }
    else closeSchools();
  });
  schoolClose.addEventListener('click', () => { closeSchools(); schoolSelect.focus({ preventScroll: true }); });
  schoolSelect.addEventListener('click', () => showSchools(false));
  schoolSelect.addEventListener('input', () => showSchools(true));
  schoolWrapper.addEventListener('keydown', event => {
    if (event.key === 'Escape') { closeSchools(); schoolSelect.focus({ preventScroll: true }); }
  });
  schoolSelect.addEventListener('keydown', event => {
    if (event.isComposing) return;
    if (event.key === 'Tab') { closeSchools(); return; }
    if (event.key === 'Enter' && !schoolOptions.hidden && activeSchool >= 0) {
      event.preventDefault();
      chooseSchool(schoolOptions.querySelectorAll('[role="option"]')[activeSchool].dataset.value);
      return;
    }
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    event.preventDefault();
    if (schoolOptions.hidden) showSchools();
    const options = [...schoolOptions.querySelectorAll('[role="option"]')];
    if (!options.length) return;
    activeSchool = activeSchool < 0 ? (event.key === 'ArrowDown' ? 0 : options.length - 1)
      : (activeSchool + (event.key === 'ArrowDown' ? 1 : -1) + options.length) % options.length;
    options.forEach((option, index) => option.classList.toggle('school-option-active', index === activeSchool));
    schoolSelect.setAttribute('aria-activedescendant', options[activeSchool].id);
    options[activeSchool].scrollIntoView({ block: 'nearest' });
  });
  document.addEventListener('pointerdown', event => { if (!schoolWrapper.contains(event.target)) closeSchools(); });
  document.addEventListener('focusin', event => { if (!schoolWrapper.contains(event.target)) closeSchools(); });
  window.addEventListener('resize', () => { if (!schoolPanel.hidden) positionSchools(); });
  window.addEventListener('scroll', () => {
    if (!schoolPanel.hidden) {
      const rect = schoolWrapper.getBoundingClientRect();
      if (rect.bottom < 80 || rect.top > innerHeight) closeSchools();
      else positionSchools();
    }
  }, { passive: true });

  const keywordChoice = document.querySelector('#report-keyword-choice');
  const keywordInput = document.querySelector('#report-keyword');
  const endpoint = 'https://kongmath.mycafe24.com/wp-admin/admin-post.php';
  let requestNumber = 0;
  let currentPage = 1;
  let reportController;

  function searchParams() {
    const params = new URLSearchParams(new FormData(form));
    params.set('school', schoolSelect.value.trim());
    return params;
  }

  keywordChoice.addEventListener('change', () => {
    keywordInput.value = keywordChoice.value === '__direct' ? '' : keywordChoice.value;
    if (keywordChoice.value === '__direct') keywordInput.focus();
  });
  keywordInput.addEventListener('input', () => {
    const predefined = [...keywordChoice.options].some(option => option.value === keywordInput.value);
    keywordChoice.value = predefined ? keywordInput.value : '__direct';
  });

  function openLinkedReport() {
    const details = document.getElementById(location.hash.slice(1));
    if (!details?.matches('details.exam-report')) return false;
    details.open = true;
    details.scrollIntoView({ block: 'start' });
    return true;
  }

  function renderReport(report) {
    const item = document.createElement('li');
    const details = document.createElement('details');
    details.className = 'exam-report';
    details.id = report.id;
    const summary = document.createElement('summary');
    const title = document.createElement('span');
    title.textContent = report.title;
    const time = document.createElement('time');
    time.dateTime = report.datetime;
    time.textContent = report.date;
    summary.append(title, time);
    const body = document.createElement('div');
    body.className = 'exam-report-body';
    // 서버는 공개 발행 글만 조회하고 WordPress의 wp_kses_post로 본문을 정제합니다.
    body.innerHTML = report.body;
    if (report.blog && /^https?:\/\//.test(report.blog) &&
        ![...body.querySelectorAll('a')].some(link => link.href === report.blog)) {
      const paragraph = document.createElement('p');
      const link = document.createElement('a');
      link.href = report.blog;
      link.textContent = '네이버 블로그에서도 보기 ↗';
      link.target = '_blank';
      link.rel = 'noopener';
      paragraph.append(link);
      body.append(paragraph);
    }
    const actions = document.createElement('div');
    actions.className = 'exam-report-actions';
    const close = document.createElement('button');
    close.type = 'button';
    close.className = 'exam-report-close';
    close.textContent = '글 접고 목록으로 ↑';
    close.setAttribute('aria-controls', report.id);
    close.addEventListener('click', () => {
      details.open = false;
      summary.focus({ preventScroll: true });
      const headerBottom = Math.max(0, document.querySelector('header')?.getBoundingClientRect().bottom || 0);
      const top = summary.getBoundingClientRect().top + window.scrollY - headerBottom - 16;
      window.scrollTo({ top: Math.max(0, top), behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
    });
    actions.append(close);
    body.append(actions);
    details.append(summary, body);
    item.append(details);
    return item;
  }

  function renderPaging(page, pages) {
    paging.replaceChildren();
    if (pages < 2) return;
    window.kmRenderBoardPagination(paging,{page,pages,onPage:async n=>{await loadReports(n);paging.querySelector('[aria-current="page"]')?.focus({preventScroll:true});form.scrollIntoView({block:'start'});}});
  }

  async function readReportData(params, signal) {
    const response = await fetch(endpoint + '?' + params, {
      credentials: 'omit', cache: 'no-store', signal: AbortSignal.any([signal, AbortSignal.timeout(15000)]),
    });
    if (!response.ok) throw new Error('분석 목록 요청 실패');
    const data = await response.json();
    if (!Array.isArray(data.reports) || !Number.isInteger(data.total) ||
        !Number.isInteger(data.pages) || data.pages < 0 || !Number.isInteger(data.page)) {
      throw new Error('분석 목록 형식 오류');
    }
    return data;
  }

  async function readSchoolReports(params, signal) {
    const group = schoolGroup(params.get('school') || '');
    if (!group) return readReportData(params, signal);
    // 저장된 분류·글은 그대로 두고 공개 검색 결과만 합칩니다.
    const names = [...group.reportNames];
    const combined = new Map();
    let first;
    for (let index = 0; index < names.length; index++) {
      const query = new URLSearchParams(params);
      query.set('school', names[index]);
      query.set('report_page', '1');
      const data = await readReportData(query, signal);
      first ||= data;
      for (const name of data.schools || []) {
        if (typeof name === 'string' && schoolGroup(name) === group && !names.includes(name)) names.push(name);
      }
      function collect(reports) {
        for (const report of reports) {
          if (typeof report.school !== 'string' || canonicalSchool(report.school) !== group.label) continue;
          if (typeof report.id !== 'string' || typeof report.datetime !== 'string') throw new Error('분석 글 식별 오류');
          combined.set(report.id, report);
        }
      }
      collect(data.reports);
      for (let page = 2; page <= data.pages; page++) {
        query.set('report_page', String(page));
        collect((await readReportData(query, signal)).reports);
      }
    }
    const reports = [...combined.values()].sort((a, b) => b.datetime.localeCompare(a.datetime) ||
      b.id.localeCompare(a.id, 'en', { numeric: true }));
    const pages = Math.ceil(reports.length / 10);
    const page = Math.min(Math.max(1, Number(params.get('report_page')) || 1), Math.max(1, pages));
    return { ...first, reports: reports.slice((page - 1) * 10, page * 10), total: reports.length, pages, page };
  }

  async function loadReports(page = 1, findAnchor = false) {
    const thisRequest = ++requestNumber;
    reportController?.abort();
    reportController = new AbortController();
    currentPage = page;
    const params = searchParams();
    params.set('action', 'km_exam_reports_data');
    params.set('report_page', page);
    if (findAnchor && /^#report-(?:wp-)?\d+$/.test(location.hash)) {
      params.set('anchor', location.hash.slice(1));
    }
    status.textContent = '분석 글을 불러오는 중입니다.';
    list.replaceChildren();
    paging.replaceChildren();
    retry.hidden = true;
    list.setAttribute('aria-busy', 'true');
    try {
      const data = await readSchoolReports(params, reportController.signal);
      if (thisRequest !== requestNumber) return;
      currentPage = data.page;
      if (data.intro && typeof data.intro === 'object') {
        const intro = data.intro;
        const title = document.querySelector('#exam-reports-title');
        const area = title.closest('.treatment-title');
        const description = area.querySelector('p');
        const linkRow = area.querySelectorAll('p')[1];
        const link = linkRow?.querySelector('a');
        title.replaceChildren(document.createTextNode(intro.heading || ''));
        if (intro.accent) {
          const accent = document.createElement('span');
          accent.textContent = intro.accent;
          title.append(document.createTextNode(intro.heading ? ' ' : ''), accent);
        }
        title.hidden = !intro.heading && !intro.accent;
        const section = title.closest('section');
        if (title.hidden) { section.removeAttribute('aria-labelledby'); section.setAttribute('aria-label', '학교별 시험 분석'); }
        else { section.setAttribute('aria-labelledby', title.id); section.removeAttribute('aria-label'); }
        description.textContent = intro.description || '';
        description.hidden = !intro.description;
        if (linkRow && link) {
          link.textContent = intro.link_text || '';
          const validLink = typeof intro.link_url === 'string' && /^https?:\/\//i.test(intro.link_url);
          linkRow.hidden = !intro.link_text || !validLink;
          link.href = validLink ? intro.link_url : '#';
        }
      }
      if (Array.isArray(data.schools)) {
        schools = [...new Set(data.schools.filter(name => typeof name === 'string').map(canonicalSchool))];
        if (!schoolOptions.hidden) showSchools(filterSchools);
      }
      list.replaceChildren(...data.reports.map(renderReport));
      status.textContent = data.total ? '전체 ' + data.total + '건' : '조건에 맞는 분석 글이 없습니다.';
      renderPaging(data.page, data.pages);
      openLinkedReport();
    } catch {
      if (thisRequest !== requestNumber) return;
      status.textContent = '분석 글을 불러오지 못했습니다. 다시 불러오기를 눌러 주세요.';
      retry.hidden = false;
    } finally {
      if (thisRequest === requestNumber) list.setAttribute('aria-busy', 'false');
    }
  }

  const initialParams = new URLSearchParams(location.search);
  const preferenceKey = 'km.reportSchoolGrade.v1';
  const gradeSelect = document.querySelector('#report-grade');
  const validGrade = value => typeof value === 'string' && [...gradeSelect.options].some(option => option.value === value);
  function rememberSelection() {
    try {
      const school = canonicalSchool(schoolSelect.value);
      const grade = validGrade(gradeSelect.value) ? gradeSelect.value : '';
      if (school.length > 80) return;
      if (!school && !grade) localStorage.removeItem(preferenceKey);
      else localStorage.setItem(preferenceKey, JSON.stringify({ school, grade }));
    } catch { /* 저장소가 차단되어도 기존 검색은 계속 동작합니다. */ }
  }
  // 공유한 검색 조건과 직접 본문 링크가 저장된 선택보다 우선합니다.
  const hasLinkedSelection = initialParams.has('school') || initialParams.has('grade') || /^#report-(?:wp-)?\d+$/.test(location.hash);
  if (!hasLinkedSelection) {
    try {
      const saved = JSON.parse(localStorage.getItem(preferenceKey) || 'null');
      if (saved && typeof saved.school === 'string' && saved.school.length <= 80 && validGrade(saved.grade)) {
        schoolSelect.value = canonicalSchool(saved.school);
        gradeSelect.value = saved.grade;
      }
    } catch { /* 손상된 저장 값은 사용하지 않습니다. */ }
  }

  for (const element of form.elements) {
    if (element.name && initialParams.has(element.name)) element.value = initialParams.get(element.name);
  }
  schoolSelect.value = canonicalSchool(schoolSelect.value);
  keywordChoice.value = [...keywordChoice.options].some(option => option.value === keywordInput.value)
    ? keywordInput.value : '__direct';

  function applySearch() {
    schoolSelect.value = canonicalSchool(schoolSelect.value);
    rememberSelection();
    closeSchools();
    const params = searchParams();
    for (const [key, value] of [...params]) if (!value) params.delete(key);
    history.replaceState(null, '', location.pathname + (params.size ? '?' + params : ''));
    loadReports();
  }
  schoolSelect.addEventListener('change', applySearch);
  gradeSelect.addEventListener('change', rememberSelection);
  form.addEventListener('submit', event => {
    event.preventDefault();
    applySearch();
  });
  form.addEventListener('reset', () => {
    try { localStorage.removeItem(preferenceKey); } catch {}
    closeSchools();
    history.replaceState(null, '', location.pathname);
    requestAnimationFrame(() => {
      schoolSelect.value = '';
      schoolSelect.placeholder = '전체 학교';

      loadReports();
    });
  });
  retry.addEventListener('click', () => loadReports(currentPage, Boolean(location.hash)));
  window.addEventListener('hashchange', () => {
    if (!openLinkedReport()) loadReports(1, true);
  });
  window.addEventListener('pageshow', event => {
    if (event.persisted) loadReports(currentPage, Boolean(location.hash));
  });
  loadReports(1, Boolean(location.hash));
})();
