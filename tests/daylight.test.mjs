import test from "node:test";
import assert from "node:assert/strict";
import { solarTimes, sunlight } from "../src/daylight.mjs";
test("서울 하절기와 동절기 일출, 일몰",()=>{
 const summer=solarTimes(Date.parse("2026-06-21T03:00Z"));
 const winter=solarTimes(Date.parse("2026-12-21T03:00Z"));
 assert.ok(summer.rise<330 && summer.set>1160);
 assert.ok(winter.rise>450 && winter.set<1050);
});
test("일출·일몰 전후 밝기 연속성",()=>{
 const light=m=>sunlight(m,360,1080);
 assert.equal(light(720).night,0);
 assert.equal(light(0).night,1);
 assert.equal(light(1080).gold,1);
 for(let m=1;m<1440;m++){
  const diff=light(m).night-light(m-1).night;
  assert.ok(Math.abs(diff)<.014);
  assert.ok(m<720?diff<=0:diff>=0);
 }
});
test("새벽과 아침, 저녁 빛은 서로 다른 시간에 부드럽게 변한다", () => {
  const light = m => sunlight(m, 360, 1080);
  assert.equal(light(337).dawn, 1);
  assert.equal(light(385).morning, 1);
  assert.equal(light(1080).sunset, 1);
  for (const key of ["dawn","morning","sunset","gold"]) {
    assert.equal(light(0)[key], 0);
    assert.equal(light(720)[key], 0);
    for (let m=1; m<1440; m++)
      assert.ok(Math.abs(light(m)[key] - light(m-1)[key]) < .04);
  }
});
