/* 설치 이벤트는 본문·관리자 설정 로딩보다 먼저 받습니다. */
(() => {
  if (window.kmPwaBootstrap) return;
  window.kmPwaBootstrap = true;
  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault();
    window.kmDeferredInstallPrompt = event;
  });
  if ('serviceWorker' in navigator && window.isSecureContext) {
    window.kmPwaRegistration = navigator.serviceWorker.register('/sw.js', {scope:'/',updateViaCache:'none'});
    window.kmPwaRegistration.catch(error => {
      window.kmPwaRegistrationError = error.message;
      console.warn('공쌤수학 웹앱 등록:', error.message);
    });
  }
})();
