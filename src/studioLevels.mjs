export const clampLevel = value => Math.round(Math.max(0,Math.min(100,value)));
export function readLevels(raw) {
  const safe = value => Number.isFinite(value) ? clampLevel(value) : 0;
  const raised=safe(raw?.raised);
  return {lamp:safe(raw?.lamp),curtain:safe(raw?.curtain),
    ...(raised?{raised,anchor:safe(raw?.anchor??50)}:{})};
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
