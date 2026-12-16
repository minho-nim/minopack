export const clampLevel = value => Math.round(Math.max(0,Math.min(100,value)));
export function readLevels(raw) {
  const safe = value => Number.isFinite(value) ? clampLevel(value) : 0;
  return {lamp:safe(raw?.lamp),curtain:safe(raw?.curtain),
    ...(Number.isFinite(raw?.angle)?{angle:Math.max(-30,Math.min(30,Math.round(raw.angle)))}:{}),
    ...(Number.isFinite(raw?.kelvin)?{kelvin:Math.max(2700,Math.min(6000,Math.round(raw.kelvin)))}:{})};
}
export function stepLevel(level,key) {
  switch(key){
    case "ArrowUp": case "ArrowRight": return clampLevel(level+5);
    case "ArrowDown": case "ArrowLeft": return clampLevel(level-5);
    case "Home": return 0;
    case "End": return 100;
    default: return level;
  }
}

// Sample the lower fabric where it intercepts light above the desktop.
export function deskLight(seams,width,height){
  let coverage=0,fold=0,weight=0;
  for(let i=5;i<=16;i++){
    const w=i*i;
    coverage+=w*(1-seams[0][i].x/width);
    let depth=0;
    for(const line of seams){
      const p=line[i];
      depth+=Math.abs(p.z-p.restZ)/height+p.gather*.1;
    }
    fold+=w*depth/seams.length;
    weight+=w;
  }
  const closed=Math.max(0,Math.min(1,(coverage/weight-.16)/.78));
  return {closed,fold:Math.min(1,fold/weight*10)};
}
