import test from "node:test";
import assert from "node:assert/strict";
import {defaults,readScenery,sceneDay,sceneTime,sceneSky} from "../src/scenery.mjs";
import {seasonLayers} from "../src/season.mjs";
import {atmosphere} from "../src/weather.mjs";

test("기존 정지 설정을 이어받고 유효하지 않은 저장값은 무시한다",()=>{
  assert.equal(readScenery(null,"off").motion,"off");
  assert.deepEqual(readScenery({time:"bad",brightness:999,power:1,cars:"false"}),defaults);
  assert.deepEqual(readScenery({...defaults,train:false},"off"),{...defaults,train:false});
});
test("자동은 서울 현재값을 유지하고 수동은 지정한 계절과 시간만 바꾼다",()=>{
  assert.equal(sceneTime("자동",603,333,1156),603);
  assert.equal(sceneTime("노을",603,333,1156),1156);
  assert.equal(sceneDay("자동",20000),20000);
  for(const [label,name] of Object.entries({봄:"spring",여름:"seoul",가을:"autumn",겨울:"winter"}))
    assert.deepEqual(seasonLayers(sceneDay(label,20000)),[{name,opacity:1}]);
  const real=atmosphere({weather_code:0,wind_speed_10m:21,wind_direction_10m:90});
  assert.equal(sceneSky("자동",real),real);
  assert.equal(sceneSky("눈",real).kind,"눈");
  assert.equal(sceneSky("눈",real).crosswind,real.crosswind);
  assert.equal(real.kind,"맑음");
});
test("비행기는 기존 설정에서 기본으로 보이고 별도로 끌 수 있다",()=>{
  assert.equal(readScenery({ferry:false}).aircraft,true);
  assert.equal(readScenery({aircraft:false}).aircraft,false);
  assert.equal(readScenery({aircraft:false}).ferry,true);
});
