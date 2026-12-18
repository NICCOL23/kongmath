(() => {
'use strict';
  const schools = [
    ['7181070', '가야여자중학교', '가야여중'],
    ['7181084', '부산개성중학교', '개성중', '부산개성중'],
    ['7181101', '덕명여자중학교', '덕명여중', '부산덕명여중'],
    ['7181105', '부산동중학교', '동중', '부산동중'],
    ['7150084', '개금고등학교', '부산개금고', '개금고'],
    ['7150131', '데레사여자고등학교', '부산데레사여고', '데레사여고'],
    ['7150138', '부산동고등학교', '부산동고', '동고'],
    ['7150098', '문현여자고등학교', '부산문현여고', '문현여고'],
    ['7150149', '성모여자고등학교', '부산성모여고', '성모여고'],
    ['7150142', '부산진여자고등학교', '부산진여고', '진여고'],
    ['7181108', '항도중학교', '부산항도중', '항도중'],
    ['7150152', '양정고등학교', '양정고', '부산양정고'],
    ['7181089', '부산진여자중학교', '진여중', '부산진여중'],
  ];
  const normalize = value => value.replace(/\s+/g, '').normalize('NFC');
  const findSchool = value => schools.find(([, name, ...aliases]) =>
    [name, ...aliases].some(alias => normalize(alias) === normalize(value)));
  const koreaToday = () => new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(new Date());
  const calendarDate = date => date.toISOString().slice(0, 10).replaceAll('-', '');
  const isExam = row => /고사|지필|정기시험/.test(row.EVENT_NM) &&
    !/모의|학력|수능|대학수학능력|듣기/.test(row.EVENT_NM);
  function examCountdown(date, today) {
    const day = value => Date.UTC(Number(value.slice(0, 4)), Number(value.slice(4, 6)) - 1, Number(value.slice(6, 8)));
    const days = Math.round((day(date) - day(today)) / 86400000);
    return days > 0 ? 'D-' + days + ' · ' + days + '일 남음' : days === 0 ? 'D-day · 오늘 시험' : '지난 시험 일정';
  }
  async function queryRange(school, from, to, signal) {
    const params = new URLSearchParams({ Type: 'json', ATPT_OFCDC_SC_CODE: 'C10',
      SD_SCHUL_CODE: school[0], AA_FROM_YMD: calendarDate(from), AA_TO_YMD: calendarDate(to) });
    const response = await fetch('https://open.neis.go.kr/hub/SchoolSchedule?' + params,
      { credentials: 'omit', cache: 'no-store', signal: AbortSignal.any([signal, AbortSignal.timeout(15000)]) });
    if (!response.ok) throw new Error('일정 서버 응답 오류');
    const data = await response.json();
    if (data.RESULT?.CODE === 'INFO-200') return { rows: [], complete: true };
    const head = data.SchoolSchedule?.[0]?.head;
    const count = head?.[0]?.list_total_count;
    const rows = data.SchoolSchedule?.[1]?.row;
    if (head?.[1]?.RESULT?.CODE !== 'INFO-000' || !Number.isInteger(count) ||
        !Array.isArray(rows) || rows.some(row => row.SD_SCHUL_CODE !== school[0] ||
          row.ATPT_OFCDC_SC_CODE !== 'C10' || typeof row.EVENT_NM !== 'string' ||
          !/^\d{8}$/.test(row.AA_YMD) || row.AA_YMD < calendarDate(from) || row.AA_YMD > calendarDate(to))) {
      throw new Error('일정 형식 확인 필요');
    }
    // 공개 미리보기 응답의 5행 제한은 날짜 범위를 나누어 보완합니다.
    if (count > rows.length && from.getTime() !== to.getTime()) {
      const days = Math.round((to - from) / 86400000);
      const middle = new Date(from.getTime() + Math.floor(days / 2) * 86400000);
      const left = await queryRange(school, from, middle, signal);
      const right = await queryRange(school, new Date(middle.getTime() + 86400000), to, signal);
      return { rows: [...left.rows, ...right.rows], complete: left.complete && right.complete };
    }
    return { rows, complete: count === rows.length };
  }


  const schoolInput=document.getElementById('report-school'),gradeInput=document.getElementById('report-grade'),form=document.getElementById('exam-report-search');
  const box=document.getElementById('school-calendar'),output=document.getElementById('report-exam-dday');
  if(!schoolInput||!gradeInput||!form||!box||!output)return;
  let version=0,controller,inputTimer,timer,busy=false;
  const isScheduleReportMode = () => new URL(location.href).searchParams.get('mode') === 'schedule' || window.kmReportMode === 'schedule';
  function show(value,detail=''){
    output.textContent=value;output.title=detail||value;output.setAttribute('aria-label','시험 D-day: '+(detail||value));
    output.classList.toggle('report-dday-value--message',!/^D-/.test(value)&&value!=='D-day');
  }
  function invalidate(){version++;controller?.abort();box.setAttribute('aria-busy','false');busy=false;show('—','학교와 학년을 선택해 주세요');}
  async function load(){
    if (isScheduleReportMode()) { controller?.abort(); busy=false; box.setAttribute('aria-busy','false'); return; }
    const id=++version;controller?.abort();controller=new AbortController();const signal=controller.signal;busy=false;box.setAttribute('aria-busy','false');
    const school=findSchool(schoolInput.value.trim()),grade=gradeInput.value;
    if(!schoolInput.value.trim()||!grade){show('—','학교와 학년을 선택해 주세요');return;}
    if(!school){show('연결 정보 없음');return;}
    if(!/^(중|고)[123]$/.test(grade)||grade[0] !== (school[0].startsWith('715')?'고':'중')){show('학년 확인');return;}
    if(document.hidden){show('—');return;}
    busy=true;box.setAttribute('aria-busy','true');show('확인 중…');
    const today=koreaToday().replaceAll('-',''),[year,month]=koreaToday().slice(0,7).split('-').map(Number);
    const field={1:'ONE_GRADE_EVENT_YN',2:'TW_GRADE_EVENT_YN',3:'THREE_GRADE_EVENT_YN'}[grade.slice(-1)];
    try{
      for(let offset=0;offset<12;offset++){
        const result=await queryRange(school,new Date(Date.UTC(year,month-1+offset,1)),new Date(Date.UTC(year,month+offset,0)),signal);
        if(signal.aborted||id!==version)return;
        if(!result.complete)throw Error('일정 일부 누락');
        const exams=result.rows.filter(r=>isExam(r)&&r.AA_YMD>=today&&r[field]!=='N').sort((a,b)=>a.AA_YMD.localeCompare(b.AA_YMD));
        if(exams.length){const exam=exams[0],value=examCountdown(exam.AA_YMD,today).split(' · ')[0];show(value,school[1]+' '+grade+' · '+exam.AA_YMD.slice(0,4)+'.'+exam.AA_YMD.slice(4,6)+'.'+exam.AA_YMD.slice(6)+' · '+exam.EVENT_NM);return;}
      }
      if(id===version)show('예정 시험 없음');
    }catch{if(id===version&&!signal.aborted)show('일정 확인 불가','일정 조회에 실패했습니다. D-day 박스를 눌러 다시 확인할 수 있습니다.');}
    finally{if(id===version){busy=false;box.setAttribute('aria-busy','false');}}
  }
  schoolInput.addEventListener('input',()=>{clearTimeout(inputTimer);invalidate();inputTimer=setTimeout(load,400)});
  schoolInput.addEventListener('change',()=>{clearTimeout(inputTimer);load()});gradeInput.addEventListener('change',()=>{clearTimeout(inputTimer);load()});
  form.addEventListener('submit',()=>{clearTimeout(inputTimer);load()});form.addEventListener('reset',()=>{clearTimeout(inputTimer);invalidate();requestAnimationFrame(load)});
  output.addEventListener('click',()=>{if(!busy)load()});
  const refresh=()=>{if(!document.hidden&&!busy)load()};
  const start=()=>{clearInterval(timer);timer=setInterval(refresh,300000)};
  document.addEventListener('visibilitychange',refresh);window.addEventListener('online',refresh);
  window.addEventListener('pagehide',()=>{clearInterval(timer);clearTimeout(inputTimer);invalidate()});window.addEventListener('pageshow',e=>{if(e.persisted){start();load()}});
  window.addEventListener('km:report-mode-change', load);
  start();load();

})();
