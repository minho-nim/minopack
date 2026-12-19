// Only destinations supported by the original app belong here.
export const demo = {id:"valumin", label:"샘플 둘러보기", suffix:"?mode=demo"};

const keywords = new Map([
  ["tool-xlsx-to-pdf","Excel PDF 엑셀 PDF 변환 엑셀pdf xlsx 스프레드시트 여백 방향"],
  ["tool-image","사진 사진편집기 이미지편집기 문서스캐너 문서 스캔 HEIF HEIC exif 개인정보 메타데이터 압축 크기 조절 자르기 회전 모자이크 워터마크 증명사진 리사이즈 확장자 변환 jpeg 100kb 300kb 500kb"],
  ["tool-merge","pdf 병합 합치기 피디에프"],
  ["tool-split","pdf 병합 합치기 문서 병합 사진을 PDF로 이미지pdf 사진pdf 분할 png jpg 페이지 이미지 변환 분리 자르기 나누기 회전 삭제 피디에프 압축 이미지 추출 쪽 번호"],
  ["tool-photos","이미지 PDF 사진 pdf 압축 병합 이미지pdf jpg png"],
  ["tool-text","글자수 줄바꿈 띄어쓰기 찾기 바꾸기 치환 빈 줄 제거"],
  ["tool-qr","QR 코드 qrcode 큐알코드 읽기 스캔 카메라"],
  ["valumin","밸루민 발루민 가계부 지출 등록 소비 등록 구매 본전 구독료 샘플 둘러보기 데모"],
  ["nutrifit","뉴트리핏 뉴트리피트 칼로리 아침 점심 저녁 간식 식사 기록하기 오늘 뭐 먹었지 단백질"],
  ["musclemap","머슬맵 헬스 근력 루틴 만들기 근육 지도 운동 분석 헬스장"],
  ["choicepilot","초이스파일럿 결정 뭐 살까 고민 상담 비교 선택 장애"],
  ["excuseoffice","핑계오피스 변명 지각 사유서 결재문서"],
  ["minfolder","민폴더 미노폴더 파일명 디렉터리 폴더 지도"],
  ["minova","미노바 딜레마 윤리 스토리"],
  ["minsnakey","민스네이키 미니스네이키 레이싱 뱀 그리기"],
  ["minoom","미눔 미룸 인테리어 집 꾸미기 방 꾸미기"],
  ["miniglass","미니글래스 AI 안경 잡기 시험 감독 관찰 추리"],
  ["b2048","2048 당구 퍼즐 빌리어드 숫자 공"]
]);

// These describe the next step, never the user's activity inside an app.
const pairs = new Map([
  ["musclemap",["nutrifit","운동 후 식사 기록"]],
  ["nutrifit",["musclemap","오늘의 운동 확인"]],
  ["choicepilot",["valumin","구매 후 지출 기록"]],
  ["valumin",["choicepilot","다음 구매 고민 정리"]],
  ["excuseoffice",["minfolder","저장한 문서 정리"]],
  ["minova",["minsnakey","손그림 경주로 한 판 더"]],
  ["minsnakey",["minova","스토리 게임 즐기기"]]
]);
export function companion(apps,id){
  const pair=pairs.get(id);
  const app=pair && apps.find(a=>a.id===pair[0]);
  return app ? {app,label:pair[1]} : null;
}
function normalize(text) {
  return text.normalize("NFKC").toLowerCase().replace(/\s+/g, "");
}
function initials(text) {
  return [...text].map(c=>"가"<=c && c<="힣"
    ? "ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ"[Math.floor((c.charCodeAt(0)-44032)/588)] : c).join("");
}
export function matchesApp(app, query) {
  if (!query.trim()) return true;
  if (normalize(query)==="운동후식사" || normalize(query)==="운동후식사기록")return app.id==="nutrifit";
  const fields = [app.name,app.category,app.short,app.description,...(app.uses??[]),keywords.get(app.id)??""];
  const index=fields.map(normalize);
  return query.trim().split(/\s+/).every(word =>
    index.some(field=>field.includes(normalize(word))) ||
    (/^[ㄱ-ㅎ]{2,}$/.test(word) && fields.some(f=>initials(f).includes(word)))
  );
}
/** @template T @param {T[]} apps @returns {T[]} */
export function searchApps(apps,query){
  const key=normalize(query);
  const rank=a=>[a.name,a.short].some(s=>normalize(s).startsWith(key)) ? 0 : 1;
  return apps.filter(a=>matchesApp(a,query)).sort((a,b)=>rank(a)-rank(b));
}
