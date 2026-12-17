const normalize = value => String(value || '').replace(/[\s\u200b\uFEFF]+/g, ' ').trim().normalize('NFC');
const groups = [
  { label: '덕명여중', names: ['덕명여중', '부산덕명여중', '덕명여자중학교'] },
  { label: '항도중', names: ['항도중', '부산항도중', '항도중학교'] },
];
const schoolKey = value => normalize(value).replace(/\s/g, '');
const groupFor = value => groups.find(group => group.names.some(name => schoolKey(name) === schoolKey(value)));
export const canonicalSchool = value => groupFor(value)?.label || normalize(value);

// 명시된 첫 대비 포인트 구간만 읽습니다. 홍보 문구나 다른 구간을 추론해 보충하지 않습니다.
export function extractPrepFromHTML(html) {
  if (typeof html !== 'string') return [];
  const template = document.createElement('template');
  template.innerHTML = html;
  const selector = 'p,h1,h2,h3,h4,h5,h6,li';
  const blocks = [...template.content.querySelectorAll(selector)].filter(node => !node.querySelector(selector));
  const items = [];
  let inside = false;
  let current = null;
  function finish() {
    if (!current) return;
    const title = normalize(current.title).replace(/^\d+[.)]\s*/, '');
    const detail = current.paragraphs.map(normalize).filter(Boolean).join('\n');
    if (title && title.length <= 240 && detail.length <= 4000) items.push({ title, detail });
    current = null;
  }
  for (const node of blocks) {
    const text = normalize(node.textContent);
    if (!text) continue;
    const heading = text.replace(/\s/g, '') === '다음시험대비포인트';
    if (!inside) { if (heading) inside = true; continue; }
    if (heading || /^공쌤수학원은\s*이렇게\s*준비합니다/.test(text) || /^학습\s*상담\s*:?$/.test(text) || /^#/.test(text)) break;
    const bold = normalize([...node.querySelectorAll('b,strong')].filter(n => !n.querySelector('b,strong')).map(n => n.textContent).join(' '));
    const numbered = /^\d+[.)]\s+(.+)/.exec(text);
    const colon = bold && text.startsWith(bold) && /^\s*[:：]/.test(text.slice(bold.length));
    if (numbered || (bold && text === bold) || colon) {
      finish();
      current = { title: numbered ? numbered[1] : bold, paragraphs: [] };
      if (colon) current.paragraphs.push(text.slice(bold.length).replace(/^\s*[:：]\s*/, ''));
    } else if (current) current.paragraphs.push(text);
  }
  finish();
  const unique = new Map();
  for (const item of items) if (!unique.has(item.title + '\n' + item.detail)) unique.set(item.title + '\n' + item.detail, item);
  return [...unique.values()].slice(0, 20);
}

function createNode(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}
const endpoint = 'https://kongmath.mycafe24.com/wp-admin/admin-post.php';
const validId = id => typeof id === 'string' && /^report-(?:wp-)?\d+$/.test(id);

export async function readPrepData(params, signal) {
  const response = await fetch(endpoint + '?' + params, {
    credentials: 'omit', cache: 'no-store', signal: AbortSignal.any([signal, AbortSignal.timeout(15000)]),
  });
  if (!response.ok) throw new Error('공개 리포트 조회 실패');
  const data = await response.json();
  if (!Array.isArray(data.reports) || !Number.isInteger(data.pages) || data.pages < 0 || data.pages > 100 ||
      !Number.isInteger(data.page) || !Number.isInteger(data.total) || data.total < 0) throw new Error('공개 리포트 형식 오류');
  return data;
}

export async function collectPrepReports(selection, signal) {
  const group = groupFor(selection.school);
  const names = group ? group.names.slice(0, 2) : [selection.school];
  const collected = new Map();
  function paramsFor(name, page) {
    return new URLSearchParams({ action: 'km_exam_reports_data', school: name, grade: selection.grade,
      year: selection.year, term: selection.term, exam: selection.exam, report_page: String(page) });
  }
  function collect(data) {
    for (const report of data.reports) {
      if (!report || !validId(report.id) || typeof report.title !== 'string' || typeof report.body !== 'string' ||
          typeof report.datetime !== 'string' || typeof report.grade !== 'string' || typeof report.school !== 'string') throw new Error('리포트 항목 형식 오류');
      if (canonicalSchool(report.school) !== selection.school || report.grade !== selection.grade) continue;
      collected.set(report.id, report);
    }
    if (group && Array.isArray(data.schools)) {
      for (const name of data.schools) if (typeof name === 'string' && groupFor(name) === group && !names.includes(name)) names.push(name);
    }
  }
  // 동일 학교의 저장 별칭을 모두 확인합니다. 빠른 선택 변경은 같은 signal로 취소합니다.
  for (let index = 0; index < names.length; index++) {
    const data = await readPrepData(paramsFor(names[index], 1), signal);
    collect(data);
    for (let page = 2; page <= data.pages; page++) collect(await readPrepData(paramsFor(names[index], page), signal));
  }
  return [...collected.values()].sort((a, b) => b.datetime.localeCompare(a.datetime) || b.id.localeCompare(a.id, 'en', { numeric: true }));
}

