import {contactGrid,resolveFolds,resolveFurniture} from "./clothContact.mjs";
// Pleated cloth. Each intersection of a pleat and a cross thread
// carries its own position and velocity. Only the top row rides the rail.
export const ridges=[0,.08,.2,.3,.4,.55,.68,.79,.91,1];
const gathered=[0,.14,.28,.37,.48,.6,.69,.79,.87,1];
export function curtainWidth(t,portrait,amount){
  const open=portrait ? .044+.12*t+.104*t**4 : .03+.064*t+.043*t**4;
  return open+(.94-open)*amount;
}

// Measure slack once at touch-down. The free edge and top hooks slide
// directly, but a tug inside the panel first takes up the loose fabric.
export function railSlack(cloth,point,x=point.x){
  const inset=x-cloth.seams[0][point.i].x;
  const reach=Math.min(140,cloth.width*.19,point.y*.32);
  return Math.max(4,Math.min(reach,Math.max(0,inset-22)*.8));
}

export function railTravel(dx,slack){
  return Math.sign(dx)*Math.max(0,Math.abs(dx)-slack);
}

// Interior shakes briefly take up all the slack on alternating sides.
// Only sustained tension should move the hooks. Keep edge pulls direct.
export function followRail(state,dx,now){
  const travel=railTravel(dx,state.slack);
  if(state.slack<=6)return travel;
  const direction=Math.sign(travel);
  if(direction!==state.direction){
    state.peak=0;
    state.direction=direction;
    state.since=now;
  }
  // A reversal can start before the pointer returns to the centre.
  const amplitude=Math.abs(travel);
  if(now-state.since<155&&amplitude<state.peak-8){
    state.since=now;
    state.peak=0;
  }
  state.peak=Math.max(state.peak,amplitude);
  const t=Math.max(0,Math.min(1,(now-state.since-125)/85));
  return travel*t*t*(3-2*t);
}

export function createLinen(width,height,phone,amount,obstacles=[]){
  const seams=ridges.map((u,j)=>Array.from({length:17},(_,i)=>({
    i,j,u,feed:0,gather:0,air:0,x:0,y:0,z:0,vz:0,oz:0,restZ:0,vx:0,vy:0,ox:0,oy:0,restX:0,restY:0,
    invMass:i===0 ? 0 : i===16 ? .49 : i===15 ? .8 : 1
  })));
  // Distance-based cloth bending as in Müller, Ten Minute Physics #14.
  // Use softer two-hop and diagonal links than warp/weft threads.
  const points=seams.flat(),links=[],secondary=[];
  for(const p of points){
    const {i,j}=p;
    if(!i)continue;
    if(i>1)secondary.push({p,q:seams[j][i-2],kind:"bend",compliance:.002});
    if(j>1)secondary.push({p,q:seams[j-2][i],kind:"bend",compliance:.003});
    if(j){
      secondary.push({p,q:seams[j-1][i-1],kind:"shear",compliance:.00065});
      secondary.push({p:seams[j-1][i],q:seams[j][i-1],kind:"shear",compliance:.00065});
      links.push({p,q:seams[j-1][i],vertical:false,kind:"stretch",compliance:.000045});
    }
    links.push({p,q:seams[j][i-1],vertical:true,kind:"stretch",compliance:.000008});
  }
  const rows=seams[0].map((_,i)=>seams.map(line=>line[i]));
  const cloth={rows,width,height,phone,amount,obstacles,grid:contactGrid(seams,width,height),
    creases:[],contacts:0,supported:0,spread:Array(17).fill(amount),seams,points,links,constraints:[...secondary,...links]};
  restShape(cloth,amount,true);
  return cloth;
}

function restShape(cloth,amount,reset){
  const {width,height,phone}=cloth;
  cloth.amount=amount;
  for(const p of cloth.points){
    const {u,i,j}=p,t=i/16,local=cloth.spread[i],open=1-local;
    const drape=open*(gathered[j]-u)*(1-t);
    const arc=Math.sin(Math.PI*u)*t*(1-t)*(.32*open+.22*Math.sin(10*u+3*t));
    const curl=Math.sin(Math.PI*u)*t*.042*Math.sin(j*2.1+4*t);
    p.restX=width-width*curtainWidth(t,phone,local)*(1-u-drape-arc-curl);
    p.restY=height*t*(.977-(.017+.076*open)*(1-u)+.009*Math.sin(17*u));
    // Alternate valleys and ridges. Drawing the curtain packs the pleats
    // closer together but preserves the depth of the gathered fabric.
    const depth=Math.min(width*.034,height*.042)*(1+.36*open);
    p.restZ=depth*(j%2?1:-1)*(.91+.32*Math.sin(j*3.7+t*4)-.19*t);
    if(reset||!i){
      p.z=p.restZ;p.vz=0;
      p.ox=p.x=p.restX;p.oy=p.y=p.restY;p.oz=p.z;p.vx=p.vy=0;
    }
  }
  for(const link of cloth.constraints){
    const {p,q}=link;
    link.base=link.length=Math.hypot(p.restX-q.restX,p.restY-q.restY,p.restZ-q.restZ);
  }
}

