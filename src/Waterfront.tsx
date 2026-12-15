import {drivePlan} from "./traffic.mjs";
import {Car} from "./Vehicles";
import {memo, type CSSProperties} from "react";
import "./waterfront.css";

// Three seamless strips of tapered ripples. More distant rows move less.
function strokes(seed:number) {
  let d="";
  function random() {
    seed=(seed*16807)%2147483647;
    return seed/2147483647;
  }
  for (let i=0;i<265;i++) {
    const x=Math.floor(random()*500), y=Math.floor(random()*160);
    const w=Math.round((4+random()*24)*(.5+y/160));
    const h=(.35+random()*.9)*(1+y/200);
    d+="M"+x+" "+y+"q"+w*.4+" "+(-h)+" "+w+" 0q"+(-w*.4)+" "+h+" "+(-w)+" 0";
  }
  return d;
}
const rows=[strokes(7),strokes(71),strokes(83)];

export const Current=memo(function Current() {
  return <svg className="han" viewBox="0 0 1000 160" preserveAspectRatio="none">
    {rows.map((d,i)=><g key={i} className={["channel","shallows","breeze"][i]}>
      <path d={d} id={"wake-"+i}/>
      {[1,2].map(k=><use key={k} href={"#wake-"+i} x={500*k}/>)}
    </g>)}
  </svg>;
});

// Bounds measured in each original composition.
const windows=[
  [[116,490,12,18],[305,470,26,31],[349,462,21,40],[389,494,21,12],
    [933,486,16,24],[963,500,16,11],[1281,495,10,15],[1397,491,27,15]],
  [[100,805,14,9],[154,805,15,12],[202,786,14,27],[229,781,15,33],
    [254,804,16,14],[481,808,13,12],[614,799,12,16],[818,804,8,10]]
];
function makeLights(blocks:number[][]) {
  const groups=["","","",""];
  blocks.forEach(([x,y,width,height],b)=>{
    for(let i=0;i<width-2;i+=5) for(let j=0;j<height;j+=6) {
      const seed=(b*37+i*13+j*17+i*j)%23;
      if(seed<11) groups[seed%4]+="M"+(x+i)+" "+(y+j)+"h2.6";
    }
  });
  return groups;
}
const lights=windows.map(makeLights);

export const CityLife=memo(function CityLife(){
  return <>{["wide","tall"].map((view,i)=>
    <svg key={view} className={"bank "+view} viewBox={i?"0 0 941 1672":"0 0 1672 941"} preserveAspectRatio="none">
      <g className="offices">
        {lights[i].map((d,j)=><path key={j} d={d} strokeWidth="2.3" stroke={j===2?"#e6f6ff":"#ffda92"}
          style={{opacity:"clamp(0, (var(--night,0) - "+(.16+j*.15)+") * 3, .85)"}}/>)}
      </g>
      {!i && <defs><clipPath id="road-behind-roofs" clipPathUnits="userSpaceOnUse">
        <path d="M0 0H1672V870L1496 801 1158 818V941H494V823L196 799 0 890Z"/>
      </clipPath></defs>}
      <g className="boulevard" clipPath={i?undefined:"url(#road-behind-roofs)"}>
        {[0,1,2,3,4,5].map(n=>{
          const {cycle,delay,travel}=drivePlan("road",Boolean(n%2),Math.floor(n/2),Boolean(i));
          return <g key={n} className="sedan" data-travel={travel} style={{
          animationDuration:cycle+"s", animationDelay:delay+"s",
          animationDirection:n%2?"reverse":"normal"
        } as CSSProperties}>
          {/* Anchor tires to the lane, allowing for the far lane’s dashed divider. */}
          <g transform={n%2 ? `translate(0 ${i?-26:-21}) scale(.76)` : `translate(0 ${i?27:23})`}>
            <Car index={n}/>
          </g>
        </g>;
        })}
      </g>
    </svg>
  )}</>;
});
