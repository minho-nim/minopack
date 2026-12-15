import {test} from "node:test";
import assert from "node:assert/strict";
import {advanceCloth,clothRows,gatherFold,releaseCloth} from "../src/cloth.mjs";

test("커튼을 당긴 지점이 먼저 움직이고 놓으면 주름이 가라앉는다",()=>{
 const rows=clothRows(),targets=rows.map(()=>({x:100,y:0}));
 targets[10].y=-26;
 for(let i=0;i<6;i++)advanceCloth(rows,targets,10,1/120);
 assert.ok(rows[10].x>rows[16].x && rows[10].y<0);
 targets[10].y=0;
 let overshoot=false;
 for(let i=0;i<150;i++){
   advanceCloth(rows,targets,null,1/120);
   if(rows[16].x>100)overshoot=true;
 }
 assert.ok(overshoot);
 assert.ok(rows.every(r=>Math.abs(r.x-100)<.1&&Math.abs(r.y)<.1));
});

test("잡은 위치로 주름이 모여도 양 끝이 고정되고 주름이 뒤집히지 않는다",()=>{
 for(const center of [0,.15,.5,.95,1]){
  let last=-1;
  for(let i=0;i<=100;i++){
   const u=i/100;
   const v=gatherFold(u,center,1);
   assert.ok(v>last);
   assert.ok(Math.abs(v-center)<=Math.abs(u-center)+1e-8);
   last=v;
  }
  assert.equal(gatherFold(0,center,1),0);
  assert.equal(gatherFold(1,center,1),1);
 }
 assert.ok(gatherFold(.4,.5,1)>.4);
});
test("밑단이 늦게 따라오며, 놓기 직전 속도와 방향으로 관성이 달라진다",()=>{
 const rows=clothRows(),targets=rows.map(()=>({x:180,y:0}));
 for(let i=0;i<7;i++)advanceCloth(rows,targets,null,1/120);
 assert.ok(rows[16].x<rows[8].x);
 function kick(speed,age=0){
  const cloth=clothRows();
  releaseCloth(cloth,8,speed,age);
  assert.equal(cloth[0].vx,0);
  return cloth[16].vx;
 }
 assert.ok(kick(900)>kick(100));
 assert.ok(kick(-900)<0);
 assert.ok(kick(900,450)<1);
});
