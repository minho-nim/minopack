import test from "node:test";
import assert from "node:assert/strict";
import {seoulDay,foliage,seasonLayers} from "../src/season.mjs";

test("서울 자정에 날짜를 바꾸고 윤일과 새해 경계를 자연스럽게 잇는다",()=>{
  const jan=seoulDay(Date.parse("2026-12-31T15:00:00Z"));
  assert.equal(jan-1,seoulDay(Date.parse("2026-12-31T14:59:59Z")));
  assert.deepEqual(foliage(jan),foliage(jan-1));
  const start=seoulDay(Date.parse("2028-01-01"));
  for(let i=start;i<start+366;i++) {
    const previous=foliage(i-1);
    assert.ok(foliage(i).every((value,j)=>Math.abs(value-previous[j])<4));
  }
});
test("봄은 밝게, 가을은 붉게, 겨울은 채도를 낮춘다",()=>{
  const sample=date=>foliage(seoulDay(Date.parse("2026-"+date)));
  assert.ok(sample("04-15")[1]>sample("07-01")[1]);
  assert.ok(sample("10-30")[0]>sample("09-01")[0]);
  assert.ok(sample("12-25")[3]>sample("10-30")[3]);
});

test("서울 날짜에 맞는 계절 원화와 환절기 혼합",()=>{
  const plates = date => seasonLayers(seoulDay(Date.parse("2026-"+date)));
  for (const [date,name] of [["04-10","spring"],["07-10","seoul"],["10-30","autumn"],["12-20","winter"]])
    assert.deepEqual(plates(date),[{name,opacity:1}]);
  const autumn=plates("10-05");
  assert.deepEqual(autumn.map(p=>p.name),["seoul","autumn"]);
  assert.ok(autumn[1].opacity>0 && autumn[1].opacity<1);
});

import {blossom} from "../src/season.mjs";
test("벚꽃은 윤년에도 4월 초에 가장 짙고 봄 이외에는 보이지 않는다",()=>{
  for(const year of [2026,2028]){
    const day=Date.UTC(year,3,8)/86400000;
    assert.equal(blossom(day),1);
    assert.ok(blossom(day+6)>.5);
    assert.equal(blossom(day+15),0);
    assert.equal(blossom(day-90),0);
  }
});

import {parkSeason} from "../src/season.mjs";
test("꽃잎과 녹음, 낙엽은 서울 계절에 맞추고 눈이 올 때는 숨긴다",()=>{
 const park=(date,snow=false)=>parkSeason(seoulDay(Date.parse("2026-"+date)),snow);
 assert.equal(park("04-08").petals,1);
 assert.equal(park("07-16").canopy,1);
 assert.equal(park("11-03").maple,1);
 assert.deepEqual(park("11-03",true),park("12-31"));
});
