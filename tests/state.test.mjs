import test from 'node:test';import assert from 'node:assert/strict';import{normalize,move,opened,defaults,boardLayout,boardOrder,cardStyle}from'../src/state.mjs';
const ids=['valumin','nutrifit','musclemap','choicepilot'];
test('백업은 알려진 앱만 중복 없이 복원하고 빈 키트를 보존한다',()=>{assert.deepEqual(normalize({version:1,pinned:['valumin','unknown','valumin'],recent:['nutrifit','nutrifit'],theme:'dark'},ids),{version:1,pinned:['valumin'],recent:['nutrifit'],theme:'dark'});assert.deepEqual(normalize({...defaults(),pinned:[]},ids).pinned,[])});
test('잘못된 백업 형식은 기존 키트를 덮어쓰지 않도록 거부한다',()=>{for(const x of [null,{}, {version:2,pinned:[],recent:[],theme:'light'},{version:1,pinned:'bad',recent:[],theme:'light'}])assert.throws(()=>normalize(x,ids))});
test('순서 이동은 끝을 넘지 않고 다른 앱 순서를 보존한다',()=>{assert.deepEqual(move(ids,'nutrifit',1),['valumin','musclemap','nutrifit','choicepilot']);assert.deepEqual(move(ids,'valumin',-1),ids);assert.deepEqual(move(ids,'unknown',1),ids)});
test('최근 실행은 중복 없이 최신순으로 최대 6개다',()=>{assert.deepEqual(opened(['a','b','c'],'b'),['b','a','c']);assert.equal(opened(['a','b','c','d','e','f'],'g').length,6)});
test('대시보드 순서 복원 시 알 수 없는 그룹과 중복을 제거하고 누락된 그룹은 보충한다',()=>{
 const saved={...defaults(),board:{groups:['게임','게임','기타','건강'],compact:true}};
 assert.deepEqual(normalize(saved,ids).board,{groups:['게임','건강','생활','도구'],compact:true});
 assert.deepEqual(normalize({...saved,board:{groups:null,compact:'false'}},ids).board,{groups:['생활','건강','도구','게임'],compact:false});
});
test('그룹별 설정이 없는 카드는 전체 설정을 따르고 잘못된 값은 무시한다',()=>{
 const board=boardLayout({compact:true,favoriteAt:2,cards:{도구:{size:'크게'},게임:{info:'설명'},건강:{hidden:'예'},기타:{hidden:true}}});
 assert.deepEqual(boardOrder(board),['생활','건강','즐겨찾기','도구','게임']);
 assert.deepEqual(board.cards,{도구:{size:'크게'},게임:{info:'설명'}});
 assert.deepEqual(cardStyle(board,'도구'),{size:'크게',info:'이름',hidden:false});
 assert.deepEqual(cardStyle(board,'게임'),{size:'작게',info:'설명',hidden:false});
 assert.deepEqual(cardStyle(boardLayout(), '생활'),{size:'기본',info:'요약',hidden:false});
});
test('이전 PDF 도구를 고정한 순서와 폴더를 유지하며 중복을 합친다',()=>{
 const old=['tool-photos','valumin','tool-merge','tool-split'];
 const result=normalize({...defaults(),recent:old,pinned:old,folders:[{name:'업무',ids:old}]},[...ids,'tool-split']);
 for(const list of [result.pinned,result.recent,result.folders[0].ids])assert.deepEqual(list,['tool-split','valumin']);
});
