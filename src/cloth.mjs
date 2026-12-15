// Horizontal slices of a hanging panel. Positions are in CSS pixels so the
// spring response stays the same on narrow windows and large monitors.
export function clothRows(){
  return Array.from({length:17},()=>({x:0,y:0,vx:0,vy:0}));
}
export function advanceCloth(rows,targets,held,dt){
  // Integrate all velocities before moving a row to keep propagation symmetric.
  for(let i=0;i<rows.length;i++){
    const r=rows[i], a=rows[i-1]??r, b=rows[i+1]??r;
    const pull=held===null?0:Math.exp(-((i-held)**2)/5);
    const k=170+pull*1400+(i===0?210:0);
    const damping=15+pull*48+(i===0?22:0);
    r.vx+=dt*(k*(targets[i].x-r.x)+320*(a.x+b.x-2*r.x)-damping*r.vx);
    r.vy+=dt*(k*(targets[i].y-r.y)+340*(a.y+b.y-2*r.y)-damping*r.vy);
  }
  for(const r of rows){r.x+=r.vx*dt;r.y+=r.vy*dt}
}
