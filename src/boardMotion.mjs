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
