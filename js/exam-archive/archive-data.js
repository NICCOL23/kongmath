// 기능 확인용 데모입니다. 실제 학교 시험의 문항 수·난이도를 뜻하지 않습니다.
export const schools = ['가야여중','개성중','덕명여중','동중','부산개금고','부산데레사여고','부산동고','부산문현여고','부산성모여고','부산진여고','양정고','진여중','항도중'];
export const materials = [
  {id:'gaya-m2-mid',school:'가야여중',grade:'중2',exam:'1학기 중간',title:'연립방정식·일차함수 변형 연습',questionCount:20,difficulty:'기본·응용',previewUrl:'samples/exam-archive/math-preview.pdf',fullUrl:'samples/exam-archive/math-demo-full.pdf'},
  {id:'gaya-m2-final',school:'가야여중',grade:'중2',exam:'1학기 기말',title:'일차함수 실전 점검',questionCount:24,difficulty:'응용',previewUrl:'samples/exam-archive/math-preview.pdf',fullUrl:'samples/exam-archive/math-demo-full.pdf'},
  {id:'busanjin-h1-mid',school:'부산진여고',grade:'고1',exam:'1학기 중간',title:'다항식·방정식 집중 연습',questionCount:25,difficulty:'기본·응용',previewUrl:'samples/exam-archive/math-preview.pdf',fullUrl:'samples/exam-archive/math-demo-full.pdf'},
  {id:'yangjeong-h1-final',school:'양정고',grade:'고1',exam:'2학기 기말',title:'도형의 방정식 서술형 연습',questionCount:18,difficulty:'응용·심화',previewUrl:'samples/exam-archive/math-preview.pdf',fullUrl:'samples/exam-archive/math-demo-full.pdf'},
  {id:'gaegum-h1-mid',school:'부산개금고',grade:'고1',exam:'2학기 중간',title:'집합·명제 핵심 유형',questionCount:22,difficulty:'기본·응용',previewUrl:'samples/exam-archive/math-preview.pdf',fullUrl:'samples/exam-archive/math-demo-full.pdf'},
  {id:'deokmyeong-m2-final',school:'덕명여중',grade:'중2',exam:'2학기 기말',title:'닮음·피타고라스·확률 연습',questionCount:20,difficulty:'응용',previewUrl:'samples/exam-archive/math-preview.pdf',fullUrl:'samples/exam-archive/math-demo-full.pdf'},
];
const aliases = {'부산덕명여중':'덕명여중','덕명여자중학교':'덕명여중','부산항도중':'항도중','항도중학교':'항도중','개금고':'부산개금고','양정고등학교':'양정고'};
export function canonicalSchool(value=''){const name=value.trim().replace(/\s+/g,'').normalize('NFC');return aliases[name]||name;}
export function filterMaterials(rows,school,grade){const key=canonicalSchool(school);return rows.filter(row=>(!key||canonicalSchool(row.school)===key)&&(!grade||row.grade===grade));}
