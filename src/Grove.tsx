import {memo} from "react";
import {parkSeason} from "./season.mjs";

// The lawn ends just below the roots. Scatter within that strip, never into traffic.
const scatter=Array.from({length:41},(_,i)=>({
  x:Math.sin(i*13.6)*(.28+.91*(i%11)/11),y:(i*19%23)/23,
  angle:(i*67)%180,size:1.1+(i%5)*.42
}));
type Props={phone:boolean;day:number;snow:boolean;moving:boolean};
export const Grove=memo(function Grove({phone,day,snow,moving}:Props){
  const trees=phone?[[166,1101,1040,51],[262,1112,1050,46],[841,1115,1039,58]]:
    [[429,755,695,43],[478,757,702,40],[1477,763,696,53]];
  const {petals,maple,canopy}=parkSeason(day,snow);
  return <svg className="grove" viewBox={phone?"0 0 941 1672":"0 0 1672 941"} preserveAspectRatio="none">
    {trees.map(([x,y,top,r],i)=>{
      const bloom=i===0?petals:0;
      const amount=bloom||maple;
      const colours=bloom?["#ffe4df","#fcfaf9","#ebaebc"]:i===1?["#ffc151","#be7025","#ffe493"]:["#db6335","#f59b42","#9b4029"];
      return <g key={x}>
        <g transform={`translate(${x} ${y})`}>
          <ellipse className="tree-shade" cy="-2" rx={r*.74} ry="5"/>
          {amount>0&&<g opacity={amount*.84}>
            {scatter.map(({x,y,size,angle},j)=><ellipse key={j} rx={size} ry=".95"
              transform={`translate(${x*r} ${y*12-6}) rotate(${angle%40-20})`} fill={colours[j%3]}/>)}
          </g>}
        </g>
        <g transform={`translate(${x} ${top})`}>
          {canopy>0&&<ellipse rx={r*.86} ry={r*.45} fill="#246042" opacity={canopy*.13}/>}
          <g className="leaves" style={{animationDelay:-i*1.4+"s"}}>
            {scatter.slice(0,20).map(({x,y,angle,size},j)=>
              <ellipse key={j} transform={`translate(${x*r*.75} ${(y-.5)*r*.91}) rotate(${angle})`}
                rx={size} ry="1.6" fill={amount?colours[j%3]:j%2?"#fff2ab":"#32534c"}/>)}
          </g>
          {amount>.06&&moving&&<g opacity={amount}>
            {[-.49,.12,.5].map((dx,n)=><g key={n} transform={`translate(${dx*r} 0) scale(1 ${(y-top)/60})`}>
              <path className="falling-leaf" fill={colours[n]} style={{animationDelay:-(i*3.7+n*4.3)+"s",animationDuration:(12+n*1.4+i)+"s"}}
                d="M-3 0Q0 -3 3 0Q0 3 -3 0"/>
            </g>)}
          </g>}
        </g>
      </g>;
    })}
  </svg>;
});
