import test from 'node:test';
import assert from 'node:assert/strict';
import {separate,resolveFurniture} from '../src/clothContact.mjs';
import {createLinen,stepLinen,pickThread} from '../src/cloth.mjs';

const point=(x,y,z,invMass=0)=>({x,y,z,ox:x,oy:y,oz:z,invMass});

test('접힌 천은 원래 면으로 밀려나고 마찰로 미끄러짐이 줄어든다',()=>{
  const face=[point(0,0,0),point(20,0,0),point(0,20,0)];
  const p={...point(6,6,-1,1),ox:4,oz:2};
  assert.equal(separate(p,...face,4,null),true);
  assert.ok(p.z>0 && p.x>4 && p.x<6);
  assert.deepEqual(face.map(v=>v.z),[0,0,0]);
  for(const q of [point(16,16,1,1),point(6,6,6,1),p]){
    assert.equal(separate(q,...face,4,p),false);
  }
});

test('가구 윗면에서는 천이 미끄러지고 옆을 지나면 자유롭게 움직인다',()=>{
  const boxes=[{left:0,right:40,top:100,back:10,slide:60}];
  const p={...point(12,105,16,1),ox:10,oy:99};
  assert.ok(resolveFurniture(p,boxes,1/120));
  assert.equal(p.y,100);
  assert.equal(p.z,15.5);
  assert.ok(p.x>10 && p.x<12);
  p.x=45;
  assert.equal(resolveFurniture(p,boxes,1/120),false);
  const q=point(12,110,16,1);
  assert.ok(resolveFurniture(q,boxes,1/120));
  assert.equal(q.z,10);
});

test('중간을 끌면 주변이 모이고 손을 놓으면 공기와 주름이 풀린다',()=>{
  const c=createLinen(400,585,true,.84);
  const g=pickThread(c,260,461);
  const rail=c.seams.map(line=>line[0].y);
  for(let i=0;i<90;i++){
    g.x-=76/90;g.y-=249/90;
    stepLinen(c,.84,g,1/120);
  }
  assert.ok(c.points.some(p=>p!==g.point && p.gather>.4));
  assert.ok(c.points.some(p=>p.i>g.point.i && p.air>.05));
  for(let i=0;i<360;i++)stepLinen(c,.84,null,1/120);
  assert.deepEqual(c.seams.map(line=>line[0].y),rail);
  assert.ok(c.points.every(p=>p.air<.001 && p.gather<.001 && Math.abs(p.z-p.restZ)<1));
});
