import test from "node:test";
import assert from "node:assert/strict";
import { dryingRoad, atmosphere, sceneDensity, motionRates, precipitationMotion } from "../src/weather.mjs";
test("서울 날씨 코드와 강수 종류", () => {
  for (const [code, kind] of [
    [0, "맑음"],
    [1, "구름 조금"],
    [2, "구름 많음"],
    [3, "흐림"],
    [48, "안개"],
    [51, "비"],
    [67, "비"],
    [80, "비"],
    [77, "눈"],
    [85, "눈"],
    [99, "뇌우"],
  ]) {
    const sky = atmosphere({ weather_code: code });
    assert.equal(sky.kind, kind);
    assert.equal(sky.strength > 0, code >= 51);
  }
  assert.equal(atmosphere(null).kind, "");
  assert.equal(atmosphere({ weather_code: 100 }).strength, 0);
});
test("강수량과 풍속, 구름량에 맞춘 효과", () => {
  const light = atmosphere({
    weather_code: 61,
    precipitation: 0.1,
    wind_speed_10m: 2,
  });
  const heavy = atmosphere({
    weather_code: 61,
    precipitation: 4,
    wind_speed_10m: 56,
    cloud_cover: 96,
  });
  assert.ok(heavy.strength > light.strength && heavy.wind > light.wind);
  assert.equal(heavy.strength, 1);
  assert.equal(heavy.cloud, 0.96);
  assert.equal(heavy.wind, 1);
});
test("작은 화면에서는 물결과 강수 입자 수를 제한한다", () => {
  assert.equal(sceneDensity(0, true).drops, 0);
  const compact = sceneDensity(1, true);
  assert.ok(compact.drops > sceneDensity(.15, true).drops);
  assert.ok(compact.drops <= 48);
  assert.ok(compact.ripples < sceneDensity(1, false).ripples);
});

test("북쪽 창에서 본 서울 풍향과 풍속",()=>{
  const rate=(direction,speed=20)=>atmosphere({
    wind_direction_10m:direction,wind_speed_10m:speed
  }).crosswind;
  assert.equal(rate(270),-rate(90));
  assert.ok(rate(270)>rate(270,10));
  assert.equal(rate(180),0);
  assert.equal(rate(270,0),0);
  assert.ok(Number.isFinite(rate(undefined)));
});

test("구름과 잔물결은 바람을 따르고 강물은 같은 방향으로 흐른다",()=>{
  const rates=(bearing,speed,code=0)=>motionRates(atmosphere({
    wind_direction_10m:bearing,wind_speed_10m:speed,weather_code:code
  }));
  const east=rates(270,16), west=rates(90,16), calm=rates(0,0);
  assert.ok(east.clouds<0 && east.surface<0);
  assert.equal(east.clouds,-west.clouds);
  assert.equal(east.surface,-west.surface);
  assert.equal(calm.clouds,0);
  assert.ok(calm.current>0 && east.current===west.current);
  assert.ok(rates(90,40).clouds>west.clouds);
  for(const code of [45,65,75,95]){
    const wet=rates(270,40,code);
    assert.ok(wet.road>0 && wet.road<east.road && wet.train>=wet.road);
    assert.ok(wet.shimmer>calm.shimmer);
  }
});

test("비와 눈은 구름과 같은 방향으로 내리고 빗줄기 기울기도 풍향을 따른다",()=>{
  const fall=(code,bearing)=>precipitationMotion(atmosphere({
    weather_code:code,wind_direction_10m:bearing,wind_speed_10m:25
  }));
  const rain=fall(63,270), snow=fall(73,270);
  assert.ok(rain.drift>0 && rain.angle<0);
  assert.equal(rain.drift,-fall(63,90).drift);
  assert.equal(snow.angle,-fall(73,90).angle);
  assert.ok(snow.drift>rain.drift);
  assert.equal(fall(63,180).drift,0);
});

test("유람선은 안개와 강수에 감속하고 뇌우에는 멈춘다",()=>{
  const speed=weather_code=>motionRates(atmosphere({weather_code})).ferry;
  assert.ok(speed(0)>speed(45));
  assert.ok(speed(61)>speed(65) && speed(65)>0);
  assert.equal(speed(95),0);
});

test("비가 그친 뒤에는 맑고 바람 부는 날에 도로가 더 빨리 마른다",()=>{
  const rain=1000000, later=rain+20*60000;
  assert.equal(dryingRoad(later,0,0,1),0);
  assert.ok(dryingRoad(later,rain,1,0)<dryingRoad(later,rain,0,1));
  assert.equal(dryingRoad(rain+3600000,rain,0,1),0);
});
