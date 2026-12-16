import test from "node:test";
import assert from "node:assert/strict";
import {matchesApp} from "../src/appSearch.mjs";
const app={name:"NutriFit",category:"건강",short:"식단 기록",description:"식사와 영양 목표"};
test("이름과 분류, 띄어쓰기와 여러 검색어",()=>{
  for(const q of ["", " Nutri Fit ", "건강", "식단기록", "영양 건강", "Ｎｕｔｒｉ"]) assert.ok(matchesApp(app,q));
  assert.ok(!matchesApp(app,"건강 게임"));
});

import {companion,searchApps} from "../src/appSearch.mjs";
import {normalize,defaults} from "../src/state.mjs";
const food={...app,id:"nutrifit"};
const gym={...app,name:"MuscleMap",id:"musclemap",short:"운동 기록",description:"루틴",uses:["근력 향상"]};
test("한글 이름, 초성, 목적, 운동 후 식사 구분",()=>{
  for(const q of ["뉴트리핏","ㄴㅌㄹㅍ","점심 기록","운동 후 식사"])
    assert.deepEqual(searchApps([gym,food],q),[food]);
  for(const q of ["운동","ㅁㅅㅁ","근력 향상","헬스"])
    assert.deepEqual(searchApps([food,gym],q),[gym]);
  assert.equal(companion([gym,food],gym.id).app,food);
  assert.equal(companion([gym],gym.id),null);
});
test("마지막으로 연 앱이 Valumin일 때만 샘플 바로가기를 복원",()=>{
  const restore=(recent,lastDemo)=>normalize({...defaults(),recent,lastDemo},["valumin","musclemap"]);
  assert.equal(restore(["valumin"],true).lastDemo,true);
  assert.equal(restore(["musclemap","valumin"],true).lastDemo,undefined);
  assert.equal(restore(["valumin"],"untrusted").lastDemo,undefined);
});
