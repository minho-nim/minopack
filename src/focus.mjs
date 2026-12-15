export const durations=[5,15,25];
export function readFocus(value,now){
  const minutes=durations.includes(value?.minutes)?value.minutes:25;
  const full=minutes*60000;
  const valid=durations.includes(value?.minutes);
  if(valid && Number.isSafeInteger(value.end) && value.end>0 && value.end<=now+full)
    return {minutes,end:value.end,remaining:0};
  if(valid && value.end===0 && Number.isInteger(value.remaining) && value.remaining>=0 && value.remaining<=full)
    return {minutes,end:0,remaining:value.remaining};
  return {minutes,end:0,remaining:full};
}
export function left(timer,now){
  return timer.end?Math.max(0,Math.min(timer.minutes*60000,timer.end-now)):timer.remaining;
}
export function toggleFocus(timer,now){
  const remaining=left(timer,now);
  if(timer.end && remaining>0) return {...timer,end:0,remaining};
  return {...timer,end:now+(remaining||timer.minutes*60000),remaining:0};
}
export function clockText(ms){
  const s=Math.ceil(ms/1000);
  return [Math.floor(s/60),s%60].map(n=>String(n).padStart(2,"0")).join(":");
}
