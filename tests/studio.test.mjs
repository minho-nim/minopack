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

import {clockText,left,readFocus,toggleFocus} from "../src/focus.mjs";
test("집중 시간은 종료 시각을 기준으로 계산하고 일시정지와 재시작을 지원한다",()=>{
  const start=Date.UTC(2026,11,15,12,0);
  const timer=toggleFocus(readFocus({minutes:5},start),start);
  assert.equal(clockText(left(timer,start+1)),"05:00");
  const paused=toggleFocus(timer,start+61000);
  assert.equal(clockText(left(paused,start+200000)),"03:59");
  const resumed=toggleFocus(paused,start+200000);
  const restored=readFocus(JSON.parse(JSON.stringify(resumed)),start+260000);
  assert.equal(clockText(left(restored,start+260000)),"02:59");
  assert.equal(clockText(left(restored,start+500000)),"00:00");
  assert.equal(left(toggleFocus(restored,start+500000),start+500000),300000);
});
test("집중 시간 설정과 남은 시간을 안전하게 복원한다",()=>{
  assert.equal(clockText(left(readFocus(null,500),500)),"25:00");
  for(const entry of [{minutes:15,end:Infinity},{minutes:15,end:0,remaining:-3},{minutes:15,end:99999999}]){
    assert.equal(clockText(left(readFocus(entry,500),500)),"15:00");
  }
});
