import test from 'node:test';import assert from 'node:assert/strict';import{normalize,move,opened,defaults}from'../src/state.mjs';
const ids=['valumin','nutrifit','musclemap','choicepilot'];
test('백업은 알려진 앱만 중복 없이 복원하고 빈 키트를 보존한다',()=>{assert.deepEqual(normalize({version:1,pinned:['valumin','unknown','valumin'],recent:['nutrifit','nutrifit'],theme:'dark'},ids),{version:1,pinned:['valumin'],recent:['nutrifit'],theme:'dark'});assert.deepEqual(normalize({...defaults(),pinned:[]},ids).pinned,[])});
test('잘못된 백업 형식은 기존 키트를 덮어쓰지 않도록 거부한다',()=>{for(const x of [null,{}, {version:2,pinned:[],recent:[],theme:'light'},{version:1,pinned:'bad',recent:[],theme:'light'}])assert.throws(()=>normalize(x,ids))});
test('순서 이동은 끝을 넘지 않고 다른 앱 순서를 보존한다',()=>{assert.deepEqual(move(ids,'nutrifit',1),['valumin','musclemap','nutrifit','choicepilot']);assert.deepEqual(move(ids,'valumin',-1),ids);assert.deepEqual(move(ids,'unknown',1),ids)});
test('최근 실행은 중복 없이 최신순으로 최대 6개다',()=>{assert.deepEqual(opened(['a','b','c'],'b'),['b','a','c']);assert.equal(opened(['a','b','c','d','e','f'],'g').length,6)});
