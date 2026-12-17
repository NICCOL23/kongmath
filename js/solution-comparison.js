class SolutionComparison extends HTMLElement {
  connectedCallback() {
    if (this.dataset.ready) return;
    this.dataset.ready = 'true';
    const buttons = [...this.querySelectorAll('[data-feedback]')];
    const comments = [...this.querySelectorAll('[data-comment]')];
    const steps = [...this.querySelectorAll('[data-step]')];
    const placeholder = this.querySelector('[data-feedback-placeholder]');
    for (const button of buttons) button.addEventListener('click', () => {
      const key = button.dataset.feedback;
      buttons.forEach(item => item.setAttribute('aria-pressed', String(item === button)));
      comments.forEach(item => item.hidden = item.dataset.comment !== key);
      steps.forEach(item => item.classList.toggle('is-highlighted', item.dataset.step.split(' ').includes(key)));
      placeholder.hidden = true;
      const comment = comments.find(item => item.dataset.comment === key);
      comment?.scrollIntoView({block:'nearest',behavior:matchMedia('(prefers-reduced-motion:reduce)').matches ? 'instant' : 'smooth'});
    });
    this.querySelector('[data-compare-reset]')?.addEventListener('click', () => {
      buttons.forEach(item => item.setAttribute('aria-pressed', 'false'));
      comments.forEach(item => item.hidden = true);
      steps.forEach(item => item.classList.remove('is-highlighted'));
      placeholder.hidden = false;
    });
  }
}
if (!customElements.get('km-solution-comparison')) customElements.define('km-solution-comparison', SolutionComparison);
const choices = [...document.querySelectorAll('.choices [data-target]')];
for (const button of choices) button.addEventListener('click', () => {
  choices.forEach(item => {
    const active = item === button;
    item.setAttribute('aria-pressed', String(active));
    const target = document.getElementById(item.dataset.target);
    if (target) target.hidden = !active;
  });
});
const requested = new URLSearchParams(location.search).get('set');
if (requested === 'middle' || requested === 'high') choices.find(item => item.dataset.target === requested)?.click();
