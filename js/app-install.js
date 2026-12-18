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
  const style = document.createElement('link'); style.rel = 'stylesheet'; style.href = '/css/app-install.css?v=2'; document.head.append(style);
  const button = document.createElement('button'); button.type = 'button'; button.className = 'km-app-install'; button.textContent = '앱 설치'; menu.before(button);
  const standalone = matchMedia('(display-mode: standalone)');
  let installed = standalone.matches || navigator.standalone === true;
  let promptEvent = window.kmDeferredInstallPrompt || null;
  const supportsInstall = typeof navigator.install === 'function';
  const chrome = /Android/.test(navigator.userAgent) && /Chrome\//.test(navigator.userAgent) && !/SamsungBrowser|; wv\)|NAVER|KAKAOTALK|FBAN|FBAV|Instagram/.test(navigator.userAgent);
  let busy = false;
  let requested = false;
  const status = document.createElement('div'); status.className = 'km-app-install-status'; status.setAttribute('role','status'); status.setAttribute('tabindex','-1'); status.hidden = true;
  document.body.append(status);
  function tell(text) { status.textContent = text; status.hidden = false; }
  function update() {
    button.hidden = installed || standalone.matches || navigator.standalone === true;
    const waiting = chrome && !supportsInstall && !promptEvent;
    button.setAttribute('aria-disabled', String(busy || waiting));
    button.setAttribute('aria-label', waiting ? '앱 설치 준비 중' : '앱 설치');
    button.dataset.installState = busy ? 'installing' : waiting ? 'waiting' : 'ready';
  }
  update(); standalone.addEventListener('change', update);
  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault(); promptEvent = event; update();
    if (requested) tell('설치 준비가 되었습니다. 메뉴 왼쪽의 ‘앱 설치’를 눌러 주세요.');
  });
  window.addEventListener('appinstalled', () => { installed = true; promptEvent = null; window.kmDeferredInstallPrompt = null; if(document.activeElement === button) menu.focus({preventScroll:true}); update(); status.hidden = true; });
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
    if (busy) return;
    if (!supportsInstall && !promptEvent) {
      if (!chrome) { guide(); return; }
      requested = true;
      tell('Chrome에서 설치 준비 중입니다. 이 페이지를 잠시 열어 두세요. 준비가 되면 알려드립니다.');
      update();
      return;
    }
    busy = true; update(); status.hidden = true;
    try {
      if (supportsInstall) {
        // 클릭과 같은 실행 흐름에서 호출해야 브라우저의 사용자 동작 조건을 유지합니다.
        await navigator.install();
        installed = true;
        if(document.activeElement === button) menu.focus({preventScroll:true});
      } else {
        const event = promptEvent; promptEvent = null; window.kmDeferredInstallPrompt = null;
        await event.prompt();
        const choice = await event.userChoice;
        if (choice.outcome === 'accepted') {
          tell('설치 요청을 전달했습니다. 완료되면 홈 화면의 공쌤수학 아이콘을 눌러 주세요.');
        } else {
          tell('설치를 취소했습니다. 다시 설치하려면 Chrome 메뉴의 ‘앱 설치’ 또는 ‘홈 화면에 추가’를 이용해 주세요.');
        }
      }
    } catch(error) {
      if (error.name === 'AbortError' || error.name === 'NotAllowedError') {
        tell('설치가 완료되지 않았습니다. 다시 시도하거나 Chrome 메뉴에서 설치해 주세요.');
      } else {
        console.warn('공쌤수학 설치창:', error.message);
        tell('설치창을 열 수 없습니다. Chrome 메뉴의 ‘앱 설치’ 또는 ‘홈 화면에 추가’를 이용해 주세요.');
      }
    } finally { busy = false; update(); }
  });
  if ('serviceWorker' in navigator && window.isSecureContext) {
    navigator.serviceWorker.register('/sw.js', {scope:'/', updateViaCache:'none'}).catch(error => console.warn('공쌤수학 웹앱 등록:', error.message));
  }
})();
