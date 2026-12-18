import {schools,materials,canonicalSchool,filterMaterials} from './archive-data.js?v=school-pdfs-1';
import {config,authorizeDownload,safeURL} from './archive-access.js';
import {initSchoolPicker} from './school-picker.js';
const school=document.querySelector('#report-school'),grade=document.querySelector('#report-grade'),form=document.querySelector('#exam-report-search'),results=document.querySelector('#archive-results'),dialog=document.querySelector('#access-dialog'),errorBox=document.querySelector('#archive-error');
initSchoolPicker(schools);
const params=new URLSearchParams(location.search);school.value=canonicalSchool(params.get('school')||'');const requestedGrade=params.get('grade')||'';if([...grade.options].some(o=>o.value===requestedGrade))grade.value=requestedGrade;
function text(tag,value,className){const node=document.createElement(tag);node.textContent=value;if(className)node.className=className;return node;}
let opener=null;
let downloadSequence=0,downloadBusy=false;
function showAccess(material,trigger){
  opener=trigger;
  document.querySelector('#access-selected').textContent=`${material.school} ${material.grade} · ${material.title}`;
  const product=config.cafe24ProductUrl?safeURL(config.cafe24ProductUrl):null;
  const action=document.querySelector('#access-action');action.href=(product||safeURL(config.inquiryUrl)).href;action.textContent=product?'프리미엄 이용권 안내':'학원 문의하기';
  document.querySelector('#access-sale-status').textContent=product?'이용권 구성과 이용 조건을 확인해 주세요.':'프리미엄 이용권은 오픈 준비 중입니다.';
  if(!dialog.open)dialog.showModal();dialog.querySelector('.close-dialog').focus();
}
dialog.querySelector('.close-dialog').addEventListener('click',()=>dialog.close());
dialog.addEventListener('click',event=>{if(event.target!==dialog)return;const r=dialog.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)dialog.close();});
dialog.addEventListener('close',()=>{(opener?.isConnected?opener:grade).focus({preventScroll:true});});
const freeDialog=document.querySelector('#free-open-dialog');
let freeNoticeShown=false;
freeDialog.querySelector('[data-free-close]').addEventListener('click',()=>freeDialog.close(''));
freeDialog.querySelector('[data-free-download]').addEventListener('click',()=>freeDialog.close('download'));
freeDialog.addEventListener('click',event=>{if(event.target!==freeDialog)return;const r=freeDialog.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)freeDialog.close('');});
function confirmFreeDownload(material,trigger){
  if(freeNoticeShown)return Promise.resolve(true);
  freeDialog.returnValue='';
  freeDialog.querySelector('[data-free-material]').textContent=`${material.school} ${material.grade} · ${material.title}`;
  return new Promise(resolve=>{
    freeDialog.addEventListener('close',()=>{
      const accepted=freeDialog.returnValue==='download';
      if(accepted)freeNoticeShown=true;
      if(trigger.isConnected)trigger.focus({preventScroll:true});
      resolve(accepted);
    },{once:true});
    freeDialog.showModal();freeDialog.querySelector('[data-free-download]').focus();
  });
}
async function download(material,button){
  if(downloadBusy)return;
  if(config.accessMode==='public'&&!freeNoticeShown){if(!await confirmFreeDownload(material,button))return;}
  if(downloadBusy)return;
  downloadBusy=true;const sequence=++downloadSequence;
  results.querySelectorAll('button').forEach(node=>node.disabled=true);errorBox.hidden=true;
  try{
    const authorization=await authorizeDownload(material);
    if(sequence!==downloadSequence)return;
    if(!authorization.allowed){showAccess(material,button);return;}
    const url=safeURL(authorization.url);if(!url)throw Error('올바른 다운로드 주소가 아닙니다.');
    const response=await fetch(url,{credentials:url.origin===location.origin?'same-origin':'omit',cache:'no-store',signal:AbortSignal.timeout(30000)});
    if(!response.ok)throw Error('PDF를 다운로드하지 못했습니다.');
    const blob=await response.blob();if(!/application\/pdf/i.test(blob.type)||!(await blob.slice(0,5).text()).startsWith('%PDF-'))throw Error('서버에서 PDF 파일을 받지 못했습니다.');
    if(sequence!==downloadSequence)return;
    const objectURL=URL.createObjectURL(blob),link=document.createElement('a');link.href=objectURL;link.download=`${material.school}-${material.grade}-${material.id}.pdf`;document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(objectURL),60000);
  }catch(error){if(sequence!==downloadSequence)return;errorBox.textContent=error.message||'자료를 불러오지 못했습니다.';errorBox.hidden=false;}
  finally{downloadBusy=false;results.querySelectorAll('button').forEach(node=>node.disabled=false);}
}
function render(){
  downloadSequence++;
  const rows=filterMaterials(materials,school.value,grade.value);results.replaceChildren();errorBox.hidden=true;
  for(const material of rows){
    const card=text('article','','material-card'),top=text('div','','card-top');top.append(text('span',`${material.school} · ${material.grade}`,'school-badge'),text('span',material.exam,'exam-kind'));
    const heading=text('h3',material.title);heading.id=`material-${material.id}`;card.setAttribute('aria-labelledby',heading.id);
    const meta=text('p','','material-meta');meta.append(text('span',`${material.questionCount}문항`),text('span',material.difficulty));
    const actions=text('div','','card-actions'),preview=text('a','문제 미리보기 (1p)','button outline');const previewURL=safeURL(material.previewUrl);if(previewURL)preview.href=previewURL.href;preview.target='_blank';preview.rel='noopener';preview.setAttribute('aria-label',`${material.school} ${material.grade} ${material.title} 무료 맛보기 PDF 새 탭`);
    const full=text('button',config.accessMode==='public'?'전체 문제·해설 PDF 무료 다운로드':'전체 문제·해설 PDF 다운로드','button primary');full.type='button';full.disabled=downloadBusy;full.setAttribute('aria-label',`${material.title} 전체 문제·해설 PDF${config.accessMode==='public'?' 무료':''} 다운로드`);full.addEventListener('click',()=>download(material,full));
    actions.append(preview,full);card.append(top,heading,meta,text('p',material.sourceLabel||'리포트 참고 창작문제 · 정답·해설 포함','sample-badge'),actions);results.append(card);
  }
  document.querySelector('#archive-count').textContent=`자료 ${rows.length}개`;document.querySelector('#archive-empty').hidden=rows.length>0;
}
form.addEventListener('submit',e=>{e.preventDefault();render();});school.addEventListener('change',render);school.addEventListener('input',render);grade.addEventListener('change',render);form.addEventListener('reset',()=>requestAnimationFrame(render));render();
