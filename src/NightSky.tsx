import {moonPhase,newYear,moonTop} from "./nightSky.mjs";
import "./nightSky.css";

export function NightSky({epoch, cloud, moving}:{epoch:number; cloud:number; moving:boolean}) {
  if (cloud >= .75) return null;
  const moon = moonPhase(epoch);
  return <div className="night-sky" style={{opacity:1-cloud/.75}}>
    {moon.light>.01 && <svg className="lunar-disc" style={{top:moonTop(epoch)+"%",left:(23+4*(moon.waxing?1:-1)*(1-moon.light))+"%"}} viewBox="0 0 40 40">
      <circle cx="20" cy="20" r="19" fill="#afc1de" opacity={.11*(1-moon.light)}/>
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

export function Airliner(){
  return <div className="airliner">
    <svg viewBox="0 0 48 15" fill="none">
      <path className="hull" fill="#fff6e5" stroke="#405576" strokeWidth=".55"
        d="M2 3L7 3L12 8L35 6Q41 5 45 8Q46 10 38 10L28 11L18 14L14 14L19 11L9 11L4 9Z"/>
      <path d="M8 9H35" stroke="#415c76" strokeWidth=".7"/>
      <g className="nav-light">
        <circle cx="5" cy="4" r="1.15" fill="#ff845b"/>
        <circle cx="42" cy="8" r="1.35" fill="#fffbd7"/>
      </g>
    </svg>
  </div>;
}
