export function initSchoolPicker(schools) {
  const schoolSelect=document.querySelector('#report-school'),schoolOptions=document.querySelector('#report-school-options'),schoolToggle=document.querySelector('#report-school-toggle');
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


}
