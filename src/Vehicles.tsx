import { memo } from "react";

// Project longitudinal position, distance across the track and height
// together. The parent scales about the vanishing point during travel.
export const Train = memo(function Train({ distance, slope }: { distance: number; slope: number }) {
  return Array.from({length:7}, (_, index) => {
    const car = 6-index;
    const p = (u:number, v:number, h:number) => {
      const scale = 1/(1+(car+u)*.18);
      return [(-distance+v*.86)*scale,(distance*slope+v*.26-h)*scale]
        .map(n=>n.toFixed(2)).join(" ");
    };
    const side = (a:number,b:number,low:number,high:number,v=11) =>
      `M${p(a,v,low)}L${p(b,v,low)}L${p(b,v,high)}L${p(a,v,high)}Z`;
    const top = (a:number,b:number,h:number,w:number) =>
      `M${p(a,-w,h)}L${p(b,-w,h)}L${p(b,w,h)}L${p(a,w,h)}Z`;
    const face = (v:number,w:number,low:number,high:number) =>
      `M${p(0,v,low)}L${p(0,w,low)}L${p(0,w,high)}L${p(0,v,high)}Z`;
    const glass = Array.from({length:9},(_,i)=>side(.038+i*.105,.12+i*.105,12,21)).join("");
    const doors = [.13,.445,.76].map(u=>side(u,u+.105,5,23)).join("");
    return <g key={car}>
      <path d={top(0,1,0,14)} fill="#243448" opacity=".46"/>
      <path d={side(0,1,1,24,9)} fill="#344455"/>
      <path d={side(0,.982,4,25)} fill="#abbcca"/>
      <path d={side(0,.982,22,25)+side(0,.982,9,11)} fill="#dce5e6"/>
      <path d={side(0,.982,6,9)} fill="#ba5847"/>
      <path d={doors} opacity=".27" fill="#52677b"/>
      <path d={glass} fill="#29445e"/>
      <path d={glass} fill="#ffe3a7" opacity="var(--night,0)"/>
      <path d={top(0,.982,25,11)} fill="#edf0ea"/>
      <path d={top(.15,.39,25,7)+top(.62,.86,25,7)} fill="#9bafbd"/>
      <path d={top(.16,.38,26,6)+top(.63,.85,26,6)} fill="#cbd6db"/>
      {!car && <>
        <path d={face(-11,11,3,25)} fill="#8197a9"/>
        <path d={face(-10,10,8,24)} fill="#20364b"/>
        <path d={face(-9,-.5,12,21)+face(.5,9,12,21)} fill="#46637c"/>
        <path d={face(-11,11,6,9)} fill="#c75e46"/>
        <path d={face(-9,-5,7,9)+face(5,9,7,9)} fill="#fff7ce"/>
        <path d={face(-4,4,22,23)} fill="#ffa961"/>
      </>}
    </g>;
  });
});

const paint = ["#eee7db","#486783","#c0ccd2","#995f50"];
// On the bridge the visible end is the nose inbound and the boot outbound.
export function Car({index, bridge=false, inbound=false, slope=0}:{
  index:number; bridge?:boolean; inbound?:boolean; slope?:number;
}) {
  const roof = index%3===1 ? 10 : 8;
  const depth = bridge ? 5 : 2;
  const rise = bridge ? 3 : 2.6;
  const p = (x:number,z:number,back=false) =>
    [x+(back?-depth:0), slope*x-z-(back?rise:0)].join(" ");
  const panel = (x:number,z:number,y:number,h:number) =>
    `M${p(x,z)}L${p(y,h)}L${p(y,h,true)}L${p(x,z,true)}Z`;
  const nose = bridge ? inbound : index%2===1;
  return <g>
    <ellipse cx="-1" cy="-1" rx="14" ry="2.2" fill="#182739" opacity=".42" transform={`rotate(${Math.atan(slope)*180/Math.PI})`}/>
    <g className="car-body" fill={paint[index%paint.length]}>
      <path d={panel(-11,1,-11,4)+panel(-11,4,-8,5)+panel(-8,5,-4,roof)+panel(-4,roof,5,roof)+panel(5,roof,8,5)+panel(8,5,11,4)}/>
      <path d={`M${p(-11,1)}L${p(-11,4)}L${p(-8,5)}L${p(-4,roof)}L${p(5,roof)}L${p(8,5)}L${p(11,4)}L${p(11,1)}Z`}/>
    </g>
    <path d={panel(-4,roof,5,roof)+panel(-11,4,-8,5)} fill="white" opacity=".46"/>
    <path d={panel(-11,1,-11,4)} fill="#1b3141" opacity=".4"/>
    <path d={panel(-8,5,-4,roof)} fill="#415971"/>
    <path d={[-6,1].map(x=>`M${p(x,5)}L${p(x+5,5)}L${p(x+4,roof-.6)}L${p(x+2,roof-.6)}Z`).join("")} fill="#243c52"/>
    {[-7,7].map(x=><circle key={x} cx={x} cy={slope*x-1} r="1.85" fill="#223140"/>)}
    <path d={panel(-11,2,-11,3.4)} fill={nose?"#fff1b7":"#f56851"}/>
    <g className="headlights">
      <circle cx={nose?-11:11} cy={slope*(nose?-11:11)-3} r="1.6" fill="#fff7c5"/>
    </g>
  </g>;
}
