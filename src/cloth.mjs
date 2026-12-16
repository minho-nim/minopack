// Pleated cloth. Each intersection of a pleat and a cross thread
// carries its own position and velocity. Only the top row rides the rail.
export const ridges=[0,.08,.2,.3,.4,.55,.68,.79,.91,1];
const gathered=[0,.14,.28,.37,.48,.6,.69,.79,.87,1];
export function curtainWidth(t,portrait,amount){
  const open=portrait ? .044+.12*t+.104*t**4 : .03+.064*t+.043*t**4;
  return open+(.94-open)*amount;
}

export function createLinen(width,height,phone,amount){
  const seams=ridges.map((u,j)=>Array.from({length:17},(_,i)=>({
    i,j,u,x:0,y:0,z:0,vz:0,oz:0,restZ:0,vx:0,vy:0,ox:0,oy:0,restX:0,restY:0,
    invMass:i===0 ? 0 : i===16 ? .72 : 1
  })));
  const points=seams.flat(),links=[];
  for(const p of points){
    const {i,j}=p;
    if(i)links.push({p,q:seams[j][i-1],vertical:true});
    if(j&&i)links.push({p,q:seams[j-1][i],vertical:false});
  }
  const cloth={width,height,phone,amount,seams,points,links};
  restShape(cloth,amount,true);
  return cloth;
}

function restShape(cloth,amount,reset){
  const {width,height,phone}=cloth;
  cloth.amount=amount;
  for(const p of cloth.points){
    const {u,i,j}=p,t=i/16,open=1-amount;
    const drape=open*(gathered[j]-u)*(1-t);
    const arc=Math.sin(Math.PI*u)*t*(1-t)*(.32*open+.22*Math.sin(10*u+3*t));
    const curl=Math.sin(Math.PI*u)*t*.042*Math.sin(j*2.1+4*t);
    p.restX=width-width*curtainWidth(t,phone,amount)*(1-u-drape-arc-curl);
    p.restY=height*t*(.977-(.017+.076*open)*(1-u)+.009*Math.sin(17*u));
    // Alternate valleys and ridges. Drawing the curtain packs the pleats
    // closer together but preserves the depth of the gathered fabric.
    const depth=Math.min(width*.034,height*.042)*(1+.36*open);
    p.restZ=depth*(j%2?1:-1)*(.91+.32*Math.sin(j*3.7+t*4)-.19*t);
    if(reset||!i){
      p.z=p.restZ;p.vz=0;
      p.x=p.restX;p.y=p.restY;p.vx=p.vy=0;
    }
  }
  for(const link of cloth.links){
    const {p,q}=link;
    // Across the pleats there is extra fabric hidden in the folds.
    link.limit=Math.hypot(p.restX-q.restX,p.restY-q.restY,p.restZ-q.restZ)*(link.vertical?1.015:1.12);
  }
}

export function pickThread(cloth,x,y){
  let best=Infinity,point=cloth.seams[0][1];
  for(const p of cloth.points){
    if(!p.i)continue;
    const d=(p.x-x)**2+(p.y-y)**2;
    if(d<best){best=d;point=p}
  }
  return {point,x:point.x,y:point.y};
}

