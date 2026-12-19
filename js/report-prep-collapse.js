const panel = document.getElementById('exam-prep-checklist');
const content = panel?.querySelector('[data-prep-content]');
if (content) {
  const style = document.createElement('style');
  style.textContent = `
    .exam-prep__collapse-controls{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:12px}
    .exam-prep__collapse-controls .exam-prep__progress{margin:0}
    .exam-prep__collapse-controls .exam-prep__clear{margin-left:auto}
    .exam-prep__collapse-controls button{box-sizing:border-box;min-height:44px;padding:8px 14px;border:1px solid #a4b5c9;border-radius:8px;background:#fff;color:#163454;font:inherit;font-size:16px;cursor:pointer;white-space:nowrap}
    .exam-prep__footer:empty{display:none}
    .exam-prep__list.is-collapsed{display:none}
    @media(max-width:600px){.exam-prep__collapse-controls{align-items:flex-start;flex-wrap:wrap}.exam-prep__collapse-controls button{margin-left:0}.exam-prep__collapse-controls .exam-prep__clear{margin-left:auto}}
  `;
  document.head.append(style);
  function addCollapseButton() {
    const list = content.querySelector('.exam-prep__list');
    const progress = content.querySelector('.exam-prep__progress');
    if (!list || !progress || content.querySelector('.exam-prep__collapse-controls')) return;
    const controls = document.createElement('div');
    controls.className = 'exam-prep__collapse-controls';
    progress.parentNode.insertBefore(controls, progress);
    controls.append(progress);
    const clear = content.querySelector('.exam-prep__clear');
    if (clear) controls.append(clear);
    const button = document.createElement('button');
    button.type = 'button'; button.textContent = '전체 접기'; button.setAttribute('aria-expanded', 'true');
    button.addEventListener('click', () => {
      const collapsed = list.classList.toggle('is-collapsed');
      button.textContent = collapsed ? '전체 펼치기' : '전체 접기';
      button.setAttribute('aria-expanded', String(!collapsed));
    });
    controls.append(button);
  }
  new MutationObserver(addCollapseButton).observe(content, { childList: true });
  addCollapseButton();
}
