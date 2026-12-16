// Radius is in CSS pixels. A bead clings until its weight overcomes surface tension.
export function advanceDrops(drops,dt,height,wind,strength){
  for(const d of drops){
    d.r+=dt*strength*.085;
    const slide=Math.max(0,d.r-(d.v>2?2.35:3.35));
    d.v+=(Math.min(82,slide*22)-d.v)*Math.min(1,dt*4);
    d.y+=d.v*dt;
    d.x+=d.v*dt*(wind*.095+Math.sin(d.y*.05+d.seed)*.055);
    if(d.v>2)d.r-=dt*.19;
  }
  // Scan neighbouring columns only. Conserve volume and momentum when beads join.
  drops.sort((a,b)=>a.x-b.x);
  const maxRadius=drops.reduce((m,d)=>Math.max(m,d.r),0);
  for(let i=0;i<drops.length;i++){
    const a=drops[i];
    if(!a.r)continue;
    for(let j=i+1;j<drops.length;j++){
      const b=drops[j];
      if(b.x-a.x>a.r+maxRadius)break;
      if(!b.r||Math.hypot(a.x-b.x,a.y-b.y)>a.r+b.r)continue;
      const mass=a.r**3+b.r**3, share=b.r**3/mass;
      a.x+=(b.x-a.x)*share;
      a.y+=(b.y-a.y)*share;
      a.v+=(b.v-a.v)*share;
      a.r=Math.cbrt(mass);
      b.r=0;
    }
  }
  return drops.filter(d=>d.r && d.y-d.r<height);
}
