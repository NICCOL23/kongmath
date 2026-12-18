(() => {
  const select = document.getElementById('home-report-school');
  if (!select) return;
  function createSchoolPicker() {
    const wrapper = document.createElement('div');
    wrapper.className = 'home-school-picker';
    const trigger = document.createElement('button');
    trigger.type = 'button';
    trigger.className = 'home-school-picker__trigger';
    trigger.setAttribute('aria-haspopup', 'dialog');
    trigger.setAttribute('aria-controls', 'home-school-picker-panel');
    trigger.setAttribute('aria-expanded', 'false');
    const value = document.createElement('span');
    const chevron = document.createElement('span');
    chevron.textContent = '▼';
    chevron.setAttribute('aria-hidden', 'true');
    trigger.append(value, chevron);
    const panel = document.createElement('div');
    panel.id = 'home-school-picker-panel';
    panel.className = 'home-school-picker__panel';
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-labelledby', 'home-school-picker-title');
    panel.hidden = true;
    const topLayer = typeof panel.showPopover === 'function';
    if (topLayer) {
      panel.setAttribute('popover', 'manual');
      panel.classList.add('home-school-picker__panel--top-layer');
    }
    const header = document.createElement('div');
    header.className = 'home-school-picker__header';
    const title = document.createElement('h4');
    title.id = 'home-school-picker-title';
    title.textContent = '학교 선택';
    const count = document.createElement('span');
    count.className = 'home-school-picker__count';
    const close = document.createElement('button');
    close.type = 'button';
    close.className = 'home-school-picker__close';
    close.setAttribute('aria-label', '학교 선택 닫기');
    close.textContent = '×';
    const list = document.createElement('div');
    list.className = 'home-school-picker__list';
    list.setAttribute('role', 'listbox');
    list.setAttribute('aria-label', '학교 목록');
    header.append(title, count, close);
    panel.append(header, list);
    select.before(wrapper);
    wrapper.append(select, trigger, panel);
    select.classList.add('home-school-picker__native');
    select.tabIndex = -1;
    select.setAttribute('aria-hidden', 'true');
    let buttons = [];
    function sync() {
      value.textContent = select.value || '학교를 선택하세요';
      trigger.setAttribute('aria-label', '학교 선택: ' + value.textContent);
      buttons.forEach(button => {
        const selected = button.dataset.school === select.value;
        button.setAttribute('aria-selected', String(selected));
        button.tabIndex = selected ? 0 : -1;
      });
      if (!buttons.some(button => button.tabIndex === 0) && buttons[0]) buttons[0].tabIndex = 0;
    }
    function position() {
      const bounds = trigger.getBoundingClientRect();
      const below = innerHeight - bounds.bottom - 16;
      panel.style.maxHeight = Math.max(120, Math.min(420, below)) + 'px';
      if (topLayer) {
        panel.style.width = (matchMedia('(max-width: 960px)').matches ? bounds.width : Math.min(560, innerWidth - 80)) + 'px';
        const size = panel.getBoundingClientRect();
        panel.style.left = Math.max(12, Math.min(bounds.left, innerWidth - size.width - 12)) + 'px';
        panel.style.top = bounds.bottom + 8 + 'px';
      }
    }
    function hide(restoreFocus = false) {
      if (topLayer && panel.matches(':popover-open')) panel.hidePopover();
      panel.hidden = true;
      trigger.setAttribute('aria-expanded', 'false');
      if (restoreFocus) trigger.focus({ preventScroll: true });
    }
    function show() {
      if (innerHeight - trigger.getBoundingClientRect().bottom < 240) trigger.scrollIntoView({ block: 'center', behavior: 'instant' });
      panel.hidden = false;
      trigger.setAttribute('aria-expanded', 'true');
      if (topLayer && !panel.matches(':popover-open')) panel.showPopover();
      position();
      (buttons.find(button => button.dataset.school === select.value) || buttons[0] || close).focus({ preventScroll: true });
    }
    function rebuild() {
      buttons = [...select.options].filter(option => option.value && !option.disabled).map(option => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'home-school-picker__option';
        button.setAttribute('role', 'option');
        button.dataset.school = option.value;
        const label = document.createElement('span');
        label.textContent = option.textContent;
        const check = document.createElement('span');
        check.className = 'home-school-picker__check';
        check.setAttribute('aria-hidden', 'true');
        check.textContent = '✓';
        button.append(label, check);
        button.addEventListener('click', () => {
          select.value = button.dataset.school;
          select.dispatchEvent(new Event('change', { bubbles: true }));
          hide(true);
        });
        return button;
      });
      count.textContent = buttons.length + '개 학교';
      list.replaceChildren(...buttons);
      sync();
    }
    trigger.addEventListener('click', () => panel.hidden ? show() : hide());
    trigger.addEventListener('keydown', event => {
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') { event.preventDefault(); show(); }
    });
    close.addEventListener('click', () => hide(true));
    wrapper.addEventListener('keydown', event => {
      if (event.key === 'Escape' && !panel.hidden) { event.preventDefault(); event.stopPropagation(); hide(true); }
    });
    list.addEventListener('keydown', event => {
      const index = buttons.indexOf(document.activeElement);
      if (index < 0) return;
      const movement = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 2, ArrowUp: -2 }[event.key];
      let next;
      if (movement !== undefined) next = Math.max(0, Math.min(buttons.length - 1, index + movement));
      else if (event.key === 'Home') next = 0;
      else if (event.key === 'End') next = buttons.length - 1;
      else return;
      event.preventDefault();
      buttons.forEach((button, buttonIndex) => button.tabIndex = buttonIndex === next ? 0 : -1);
      buttons[next].focus({ preventScroll: true });
      buttons[next].scrollIntoView({ block: 'nearest' });
    });
    document.addEventListener('pointerdown', event => { if (!wrapper.contains(event.target)) hide(); });
    document.addEventListener('focusin', event => { if (!wrapper.contains(event.target)) hide(); });
    select.addEventListener('invalid', event => { event.preventDefault(); show(); });
    select.addEventListener('change', sync);
    window.addEventListener('pageshow', sync);
    window.addEventListener('resize', () => { if (!panel.hidden) position(); });
    window.addEventListener('scroll', () => { if (!panel.hidden) { const bounds = trigger.getBoundingClientRect(); if (bounds.bottom < 80 || bounds.top > innerHeight) hide(); else position(); } }, { passive: true });
    rebuild();
    return { rebuild, isUsing: () => wrapper.contains(document.activeElement) || !panel.hidden };
  }

  const picker = createSchoolPicker();
  const groups = [
    { name: '덕명여중', aliases: ['덕명여중', '부산덕명여중', '덕명여자중학교'] },
    { name: '항도중', aliases: ['항도중', '부산항도중', '항도중학교'] },
  ];
  const key = value => value.trim().replace(/\s+/g, '').normalize('NFC');
  const canonical = value => groups.find(group => group.aliases.some(alias => key(alias) === key(value)))?.name || value.trim();
  let busy = false;
  let checkedAt = 0;
  async function updateSchools() {
    if (busy || document.hidden) return;
    busy = true;
    try {
      const response = await fetch('https://kongmath.mycafe24.com/wp-admin/admin-post.php?action=km_exam_reports_data&report_page=1&year=', {
        credentials: 'omit', signal: AbortSignal.timeout(10000), cache: 'no-cache',
      });
      if (!response.ok) return;
      const data = await response.json();
      if (!Array.isArray(data.schools)) return;
      const schools = [...new Set(data.schools.filter(name => typeof name === 'string' && name.trim() && name.length <= 60).map(canonical))];
      if (!schools.length) return;
      const selected = select.value;
      // 사용 중인 선택창은 유지하고 다음 방문/갱신 때 새 목록을 반영합니다.
      if (picker.isUsing()) return;
      const placeholder = new Option('학교를 선택하세요', '');
      placeholder.disabled = true;
      placeholder.selected = !selected;
      select.replaceChildren(placeholder, ...schools.map(name => new Option(name, name)));
      if (schools.includes(selected)) select.value = selected;
      picker.rebuild();
      checkedAt = Date.now();
    } catch {
      // 일시적인 연결 실패에도 기존 학교 선택과 일반 GET 이동을 유지합니다.
    } finally {
      busy = false;
    }
  }
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && Date.now() - checkedAt >= 300000) updateSchools();
  });
  window.addEventListener('online', updateSchools);
  updateSchools();

  const homeForm = select.closest('form');
  const homeYear = document.getElementById('home-report-year');
  const homeTerm = document.getElementById('home-report-term');
  const homeExamTerm = document.getElementById('home-report-exam-term');
  const homeScheduleTerm = document.getElementById('home-report-schedule-term');
  const homeActions = document.querySelector('.home-school-calendar__actions');
  const homeExamButton = homeActions?.querySelector('button[value="exam"]');
  const homeScheduleButton = homeActions?.querySelector('button[value="schedule"]');
  function normalizeHomeActions() {
    if (!homeActions || !homeExamButton || !homeScheduleButton) return;
    homeActions.append(homeExamButton, homeScheduleButton);
    const mobile = window.matchMedia('(max-width: 700px)').matches;
    homeActions.style.setProperty('box-sizing','border-box');
    homeActions.style.setProperty('display','grid','important');
    homeActions.style.setProperty('grid-template-columns','repeat(2,minmax(0,1fr))','important');
    homeActions.style.setProperty('gap','8px');
    homeActions.style.setProperty('width','100%','important');
    homeActions.style.setProperty('min-width','0','important');
    [homeExamButton,homeScheduleButton].forEach(button => {
      button.style.setProperty('box-sizing','border-box');
      button.style.setProperty('width','100%','important');
      button.style.setProperty('min-width','0','important');
      button.style.setProperty('height','56px','important');
      button.style.setProperty('min-height','56px','important');
      button.style.setProperty('margin','0');
      button.style.setProperty('padding',mobile ? '8px 10px' : '8px 14px');
      button.style.setProperty('white-space','nowrap');
    });
    homeExamButton.style.setProperty('background','#fff','important');
    homeExamButton.style.setProperty('border-color','#9db7d1','important');
    homeExamButton.style.setProperty('color','#163454','important');
    homeScheduleButton.style.setProperty('background','#087bff','important');
    homeScheduleButton.style.setProperty('border-color','#087bff','important');
    homeScheduleButton.style.setProperty('color','#fff','important');
  }
  normalizeHomeActions();
  window.addEventListener('resize',normalizeHomeActions);
  function syncHomePeriod() {
    if (homeYear && !/^\d{4}$/.test(homeYear.value)) homeYear.value = String(new Date().getFullYear());
  }
  syncHomePeriod();
  homeForm?.addEventListener('submit', () => {
    syncHomePeriod();
    const term = homeTerm?.value || '';
    if (homeExamTerm) homeExamTerm.value = term;
    if (homeScheduleTerm) homeScheduleTerm.value = term;
  }, true);

})();
