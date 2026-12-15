import test from "node:test";
import assert from "node:assert/strict";
import {matchesApp} from "../src/appSearch.mjs";
const app={name:"NutriFit",category:"건강",short:"식단 기록",description:"식사와 영양 목표"};
test("이름과 분류, 띄어쓰기와 여러 검색어",()=>{
  for(const q of ["", " Nutri Fit ", "건강", "식단기록", "영양 건강", "Ｎｕｔｒｉ"]) assert.ok(matchesApp(app,q));
  assert.ok(!matchesApp(app,"건강 게임"));
});
