import {collectPrepReports,canonicalSchool} from './report-prep-checklist.js?v=3';
import {validatePair,verifyPublicSources} from './exam-trend-validation.js?v=1';
function node(tag,className,text) { const el=document.createElement(tag);if(className)el.className=className;if(text!==undefined)el.textContent=text;return el; }
function sourceURL(pair,report){const url=new URL('reports.html',location.href);url.search=new URLSearchParams({school:pair.school,grade:pair.grade,year:pair.year}).toString();url.hash=report.id;return url.href;}
class ExamTrend extends HTMLElement {
  connectedCallback(){
    if(this.dataset.ready)return;this.dataset.ready='true';
    const select=this.querySelector('[data-trend-choice]'),status=this.querySelector('[data-trend-status]'),content=this.querySelector('[data-trend-content]'),retry=this.querySelector('[data-trend-retry]');
    let pairs=[],controller,version=0,busy=false,timer,checkedAt=0;
    function showPair(pair){
      const fragment=document.createDocumentFragment();
      fragment.append(node('h2','',pair.title),node('p','trend-headline',pair.headline));
      const beforePercent=100*pair.before.writtenPoints/pair.before.totalPoints,afterPercent=100*pair.after.writtenPoints/pair.after.totalPoints;
      const metric=node('div','trend-metric');metric.append(node('p','','서술형·서답형 비중'),node('strong','',beforePercent+'% → '+afterPercent+'%'),node('span','',beforePercent===afterPercent?'변화 없음':(afterPercent-beforePercent>0?'+':'')+(afterPercent-beforePercent)+'%p'));
      fragment.append(metric);
      const columns=node('div','trend-columns');
      for(const side of ['before','after']){
        const report=pair[side],card=node('article','trend-report');card.append(node('h3','',report.label),node('p','trend-date','리포트 등록일 '+report.date));
        card.append(node('p','trend-total','총 '+(report.selectedCount+report.writtenCount)+'문항 · '+report.totalPoints+'점'));
        const list=node('ul','trend-counts');list.append(node('li','','선택형 '+report.selectedCount+'문항 · '+report.selectedPoints+'점'),node('li','',report.writtenLabel+' '+report.writtenCount+'문항 · '+report.writtenPoints+'점'));card.append(list,node('h4','','단원별 배점'));
        const units=node('ul','trend-units');for(const unit of report.units){const li=node('li');const label=node('div','trend-unit-label');label.append(node('span','',unit.name),node('strong','',unit.points+'점'));const track=node('div','trend-track');track.setAttribute('aria-hidden','true');const fill=node('div','trend-fill');fill.style.width=(100*unit.points/report.totalPoints)+'%';track.append(fill);li.append(label,track);units.append(li)}card.append(units);
        card.append(node('h4','','대표적으로 까다로웠던 유형'));const types=node('ul','trend-bullets');report.types.forEach(text=>types.append(node('li','',text)));card.append(types,node('h4','','실수 주의점'));const mistakes=node('ul','trend-bullets');report.mistakes.forEach(text=>mistakes.append(node('li','',text)));card.append(mistakes);
        const link=node('a','trend-source',report.label+' 원본 리포트 보기 →');link.href=sourceURL(pair,report);card.append(link);columns.append(card);
      }
      fragment.append(columns,node('h3','trend-section-title','무엇이 달라졌나요?'));
      const changes=node('div','trend-changes');for(const change of pair.changes){const card=node('article','trend-change');card.append(node('h4','',change.label),node('p','','중간: '+change.before),node('p','','기말: '+change.after),node('p','trend-meaning',change.meaning));changes.append(card)}fragment.append(changes,node('h3','trend-section-title','다음 시험을 준비할 때 이어갈 공부 방법'));
      const study=node('ol','trend-study');for(const item of pair.study){const li=node('li');li.append(node('h4','',item.title),node('p','',item.body));const links=node('div','trend-evidence-links');for(const side of item.sources){const link=node('a','',pair[side].label+' 근거 보기');link.href=sourceURL(pair,pair[side]);links.append(link)}li.append(links);study.append(li)}fragment.append(study,node('p','trend-note','배점·유형·실수 주의점은 공쌤수학원의 해당 원본 분석 자료를 기준으로 정리했습니다. 단원 구성이 다른 두 시험의 결과이며, 이것만으로 난이도 상승·하락이나 다음 시험 출제를 단정하지 않습니다.'));
      content.replaceChildren(fragment);content.hidden=false;
    }
    async function load(){
      const id=++version;controller?.abort();controller=new AbortController();busy=true;retry.hidden=true;content.hidden=true;content.replaceChildren();
      const pair=pairs.find(item=>item.id===select.value);
      if(!pair){status.textContent='해당 학교·학년은 비교할 리포트가 아직 충분하지 않습니다. 준비된 비교 자료를 선택해 주세요.';busy=false;return;}
      status.textContent='원본 리포트의 공개 상태를 확인하고 있습니다.';
      const back=new URL('reports.html',location.href);back.search=new URLSearchParams({school:pair.school,grade:pair.grade,year:pair.year}).toString();document.querySelector('km-practice-header')?.setAttribute('return-to',back.href);
      try{
        const reports=await collectPrepReports({school:pair.school,grade:pair.grade,year:pair.year,term:pair.term,exam:''},controller.signal);
        if(id!==version)return;
        await verifyPublicSources(pair,reports);
        if(id!==version)return;
        showPair(pair);checkedAt=Date.now();status.textContent='공개된 원본 리포트 2건을 확인했습니다.';
      }catch(error){if(id!==version||error.name==='AbortError')return;status.textContent=/원본|공개된/.test(error.message)?error.message:'비교 자료를 불러오지 못했습니다. 잠시 후 다시 확인해 주세요.';retry.hidden=false;}
      finally{if(id===version)busy=false;}
    }
    const start=()=>{clearInterval(timer);timer=setInterval(()=>{if(!document.hidden&&!busy){pairs.length?load():boot()}},300000)};
    select.addEventListener('change',load);retry.addEventListener('click',()=>pairs.length?load():boot());
    document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!busy&&Date.now()-checkedAt>=300000){pairs.length?load():boot()}});window.addEventListener('online',()=>pairs.length?load():boot());window.addEventListener('pagehide',()=>{clearInterval(timer);controller?.abort();version++;busy=false});window.addEventListener('pageshow',event=>{if(event.persisted){start();pairs.length?load():boot()}});
    async function boot(){
      try{
        const response=await fetch('data/exam-trends.json?v=1',{credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(15000)});if(!response.ok)throw Error('비교 목록 오류');const data=await response.json();if(data.version!==1||!Array.isArray(data.pairs)||!data.pairs.length||data.pairs.length>100)throw Error('비교 목록 형식 오류');pairs=data.pairs.map(validatePair);
        const placeholder=node('option','','학교·학년을 선택하세요');placeholder.value='';select.replaceChildren(placeholder);for(const pair of pairs){const option=node('option','',pair.title);option.value=pair.id;select.append(option)}
        const params=new URLSearchParams(location.search),linked=params.has('school')||params.has('grade');
        const chosen=linked?pairs.find(pair=>canonicalSchool(params.get('school')||'')===pair.school&&params.get('grade')===pair.grade&&(!params.get('year')||params.get('year')===pair.year)):pairs[0];select.value=chosen?.id||'';await load();
      }catch{status.textContent='비교 자료 목록을 불러오지 못했습니다. 잠시 후 다시 확인해 주세요.';retry.hidden=false;}
    }
    start();boot();
  }
}
if(!customElements.get('km-exam-trend'))customElements.define('km-exam-trend',ExamTrend);
