import test from "node:test";
import assert from "node:assert/strict";
import {settle,warmth,coolingTime} from "../src/coffee.mjs";

test("처음 작업실에 들어온 뒤 15분에 걸쳐 김이 사라진다",()=>{
  assert.equal(warmth(0),1);
  assert.ok(warmth(300000)>warmth(600000));
  assert.equal(warmth(coolingTime),0);
  assert.equal(warmth(coolingTime*2),0);
});

test("컵이 흔들려도 액면은 테두리 안에서 움직이고 놓으면 수평으로 돌아간다",()=>{
  let angle=0,velocity=0;
  for(const target of [-8,8,-8,0]){
    for(let n=0;n<240;n++){
      ({angle,velocity}=settle(angle,velocity,target,n===0?2:1/60));
      assert.ok(Math.abs(angle)<=11);
    }
    assert.ok(Math.abs(angle-target)<.01);
  }
});
