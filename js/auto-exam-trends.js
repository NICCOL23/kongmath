import {readPrepData,extractPrepFromHTML,canonicalSchool} from './report-prep-checklist.js?v=3';
const clean=s=>String(s||'').replace(/[\s\u200b\uFEFF]+/g,'').normalize('NFC');
export function subjectOf(r){
  const title=clean(r.title).replace(/Ⅱ/g,'2').replace(/Ⅰ/g,'1').replace(/II/g,'2').replace(/I/g,'1');
  const subjects=[...title.matchAll(/공통수학[12]|미적분[12]|수학[12]|확률과통계|기하|대수/g)].map(m=>m[0]);
  const unique=[...new Set(subjects)];
  return unique.length===1?unique[0]:unique.length===0&&/^중[123]$/.test(r.grade)?'중등수학':'';
}
export function buildAutoPairs(reports,extract=extractPrepFromHTML){
  const groups=new Map(),ids=new Set();
  for(const r of reports){
    if(!r||!/^report-(?:wp-)?\d+$/.test(r.id)||ids.has(r.id))continue;ids.add(r.id);
    if(typeof r.body!=='string'||typeof r.title!=='string'||!r.school||! /^(중|고)[123]$/.test(r.grade)||!/^\d{4}$/.test(String(r.year))||!['1','2'].includes(String(r.term))||!['중간고사','기말고사'].includes(r.exam))continue;
    const subject=subjectOf(r);if(!subject)continue;
    const prep=extract(r.body).filter(p=>p.title&&p.detail);
    const school=canonicalSchool(r.school),key=[school,r.grade,subject].join('|');
    const order=Number(r.year)*4+(Number(r.term)-1)*2+(r.exam==='기말고사'?1:0);
    const item={...r,school,subject,prep,order};groups.set(key,[...(groups.get(key)||[]),item]);
  }
  const pairs=[];
  for(const rows of groups.values()){
    rows.sort((a,b)=>a.order-b.order||a.id.localeCompare(b.id));
    // 같은 시험 구간에 원본이 여러 개면 어느 글이 맞는지 추정하지 않습니다.
    const counts=new Map();for(const r of rows)counts.set(r.order,(counts.get(r.order)||0)+1);
    const safe=rows.filter(r=>counts.get(r.order)===1&&r.prep.length>=2);
    for(let i=1;i<safe.length;i++){
      const before=safe[i-1],after=safe[i];
      if(before.order>=after.order)continue;
      const label=r=>`${r.year}년 ${r.term}학기 ${r.exam}`;
      pairs.push({auto:true,id:'auto-'+before.id+'-'+after.id,school:after.school,grade:after.grade,year:String(after.year),term:String(after.term),subject:after.subject,
        title:`${after.school} ${after.grade} · ${after.subject} · ${label(before)} → ${label(after)}`,
        before:{...before,label:label(before)},after:{...after,label:label(after)}});
    }
  }
  return pairs.sort((a,b)=>b.after.order-a.after.order||a.title.localeCompare(b.title,'ko'));
}
export async function fetchAutoPairs(signal){
  const params=new URLSearchParams({action:'km_exam_reports_data',school:'',grade:'',year:'',term:'',exam:'',report_page:'1'});
  const first=await readPrepData(params,signal),all=[...first.reports];
  for(let page=2;page<=first.pages;page++){params.set('report_page',String(page));const next=await readPrepData(params,signal);if(next.pages!==first.pages||next.total!==first.total||next.page!==page)throw Error('리포트 목록 변경 중');all.push(...next.reports)}
  if(new Set(all.map(r=>r.id)).size!==first.total||all.length!==first.total)throw Error('리포트 전체 확인 필요');
  return buildAutoPairs(all);
}
let catalogue=[],listeners=new Set(),started=false,busy=false,controller;
export function availableTrend(school,grade,year=''){
  return catalogue.find(p=>canonicalSchool(school)===p.school&&grade===p.grade&&(!year||String(year)===p.year));
}
export function trendURL(pair){return 'exam-trend.html?'+new URLSearchParams({school:pair.school,grade:pair.grade,year:pair.year,pair:pair.id,v:'auto-1'})}
export function watchAutoTrends(listener){
  listeners.add(listener);if(started){listener();return}started=true;
  async function refresh(){if(busy||document.hidden)return;busy=true;controller=new AbortController();try{catalogue=await fetchAutoPairs(controller.signal)}catch{catalogue=[]}finally{busy=false;listeners.forEach(fn=>fn())}}
  let timer;const start=()=>{clearInterval(timer);timer=setInterval(refresh,60000)};
  window.addEventListener('online',refresh);document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()});
  window.addEventListener('pagehide',()=>{clearInterval(timer);controller?.abort()});window.addEventListener('pageshow',e=>{if(e.persisted){start();refresh()}});
  start();refresh();
}
