import {Night} from "./Night";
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
    const w=Math.round((3+random()*19)*(.35+y/145));
    const h=(.22+random()*.71)*(1+y/150);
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

export const CityLife=memo(function CityLife({phone,cars,litCity,trails}:{phone:boolean;cars:boolean;litCity:boolean;trails:boolean}){
  return <svg className={"bank "+(phone?"tall":"wide")} viewBox={phone?"0 0 941 1672":"0 0 1672 941"} preserveAspectRatio="none">
      <Night phone={phone} litCity={litCity} trails={trails}/>
      {!phone && <defs><clipPath id="road-behind-roofs" clipPathUnits="userSpaceOnUse">
        <path d="M0 0H1672V870L1496 801 1158 818V941H494V823L196 799 0 890Z"/>
      </clipPath></defs>}
      {cars && <g className="boulevard" clipPath={phone?undefined:"url(#road-behind-roofs)"}>
        {[0,1,2,3,4,5].map(n=>{
          const {cycle,delay,travel}=drivePlan("road",Boolean(n%2),Math.floor(n/2),phone);
          return <g key={n} className="sedan" data-demand={(n+.5)/6} data-travel={travel} style={{
          animationDuration:cycle+"s", animationDelay:delay+"s",
          animationDirection:n%2?"reverse":"normal"
        } as CSSProperties}>
          {/* Anchor tires to the lane, allowing for the far lane’s dashed divider. */}
          <g transform={n%2 ? `translate(0 ${phone?-26:-21}) scale(.76)` : `translate(0 ${phone?27:23})`}>
            <Car index={n}/>
          </g>
        </g>;
        })}
      </g>}
    </svg>;
});
