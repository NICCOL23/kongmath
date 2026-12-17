const key = value => String(value || '').trim().replace(/\s+/g,'').normalize('NFC');
export function validatePair(pair) {
  if (!pair || !/^[a-z\d-]+$/.test(pair.id) || !Array.isArray(pair.aliases) || !pair.aliases.includes(pair.school) || !/^(중|고)[123]$/.test(pair.grade) || !/^\d{4}$/.test(pair.year) || !['1','2'].includes(pair.term)) throw new Error('비교 자료 형식 오류');
  for (const name of ['before','after']) {
    const report = pair[name];
    if (!report || !/^report-(?:wp-)?\d+$/.test(report.id) || !/^[a-f\d]{64}$/.test(report.bodyHash) || !/^\d{4}-\d{2}-\d{2}$/.test(report.datetime) || !Array.isArray(report.units) || !report.units.length) throw new Error('리포트 근거 형식 오류');
    const fields = ['selectedCount','selectedPoints','writtenCount','writtenPoints','totalPoints'];
    if (fields.some(field => !Number.isInteger(report[field]) || report[field] < 0) || report.totalPoints <= 0 || report.selectedPoints + report.writtenPoints !== report.totalPoints || report.units.some(unit => typeof unit.name !== 'string' || !Number.isInteger(unit.points) || unit.points < 0) || report.units.reduce((sum,unit)=>sum+unit.points,0) !== report.totalPoints) throw new Error('배점 합계 확인 필요');
  }
  if (pair.before.id === pair.after.id || pair.before.datetime >= pair.after.datetime || pair.before.exam === pair.after.exam) throw new Error('비교할 시험 구분 확인 필요');
  if (!Array.isArray(pair.changes) || !Array.isArray(pair.study)) throw new Error('비교 항목 확인 필요');
  return pair;
}
export async function verifyPublicSources(pair, reports) {
  validatePair(pair);
  const found = [];
  for (const saved of [pair.before,pair.after]) {
    const report = reports.find(item => item.id === saved.id);
    if (!report) throw new Error('공개된 원본 리포트 2건을 확인하지 못해 비교를 표시하지 않습니다.');
    if (!pair.aliases.some(alias => key(alias) === key(report.school)) || report.grade !== pair.grade || String(report.year) !== pair.year || String(report.term) !== pair.term || report.exam !== saved.exam || report.title !== saved.title || report.datetime !== saved.datetime || typeof report.body !== 'string') throw new Error('원본 리포트의 분류가 바뀌어 비교 자료를 확인해야 합니다.');
    const digest = await crypto.subtle.digest('SHA-256',new TextEncoder().encode(report.body));
    const hash = [...new Uint8Array(digest)].map(byte=>byte.toString(16).padStart(2,'0')).join('');
    if (hash !== saved.bodyHash) throw new Error('원본 리포트가 수정되어 비교 자료를 준비 중입니다.');
    found.push(report);
  }
  return found;
}
