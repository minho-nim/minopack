import test from 'node:test';
import assert from 'node:assert/strict';
import {monthGrid,homeOptions,nextHours} from '../src/home.mjs';
import {normalize,defaults} from '../src/state.mjs';
import {snapshot,parseBackup,originalPanel} from '../src/backup.mjs';
import {defaults as scene} from '../src/scenery.mjs';

test('서울 자정, 연말과 윤년의 달력',()=>{
 const now=Date.parse('2023-12-31T15:00:00Z');
 assert.deepEqual(monthGrid(now,0),{year:2024,month:1,count:31,first:1,today:1});
 assert.equal(monthGrid(now,1).count,29);
 assert.equal(monthGrid(now,-1).year,2023);
});
test('시간별 예보는 한국 시간으로 자정을 넘어 최대 여섯 개까지 표시한다',()=>{
 const h={time:['2026-12-15T23:00',...Array.from({length:8},(_,i)=>'2026-12-16T0'+i+':00')],
  temperature_2m:Array(9).fill(2.7),weather_code:Array(9).fill(0)};
 const list=nextHours(h,Date.parse('2026-12-15T14:18:00Z'));
 assert.equal(list.length,6);
 assert.equal(list[0].label,'00시');
 assert.equal(list[0].temp,3);
 assert.deepEqual(nextHours(null,0),[]);
});
test('홈 배치와 자동 패널을 백업하고 기존 패널 설정을 복원한다',()=>{
 const home=homeOptions({size:'크게',start:'작업실',placement:'중간',align:'왼쪽'});
 const kit={...defaults(),home};
 const raw=snapshot({kit,view:'grid',scene,panel:originalPanel},{getItem:()=>null},false);
 assert.deepEqual(parseBackup(raw,kit.pinned).kit.home,home);
 assert.equal(parseBackup(raw,kit.pinned).panel.auto,true);
 raw.panel={opacity:61,dim:0,blur:21,dark:false};
 assert.equal(parseBackup(raw,kit.pinned).panel.auto,false);
 assert.equal(normalize({...kit,home:{start:'bad'}},kit.pinned).home.start,'홈');
});
