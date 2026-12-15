// Fraction of a lane cycle spent on screen. Faster drivers wait off
// screen until their next slot so no two cars in a lane can overlap.
const plans = {
  bridge: [
    [.81, .97, .86, .91],
    [.94, .84, .98, .88]
  ],
  road: [
    [.77, .96, .87],
    [.94, .81, .89]
  ]
};

export function drivePlan(route, reverse, index, phone=false) {
  const lane=plans[route][Number(reverse)];
  const travel=lane[index];
  const bridge=route==="bridge";
  const cycle=bridge ? (reverse?18:17) : phone ? (reverse?17:15) : (reverse?28:25);
  // Stagger the entrances on opposite banks. Reverse animations start
  // with the offscreen hold, so include it in the initial offset.
  const phase=index/lane.length+(reverse ? .18 : .08);
  const elapsed=phase+(reverse?1-travel:0);
  return {cycle,travel,delay:-elapsed*cycle};
}

// Relative activity by local hour. These are scene settings, not live counts.
const weekday=[.32,.21,.16,.13,.16,.28,.51,.85,1,.89,.72,.66,.69,.68,.66,.7,.78,.91,1,.92,.77,.68,.56,.44];
const weekend=[.42,.29,.2,.15,.14,.19,.26,.38,.49,.61,.74,.81,.83,.84,.8,.81,.85,.84,.81,.76,.72,.67,.61,.53];
const office=[.34,.23,.16,.12,.12,.15,.23,.48,.79,.97,1,1,1,1,1,1,1,1,.96,.86,.75,.64,.56,.44];
const home=[.68,.45,.3,.22,.18,.22,.38,.61,.55,.49,.46,.47,.51,.49,.48,.51,.56,.66,.78,.91,1,.98,.92,.83];

export function cityRhythm(day,minute){
  const hourly=(h)=>{
    const date=new Date((day+Math.floor(h/24))*86400000);
    const rest=[0,6].includes(date.getUTCDay());
    const i=h%24;
    return [(rest?weekend:weekday)[i],office[i]*(rest ? .56 : 1),home[i]];
  };
  const hour=Math.floor(minute/60), t=minute/60-hour;
  const a=hourly(hour), b=hourly(hour+1);
  const [traffic,work,residents]=a.map((v,i)=>v*(1-t)+b[i]*t);
  return {traffic,office:work,home:residents};
}
