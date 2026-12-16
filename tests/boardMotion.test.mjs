import test from "node:test";
import assert from "node:assert/strict";
import {peekHeight,landing} from "../src/boardMotion.mjs";

test("간편 보드 높이와 세 단계 당기기",()=>{
  assert.equal(peekHeight(844),300);
  assert.equal(peekHeight(1000),350);
  assert.ok(peekHeight(320)<320);
  for(const h of [390,568,844,1000]){
    const p=peekHeight(h);
    assert.equal(landing(0,h,p,0),1);
    assert.equal(landing(0,h,h,0),2);
    assert.equal(landing(2,h,p-h,0),1);
    assert.equal(landing(1,h,-p,0),0);
    assert.equal(landing(1,h,h-p,0),2);
  }
});
test("빠른 쓸기는 한 단계 이동하고 작은 떨림은 무시한다",()=>{
  assert.equal(landing(0,844,32,.7),1);
  assert.equal(landing(1,844,32,.7),2);
  assert.equal(landing(2,844,-35,-.6),1);
  assert.equal(landing(1,844,-30,-.55),0);
  assert.equal(landing(1,844,5,2),1);
  assert.equal(landing(0,844,60,.1),0);
});
