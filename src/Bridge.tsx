import {Car} from "./Vehicles";
import type {ReactNode} from "react";

// The painting already contains the far rail, gantries and truss. Only
// their near faces cross in front of the train. The two-way road sits
// entirely on the river-facing side of the railway.
export function Bridge({phone,origin,slope,vanishing,children}:{
  phone:boolean;origin:number;slope:number;vanishing:number;children:ReactNode;
}) {
  const landing=phone?367:538;
  const end=phone?384:564;
  const y=(x:number,d:number)=>origin-slope*x+d*(1-x/vanishing);
  const strip=(a:number,b:number,to=end,from=0)=>
    `M${from} ${y(from,a)}L${to} ${y(to,a)}L${to} ${y(to,b)}L${from} ${y(from,b)}Z`;
  const posts=phone?[[83,861],[176,847]]:[[119,561],[256,545]];
  // Preserve the painted span spacing beyond the first visible joint.
  // Continue the same perspective series past x=0, including the cut bay.
  const start=phone?209:308;
  const bays=phone?14:18;
  const top=(x:number)=>y(x,13)-(phone?45:49)*(landing+22-x)/(landing+22-start);
  const edge=(i:number)=>start+(landing-start)*(1-Math.exp(-1.12*i/bays))/(1-Math.exp(-1.12));
  let first=0;
  while (edge(first)>0) first--;
  return <g>
    <path d={strip(-9,11)} fill="#736f69"/>
    <path d={strip(-7,7)} fill="#857f75"/>
    <path fill="#a69d89" d={Array.from({length:85},(_,i)=>{
      const x=vanishing*(1-Math.exp(-i*.029));
      const k=1-x/vanishing;
      return `M${x-10*k} ${y(x,-4)}l${20*k} ${8*k}h${4*k}l${-20*k} ${-8*k}Z`;
    }).join("")}/>
    {[-5,4].map(d=><g key={d}>
      <path d={strip(d,d+2.2)} fill="#4c535a"/>
      <path d={strip(d,d+1.15)} fill="#ede4cf"/>
    </g>)}
    {children}
    {posts.map(([x,t])=><g key={x}>
      <path d={`M${x} ${t}V${y(x,12)}`} stroke="#a2b3b8" strokeWidth="4"/>
      <path d={`M${x-.6} ${t}V${y(x,12)}`} stroke="#ede9dc" strokeWidth="2.3"/>
    </g>)}
    <g fill="none" strokeLinejoin="round">
      {Array.from({length:bays-first},(_,index)=>{
        const i=first+index;
        const a=edge(i), b=edge(i+1), m=edge(i+.5);
        const d=`M${a} ${y(a,13)}L${m} ${top(m)}L${b} ${y(b,13)}M${a} ${top(a)}L${b} ${top(b)}`;
        const width=3.5*(1-i/(bays+4));
        return <g key={i}>
          <path d={d} stroke="#688e89" strokeWidth={width}/>
          <path d={d} stroke="#c0cfa5" strokeWidth={width*.48}/>
        </g>;
      })}
    </g>
    <path d={strip(10,17)} fill="#758e81"/>
    <path d={strip(10,12)} fill="#d2dbbd"/>
    <path d={strip(16,39)} fill="#748492"/>
    <path fill="#d8c598" d={strip(26.5,27.5)}/>
    {[17,37].map(d=><path key={d} d={strip(d,d+1)} fill="#d7d5ca"/>)}
    <g transform={`translate(${vanishing} ${y(vanishing,0)})`}>
      {[false,true].map(inbound=>{
        const lane=inbound?35:23;
        return [0,1,2,3].map(i=><g key={lane+"-"+i} className="bridge-auto"
          style={{animationDirection:inbound?"normal":"reverse",animationDelay:-([0,4.6,11.5,16.3][i]+(inbound?2:4))+"s"}}>
          <g transform={`translate(${-vanishing} ${slope*vanishing+lane})`}>
            <Car index={i+(inbound?1:0)} bridge inbound={inbound} slope={-slope-lane/vanishing}/>
          </g>
        </g>);
      })}
    </g>
    <path d={strip(37,57,landing)} fill="#405e72"/>
    <path d={strip(39,53,landing)} fill="#628e91"/>
    <path d={strip(40,44,landing)} fill="#456c7a"/>
    <path d={strip(52,54,landing)} fill="#91aeac"/>
    <path d={strip(55,58,landing)} fill="#354e67"/>
    <path fill="#476d7d" d={Array.from({length:46},(_,i)=>{
      const x=vanishing*(1-Math.exp(-i*.041));
      return strip(42,53,x+2.3*(1-x/vanishing),x);
    }).join("")}/>
    <path d={strip(35,38)} fill="#96a9ac"/>
    <path d={strip(35,36.4)} fill="#e7e1cc"/>
    <path d={strip(37,39)} fill="#c3cbc5"/>
  </g>
}
