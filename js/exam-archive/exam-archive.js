import {schools,canonicalSchool,filterMaterials} from './archive-data.js?v=school-pdfs-1';
import {config,authorizeDownload,safeURL} from './archive-access.js';
import {initSchoolPicker} from './school-picker.js';
const school=document.querySelector('#report-school'),grade=document.querySelector('#report-grade'),form=document.querySelector('#exam-report-search'),results=document.querySelector('#archive-results'),dialog=document.querySelector('#access-dialog'),errorBox=document.querySelector('#archive-error');
initSchoolPicker(schools);
let materials=[],loading=true,refreshing=false;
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
async function openPDF(material){
  const url=safeURL(material.fullUrl);if(!url)return;
  const popup=window.open('about:blank','_blank');
  if(!popup){errorBox.textContent='새 화면이 차단되었습니다. 브라우저에서 팝업을 허용해 주세요.';errorBox.hidden=false;return;}
  try{
    const response=await fetch(url.href,{credentials:url.origin===location.origin?'same-origin':'omit',cache:'no-store',signal:AbortSignal.timeout(30000)});
    if(!response.ok)throw Error('PDF를 화면에 열지 못했습니다.');
    const blob=await response.blob();if(!/application\/pdf/i.test(blob.type)||!(await blob.slice(0,5).text()).startsWith('%PDF-'))throw Error('서버에서 PDF 파일을 받지 못했습니다.');
    const objectURL=URL.createObjectURL(blob);
    popup.document.open();
    popup.document.write(`<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>문제·정답·해설 보기</title><style>html,body{height:100%;margin:0;background:#eef2f6;font-family:system-ui,"Malgun Gothic",sans-serif}body{display:flex;flex-direction:column}.toolbar{height:58px;box-sizing:border-box;display:flex;align-items:center;justify-content:space-between;gap:12px;padding:8px 14px;background:#163454;color:#fff;font-size:15px;font-weight:700}.close{border:1px solid #fff;border-radius:6px;padding:8px 16px;background:#fff;color:#163454;font:inherit;cursor:pointer}.pdf{width:100%;flex:1;border:0;background:#fff}</style></head><body><div class="toolbar"><span>문제·정답·해설 보기</span><button class="close" id="close-viewer" type="button">닫기</button></div><iframe class="pdf" title="문제·정답·해설 PDF" src="${objectURL}"></iframe></body></html>`);
    popup.document.close();
    popup.document.querySelector('#close-viewer').addEventListener('click',()=>popup.close());
    popup.document.querySelector('#close-viewer').focus();
    setTimeout(()=>URL.revokeObjectURL(objectURL),60000);
  }catch(error){popup.close();errorBox.textContent=error.message||'PDF를 화면에 열지 못했습니다.';errorBox.hidden=false;}
}
function render(){
  downloadSequence++;
  const rows=filterMaterials(materials,school.value,grade.value);results.replaceChildren();errorBox.hidden=true;
  for(const material of rows){
    const card=text('article','','material-card'),top=text('div','','card-top');top.append(text('span',`${material.school} · ${material.grade}`,'school-badge'),text('span',material.exam,'exam-kind'));
    const heading=text('h3',material.title);heading.id=`material-${material.id}`;card.setAttribute('aria-labelledby',heading.id);
    const meta=text('p','','material-meta');if(material.questionCount)meta.append(text('span',`${material.questionCount}문항`));if(material.difficulty)meta.append(text('span',material.difficulty));
    const actions=text('div','','card-actions'),preview=text('a','맛보기 PDF','button outline');const previewURL=safeURL(material.previewUrl);if(previewURL)preview.href=previewURL.href;preview.target='_blank';preview.rel='noopener';preview.setAttribute('aria-label',`${material.school} ${material.grade} ${material.title} 무료 맛보기 PDF 새 탭`);
    const view=text('a','화면에서 보기','button outline');const viewURL=safeURL(material.fullUrl);if(viewURL)view.href=viewURL.href;view.target='_blank';view.rel='noopener';view.setAttribute('aria-label',`${material.school} ${material.grade} ${material.title} 전체 문제·해설 PDF 화면에서 보기`);view.addEventListener('click',event=>{event.preventDefault();openPDF(material);});
    const full=text('button',config.accessMode==='public'?'전체 문제·해설 PDF 무료 다운로드':'전체 문제·해설 PDF 다운로드','button primary');full.type='button';full.disabled=downloadBusy;full.setAttribute('aria-label',`${material.title} 전체 문제·해설 PDF${config.accessMode==='public'?' 무료':''} 다운로드`);full.addEventListener('click',()=>download(material,full));
    actions.append(preview,view,full);card.append(top,heading,meta,text('p',material.sourceLabel||'수학 연습문제 · 정답·해설 포함','sample-badge'),actions);results.append(card);
  }
  document.querySelector('#archive-count').textContent=loading?'자료 불러오는 중…':`자료 ${rows.length}개`;document.querySelector('#archive-empty').hidden=loading||rows.length>0;
}
form.addEventListener('submit',e=>{e.preventDefault();render();});school.addEventListener('change',render);school.addEventListener('input',render);grade.addEventListener('change',render);form.addEventListener('reset',()=>requestAnimationFrame(render));render();
async function refreshMaterials(){
  if(refreshing||downloadBusy||freeDialog.open||dialog.open)return;
  refreshing=true;
  try{
    const response=await fetch('https://kongmath.mycafe24.com/wp-json/kongmath/v1/exam-archive',{cache:'no-store',credentials:'omit',signal:AbortSignal.timeout(20000)});
    if(!response.ok)throw Error('자료실을 불러오지 못했습니다. 잠시 후 새로고침해 주세요.');
    const data=await response.json();
    if(downloadBusy||freeDialog.open||dialog.open)return;
    if(data.freeOpen!==true||!Array.isArray(data.materials))throw Error('무료 자료실 정보를 확인하지 못했습니다.');
    const next=data.materials.filter(row=>row&&typeof row.id==='string'&&typeof row.school==='string'&&typeof row.grade==='string'&&typeof row.title==='string'&&safeURL(row.previewUrl)&&safeURL(row.fullUrl));
    if(next.length!==data.materials.length)throw Error('자료 주소를 확인하지 못했습니다.');
    const changed=JSON.stringify(next)!==JSON.stringify(materials);materials=next;loading=false;
    if(changed||!results.children.length)render();
  }catch(error){if(downloadBusy||freeDialog.open||dialog.open)return;materials=[];loading=false;render();document.querySelector('#archive-empty').hidden=true;errorBox.textContent=error.message;errorBox.hidden=false;}
  finally{refreshing=false;}
}
refreshMaterials();
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshMaterials();});
setInterval(()=>{if(!document.hidden)refreshMaterials();},60000);
