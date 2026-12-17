// 공개 연습문제의 최종 답만 채점합니다. 입력 문자열을 코드로 실행하지 않습니다.
export function parseNumber(raw, allowPercent = false) {
  let text = String(raw ?? '').normalize('NFKC').trim().replace(/[−–]/g, '-').replace(/⁄/g, '/').replace(/\s+/g, '');
  if (!text || text.length > 60) return null;
  const percent = text.endsWith('%');
  if (percent && !allowPercent) return null;
  if (percent) text = text.slice(0, -1);
  const number = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/;
  const parts = text.split('/');
  if (parts.length > 2 || parts.some(part => !number.test(part))) return null;
  const denominator = parts.length === 2 ? Number(parts[1]) : 1;
  if (denominator === 0) return null;
  const value = Number(parts[0]) / denominator / (percent ? 100 : 1);
  return Number.isFinite(value) ? value : null;
}
const close = (a, b) => Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(b));
const field = (label, expected, options = {}) => ({ label, expected, ...options });
export const answerSets = {
  middle: [
    { fields: [field('EC의 길이 (cm)', 3)] },
    { fields: [field('① DE의 길이 (cm)', 5), field('② 사각형 DBCE의 넓이 (cm²)', 18)] },
    { fields: [field('항공사', 'A', { choices: ['A', 'B'] }), field('지연 확률', 3 / 20, { percent: true })] },
    { fields: [field('∠BOC의 크기 (°)', 110)], note: '최종 각도만 자동 채점합니다. 이유 설명은 해설과 비교해 주세요.' },
    { fields: [field('확률', 3 / 8, { percent: true })] },
  ],
  high: [
    { fields: [field('모든 부분집합의 원소의 합을 더한 값', 240)] },
    { fields: [field('① 첫 번째 x절편 (y = 0)', -4), field('① 두 번째 x절편 (y = 0)', 6), field('② 접선 ax + by = c의 a', 3), field('② 접선 ax + by = c의 b', 4), field('② 접선 ax + by = c의 c', 28)], kind: 'intercepts-line', note: 'x절편은 순서와 관계없이 채점합니다. 접선은 ax + by = c 꼴의 계수를 입력하세요. 같은 직선을 나타내는 배수도 인정합니다.' },
    { fields: [field('중심의 x좌표 a', 3), field('중심의 y좌표 b', 5), field('반지름의 제곱 c', 25)], note: '원의 방정식 (x − a)² + (y − b)² = c에 들어갈 값을 입력하세요.' },
    { fields: [field('① 넓이의 최댓값', 15), field('② 원래 점 P의 x좌표', 1), field('② 원래 점 P의 y좌표', 4)] },
    { fields: [field('원의 중심 x좌표 a', 4 / 5), field('원의 중심 y좌표 b', 0), field('반지름의 제곱 c', 16 / 25), field('제외되는 점의 x좌표', 0), field('제외되는 점의 y좌표', 0)], note: '자취가 놓인 원 (x − a)² + (y − b)² = c와 제외되는 점의 좌표를 입력하세요. 풀이 과정은 해설과 비교해 주세요.' },
  ],
};

