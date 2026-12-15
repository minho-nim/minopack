import test from "node:test";
import assert from "node:assert/strict";
import {moonPhase,newYear,moonTop} from "../src/nightSky.mjs";

test("known lunar phases and direction of illumination",()=>{
  assert.ok(moonPhase(Date.parse("2024-04-08T18:21Z")).light < .001);
  assert.ok(moonPhase(Date.parse("2024-03-25T07:00Z")).light > .999);
  for (const [day,waxing] of [["15",true],["02",false]]) {
    const moon=moonPhase(Date.parse("2024-04-"+day+"T12:00Z"));
    assert.equal(moon.waxing,waxing);
    assert.ok(Math.abs(moon.light-.5)<.08);
  }
});
test("Seoul new year lasts five minutes across UTC date boundary",()=>{
  for(const [when,expected] of [["14:59",false],["15:00",true],["15:04",true],["15:05",false]])
    assert.equal(newYear(Date.parse("2026-12-31T"+when+"Z")),expected);
  assert.equal(newYear(Date.parse("2027-01-01T15:01Z")),false);
});
test("moon rises towards Seoul midnight and descends afterwards",()=>{
  const midnight=Date.parse("2026-12-31T15:00Z");
  assert.ok(moonTop(midnight-14400000)>moonTop(midnight));
  assert.equal(moonTop(midnight-60000),moonTop(midnight+60000));
});