export function pickThread(cloth,x,y,exclude=null){
  let best=Infinity,point=cloth.seams[0][1];
  for(const p of cloth.points){
    if(!p.i||p===exclude)continue;
    const d=(p.x-x)**2+(p.y-y)**2;
    if(d<best){best=d;point=p}
  }
  return {point,x:point.x,y:point.y};
}

// XPBD, Macklin et al. (2016), Eq. 18. Accumulate the multiplier across
// iterations of one time step, never across frames or different grips.
function solveDistances(constraints,held,dt){
  for(const c of constraints){
    c.active=c.p.active||c.q.active;
    c.lambda=0;
    c.alpha=c.compliance/(dt*dt);
  }
  for(let pass=0;pass<5;pass++){
    for(let k=0;k<constraints.length;k++){
      const c=constraints[pass%2?k:constraints.length-1-k];
      if(!c.active)continue;
      const {p,q}=c;
      const a=p===held?0:p.invMass,b=q===held?0:q.invMass;
      if(!a&&!b)continue;
      const x=p.x-q.x,y=p.y-q.y,z=p.z-q.z;
      const d=Math.sqrt(x*x+y*y+z*z);
      if(d<1e-6)continue;
      // Unresolved microfolds let a thread shorten more readily than it stretches.
      const alpha=d<c.length ? c.alpha*(c.kind==="stretch"?14:5) : c.alpha;
      const delta=(c.length-d-alpha*c.lambda)/(a+b+alpha);
      c.lambda+=delta;
      const u=a*delta/d,v=b*delta/d;
      p.x+=x*u;p.y+=y*u;p.z+=z*u;
      q.x-=x*v;q.y-=y*v;q.z-=z*v;
    }
  }
}

// Two fingertips constrain separate threads. A turn around the midpoint
// lifts one fold towards the viewer and rolls the other behind it.
function hand(g,height,dt,twist){
  const p=g.point,pull=Math.hypot(g.x-p.restX,g.y-p.restY);
  const speed=Math.hypot(g.x-p.x,g.y-p.y)/dt;
  const pinch=Math.min(1,pull/42);
  const lift=Math.min(height*.16,pull*.58);
  return {point:p,x:g.x,y:g.y,pinch,gust:Math.min(1,speed/(height*2.4))*pinch,
    lift:lift*(1+.5*twist)};
}

// Feed slack past the pinch. The rail and hem stay at material coordinates
// 0 and 1. Every centimetre taken from above is available below the hand.
function feedPleats(cloth,creases,dt){
  let moving=false;
  for(const line of cloth.seams){
    for(const p of line){
      if(!p.i||p.i===16)continue;
      let target=0;
      for(const hand of creases){
        const a=hand.point;
        if(a.i===16)continue;
        const rise=hand.rise;
        const amount=Math.min(a.restY*.83,rise*.79);
        const falloff=Math.exp(-.16*(p.j-a.j)**2);
        const taper=p.i<=a.i?p.i/a.i:(16-p.i)/(16-a.i);
        target=Math.max(target,amount*taper*falloff);
      }
      if(!target&&!p.feed)continue;
      // The last pleat slips free after the inner folds.
      p.feed+=(target-p.feed)*(1-Math.exp(-dt*(target>p.feed?42:19-7*p.i/16)));
      if(p.feed<.01)p.feed=0;
      moving=true;
    }
  }
  if(!moving)return;
  for(const c of cloth.constraints){
    const {p,q}=c;
    if(p.i===q.i)continue;
    const dy=p.restY-q.restY;
    const shifted=dy-p.feed+q.feed;
    c.length=Math.sqrt(Math.max(1,c.base*c.base-dy*dy+shifted*shifted));
  }
}

