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
