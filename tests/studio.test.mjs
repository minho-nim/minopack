import test from "node:test";
import assert from "node:assert/strict";
import {readLevels,stepLevel} from "../src/studioLevels.mjs";
test("작업실 조명과 커튼을 따로 복원하고 잘못된 값은 제한한다",()=>{
  assert.deepEqual(readLevels({lamp:37,curtain:62}),{lamp:37,curtain:62});
  assert.deepEqual(readLevels({lamp:-4,curtain:149}),{lamp:0,curtain:100});
  assert.deepEqual(readLevels({lamp:"60",curtain:null}),{lamp:0,curtain:0});
});
test("키보드로 5%씩 조절하고 처음과 끝으로 이동한다",()=>{
  assert.equal(stepLevel(99,"ArrowUp"),100);
  assert.equal(stepLevel(3,"ArrowLeft"),0);
  assert.equal(stepLevel(30,"ArrowRight"),35);
  assert.equal(stepLevel(30,"Home"),0);
  assert.equal(stepLevel(30,"End"),100);
});
