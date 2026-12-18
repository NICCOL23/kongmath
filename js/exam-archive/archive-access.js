// 로컬 데모에서만 바꾸세요. 이 값은 실제 권한 증명이 아닙니다.
export const currentUser = {isLoggedIn:false,role:'guest',approved:false};
export const config = {
  demoMode:true,
  accessMode:'public', // 현재 모든 자료 무료. 향후 제한할 때만 'members' 사용
  cafe24ProductUrl:'', // 실제 결제 페이지가 준비되면 HTTPS 주소 설정
  inquiryUrl:'https://kongmath.com/consultation.html',
  sessionEndpoint:'/api/exam-archive/session',
  downloadEndpoint:'/api/exam-archive/download',
};
export function canDownload(user){if(config.accessMode==='public')return true;return user?.isLoggedIn===true&&(user.role==='premium'||user.role==='admin'||user.approved===true);}
export function safeURL(value){try{const url=new URL(value,location.href);return !url.username&&!url.password&&(url.protocol==='https:'||(url.origin===location.origin&&url.protocol==='http:'))?url:null;}catch{return null;}}
function endpoint(value){const url=safeURL(value);if(!url||url.origin!==location.origin)throw Error('권한 API는 같은 출처의 서버 주소를 사용해 주세요.');return url;}
export async function getCurrentUser(){
  if(config.demoMode)return {...currentUser};
  const response=await fetch(endpoint(config.sessionEndpoint),{credentials:'same-origin',cache:'no-store',signal:AbortSignal.timeout(10000)});
  if(response.status===401)return {isLoggedIn:false,role:'guest',approved:false};
  if(!response.ok)throw Error('회원 상태를 확인하지 못했습니다. 잠시 후 다시 시도해 주세요.');
  return response.json();
}
export async function authorizeDownload(material){
  if(config.accessMode==='public')return {allowed:true,url:material.fullUrl};
  if(config.demoMode){const user=await getCurrentUser();return canDownload(user)?{allowed:true,url:material.fullUrl}:{allowed:false};}
  // 실제 운영은 클라이언트 role/approved를 보내지 않습니다. 서버가 세션·승인·결제를 다시 검증합니다.
  const user=await getCurrentUser();
  if(!user.isLoggedIn)return {allowed:false};
  if(typeof user.csrfToken!=='string'||!user.csrfToken)throw Error('로그인 상태를 다시 확인해 주세요.');
  const response=await fetch(endpoint(config.downloadEndpoint),{method:'POST',credentials:'same-origin',cache:'no-store',headers:{'Content-Type':'application/json','X-CSRF-Token':user.csrfToken},body:JSON.stringify({materialId:material.id}),signal:AbortSignal.timeout(10000)});
  if(response.status===401||response.status===403)return {allowed:false};
  if(!response.ok)throw Error('자료 다운로드를 준비하지 못했습니다. 잠시 후 다시 시도해 주세요.');
  const data=await response.json();
  if(data.allowed!==true||!safeURL(data.downloadUrl))throw Error('다운로드 권한 응답이 올바르지 않습니다.');
  return {allowed:true,url:data.downloadUrl};
}
