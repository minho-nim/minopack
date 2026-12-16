import {test} from "node:test";
import assert from "node:assert/strict";
import {createLinen,curtainWidth,pickThread,stepLinen,railSlack,railTravel,followRail} from "../src/cloth.mjs";

const dt=1/120;
test("모바일과 PC에서 커튼을 펼치고 걷어도 레일은 수평이다",()=>{
 for(const phone of [true,false]){
  assert.ok(curtainWidth(1,phone,0)>curtainWidth(0,phone,0));
  assert.ok(curtainWidth(.5,phone,1)>.9);
  const c=createLinen(phone?400:1400,610,phone,0);
  for(let i=0;i<100;i++){
   stepLinen(c,1,null,dt);
   assert.ok(c.seams.every(line=>line[0].y===0));
  }
  assert.equal(c.amount,1);
 }
});

test("방향을 꺾어도 같은 지점이 손을 따라가고 이웃 주름은 뒤따른다",()=>{
 const c=createLinen(400,585,true,.84);
 const g=pickThread(c,144,446),{point,x,y}=g;
 const neighbour=c.seams[point.j+1][point.i];
 for(let i=1;i<=72;i++){
  g.x=x+60*Math.sin(i*Math.PI/36);
  g.y=y-3*i;
  stepLinen(c,.84,g,dt);
  assert.equal(point.x,g.x);
  assert.equal(point.y,g.y);
  if(i===1)assert.ok(Math.abs(neighbour.vy)<Math.abs(point.vy));
 }
 assert.ok(neighbour.y<neighbour.restY-80);
 assert.ok(c.seams[9][16].y>c.seams[point.j][16].y);
});

test("빠르게 끌어도 천이 뒤집히지 않고 레일 밖으로 나가지 않는다",()=>{
 const c=createLinen(320,590,true,.1);
 const g=pickThread(c,285,480);
 for(const [x,y] of [[30,20],[300,200],[-200,-200],[550,790]]){
  g.x=x;g.y=y;
  stepLinen(c,.1,g,dt);
  for(const {p,q,vertical} of c.links)assert.ok(vertical?p.y>=q.y:p.x>=q.x);
  assert.ok(c.points.every(p=>p.x>=0&&p.x<=320&&p.y>=0&&p.y<=590));
 }
});

test("밑단을 놓으면 관성이 남고 중력과 감쇠로 원래 길이를 회복한다",()=>{
 const c=createLinen(400,585,true,.84);
 const g=pickThread(c,150,552);
 for(let i=0;i<60;i++){
  g.y-=3;g.x+=1;
  stepLinen(c,.67,g,dt);
 }
 assert.ok(g.point.vy<0&&g.point.vx>0);
 const y=g.point.y;
 for(let i=0;i<300;i++){
  stepLinen(c,.67,null,dt);
  if(i===40)assert.ok(g.point.y>y);
 }
 assert.ok(c.points.every(p=>Math.hypot(p.x-p.restX,p.y-p.restY)<1));
});

test("당긴 주름은 앞으로 나오고 레일은 고정되며 놓은 뒤 깊이가 복원된다",()=>{
 const c=createLinen(400,585,true,.75);
 const g=pickThread(c,205,435);
 for(let i=0;i<65;i++){
  g.y-=3;
  stepLinen(c,.75,g,dt);
 }
 assert.ok(g.point.z>g.point.restZ+20);
 assert.ok(c.seams.every(line=>line[0].z===line[0].restZ));
 assert.ok(c.points.every(p=>Number.isFinite(p.z)));
 for(let i=0;i<360;i++)stepLinen(c,.75,null,dt);
 assert.ok(c.points.every(p=>Math.abs(p.z-p.restZ)<.5));
});

