(() => {
  if (window.kmAppInstallReady) return;
  window.kmAppInstallReady = true;
  const menu = document.querySelector('.armi-mobile-trigger');
  if (!menu) return;
  if (!document.querySelector('link[rel="manifest"]')) {
    const manifest = document.createElement('link'); manifest.rel = 'manifest'; manifest.href = '/manifest.webmanifest'; document.head.append(manifest);
  }
  if (!document.querySelector('meta[name="theme-color"]')) {
    const theme = document.createElement('meta'); theme.name = 'theme-color'; theme.content = '#163454'; document.head.append(theme);
  }
  const style = document.createElement('link'); style.rel = 'stylesheet'; style.href = '/css/app-install.css?v=1'; document.head.append(style);
  const button = document.createElement('button'); button.type = 'button'; button.className = 'km-app-install'; button.textContent = '앱 설치'; menu.before(button);
  const standalone = matchMedia('(display-mode: standalone)');
  let installed = standalone.matches || navigator.standalone === true;
  let promptEvent = window.kmDeferredInstallPrompt || null;
  function update() { button.hidden = installed || standalone.matches || navigator.standalone === true; }
  update(); standalone.addEventListener('change', update);
  window.addEventListener('beforeinstallprompt', event => { event.preventDefault(); promptEvent = event; });
  window.addEventListener('appinstalled', () => { installed = true; promptEvent = null; window.kmDeferredInstallPrompt = null; update(); });
  function guide(message) {
    const dialog = document.createElement('dialog'); dialog.className = 'km-app-guide'; dialog.setAttribute('aria-labelledby', 'km-app-guide-title');
    const title = document.createElement('h2'); title.id = 'km-app-guide-title'; title.textContent = '공쌤수학 앱 설치';
    const intro = document.createElement('p'); intro.textContent = message || '브라우저 메뉴에서 공쌤수학을 설치할 수 있습니다.';
    const list = document.createElement('ol');
    const ua = navigator.userAgent;
    const steps = /iPad|iPhone|iPod/.test(ua) ? ['Safari에서 홈페이지를 열어 주세요.', '공유 버튼을 누른 뒤 ‘홈 화면에 추가’를 선택하세요.'] : /SamsungBrowser/.test(ua) ? ['삼성 인터넷의 메뉴(☰)를 눌러 주세요.', '‘현재 페이지 추가’ → ‘홈 화면’을 선택하세요. 설치 항목이 보이면 ‘설치’를 선택하세요.'] : ['Chrome에서 홈페이지를 열어 주세요.', '오른쪽 위 메뉴(⋮) → ‘홈 화면에 추가’ 또는 ‘앱 설치’를 선택하세요.', '‘설치’를 누르면 홈 화면에서 공쌤수학을 열 수 있습니다.'];
    steps.forEach(text => { const li = document.createElement('li'); li.textContent = text; list.append(li); });
    const close = document.createElement('button'); close.type = 'button'; close.textContent = '닫기 ×'; close.addEventListener('click', () => dialog.close());
    dialog.append(title,intro,list,close); document.body.append(dialog);
    dialog.addEventListener('click', event => { if (event.target === dialog) { const r=dialog.getBoundingClientRect(); if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)dialog.close(); } });
    dialog.addEventListener('close', () => { dialog.remove(); button.focus({preventScroll:true}); }, {once:true});
    dialog.showModal(); close.focus();
  }
  button.addEventListener('click', async () => {
    if (!promptEvent) { guide(); return; }
    const event = promptEvent; promptEvent = null; window.kmDeferredInstallPrompt = null;
    button.disabled = true;
    try { await event.prompt(); await event.userChoice; }
    catch { guide('설치창을 열 수 없어 브라우저에서 설치하는 방법을 안내합니다.'); }
    finally { button.disabled = false; update(); }
  });
  if ('serviceWorker' in navigator && window.isSecureContext) {
    navigator.serviceWorker.register('/sw.js', {scope:'/', updateViaCache:'none'}).catch(error => console.warn('공쌤수학 웹앱 등록:', error.message));
  }
})();
