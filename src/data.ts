export type AppInfo = {id:string;name:string;short:string;category:string;description:string;uses:string[];icon?:string;symbol?:string;color:string;tint:string;url:string};
export const toolEditors=utilities();
export const pdfModes = ["split", "merge", "photos"];
export const catalogTool=(app:AppInfo)=>pdfModes.includes(app.symbol??"")?toolEditors.find(a=>a.symbol==="split")!:app;
export const apps:AppInfo[]=[
{id:'valumin',name:'Valumin',short:'소비 관리',category:'생활',description:'구매한 물건과 구독을 얼마나 썼는지 기록하고, 한 번 쓸 때 드는 비용을 확인해요.',uses:['물건의 사용 횟수와 비용을 함께 확인하고 싶을 때','구독을 얼마나 활용하고 있는지 돌아볼 때'],icon:'valumin.png',color:'#098b6b',tint:'#e8f6f0',url:'https://minho-nim.github.io/Valumin/'},
{id:'nutrifit',name:'NutriFit',short:'식단 기록',category:'건강',description:'식사와 영양 목표를 기록하고, 나만의 밥친구를 키우는 식단 관리 앱이에요.',uses:['매일 먹은 식사를 기록하고 싶을 때','나에게 맞는 영양 목표를 관리할 때'],symbol:'word',color:'#45674a',tint:'#edf5ee',url:'https://minho-nim.github.io/NutriFit-web/'},
{id:'musclemap',name:'MuscleMap',short:'운동 기록',category:'건강',description:'근육 지도와 루틴을 보며 운동 종목, 세트, 휴식 시간을 기록해요.',uses:['운동 루틴과 세트를 기록할 때','쉬는 시간을 챙기며 운동할 때'],symbol:'zap',color:'#537222',tint:'#f0f6df',url:'https://minho-nim.github.io/musclemap/'},
{id:'choicepilot',name:'ChoicePilot',short:'선택 정리',category:'생활',description:'고민과 선택지를 정리하고, 판단 기준과 다음 행동을 구체화해요.',uses:['여러 선택지 사이에서 고민될 때','생각을 정리하고 다음 행동을 정할 때'],symbol:'compass',color:'#516bba',tint:'#eef2ff',url:'https://minho-nim.github.io/ChoicePilot/'},
{id:'excuseoffice',name:'공식 핑계 발급소',short:'상황별 핑계 문서',category:'도구',description:'상황에 맞는 핑계를 공식 문서로 발급하고, 문서를 보관하거나 내보낼 수 있어요.',uses:['재미있는 핑계 문서를 만들고 싶을 때','만든 문서를 보관하거나 공유할 때'],symbol:'file',color:'#8c4658',tint:'#faeef2',url:'https://minho-nim.github.io/excuseoffice/'},
{id:'minfolder',name:'MinFolder',short:'파일 정리',category:'도구',description:'가로 폴더 지도에서 필요한 가지를 펼쳐 보고, 파일명 추천과 드래그로 파일을 정리해요.',uses:['폴더 구조를 한눈에 살펴볼 때','파일 이름과 위치를 정리할 때'],icon:'minfolder.png',color:'#966515',tint:'#fff7df',url:'https://minho-nim.github.io/MinLab/apps/minfolder/'},
{id:'minova',name:'MINOVA',short:'스토리 카드 게임',category:'게임',description:'AI 행정 시스템의 정책을 검토하고, 시민의 권리와 공정성, 안전 사이에서 선택하는 스토리 게임이에요.',uses:['선택에 따라 이어지는 이야기를 즐길 때','정책과 공정성에 관한 질문을 만날 때'],icon:'minova.png',color:'#7660a6',tint:'#f2edfa',url:'https://minho-nim.github.io/MINOVA/'},
{id:'minsnakey',name:'MinSnakey',short:'손그림 경주',category:'게임',description:'직접 그린 뱀으로 여러 코스를 달리고, 친구의 기록에 도전하는 손그림 경주 게임이에요.',uses:['내가 그린 뱀으로 경주하고 싶을 때','친구 기록에 도전하고 싶을 때'],icon:'minsnakey.png',color:'#b24b68',tint:'#fff0f4',url:'https://minho-nim.github.io/MinSnakey/'},
{id:'minoom',name:'minoom',short:'3D 공간 꾸미기',category:'게임',description:'두 개의 방을 둘러보고, 가구를 배치하며 함께 사는 공간을 꾸미는 3D 온라인 하우스예요.',uses:['가구를 배치해 내 공간을 꾸밀 때','함께 사는 온라인 공간을 둘러볼 때'],symbol:'word',color:'#397c79',tint:'#eaf5f3',url:'https://minho-nim.github.io/minoom/'},
{id:'miniglass',name:'MINIGLASS',short:'시험실 관찰 게임',category:'게임',description:'조용한 시험실에서 수험생 28명을 살피고, 직접 확인한 근거로 판단하는 1인칭 감독 게임이에요. PC 브라우저에 맞춰져 있어요.',uses:['관찰과 추리로 푸는 게임을 하고 싶을 때','PC에서 한 판 집중해서 즐길 때'],symbol:'word',color:'#23889a',tint:'#e8f4f6',url:'https://minho-nim.github.io/MINIGLASS/'},
{id:'b2048',name:'2048 당구',short:'숫자 공 퍼즐',category:'게임',description:'당구처럼 공을 쳐서 같은 숫자 공을 합치는 2048 퍼즐이에요. 기록은 이 브라우저에 저장돼요.',uses:['짧게 머리를 식히고 싶을 때','숫자를 합쳐 높은 점수에 도전할 때'],icon:'b2048.png',color:'#2c6bc4',tint:'#eaf1fb',url:'https://minho-nim.github.io/2048-puzzle-billiards/'},...toolEditors.filter(a=>catalogTool(a)===a&&a.symbol!=="csv"&&a.symbol!=="json")];

