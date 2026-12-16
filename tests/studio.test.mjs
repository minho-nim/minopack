import test from "node:test";
import assert from "node:assert/strict";
import {deskLight,readLevels,stepLevel} from "../src/studioLevels.mjs";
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

test("스탠드 방향과 색온도는 허용 범위로 저장한다",()=>{
  assert.deepEqual(readLevels({lamp:44,curtain:12,angle:-50,kelvin:8500}),{lamp:44,curtain:12,angle:-30,kelvin:6000});
  assert.deepEqual(readLevels({lamp:44,curtain:12,angle:24,kelvin:3000}),{lamp:44,curtain:12,angle:24,kelvin:3000});
});
test("레일이 고정된 상태에서도 천의 주름에 따라 채광이 변한다",()=>{
  const lines=[.5,.7,1].map(x=>Array.from({length:17},()=>({x:x*400,z:0,restZ:0,gather:0})));
  const flat=deskLight(lines,400,600);
  for(const p of lines[1]){p.gather=.7;p.z=55}
  const pinch=deskLight(lines,400,600);
  assert.equal(flat.closed,pinch.closed);
  assert.ok(pinch.fold>flat.fold && pinch.fold<=1);
});
test("작업실 꾸미기 복원 시 선택지 밖의 값은 버린다",()=>{
  const saved={lamp:75,curtain:30,mug:"세이지",wood:"월넛",screen:"밤",prop:"클립"};
  assert.deepEqual(readLevels(saved),saved);
  assert.deepEqual(readLevels({...saved,wood:"invalid",prop:12}),{
    lamp:75,curtain:30,mug:"세이지",screen:"밤"
  });
});

import {readStudio,roomChoice,roomPeriod} from "../src/studioLevels.mjs";
test("서울 시간대 경계, 집중 우선순위와 삭제한 프리셋",()=>{
  assert.deepEqual(["05:59","06:00","17:59","18:00","22:59","23:00"].map(roomPeriod),
    ["late","day","day","evening","evening","late"]);
  const studio=readStudio({lamp:4,presets:["낮","집중"].map(name=>({name,room:{lamp:60,curtain:10}})),
    routine:{day:"낮",focus:"집중",late:"삭제됨"}});
  assert.equal(roomChoice(studio,"17:59",false).preset.name,"낮");
  assert.equal(roomChoice(studio,"18:00",true).preset.name,"집중");
  assert.equal(roomChoice(studio,"18:01",false).preset,undefined);
  assert.equal(studio.lamp,4);
  assert.deepEqual(readStudio({...studio,presets:[]}).routine,{});
});

test("스탠드 디자인은 저장한 작업실마다 따로 복원하고 잘못된 값은 무시한다",()=>{
  const room=readStudio({shade:"포레스트",presets:[{name:"저녁",room:{lamp:50,curtain:20,shade:"차콜"}}]});
  assert.equal(room.shade,"포레스트");
  assert.equal(room.presets[0].room.shade,"차콜");
  assert.equal(readLevels({shade:"알 수 없음"}).shade,undefined);
});
