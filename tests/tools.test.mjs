import test from "node:test";
import assert from "node:assert/strict";
import {pages,cleanText} from "../src/tools/pages.mjs";
test("쪽 범위와 순서, 중복과 잘못된 값",()=>{
  assert.deepEqual(pages("4, 1-3, 1",4),[3,0,1,2]);
  for(const s of ["","0","2-1","4-9","1,","x"])assert.throws(()=>pages(s,4));
});
test("줄바꿈을 보존하고 공백 정리 후 중복 제거",()=>{
  assert.equal(cleanText(" a   b \na b\n\n다",true,true),"a b\n\n다");
});