/** @param {ReturnType<typeof pickThread> | null} [second] */
export function stepLinen(cloth,amount,grip,dt,second=null,draft=0){
  const {points,constraints,height,width}=cloth;
  // Sliding the hooks does not immediately take up slack at the hem.
  if(cloth.spread.some(v=>v!==amount)){
    for(let i=0;i<cloth.spread.length;i++){
      const current=cloth.spread[i];
      const next=amount+(current-amount)*Math.exp(-dt*14/(1+1.8*(i/16)**2));
      cloth.spread[i]=Math.abs(next-amount)<.0002?amount:next;
    }
    restShape(cloth,cloth.spread[0],false);
  }
  const held=grip?.point;

  const other=held?second?.point:null;
  let twist=0;
  if(held&&other){
    const dx=other.restX-held.restX,dy=other.restY-held.restY;
    const x=second.x-grip.x,y=second.y-grip.y;
    twist=(dx*y-dy*x)/Math.max(1,Math.hypot(dx,dy)*Math.hypot(x,y));
  }
  const first=held?hand(grip,height,dt,twist):null;
  const pair=other?hand(second,height,dt,-twist):null;
  const hands=[first,pair];

  // Keep the centre of each wrinkle in cloth coordinates after release.
  const creases=cloth.creases;
  for(const c of creases){
    c.strength*=Math.exp(-dt*4.8);
    c.released+=dt;
    c.fold*=Math.exp(-dt*3);
    c.rise=Math.min(c.rise,Math.max(0,c.point.restY-c.point.y));
  }
  for(const h of hands){
    if(!h)continue;
    let c=creases.find(c=>c.point===h.point);
    if(!c){c={point:h.point,strength:0,fold:0,rise:0,released:0};creases.push(c)}
    const rise=Math.max(0,h.point.restY-h.y);
    c.released=0;
    c.rise=rise;
    c.fold+=(Math.min(1,rise/(height*.27))-c.fold)*(1-Math.exp(-dt*32));
    c.strength+=(h.pinch-c.strength)*(1-Math.exp(-dt*30));
  }
  for(let i=creases.length-1;i>=0;i--)if(creases[i].strength<.002)creases.splice(i,1);
  feedPleats(cloth,creases,dt);
  let motion=creases.length?1:0;
  // Crosswind acts on trapped air only. No steady forcing while the cloth sleeps.
  const flow=Math.max(-1,Math.min(1,draft));
  const leak=1-Math.exp(-dt*(6-1.6*Math.abs(flow))),inflate=1-Math.exp(-dt*17);
  for(const p of points){
    if(!p.i)continue;
    p.ox=p.x;p.oy=p.y;p.oz=p.z;
    // Air caught on a brisk stroke escapes more slowly than it fills.
    // The pocket trails below the grip, independently of outdoor weather.
    const h=pair&&((p.j-other.j)**2+(p.i-other.i)**2<(p.j-held.j)**2+(p.i-held.i)**2)?pair:first;
    const anchor=h?.point,pinch=h?.pinch??0,gust=h?.gust??0;
    const dj=anchor?p.j-anchor.j:0,di=anchor?p.i-anchor.i:0;
    const pocket=gust && gust*Math.exp(-.14*dj*dj-.08*(di-2)**2);
    p.air+=(pocket-p.air)*(pocket>p.air?inflate:leak);
    const gather=anchor?pinch*Math.exp(-.29*dj*dj-.15*di*di):0;
    motion=Math.max(motion,100*Math.abs(gather-p.gather),100*Math.abs(pocket-p.air));
    p.gather+=(gather-p.gather)*(1-Math.exp(-dt*(anchor?24:12-5*p.i/16)));
    // Resting thread pairs can skip the iterative solve. A moving
    // neighbour wakes the adjacent pair on the following substep.
    p.active=p.feed>0||p===anchor||p.gather>.001||p.air>.001||
      Math.abs(p.x-p.restX)+Math.abs(p.y-p.restY)+Math.abs(p.z-p.restZ)>.005||
      Math.abs(p.vx)+Math.abs(p.vy)+Math.abs(p.vz)>.1;
    if(p===anchor){
      // The hand draws one material point out of the window plane.
      // All other points respond through the thread constraints.
      p.z=p.restZ+h.lift;
      p.x=Math.max(0,Math.min(width,h.x));
      p.y=Math.max(p.i*1.2,Math.min(p.restY*1.045,h.y));
      continue;
    }
    if(anchor&&Math.abs(dj)<=3&&Math.abs(di)<=4){
      const force=pinch*Math.exp(-.42*dj*dj-.28*di*di)*dt*dt*860;
      p.x+=force*(h.x-p.x);
      p.y+=force*.32*(h.y-p.y);
      p.z+=force*(h.lift+p.restZ-p.z);
    }
    // A lifted panel stores excess length in a pair of counter-curves.
    // The return lobe lies behind the grip and travels down the pleat.
    if(anchor && di>0 && di<=6){
      const roll=Math.sin((di-.6)*1.12)*Math.exp(-.18*dj*dj-.19*di);
      p.z+=dt*dt*160*h.lift*roll*.66;
    }
    // Air resistance rises with speed. Bleed off energy from fast snaps
    // without suppressing the slow swing of a hanging pleat.
    // A pressure pulse bows the free material forward. Neighbouring
    // pleats bunch in the plane while alternating in depth.
    const free=p.i/16*(1-p.u);
    const pressure=height*(.095+.032*Math.abs(flow)*free)*p.air;
    p.x+=dt*dt*flow*height*6*free*p.air;
    const fold=Math.sign(p.restZ)*p.gather*Math.min(height*.034,width*.038);
    p.z+=dt*dt*135*(pressure+fold);
    const speed=Math.sqrt(p.vx*p.vx+p.vy*p.vy+p.vz*p.vz);
    const drag=Math.exp(-dt*(7.8-(p.i===16?1.4:0)+p.air*3+Math.max(0,speed/height-.3)*25));
    // The illustrated hanging pose is the equilibrium under gravity.
    const hanging=p.restY-p.feed;
    const gravity=Math.min(height*3.8,Math.max(0,hanging-p.y)*52);
    p.x+=dt*(p.vx*drag+dt*32*(p.restX-p.x)*p.invMass);
    p.y+=dt*(p.vy*drag+dt*(gravity+12*(hanging-p.y)));
    p.z+=dt*(p.vz*drag+dt*(p.i===16?72:105)*(p.restZ-p.z));
  }
  // The trailing edge hangs beside the jamb. Let it swing without folding
  // the entire panel into a point when a middle pleat is lifted.
  for(const p of cloth.seams.at(-1)){
    if(p===held||p===other||!p.i)continue;
    p.x+=(p.restX-p.x)*(1-Math.exp(-dt*7));
  }
  const mass=other?.invMass;
  if(other)other.invMass=0;
  solveDistances(constraints,held,dt);

  const {seams}=cloth;
  // Resist abrupt creases along a single hanging thread. Smooth deviations
  // from the sewn shape, leaving the pin and the grabbed point untouched.
  const stiffness=1-Math.exp(-dt*9);
  for(const line of seams){
    for(let i=1;i<16;i++){
      const p=line[i],a=line[i-1],b=line[i+1];
      if(p===held||p===other)continue;
      p.x+=stiffness*((a.x-a.restX+b.x-b.restX)*.5-(p.x-p.restX));
      p.y+=stiffness*((a.y-a.restY+a.feed+b.y-b.restY+b.feed)*.5-(p.y-p.restY+p.feed));
    }
  }
  cloth.contacts=resolveFolds(cloth.grid,points,held);
  if(other)other.invMass=mass;
  cloth.supported=0;
  for(const p of points){
    if(p.i&&p!==held&&p!==other&&resolveFurniture(p,cloth.obstacles,dt))cloth.supported++;
  }
  // Keep the silhouette ordered while allowing depth to overlap on screen.
  for(const line of seams)orderThread(line,"y","i",held,other);
  for(let i=1;i<=16;i++)orderThread(cloth.rows[i],"x","j",held,other);
  for(const p of points){
    if(!p.i)continue;
    p.x=Math.max(0,Math.min(width,p.x));
    p.y=Math.max(0,Math.min(height,p.y));
    const vmax=height*1.65;
    p.vx=Math.max(-vmax,Math.min(vmax,(p.x-p.ox)/dt));
    p.vy=Math.max(-vmax,Math.min(vmax,(p.y-p.oy)/dt));
    p.vz=Math.max(-vmax,Math.min(vmax,(p.z-p.oz)/dt));
    motion=Math.max(motion,Math.abs(p.vz),Math.abs(p.vx),Math.abs(p.vy));
  }
  return motion;
}

// Two fingers on the same thread bound the section between them. If they
// cross, only this section can reverse. Keep both endpoints under the hand.
function orderThread(line,axis,index,first,second){
  const a=first?.[index]??0,b=second?.[index];
  const both=second && line[b]===second && line[a]===first;
  const start=both?Math.min(a,b):second&&line[b]===second?b:a;
  const end=both?Math.max(a,b):start;
  for(let i=start-1;i>=0;i--)line[i][axis]=Math.min(line[i][axis],line[i+1][axis]);
  if(both){
    const limit=line[end][axis],forward=limit>=line[start][axis];
    for(let i=start+1;i<end;i++){
      const prev=line[i-1][axis],v=line[i][axis];
      line[i][axis]=forward?Math.max(prev,Math.min(limit,v)):Math.min(prev,Math.max(limit,v));
    }
  }
  for(let i=end+1;i<line.length;i++)line[i][axis]=Math.max(line[i][axis],line[i-1][axis]);
}
