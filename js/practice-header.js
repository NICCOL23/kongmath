export function reportFallback(set, href) {
  const url = new URL('reports.html', href);
  url.search = new URLSearchParams({school:set === 'middle' ? '덕명여중' : '양정고',grade:set === 'middle' ? '중2' : '고1',year:'2026'}).toString();
  return url.href;
}
export function allowedReturn(referrer, href) {
  try {
    const url = new URL(referrer);
    if (url.origin === new URL(href).origin && ['/', '/index.html', '/reports.html', '/practice-sample.html', '/solution-compare.html', '/exam-trend.html'].includes(url.pathname)) return url.href;
  } catch {}
  return null;
}
class PracticeHeader extends HTMLElement {
  static get observedAttributes() { return ['return-to']; }
  attributeChangedCallback() { this.refreshReturn?.(); }
  connectedCallback() {
    if (this.dataset.ready) return;
    this.dataset.ready = 'true';
    const back = this.querySelector('[data-practice-return]');
    if (!back) return;
    const previous = allowedReturn(document.referrer, location.href);
    const update = selectedSet => {
      const set = typeof selectedSet === 'string' ? selectedSet : document.querySelector('.choices [aria-pressed="true"]')?.dataset.target;
      let configured = null;
      try { const value = this.getAttribute('return-to'); if (value) configured = allowedReturn(new URL(value,location.href).href,location.href); } catch {}
      back.href = previous || configured || reportFallback(set, location.href);
    };
    this.refreshReturn = () => update();
    update();
    document.querySelectorAll('[data-target]').forEach(button => button.addEventListener('click', () => update(button.dataset.target)));
    back.addEventListener('click', event => {
      if (!previous || history.length <= 1 || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault(); history.back();
    });
  }
}
if (!customElements.get('km-practice-header')) customElements.define('km-practice-header', PracticeHeader);
