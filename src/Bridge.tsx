import {drivePlan} from "./traffic.mjs";
import {Car} from "./Vehicles";
import type {ReactNode} from "react";

// The railway, two road lanes and girder share a vanishing point.
export function bridgeView(phone:boolean) {
  // Positions of the existing pier shafts on the two seasonal paintings.
  const piers=phone?[46,124,176,217,249,277,300,320,336,350,362]
    :[63,183,259,325,389,433,467,492,513,529];
  return phone
    ? {width:941,height:1672,vanishing:436,origin:939,slope:.31,piers}
    : {width:1672,height:941,vanishing:636,origin:658,slope:.241,piers};
}

export function Bridge({phone,cars,children}:{phone:boolean;cars:boolean;children:ReactNode}) {
  const {origin,slope,vanishing,piers}=bridgeView(phone);
  const landing=phone?367:538;
  const end=phone?384:564;
  const y=(x:number,d:number)=>origin-slope*x+d*(1-x/vanishing);
  const strip=(a:number,b:number,to=end,from=0)=>
    `M${from} ${y(from,a)}L${to} ${y(to,a)}L${to} ${y(to,b)}L${from} ${y(from,b)}Z`;
  const wire=piers.filter((_,i)=>i<5||i%2===0);
  const contact=(height:number)=>wire.map((x,i)=>{
    const a=wire[i-1]??-55;
    return `M${a} ${y(a,height)}Q${(a+x)/2} ${y((a+x)/2,height+4)} ${x} ${y(x,height)}`;
  }).join("");
  return <g>
    <path d={strip(-31,0)} fill="#91a3a6"/>
    <path d={strip(-32,-30)} fill="#ece7d8"/>
    {wire.map(x=><g key={x} transform={`translate(${x} ${y(x,-29)}) scale(${1-x/vanishing})`}>
      <path d="M0 0V-35M0 -28H42M0 -19L12 -28" stroke="#506979" fill="none" strokeWidth="2.4"/>
      <path d="M-.6 0V-35M0 -29H42" stroke="#e6e7dc" fill="none" strokeWidth="1.3"/>
      <path d="M15 -28v5M38 -28v5" stroke="#435964" strokeWidth="1.8"/>
    </g>)}
    {[-17,0].map(track=><g key={track}>
      <path d={contact(track-38)} stroke="#4a6575" strokeWidth=".8" opacity=".78" fill="none"/>
      <path d={strip(track-9,track+9)} fill="#736f69"/>
      <path d={strip(track-7,track+7)} fill="#857f75"/>
      <path fill="#a69d89" d={Array.from({length:85},(_,i)=>{
        const x=vanishing*(1-Math.exp(-i*.029));
        const k=1-x/vanishing;
        return `M${x-10*k} ${y(x,track-4)}l${20*k} ${8*k}h${4*k}l${-20*k} ${-8*k}Z`;
      }).join("")}/>
      {[-5,4].map(d=><g key={d}>
        <path d={strip(track+d,track+d+2.2)} fill="#4c535a"/>
        <path d={strip(track+d,track+d+1.15)} fill="#ede4cf"/>
      </g>)}
    </g>)}
    {children}
    <path d={strip(10,17)} fill="#667e8d"/>
    <path d={strip(10,12)} fill="#dfded4"/>
    <path d={strip(16,39)} fill="#748492"/>
    <path fill="#d8c598" d={strip(26.5,27.5)}/>
    {[17,37].map(d=><path key={d} d={strip(d,d+1)} fill="#d7d5ca"/>)}
    {cars && <g transform={`translate(${vanishing} ${y(vanishing,0)})`}>
      {[false,true].map(inbound=>{
        const lane=inbound?35:23;
        return [0,1,2,3].map(i=>{
          const {cycle,delay,travel}=drivePlan("bridge",!inbound,i);
          return <g key={lane+"-"+i} className="bridge-auto" data-demand={(i*2+Number(inbound)+.5)/8} data-travel={travel}
            style={{animationDirection:inbound?"normal":"reverse",animationDuration:cycle+"s",animationDelay:delay+"s"}}>
          <g transform={`translate(${-vanishing} ${slope*vanishing+lane})`}>
            <Car index={i+(inbound?1:0)} bridge inbound={inbound} slope={-slope-lane/vanishing}/>
          </g>
        </g>;
        });
      })}
    </g>}
    {piers.map(x=><g key={x} transform={`translate(${x} ${y(x,56)}) scale(${1-x/vanishing})`}>
      <path d="M-30 -1L27 -19V-8Q16 -3 16 9L-15 17Q-16 6 -30 8Z" fill="#a49789"/>
      <path d="M-5 -6L27 -16V-9Q16 -3 16 9L-5 15Z" fill="#e4d2b7"/>
      <path d="M-30 0L27 -18V-13L-30 5Z" fill="#706b69"/>
    </g>)}
    <path d={strip(37,58,landing)} fill="#31536b"/>
    <path d={strip(40,54,landing)} fill="#3987ac"/>
    <path d={strip(40,44,landing)} fill="#336789"/>
    <path d={strip(52,54,landing)} fill="#74b8cd"/>
    <path d={strip(56,59,landing)} fill="#254a60"/>
    {piers.slice(0,-1).map((x,i)=>{
      const a=piers[i-1]??-94;
      return <g key={x}>
        {[.25,.5,.75,1].map(t=>{
          const s=a+t*(x-a), k=1-s/vanishing;
          return <path key={t} d={strip(40,55,s+1.8*k,s)} fill="#a0c1cb"/>;
        })}
      </g>;
    })}
    <path d={strip(35,40)} fill="#a7aaa6"/>
    <path d={strip(35,36.5)} fill="#f4ecda"/>
    <path d={strip(39,40.8)} fill="#d4cbb5"/>
    <path d={strip(31,32,landing)} fill="#657881"/>
    <path fill="#758993" d={Array.from({length:70},(_,i)=>{
      const x=vanishing*(1-Math.exp(-i*.026));
      return strip(31,35,x+1.3*(1-x/vanishing),x);
    }).join("")}/>
  </g>
}
