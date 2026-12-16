// Keep both the search field and one row of shortcuts in reach on small screens.
export function peekHeight(height){
  return Math.round(Math.min(height*.78,Math.max(300,height*.35)));
}
export function landing(stage,height,dy,speed){
  if(Math.abs(dy)<8)return stage;
  const peek=peekHeight(height);
  const y=[0,peek,height][stage]+dy;
  const target=y+Math.max(-1.5,Math.min(1.5,speed))*90;
  if(Math.abs(dy)>22 && Math.abs(speed)>.48 && dy*speed>0){
    if(dy>0)return stage===0 && y<(height+peek)/2?1:2;
    return stage===2 && y>peek/2?1:0;
  }
  return target<peek/2?0:target<(peek+height)/2?1:2;
}

// Smooth jitter over the last few frames, but forget it after a pause or reversal.
export function pullSpeed(previous,delta,ms){
  const sample=Math.max(-2,Math.min(2,delta/Math.max(1,ms)));
  if(!previous||previous*sample<0||ms>95)return sample;
  return sample+(previous-sample)*Math.exp(-ms/32);
}
export function glide(distance,speed){
  const forward=Math.max(0,Math.sign(distance)*speed);
  const duration=Math.round(Math.max(145,Math.min(385,180+Math.abs(distance)*.25-forward*58)));
  const slope=Math.min(3.5,forward*duration/Math.max(1,Math.abs(distance)));
  return {duration,easing:`cubic-bezier(.24,${.24*slope},.28,1)`};
}