function utilities():AppInfo[]{
  return [
    ["image","이미지 편집·압축","사진 용량 줄이기","HEIC 변환, 문서 스캔, 영역 편집과 사진 정보 제거를 지원해요.","#297685"],
    ["cutout","배경 제거","사진 누끼 따기","인물이나 물건의 배경을 지우고 투명 PNG로 저장해요.","#32766b"],
    ["ocr","글자 추출 · OCR","사진을 텍스트로","사진에서 한글과 영어를 읽어 복사하거나 글을 정리해요.","#455b87"],
    ["merge","PDF 합치기","문서 병합","PDF마다 필요한 쪽을 골라 원하는 순서로 합쳐요.","#ab5244"],
    ["split","PDF 편집기","편집·합치기·사진 변환","쪽을 편집하거나 여러 PDF를 합치고 사진으로 PDF를 만들어요.","#985450"],
    ["photos","사진을 PDF로","사진 묶기","사진을 압축해 A4에 담고 기존 PDF와 순서대로 합쳐요.","#486b9b"],
    ["xlsx-to-pdf","엑셀을 PDF로","엑셀 표 변환","엑셀 표의 인쇄 범위와 제목 행 반복을 설정해 A4 문서로 만들어요.","#267658"],
    ["scan","여러 장 스캔","검색 가능한 PDF","문서 사진의 모서리와 그림자를 보정하고 검색할 수 있는 PDF로 저장해요.","#365a85"],
    ["zip","ZIP 압축·해제","파일 묶기와 풀기","파일을 묶거나 ZIP에서 필요한 파일을 골라 내려받아요.","#946228"],
    ["csv","CSV 편집기","표 편집","행과 열을 편집하고 구분 기호를 바꿔 저장해요.","#267658"],
    ["json","JSON 편집기","JSON 검사·정렬","문법 오류를 확인하고 들여쓰기와 압축을 적용해요.","#66538b"],
    ["qr","QR 만들기·읽기","큐알 생성","사진이나 카메라로 QR 코드를 읽고 새 코드를 PNG나 SVG로 저장해요.","#344b67"],
    ["text","텍스트 정리","글자 수 세기","단어를 바꾸고 공백과 중복 줄을 정리해 복사하거나 TXT로 저장해요.","#725d8e"]
  ].map(([key,name,short,description,color])=>({
    id:"tool-"+key,name,short,description,color,category:"도구",symbol:key,tint:"#eef4f5",
    uses:["간편 도구",short+"가 필요할 때"],url:import.meta.env.BASE_URL+"#/tools/"+key
  }));
}
