import {test} from "node:test";
import assert from "node:assert/strict";
import {advanceCloth,clothRows,gatherFold,releaseCloth,curtainWidth,liftRow} from "../src/cloth.mjs";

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

test("커튼은 창 너비 대부분을 덮고 아래를 잡을수록 더 높이 올라간다",()=>{
 for(const phone of [true,false]){
  assert.ok(curtainWidth(1,phone,0)>curtainWidth(0,phone,0));
  assert.ok(curtainWidth(.5,phone,1)>.9);
 }
 assert.equal(Math.abs(liftRow(0,.75,-250,600)),0);
 assert.ok(liftRow(.75,.75,-250,600)<-180);
 assert.ok(liftRow(.2,.2,-250,600)>-100);
 const rows=clothRows();
 releaseCloth(rows,12,0,0,-850);
 assert.ok(rows[16].vy<0);
 assert.equal(rows[0].vy,0);
});

test("잡은 주름이 가장 높이 올라가고 놓은 뒤 진동이 줄어든다",async()=>{
 const {hemProfile,advanceHem}=await import("../src/cloth.mjs");
 const nodes=[0,.25,.5,.75,1].map(u=>({target:hemProfile(u,.5)*.6,offset:0,velocity:0}));
 for(let i=0;i<180;i++)advanceHem(nodes,1/120);
 assert.ok(nodes[2].offset>nodes[1].offset&&nodes[1].offset>nodes[0].offset);
 assert.ok(Math.abs(nodes[2].velocity)<.001);
 for(const n of nodes)n.target=0;
 for(let i=0;i<180;i++)advanceHem(nodes,1/120);
 assert.ok(nodes.every(n=>Math.abs(n.offset)<.001));
});

test("손을 놓으면 바깥 주름부터 떨어지고 모든 주름이 원래 길이에서 멎는다",async()=>{
 const {advanceHem}=await import("../src/cloth.mjs");
 const nodes=[.1,.55,.1].map(offset=>({target:0,offset,velocity:0}));
 for(let i=0;i<26;i++)advanceHem(nodes,1/120,false);
 assert.ok(nodes[0].offset<.01&&nodes[1].offset>.05);
 for(let i=0;i<120;i++)advanceHem(nodes,1/120,false);
 assert.ok(nodes.every(n=>n.offset===0&&n.velocity===0));
});
