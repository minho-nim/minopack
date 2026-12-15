import {moonPhase,newYear,moonTop} from "./nightSky.mjs";
import "./nightSky.css";

export function NightSky({epoch, cloud, moving}:{epoch:number; cloud:number; moving:boolean}) {
  if (cloud >= .75) return null;
  const moon = moonPhase(epoch);
  return <div className="night-sky" style={{opacity:1-cloud/.75}}>
    {moon.light>.01 && <svg className="lunar-disc" style={{top:moonTop(epoch)+"%"}} viewBox="0 0 40 40">
      <path fill="#fff4d7" d={moon.path} transform={moon.waxing?undefined:"translate(40 0) scale(-1 1)"}/>
    </svg>}
    {moving && cloud<.32 && <i className="shooting-star"/>}
    {moving && newYear(epoch) && [0,1,2].map(n=>
      <svg key={n} className="river-burst" viewBox="-50 -50 100 100">
        {Array.from({length:28},(_,i)=>
          <g key={i} transform={`rotate(${i*360/28+n*13})`}>
            <path d={i%2?"M0 21v3":"M0 34v6"} stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
            <circle cy={i%2?27:44} r="1.3" fill="currentColor"/>
          </g>)}
      </svg>)}
  </div>;
}
