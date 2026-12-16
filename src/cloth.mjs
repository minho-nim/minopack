// A row stores the free edge's distance from the rail end in CSS pixels.
export function clothRows(){
  return Array.from({length:17},()=>({x:0,y:0,vx:0,vy:0,pinch:0}));
}

// Compress folds near the fingers, keeping both edges fixed and folds ordered.
export function gatherFold(u,center,pinch){
  const distance=u-center;
  return u-distance*pinch*2.6*u*(1-u)*Math.exp(-5*distance*distance);
}

// Ignore old motion if the hand stopped before letting go.
export function releaseCloth(rows,row,speed,age,vertical=0){
  const impulse=220*Math.tanh(speed/950)*Math.exp(-Math.max(0,age)/75);
  rows.forEach((r,i)=>{
    const t=i/(rows.length-1);
    const weight=t*(.6+.4*Math.exp(-((i-row)**2)/16));
    r.vx+=impulse*weight;
    r.vy+=(320*Math.tanh(vertical/900)*Math.exp(-Math.max(0,age)/75)-Math.abs(impulse)*.72)*weight*t;
  });
}

export function advanceCloth(rows,targets,held,dt){
  // The rail resists motion. The heavier free hem trails the grabbed row.
  for(let i=0;i<rows.length;i++){
    const r=rows[i], a=rows[i-1]??r, b=rows[i+1]??r;
    const t=i/(rows.length-1);
    const pull=held===null?0:Math.exp(-((i-held)**2)/5);
    const mass=1+.75*t**3*(1-pull);
    const k=180+pull*1800+(i===0?210:0);
    const damping=16+pull*50+(i===0?22:0)+4*t**3;
    r.vx+=dt*(k*(targets[i].x-r.x)+320*(a.x+b.x-2*r.x)-damping*r.vx)/mass;
    r.vy+=dt*(k*(targets[i].y-r.y)+340*(a.y+b.y-2*r.y)-damping*r.vy)/mass;
    r.pinch+=((targets[i].pinch??0)-r.pinch)*(1-Math.exp(-dt*(held===null?10:24)));
  }
  for(const r of rows){
    r.x=Math.max(12,r.x+r.vx*dt);
    r.y+=r.vy*dt;
  }
}

// The gathered edge follows the slanted cut in the studio illustration.
export function curtainWidth(t,portrait,amount){
  const open=portrait ? .044+.12*t+.104*t**4 : .03+.064*t+.043*t**4;
  return open+(.94-open)*amount;
}

// Pull the material above the grip taut, allowing the portion below to hang.
// The grip stays on the same row even as it travels towards the rail.
export function liftRow(t,grip,dy,height){
  const at=Math.max(.04,grip);
  const limit=height*(dy<0?at*.78:.16);
  const travel=limit*Math.tanh(dy/limit);
  if(t<=at)return travel*t/at;
  const free=(t-at)/Math.max(.01,1-at);
  return travel*(1-(dy<0 ? .24 : .92)*free**1.45);
}

// A separate spring at each pleat lets the hem follow a lifted corner or
// gather into an arch under the hand. The top of every pleat stays pinned.
export function hemProfile(u,anchor){
  const d=u-anchor;
  return .27+.73*Math.exp(-6.8*d*d);
}
export function advanceHem(nodes,dt,held=true){
  for(let i=0;i<nodes.length;i++){
    const n=nodes[i],a=nodes[i-1]??n,b=nodes[i+1]??n;
    const bend=(a.offset-a.target)+(b.offset-b.target)-2*(n.offset-n.target);
    // Under gravity each pleat falls until its length runs out.
    const force=held?420*(n.target-n.offset)+160*bend-34*n.velocity
      :-7.8+5*bend-2.5*n.velocity;
    n.velocity+=dt*force;
  }
  for(const n of nodes){
    n.offset+=dt*n.velocity;
    if(n.offset<=0){
      n.offset=0;
      n.velocity=n.velocity<-.6 ? -n.velocity*.15 : 0;
    }
  }
}
