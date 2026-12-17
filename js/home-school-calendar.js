(() => {
  const select = document.getElementById('home-report-school');
  if (!select) return;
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
      if (document.activeElement === select) return;
      const placeholder = new Option('학교를 선택하세요', '');
      placeholder.disabled = true;
      placeholder.selected = !selected;
      select.replaceChildren(placeholder, ...schools.map(name => new Option(name, name)));
      if (schools.includes(selected)) select.value = selected;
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
})();