export function evaluateAnswer(config, raw) {
  if (config.fields.some((_, index) => String(raw[index] ?? '').trim() === '')) return { state: 'missing', message: '답을 모두 입력해 주세요.' };
  const values = config.fields.map((item, index) => item.choices ? (item.choices.includes(raw[index]) ? raw[index] : null) : parseNumber(raw[index], item.percent));
  if (values.some(value => value === null)) return { state: 'invalid', message: '입력 형식을 확인해 주세요. 숫자 또는 분수로 입력하고, 확률은 %도 사용할 수 있습니다.' };
  let correct = values.every((value, index) => typeof config.fields[index].expected === 'string' ? value === config.fields[index].expected : close(value, config.fields[index].expected));
  if (config.kind === 'intercepts-line') {
    const [x1, x2, a, b, c] = values;
    const roots = (close(x1, -4) && close(x2, 6)) || (close(x1, 6) && close(x2, -4));
    const norm = Math.hypot(a, b);
    const sign = a < 0 ? -1 : 1;
    correct = roots && norm > 0 && Number.isFinite(norm) && close(a * sign / norm, 3 / 5) && close(b * sign / norm, 4 / 5) && close(c * sign / norm, 28 / 5);
  }
  return correct ? { state: 'correct', message: '정답입니다.' } : { state: 'wrong', message: '오답입니다. 아래 정답과 해설을 확인해 주세요.' };
}

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}
let retrySequence = 0;
function setupPracticeSet(set, configs, section, onBack) {
    if (!section || section.dataset.gradingReady) return;
    const articles = [...section.querySelectorAll('article.question')];
    if (articles.length !== configs.length) return;
    section.dataset.gradingReady = 'true';
    const bar = element('div', 'grading-bar');
    const total = element('p', 'grading-total', '답을 입력하고 채점해 보세요.');
    total.setAttribute('role', 'status');
    const all = element('button', 'grading-primary', configs.length + '문제 채점하기'); all.type = 'button';
    const reset = element('button', 'grading-reset', '답안 초기화'); reset.type = 'button';
    bar.append(total, all, reset); articles[0].before(bar);
    const entries = [];
    const retry = element('button', 'grading-reset grading-retry', '틀린 문제만 다시 풀기 (0)');
    retry.type = 'button'; retry.disabled = true;
    if (onBack) {
      const back = element('button', 'grading-reset', '원래 풀이로 돌아가기'); back.type = 'button';
      back.addEventListener('click', onBack); bar.append(back);
    } else {
      bar.append(retry);
      retry.addEventListener('click', () => {
        const wrong = entries.filter(entry => entry.state === 'wrong');
        if (!wrong.length) return;
        const scrollY = window.scrollY;
        const retryId = set + '-retry-' + (++retrySequence);
        const retrySection = element('section', 'retry-section'); retrySection.id = retryId;
        const title = element('h2', '', '틀린 문제 ' + wrong.length + '개 다시 풀기');
        title.id = retryId + '-title'; title.tabIndex = -1;
        retrySection.setAttribute('aria-labelledby', title.id);
        retrySection.append(title, element('p', 'retry-note', '처음 풀이 결과는 그대로 보관합니다. 답을 새로 입력해 다시 채점해 보세요.'));
        for (const entry of wrong) {
          const clone = entry.article.cloneNode(true);
          clone.querySelector('.answer-form')?.remove();
          clone.removeAttribute('data-answer-state'); clone.hidden = false;
          clone.querySelector('details').open = false;
          retrySection.append(clone);
        }
        articles[0].before(retrySection); bar.hidden = true; articles.forEach(article => article.hidden = true);
        setupPracticeSet(retryId, wrong.map(entry => entry.config), retrySection, () => {
          retrySection.remove(); bar.hidden = false; articles.forEach(article => article.hidden = false);
          requestAnimationFrame(() => { window.scrollTo({top:scrollY,behavior:'instant'}); retry.focus({preventScroll:true}); });
        });
        retrySection.scrollIntoView({block:'start',behavior:'instant'}); title.focus({preventScroll:true});
      });
    }

    function updateTotal() {
      const counts = {correct:0, wrong:0, missing:0, invalid:0, pending:0};
      entries.forEach(entry => counts[entry.state]++);
      retry.disabled = counts.wrong === 0; retry.textContent = '틀린 문제만 다시 풀기 (' + counts.wrong + ')';
      total.textContent = '정답 ' + counts.correct + '/' + configs.length + ' · 오답 ' + counts.wrong + ' · 미입력 ' + counts.missing + ' · 형식 확인 ' + counts.invalid + ' · 미채점 ' + counts.pending;
    }
    articles.forEach((article, index) => {
      const config = configs[index];
      const form = element('form', 'answer-form'); form.noValidate = true;
      const fields = element('fieldset');
      fields.append(element('legend', '', '나의 답'));
      const note = element('p', 'answer-note', config.note || '단위는 칸에 표시되어 있습니다. 숫자 또는 분수(예: 3/8)를 입력하세요. 확률은 소수·%도 가능합니다.');
      fields.append(note);
      const grid = element('div', 'answer-grid');
      const inputs = config.fields.map((item, part) => {
        const label = element('label'); label.append(element('span', '', item.label));
        const input = element(item.choices ? 'select' : 'input');
        input.id = 'answer-' + set + '-' + index + '-' + part;
        if (item.choices) {
          const option = element('option', '', '선택하세요'); option.value = ''; input.append(option);
          item.choices.forEach(value => { const choice = element('option', '', value + ' 항공사'); choice.value = value; input.append(choice); });
        } else { input.type = 'text'; input.maxLength = 60; input.autocomplete = 'off'; input.spellcheck = false; }
        label.append(input); grid.append(label); return input;
      });
      fields.append(grid);
      const submit = element('button', 'grading-primary', '이 문제 채점'); submit.type = 'submit';
      const feedback = element('p', 'answer-feedback'); feedback.id = 'feedback-' + set + '-' + index; feedback.setAttribute('role', 'status');
      inputs.forEach(input => input.setAttribute('aria-describedby', feedback.id));
      form.append(fields, submit, feedback);
      const details = article.querySelector('details'); details.before(form);
      const entry = {inputs, config, state:'pending', feedback, article, details}; entries.push(entry);
      function grade() {
        const result = evaluateAnswer(config, inputs.map(input => input.value));
        entry.state = result.state; feedback.textContent = result.message; article.dataset.answerState = result.state;
        if (result.state === 'wrong') details.open = true;
        if (result.state === 'missing' || result.state === 'invalid') inputs.find(input => !input.value.trim())?.focus({preventScroll:true});
        updateTotal();
      }
      entry.grade = grade;
      form.addEventListener('submit', event => { event.preventDefault(); grade(); });
      function edited() {
        if (entry.state === 'pending') return;
        entry.state = 'pending'; article.removeAttribute('data-answer-state');
        feedback.textContent = '답을 수정했습니다. 다시 채점해 주세요.';
        updateTotal();
      }
      inputs.forEach(input => { input.addEventListener('input', edited); input.addEventListener('change', edited); });
    });
    all.addEventListener('click', () => entries.forEach(entry => entry.grade()));
    reset.addEventListener('click', () => {
      entries.forEach(entry => { entry.inputs.forEach(input => input.value = ''); entry.state = 'pending'; entry.feedback.textContent = ''; entry.article.removeAttribute('data-answer-state'); entry.details.open = false; });
      updateTotal();
      total.textContent = '답안을 초기화했습니다. 다시 풀어 보세요.';
    });
}
export function setupGrading() {
  for (const [set, configs] of Object.entries(answerSets)) setupPracticeSet(set, configs, document.getElementById(set));
}
if (typeof document !== 'undefined') setupGrading();
