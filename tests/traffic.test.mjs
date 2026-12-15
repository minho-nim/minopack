import test from "node:test";
import assert from "node:assert/strict";
import {drivePlan,cityRhythm} from "../src/traffic.mjs";

for (const [route,count] of [["bridge",4],["road",3]]) {
  for (const reverse of [false,true]) {
    test(`${route} ${reverse?"역방향":"정방향"} 차량마다 통과 시간이 다르고 한 주기 내내 간격을 유지한다`,()=>{
      for (const phone of [true,false]) {
        const lane=Array.from({length:count},(_,i)=>drivePlan(route,reverse,i,phone));
        assert.equal(new Set(lane.map(c=>c.cycle*c.travel)).size,count);
        assert.equal(new Set(lane.map(c=>c.cycle)).size,1);
        // Sample directed animation progress before applying perspective.
        for (let step=0;step<=1000;step++) {
          const positions=lane.map(({delay,cycle,travel})=>{
            const elapsed=(step/1000-delay/cycle)%1;
            return (reverse?1-elapsed:elapsed)/travel;
          }).filter(x=>x<1).sort((a,b)=>a-b);
          assert.ok(positions.length>=2);
          for(let i=1;i<positions.length;i++) {
            assert.ok(positions[i]-positions[i-1]>.10);
          }
        }
      }
    });
  }
}

test("서울 평일과 주말, 자정 경계에서의 교통과 점등",()=>{
  const monday=Date.UTC(2026,5,15)/86400000;
  const rush=cityRhythm(monday,480);
  assert.ok(rush.traffic>cityRhythm(monday-1,480).traffic);
  assert.ok(rush.traffic>cityRhythm(monday,780).traffic);
  assert.ok(cityRhythm(monday,1200).home>cityRhythm(monday,1200).office);
  assert.ok(cityRhythm(monday,180).home<cityRhythm(monday,1320).home);
  for(const key of ["traffic","office","home"]){
    assert.ok(Math.abs(cityRhythm(monday,1439)[key]-cityRhythm(monday+1,0)[key])<.01);
  }
});
