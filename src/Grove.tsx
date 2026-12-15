import {memo} from "react";

// Tree roots and crown centres on the two park paintings, in image pixels.
export const Grove=memo(function Grove({phone}:{phone:boolean}){
  const trees=phone?[[166,1101,1040,51],[262,1112,1050,46],[841,1115,1039,58]]:
    [[429,755,695,43],[478,757,702,40],[1477,763,696,53]];
  return <svg className="grove" viewBox={phone?"0 0 941 1672":"0 0 1672 941"} preserveAspectRatio="none">
    {trees.map(([x,y,top,r],i)=><g key={x}>
      <g transform={`translate(${x} ${y})`}>
        <ellipse className="tree-shade" cy="-2" rx={r*.74} ry="5"/>
      </g>
      <g transform={`translate(${x} ${top})`}>
        <g className="leaves" style={{animationDelay:-i*1.4+"s"}}>
          {Array.from({length:17},(_,n)=>
            <ellipse key={n} cx={Math.cos(n*7)*r*.62} cy={Math.sin(n*13)*r*.35}
              rx={2+n%3} ry="1.7" fill={n%2?"#fff2ab":"#32534c"}/>)}
        </g>
      </g>
    </g>)}
  </svg>;
});
