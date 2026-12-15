import {bridgeView} from "./Bridge";
import {flecks} from "./Reflections";

// Facade rectangles on the Yongsan painting. The same crop is used in paint.ts.
const blocks = [
  [44,513,48],[110,502,27],[166,501,40],[237,508,23],[275,488,18],
  [300,470,21],[328,451,18],[363,482,23],[397,507,58],[479,505,42],
  [576,498,31],[616,492,42],[665,500,26],[705,500,46],[756,503,42],
  [822,508,30],[857,504,43],[911,504,43],[984,513,58],[1076,489,25],
  [1122,515,58],[1206,505,32],[1280,500,25],[1335,502,63],[1424,509,27],
  [1479,511,45],[1587,507,23],[1626,506,40]
];
const phases=[0,1,2];
const windows=blocks.map(([x,y,w],i)=>{
  const panes=Array(6).fill("");
  const activity=i%3===1 || w>=42?"--residents":"--occupancy";
  for(let dx=0;dx<w-2;dx+=4) for(let row=y;row<522;row+=5) {
    const seed=(i*131+dx*17+row*23+dx*row)%43;
    if(seed<15) panes[seed%6]+=`M${x+dx} ${row}h2.2`;
  }
  return <g key={x} style={{opacity:`clamp(0,(var(--night,0) - ${.12+i*23%51/100}) * 3,1)`}}>
    {panes.map((d,j)=><path key={j} d={d} stroke={["#ffd494","#fff0cc","#c3e8ff"][j%3]}
      opacity={`clamp(0,(var(${activity},1) + var(--window-${(i*5+j*3)%8},0) - ${((i*19+j*13)%61)/69}) * 9,.95)`}/>)}
  </g>;
});

export function Night({phone}:{phone:boolean}) {
  const {piers,origin,slope,vanishing}=bridgeView(phone);
  const k=(x:number)=>1-x/vanishing;
  const y=(x:number,d:number)=>origin-slope*x+d*k(x);
  const glow=phone?"halo-tall":"halo-wide";
  const lastPier=piers[piers.length-1];
  const water=phone?844:549;
  const sources=blocks.filter(([x])=>x>=576 && x<(phone?875:1140))
    .map(([x,,w])=>[(x+w/2)*(phone?941/1450:1),water,4+x%9,12+(x*13)%63]);
  // Start below each pier, and stop short of the near shore.
  for(const x of piers.slice(phone?1:2)) {
    const start=y(x,91);
    sources.push([x,start,8*k(x),Math.min((phone?(x<200?965:1010):(x<380?678:625))-start,90*k(x))]);
  }
  return <>
    <defs>
      <radialGradient id={glow}>
        <stop stopColor="#fff1b5" stopOpacity=".86"/>
        <stop offset=".32" stopColor="#ffb95a" stopOpacity=".39"/>
        <stop offset="1" stopColor="#ffa248" stopOpacity="0"/>
      </radialGradient>
      <linearGradient id="head-beam">
        <stop stopColor="#fff2c4" stopOpacity=".6"/>
        <stop offset="1" stopColor="#fff2c4" stopOpacity="0"/>
      </linearGradient>
    </defs>
    <g className="offices" strokeWidth="1.9">
      <g transform={phone?"translate(0 770) scale(.649 .6422) translate(0 -436)":undefined}>{windows}</g>
    </g>
    <g className="night-lights">
      <g className="beacon">
        <g transform={phone?"translate(697 718) scale(.82)":"translate(1077 398)"}>
          <circle r="25" fill={`url(#${glow})`} opacity=".55"/>
          <path d="M-8 -3H8M-8 2H8" stroke="#ffdfa6" strokeWidth="2.5"/>
          <path d="M0 5V39" stroke="#bddfff" strokeWidth="4" opacity=".64"/>
          <circle cy="-44" r="2" fill="#ff7954"/>
        </g>
      </g>
      <path d={`M0 ${y(0,45)}L${lastPier} ${y(lastPier,45)}`} stroke="#9cdcff" opacity=".68"/>
      {piers.map(x=><g key={x} transform={`translate(${x} ${y(x,35)}) scale(${k(x)})`}>
        <path d="M0 0V-24H-6" stroke="#627387" strokeWidth="1.6" fill="none"/>
        <circle cx="-6" cy="-23" r="18" fill={`url(#${glow})`}/>
        <path d="M-9 -23h6" stroke="#fff4cd" strokeWidth="3"/>
        <ellipse cy="-4" rx="36" ry="6" fill={`url(#${glow})`} opacity=".55"/>
        <ellipse cy="36" rx="18" ry="21" fill={`url(#${glow})`} opacity=".72"/>
      </g>)}
      <g opacity="var(--occupancy,1)">
        {sources.slice(0,phone?6:10).map(([x,start,w,len])=>
          <ellipse key={x} cx={x} cy={start+len*.36} rx={w*2} ry={len*.85}
            fill={`url(#${glow})`} opacity=".22"/>)}
      </g>
      <g className="light-trails" strokeWidth="1.5" strokeLinecap="round">
        {phases.map(p=><path key={p} stroke={p===2?"#bbddff":"#ffce86"}
          d={sources.map(([x,start,w,len],i)=>flecks(x,start,w,len,4+(i*13)%9,p+3*i)).join("")}/>)}
      </g>
      <g className="boulevard">
        {(phone?[[366,1006],[733,1010]]:[[660,668],[1317,674]]).map(([x,h])=>
          <g key={x} transform={`translate(${x} ${h})`}>
            <circle r="24" opacity=".77" fill={`url(#${glow})`}/>
            <path d="M-5 0l10 -2" stroke="#fff2c7" strokeWidth="3"/>
            <ellipse cy="77" rx="70" ry="14" fill={`url(#${glow})`} opacity=".5"/>
          </g>)}
      </g>
    </g>
  </>;
}