function itemKey(item) {
  const value = item.title + '\n' + item.detail;
  let a = 2166136261, b = 5381;
  for (let index = 0; index < value.length; index++) {
    a = Math.imul(a ^ value.charCodeAt(index), 16777619);
    b = Math.imul(b, 33) ^ value.charCodeAt(index);
  }
  return (a >>> 0).toString(16) + '-' + (b >>> 0).toString(16);
}

function setupChecklist(panel) {
  const form = document.getElementById('exam-report-search');
  const school = document.getElementById('report-school');
  const grade = document.getElementById('report-grade');
  const heading = panel.querySelector('[data-prep-heading]');
  const status = panel.querySelector('[data-prep-status]');
  const updated = createNode('p', 'exam-prep__report-meta');
  updated.dataset.prepUpdated = '';
  updated.hidden = true;
  status.after(updated);
  function showUpdatedTime() {
    updated.textContent = '마지막 갱신: ' + new Date(loadedAt).toLocaleString('ko-KR', {
      timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
    }) + ' (한국 시간) · 1분마다 자동 확인';
    updated.hidden = false;
  }
  const content = panel.querySelector('[data-prep-content]');
  const retry = panel.querySelector('[data-prep-retry]');
  const hint = document.querySelector('[data-prep-hint]');
  const refreshMs = 60000;
  let refreshTimer;
  let requestId = 0, viewId = 0, controller, evidenceController, inputTimer;
  let reports = [], activeReport = null, loadedKey = '', loadedAt = 0, renderedSignature = '';
  const progressMemory = new Map();
  let storageAvailable = true;
  function signature(report) { return JSON.stringify([report.id, report.title, report.date, report.body, reports.map(item => [item.id, item.title, item.date])]); }

  function selection() {
    return { school: canonicalSchool(school.value), grade: grade.value,
      year: form.elements.namedItem('year').value, term: form.elements.namedItem('term').value,
      exam: form.elements.namedItem('exam').value };
  }
  function readProgress(id) {
    if (progressMemory.has(id)) return progressMemory.get(id);
    let stored = {};
    try {
      const parsed = JSON.parse(localStorage.getItem('km.examPrep.v1.' + id) || '{}');
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        for (const [key, value] of Object.entries(parsed).slice(0, 40)) if (/^[a-f\d]+-[a-f\d]+$/.test(key) && value === true) stored[key] = true;
      }
    } catch { storageAvailable = false; }
    progressMemory.set(id, stored);
    return stored;
  }
  function writeProgress(id, state) {
    progressMemory.set(id, state);
    try { localStorage.setItem('km.examPrep.v1.' + id, JSON.stringify(state)); }
    catch { storageAvailable = false; }
  }
  function sourceURL(report) {
    const url = new URL('reports.html', location.href);
    url.search = new URLSearchParams({ school: canonicalSchool(report.school), grade: report.grade, year: report.year || '' }).toString();
    url.hash = report.id;
    return url.href;
  }
  async function openEvidence(event, report, link) {
    if (!window.kmArticleReader?.open) return; // 기존 직접 상세 주소도 유지합니다.
    event.preventDefault();
    const version = viewId;
    evidenceController?.abort();
    evidenceController = new AbortController();
    link.setAttribute('aria-busy', 'true');
    try {
      // 본문을 열 때에도 서버가 현재 공개 중인 글인지 다시 확인합니다.
      const params = new URLSearchParams({ action: 'km_exam_reports_data', school: report.school, grade: report.grade,
        year: '', anchor: report.id, report_page: '1' });
      const data = await readPrepData(params, evidenceController.signal);
      if (version !== viewId || !link.isConnected) return;
      const fresh = data.reports.find(item => item.id === report.id && typeof item.body === 'string' &&
        canonicalSchool(item.school) === canonicalSchool(report.school) && item.grade === report.grade);
      if (!fresh) {
        status.textContent = '근거 리포트의 공개 상태가 바뀌었습니다. 체크리스트를 다시 불러와 주세요.';
        content.replaceChildren(); activeReport = null; renderedSignature = ''; retry.hidden = false;
        return;
      }
      if (fresh.body !== report.body) {
        const refreshId = requestId + 1;
        await load(true);
        if (requestId !== refreshId || !activeReport || activeReport.id !== report.id) return;
        status.textContent = '리포트가 수정되어 체크리스트를 갱신했습니다. 근거 보기를 다시 눌러 주세요.';
        return;
      }
      const holder = panel.querySelector('[data-prep-source]');
      holder.replaceChildren();
      const details = createNode('details', 'exam-report');
      details.id = 'prep-evidence-' + report.id;
      const summary = createNode('summary', '', fresh.title);
      const time = createNode('time', '', fresh.date);
      time.dateTime = fresh.datetime;
      summary.append(time);
      const body = createNode('div', 'exam-report-body');
      // 원본과 동일한 공개 API의 wp_kses_post 정제 본문을 공통 드로어에 전달합니다.
      body.innerHTML = fresh.body;
      details.append(summary, body); holder.append(details);
      window.kmArticleReader.open(details, link);
    } catch (error) {
      if (error.name === 'AbortError' || version !== viewId) return;
      status.textContent = '근거 본문을 확인하지 못했습니다. 잠시 후 다시 눌러 주세요.';
    } finally { link.removeAttribute('aria-busy'); }
  }
  function sourceLink(report, text) {
    const link = createNode('a', 'exam-prep__source-link', text);
    link.href = sourceURL(report);
    link.addEventListener('click', event => openEvidence(event, report, link));
    return link;
  }
  function renderReport(report) {
    viewId++;
    evidenceController?.abort();
    activeReport = report;
    const fragment = document.createDocumentFragment();
    const picker = createNode('div', 'exam-prep__report-picker');
    const label = createNode('label', '', '기준 리포트');
    label.htmlFor = 'prep-report-choice';
    const select = createNode('select');
    select.id = 'prep-report-choice';
    for (const source of reports) {
      const option = createNode('option', '', source.title + ' · ' + source.date);
      option.value = source.id; select.append(option);
    }
    select.value = report.id;
    select.addEventListener('change', () => {
      const selected = reports.find(item => item.id === select.value);
      if (selected) renderReport(selected);
    });
    picker.append(label, select);
    fragment.append(picker);
    fragment.append(createNode('p', 'exam-prep__report-title', report.title));
    fragment.append(createNode('p', 'exam-prep__report-meta', report.date + ' 등록 · 아래 항목은 이 시험 분석의 대비 포인트입니다.'));
    const items = extractPrepFromHTML(report.body);
    if (!items.length) {
      fragment.append(createNode('p', 'exam-prep__empty', '이 리포트에는 가져올 수 있는 대비 포인트 구간이 없습니다. 분석 본문에서 확인해 주세요.'));
      fragment.append(sourceLink(report, '분석 본문 읽기 →'));
      content.replaceChildren(fragment);
      renderedSignature = signature(report);
      return;
    }
    const progress = readProgress(report.id);
    const count = createNode('p', 'exam-prep__progress');
    count.setAttribute('role', 'status'); count.setAttribute('aria-live', 'polite');
    const list = createNode('ul', 'exam-prep__list');
    const entries = [];
    const storageNote = createNode('p', 'exam-prep__storage');
    function updateCount() {
      count.textContent = items.length + '개 중 ' + entries.filter(({ checkbox }) => checkbox.checked).length + '개 확인';
      storageNote.textContent = storageAvailable ? '체크 상태는 이 브라우저에 저장됩니다.' : '체크 상태는 현재 화면에서만 유지됩니다.';
    }
    items.forEach((item, index) => {
      const key = itemKey(item);
      const row = createNode('li', 'exam-prep__item');
      const checkLabel = createNode('label', 'exam-prep__check-label');
      const checkbox = createNode('input');
      checkbox.type = 'checkbox'; checkbox.checked = progress[key] === true;
      checkbox.id = 'prep-check-' + index;
      const title = createNode('span', 'exam-prep__item-title', item.title);
      checkLabel.append(checkbox, title);
      row.append(checkLabel);
      if (item.detail) row.append(createNode('p', 'exam-prep__detail', item.detail));
      const link = sourceLink(report, '근거 리포트 보기 →');
      link.setAttribute('aria-label', item.title + ' — 근거 리포트 본문 보기');
      row.append(link);
      checkbox.addEventListener('change', () => {
        if (checkbox.checked) progress[key] = true; else delete progress[key];
        writeProgress(report.id, progress); updateCount();
      });
      entries.push({ checkbox, key }); list.append(row);
    });
    const clear = createNode('button', 'exam-prep__clear', '체크 초기화');
    clear.type = 'button';
    clear.addEventListener('click', () => {
      for (const { checkbox, key } of entries) { checkbox.checked = false; delete progress[key]; }
      writeProgress(report.id, progress); updateCount();
    });
    updateCount();
    const footer = createNode('div', 'exam-prep__footer'); footer.append(storageNote, clear);
    fragment.append(count, list, footer);
    content.replaceChildren(fragment);
    renderedSignature = signature(report);
  }

  async function load(force = false) {
    clearTimeout(inputTimer);
    const chosen = selection();
    if (hint) hint.hidden = Boolean(chosen.school && chosen.grade);
    const key = JSON.stringify(chosen);
    const id = ++requestId;
    controller?.abort(); evidenceController?.abort();
    controller = new AbortController();
    if (!chosen.school || !chosen.grade) {
      viewId++; reports = []; activeReport = null; loadedKey = ''; renderedSignature = '';
      updated.hidden = true; updated.textContent = '';
      panel.hidden = true; panel.setAttribute('aria-busy', 'false'); content.replaceChildren();
      return;
    }
    panel.hidden = false;
    heading.textContent = chosen.school + ' · ' + chosen.grade + ' 시험 대비 체크리스트';
    retry.hidden = true;
    if (!force && key === loadedKey && Date.now() - loadedAt < 300000) return;
    const sameSelection = key === loadedKey;
    if (!sameSelection) { updated.hidden = true; updated.textContent = ''; viewId++; content.replaceChildren(); activeReport = null; reports = []; renderedSignature = ''; }
    panel.setAttribute('aria-busy', 'true');
    status.textContent = sameSelection ? '공개 리포트를 다시 확인하고 있습니다.' : '선택한 학교·학년의 대비 포인트를 불러오는 중입니다.';
    try {
      const found = await collectPrepReports(chosen, controller.signal);
      if (id !== requestId) return;
      const followedLatest = !activeReport || activeReport.id === reports[0]?.id;
      reports = found; loadedKey = key; loadedAt = Date.now();
      showUpdatedTime();
      if (!reports.length) {
        viewId++; content.replaceChildren(); activeReport = null; renderedSignature = '';
        status.textContent = '선택한 학교·학년과 연도·학기·시험 조건에 맞는 공개 내신리포트가 없습니다. 다른 조건을 선택해 주세요.';
        return;
      }
      const selected = sameSelection && activeReport && !followedLatest ? reports.find(report => report.id === activeReport.id) || reports[0] : reports[0];
      status.textContent = '공개 내신리포트의 ‘다음 시험 대비 포인트’를 원문 그대로 모았습니다.';
      if (renderedSignature !== signature(selected) || !sameSelection) renderReport(selected);
    } catch (error) {
      if (id !== requestId || error.name === 'AbortError') return;
      viewId++; content.replaceChildren(); activeReport = null; loadedKey = ''; renderedSignature = '';
      status.textContent = '체크리스트를 불러오지 못했습니다. 아래 내신리포트와 학사일정은 계속 이용할 수 있습니다.';
      retry.hidden = false;
    } finally { if (id === requestId) panel.setAttribute('aria-busy', 'false'); }
  }
  for (const id of ['report-school', 'report-grade', 'report-year', 'report-term', 'report-exam']) {
    document.getElementById(id).addEventListener('change', () => load());
  }
  school.addEventListener('input', () => { clearTimeout(inputTimer); inputTimer = setTimeout(() => load(), 400); });
  form.addEventListener('submit', () => load(true));
  form.addEventListener('reset', () => { clearTimeout(inputTimer); requestAnimationFrame(() => load(true)); });
  retry.addEventListener('click', () => load(true));
  function refreshIfReady() {
    if (document.hidden || !school.value.trim() || !grade.value ||
        panel.getAttribute('aria-busy') === 'true' || panel.querySelector('a[aria-busy="true"]') ||
        document.getElementById('km-article-reader')?.open) return;
    load(true);
  }
  function startRefresh() {
    clearInterval(refreshTimer);
    refreshTimer = setInterval(refreshIfReady, refreshMs);
  }
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && Date.now() - loadedAt >= refreshMs) refreshIfReady();
  });
  window.addEventListener('online', () => load(true));
  window.addEventListener('pagehide', () => { clearInterval(refreshTimer); controller?.abort(); evidenceController?.abort(); });
  window.addEventListener('pageshow', event => { if (event.persisted) { startRefresh(); load(true); } });
  startRefresh();
  load();
}
const panel = document.getElementById('exam-prep-checklist');
if (panel) setupChecklist(panel);
