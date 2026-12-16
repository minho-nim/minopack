import test from "node:test";
import assert from "node:assert/strict";
import {advanceDrops} from "../src/rainGlass.mjs";
const drop=(x,y,r)=>({x,y,r,v:0,seed:0});
test("맞닿은 두 방울은 부피를 보존하고 커지면 흐른다",()=>{
  const drops=advanceDrops([drop(42,30,3),drop(40,31,3),drop(65,30,1)],0,100,0,0);
  assert.equal(drops.length,2);
  assert.ok(Math.abs(drops[0].r**3-54)<1e-8);
  advanceDrops(drops,.04,100,0,0);
  assert.ok(drops[0].v>0);
  assert.equal(drops[1].v,0);
});
test("창 아래로 빠진 방울은 정리된다",()=>{
  assert.equal(advanceDrops([drop(6,105,4)],.04,100,0,0).length,0);
});
