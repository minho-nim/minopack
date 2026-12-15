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

export const Current=memo(function Current({crosswind}:{crosswind:number}) {
  return <svg className="han" viewBox="0 0 1000 160" preserveAspectRatio="none">
    {rows.map((d,i)=><g key={i} className={["channel","shallows","breeze"][i]}
      style={i===2?{animationDirection:crosswind>0?"reverse":"normal"}:undefined}>
      <path d={d} id={"wake-"+i}/>
      {[1,2].map(k=><use key={k} href={"#wake-"+i} x={500*k}/>)}
    </g>)}
  </svg>;
});

// Bounds measured in each original composition.
const windows=[
  [[115,576,14,23],[297,576,29,21],[308,558,22,37],[348,549,22,45],
    [386,581,20,16],[744,595,20,10],[933,575,13,29],[960,588,19,14],
    [1279,589,12,12],[1396,582,30,14],[1576,581,13,19]],
  [[100,649,14,12],[153,632,13,28],[164,611,21,45],[202,608,20,43],
    [233,634,21,23],[387,642,20,13],[526,648,20,12],[760,644,13,12],[897,638,18,16]]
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
    <svg key={view} className={"bank "+view} viewBox={i?"0 0 941 1672":"0 0 1671 941"} preserveAspectRatio="none">
      <g className="offices">
        {lights[i].map((d,j)=><path key={j} d={d} strokeWidth="2.3" stroke={j===2?"#e6f6ff":"#ffda92"}
          style={{opacity:"clamp(0, (var(--night,0) - "+(.16+j*.15)+") * 3, .85)"}}/>)}
      </g>
      <g className="boulevard">
        {[0,1,2,3,4,5].map(n=><g key={n} className="sedan" style={{
          animationDuration:(i?26:39)+n*1.7+"s",animationDelay:-(n*7+4)+"s",
          animationDirection:n%2?"reverse":"normal"
        } as CSSProperties}>
          <g transform={n%2?"translate(0 5) scale(-1 1)":"translate(0 -3)"}>
            <path d="M-10 0v-4l4-1 3-3h6l4 4 4 1v3Z" fill={n%3?"#c4ced6":"#475f73"}/>
            <path d="M-5 -5l3-2h4l3 2Z M-8 0h3v1h-3z M5 0h3v1H5z" fill="#283c52"/>
            <g className="headlights"><circle cx="10" cy="-2" r="2" fill="#fff6c8"/><circle cx="-9" cy="-2" r="1.6" fill="#ff673c"/></g>
          </g>
        </g>)}
      </g>
    </svg>
  )}</>;
});
