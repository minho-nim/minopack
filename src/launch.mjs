import {seasonLayers} from "./season.mjs";

// During image decoding use the dominant plate from the same Seoul date.
export function openingPlate(day){
  const layers=seasonLayers(day);
  return layers.length===2 && layers[1].opacity>=.5 ? layers[1].name : layers[0].name;
}

// Seed the existing timeline once per animation, preserving lane spacing,
// CSS delays and changes in wind speed after the first frame.
const seeded=new WeakSet();
export function syncStart(animation,now,rate){
  if(seeded.has(animation))return;
  const duration=Number(animation.effect?.getTiming().duration);
  if(!Number.isFinite(duration)||duration<=0)return;
  const offset=(now*rate)%duration;
  animation.currentTime=1000*duration+offset;
  seeded.add(animation);
}
