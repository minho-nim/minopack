import {test} from "node:test";
import assert from "node:assert/strict";
import {advanceCloth,clothRows} from "../src/cloth.mjs";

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
