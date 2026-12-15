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
export function releaseCloth(rows,row,speed,age){
  const impulse=220*Math.tanh(speed/950)*Math.exp(-Math.max(0,age)/75);
  rows.forEach((r,i)=>{
    const t=i/(rows.length-1);
    const weight=t*(.6+.4*Math.exp(-((i-row)**2)/16));
    r.vx+=impulse*weight;
    r.vy-=Math.abs(impulse)*weight*t*.72;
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
