import test from "node:test";
import assert from "node:assert/strict";
import {openingPlate,syncStart} from "../src/launch.mjs";
import {sceneDay} from "../src/scenery.mjs";

test("첫 화면도 선택한 계절과 서울 날짜를 따른다",()=>{
  for(const [choice,name] of Object.entries({봄:"spring",여름:"seoul",가을:"autumn",겨울:"winter"})){
    assert.equal(openingPlate(sceneDay(choice,0)),name);
  }
  assert.equal(openingPlate(Date.UTC(2026,11,15)/86400000),"winter");
});
test("같은 차선은 공통 시작 시각을 쓰고 날씨가 바뀌어도 다시 시작하지 않는다",()=>{
  const motion=()=>({effect:{getTiming:()=>({duration:25000})}});
  const a=motion(),b=motion(),later=motion(),reverse=motion();
  const now=Date.UTC(2026,11,15,4,24,8);
  syncStart(a,now,1);syncStart(b,now,1);
  assert.equal(a.currentTime,b.currentTime);
  syncStart(later,now+3000,1);
  assert.equal((later.currentTime-a.currentTime+25000)%25000,3000);
  syncStart(a,now+5000,.8);
  assert.equal(a.currentTime,b.currentTime);
  syncStart(reverse,now,-1);
  assert.ok(reverse.currentTime>0);
});