// Integrate at 120 Hz, then distribute excess tension between neighbours.
// Compression is allowed: loose material can bunch up under the fingers.
export function stepLinen(cloth,amount,grip,dt){
  const {points,links,height,width}=cloth;
  const rail=amount+(cloth.amount-amount)*Math.exp(-dt*14);
  if(cloth.amount!==amount)restShape(cloth,Math.abs(rail-amount)<.0002?amount:rail,false);
  const held=grip?.point;
  const drag=Math.exp(-dt*6.6);
  for(const p of points){
    if(!p.i)continue;
    p.ox=p.x;p.oy=p.y;p.oz=p.z;
    // A hand lifts fabric towards the viewer. Compressed threads buckle
    // along their original fold, while neighbouring threads carry the pull.
    const above=cloth.seams[p.j][p.i-1];
    const buckle=Math.max(0,p.restY-above.restY-(p.y-above.y));
    const lift=held?Math.min(height*.17,Math.hypot(grip.x-held.restX,grip.y-held.restY)*.54):0;
    const pull=held?lift*Math.exp(-.24*(p.j-held.j)**2-.095*(p.i-held.i)**2):0;
    // Excess vertical length rolls across the pleats under a lifted hand.
    const slackZ=Math.min(1,Math.max(0,(p.restY-p.y)/(height*.32)));
    const roll=Math.sin(p.i*1.65+p.j*.83)*height*.047*slackZ;
    const target=p.restZ+pull+roll+Math.sign(p.restZ)*buckle*.52;
    p.z+=dt*(p.vz*Math.exp(-dt*10)+dt*(p===held?740:128)*(target-p.z));
    if(p===held){
      p.x=Math.max(0,Math.min(width,grip.x));
      p.y=Math.max(p.i*1.2,Math.min(p.restY*1.045,grip.y));
      continue;
    }
    const slack=Math.max(0,p.restY-p.y);
    const gravity=height*4.8*Math.min(1,slack/(height*.085));
    p.x+=dt*(p.vx*drag+dt*42*(p.restX-p.x)*p.invMass);
    p.y+=dt*(p.vy*drag+dt*(gravity+16*(p.restY-p.y)));
  }
  for(let pass=0;pass<5;pass++){
    for(let k=0;k<links.length;k++){
      const {p,q,limit,vertical}=links[pass%2?k:links.length-1-k];
      const a=p===held?0:p.invMass,b=q===held?0:q.invMass;
      if(!a&&!b)continue;
      const dx=p.x-q.x,dy=p.y-q.y;
      const dz=p.z-q.z;
      const distance=Math.sqrt(dx*dx+dy*dy+dz*dz);
      const pull=distance>limit?(1-limit/distance)*.85:0;
      // Shear resistance carries small tugs before a thread goes taut.
      let cx=dx*pull+(dx-p.restX+q.restX)*(vertical ? .038 : .009);
      let cy=dy*pull+(dy-p.restY+q.restY)*(vertical ? .004 : .023);
      if(vertical)cy=Math.min(cy,dy-1);
      else cx=Math.min(cx,dx-1);
      const cz=dz*pull+((p.z-p.restZ)-(q.z-q.restZ))*.012;
      const share=a/(a+b);
      p.z-=cz*share;q.z+=cz*(1-share);
      p.x-=cx*share;p.y-=cy*share;
      q.x+=cx*(1-share);q.y+=cy*(1-share);
    }
  }
  // Keep projected folds ordered even if a flick spans several cells.
  // Sweep outwards from the held thread so its position never slips.
  const {seams}=cloth;
  const j0=held?.j??0,i0=held?.i??0;
  for(const line of seams){
    for(let i=i0-1;i>0;i--)line[i].y=Math.min(line[i].y,line[i+1].y);
    for(let i=i0+1;i<=16;i++)line[i].y=Math.max(line[i].y,line[i-1].y);
  }
  for(let i=1;i<=16;i++){
    for(let j=j0-1;j>=0;j--)seams[j][i].x=Math.min(seams[j][i].x,seams[j+1][i].x);
    for(let j=j0+1;j<seams.length;j++)seams[j][i].x=Math.max(seams[j][i].x,seams[j-1][i].x);
  }
  let motion=0;
  for(const p of points){
    if(!p.i)continue;
    p.x=Math.max(0,Math.min(width,p.x));
    p.y=Math.max(0,Math.min(height,p.y));
    const vmax=height*2.6;
    p.vx=Math.max(-vmax,Math.min(vmax,(p.x-p.ox)/dt));
    p.vy=Math.max(-vmax,Math.min(vmax,(p.y-p.oy)/dt));
    p.vz=Math.max(-vmax,Math.min(vmax,(p.z-p.oz)/dt));
    motion=Math.max(motion,Math.abs(p.vz),Math.abs(p.vx),Math.abs(p.vy));
  }
  return motion;
}
