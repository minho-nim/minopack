// Heat falls fastest while hot. Stop rendering steam after fifteen minutes.
export const coolingTime=15*60*1000;
export function warmth(age){
  return Math.max(0,(Math.exp(-3*Math.max(0,age)/coolingTime)-Math.exp(-3))/(1-Math.exp(-3)));
}

// Integrate a damped wave relative to the mug, in degrees. Bound the step
// after a background pause and contain the waterline within the rim.
export function settle(angle,velocity,target,seconds){
  const dt=Math.min(.032,Math.max(0,seconds));
  const speed=(velocity+(target-angle)*200*dt)*Math.exp(-9*dt);
  return {angle:Math.min(11,Math.max(-11,angle+speed*dt)),velocity:speed};
}