test("천을 들면 실 자체가 늘어나기보다 주름 사이가 먼저 접힌다",()=>{
 const cloth=createLinen(400,585,true,.75);
 const grip=pickThread(cloth,205,435);
 for(let i=0;i<65;i++){
  grip.y-=3;
  stepLinen(cloth,.75,grip,dt);
 }
 function deformation(kind){
  const links=cloth.constraints.filter(c=>c.kind===kind);
  const strain=links.map(({p,q,length})=>
    Math.abs(Math.hypot(p.x-q.x,p.y-q.y,p.z-q.z)/length-1));
  return strain.reduce((sum,n)=>sum+n,0)/links.length;
 }
 const stretch=deformation("stretch");
 assert.ok(stretch<.05);
 assert.ok(deformation("bend")>stretch);
 assert.ok(deformation("shear")>stretch);
});

test("레일을 움직이면 윗단이 먼저 열리고 밑단까지 차례로 느슨해진다",()=>{
 const c=createLinen(400,585,true,.84);
 for(let i=0;i<12;i++)stepLinen(c,.35,null,dt);
 assert.ok(c.spread[0]<c.spread[8]&&c.spread[8]<c.spread[16]);
 for(let i=0;i<240;i++)stepLinen(c,.35,null,dt);
 assert.ok(c.spread.every(v=>v===.35));
});

test("커튼 가운데를 들어도 창틀 쪽 모서리가 중앙까지 쏠리지 않는다",()=>{
 const c=createLinen(400,585,true,.84);
 const g=pickThread(c,144,446);
 for(let i=1;i<=72;i++){
  g.x+=96/72;g.y-=214/72;
  stepLinen(c,.84-.3*i/72,g,dt);
  assert.ok(c.seams.at(-1)[16].x>320);
 }
});

test("가운데를 두 번 흔들어도 레일은 고정되고 밑단은 늦게 따라온다",()=>{
 const c=createLinen(400,585,true,.68);
 const g=pickThread(c,264,282),initial=g.x;
 const slack=railSlack(c,g.point);
 const rail=c.seams.map(line=>line[0].x);
 const hem=c.seams[0][16];
 let lag=0;
 for(let i=1;i<=240;i++){
  const dx=52*Math.sin(i*Math.PI/60);
  g.x=initial+dx;
  assert.equal(Math.abs(railTravel(dx,slack)),0);
  stepLinen(c,.68,g,dt);
  assert.deepEqual(c.seams.map(line=>line[0].x),rail);
  assert.equal(g.point.x,g.x);
  if(i%60===0)lag=Math.max(lag,Math.abs(hem.x-hem.restX));
 }
 assert.ok(lag>2);
});

test("끝자락은 바로 열리고 가운데는 여유분을 넘긴 거리만 레일에 전달한다",()=>{
 for(const w of [320,400,1400]){
  const c=createLinen(w,585,w<500,.68);
  const edge=railSlack(c,c.seams[0][8]);
  const {point}=pickThread(c,w*.66,282);
  const middle=railSlack(c,point,w*.66);
  assert.ok(railTravel(12,edge)>0);
  assert.ok(middle>52);
  assert.equal(railTravel(middle+10,middle),10);
  assert.equal(railTravel(-middle-10,middle),-10);
 }
});

test("빠른 왕복에는 레일이 움직이지 않고 한 방향으로 계속 당기면 열린다",()=>{
 const state={slack:54,direction:0,peak:0,since:0};
 for(let t=0;t<=1600;t+=8){
  const dx=118*Math.sin(t*Math.PI/160);
  assert.equal(Math.abs(followRail(state,dx,t)),0);
 }
 followRail(state,118,1700);
 assert.equal(followRail(state,118,1950),64);
 assert.equal(followRail({...state,slack:4},-120,1951),-116);
});

test("옆바람은 손으로 일으킨 주름에만 작용하고 레일은 움직이지 않는다",()=>{
 function tug(flow){
  const cloth=createLinen(400,610,true,.67);
  const grip=pickThread(cloth,230,330);
  for(let i=0;i<36;i++){
   grip.x-=2;
   grip.y-=3;
   stepLinen(cloth,.67,grip,dt,null,flow);
  }
  for(const line of cloth.seams)assert.equal(line[0].x,line[0].restX);
  return cloth.points.map(p=>p.x);
 }
 const east=tug(1),west=tug(-1);
 assert.ok(east.some((x,i)=>Math.abs(x-west[i])>.01));
});
