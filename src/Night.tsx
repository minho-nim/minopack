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
const residential=(i:number)=>i%3===1||blocks[i][2]>=42;
const occupancy=(i:number)=>residential(i)?"--residents":"--occupancy";
// Keep the colour and intensity of a reflection tied to its facade.
const colour=(i:number)=>residential(i)?"#ffce88":"#a4daff";
const lit=(i:number)=>`clamp(0,(var(--night,0) - ${(.12+i*23%51/100).toFixed(2)}) * 3,1)`;
const intensity=(i:number)=>`calc(${lit(i)} * clamp(.06, (var(${occupancy(i)},1) + var(--window-${i*5%8},0)) * .9, 1))`;
const windows=()=>blocks.map(([x,y,w],i)=>{
  const panes=Array(6).fill("");
  const activity=occupancy(i);
  for(let dx=0;dx<w-2;dx+=4) for(let row=y;row<522;row+=5) {
    const seed=(i*131+dx*17+row*23+dx*row)%43;
    if(seed<17) panes[seed%6]+=`M${x+dx} ${row}h2.2`;
  }
  return <g key={x} style={{opacity:lit(i)}}>
    {panes.map((d,j)=>d && <path key={j} d={d} stroke={j%3===1?"#fff3d1":colour(i)}
      opacity={`clamp(0,(var(${activity},1) + var(--window-${(i*5+j*3)%8},0) - ${((i*19+j*13)%61)/69}) * 9,.95)`}/>)}
  </g>;
});

export function Night({phone,litCity,trails}:{phone:boolean;litCity:boolean;trails:boolean}) {
  const {piers,origin,slope,vanishing}=bridgeView(phone);
  const k=(x:number)=>1-x/vanishing;
  const y=(x:number,d:number)=>origin-slope*x+d*k(x);
  const glow=phone?"halo-tall":"halo-wide";
  const lastPier=piers[piers.length-1];
  const water=phone?844:549;
  const sources=litCity?blocks.flatMap(([x,roof,w],i)=>{
    const centre=(x+w/2)*(phone?941/1450:1);
    if(centre<(phone?370:542)||centre>(phone?554:1110))return [];
    return [{x:centre,start:water,w:5+w*.22,len:12+(530-roof)*.72+(i*31)%51,
      tint:colour(i),alpha:intensity(i)}];
  }):[];
  // End the light just before the near bank, even at the first visible pier.
  if(litCity)for(const x of piers) {
    const start=y(x,91);
    const limit=phone?(x<200?965:1010):(x<380?678:625);
    if(limit-start<6)continue;
    sources.push({x,start,w:8*k(x),len:Math.min(limit-start,103*k(x)),
      tint:"#ffd493",alpha:"1"});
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
    {litCity && <>
    <g className="offices" strokeWidth="2.1">
      <g transform={phone?"translate(0 770) scale(.649 .6422) translate(0 -436)":undefined}>{windows()}</g>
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
      {piers.slice(1).map((x,i)=>{
        const centre=(x+piers[i])/2;
        return <path key={x} d={`M${piers[i]} ${y(piers[i],48)}L${x} ${y(x,48)}`}
          stroke="#80d3ff" strokeWidth={4*k(centre)} opacity=".41"/>;
      })}
      {piers.map(x=><g key={x} transform={`translate(${x} ${y(x,35)}) scale(${k(x)})`}>
        <path d="M0 0V-24H-6" stroke="#627387" strokeWidth="1.6" fill="none"/>
        <circle cx="-6" cy="-23" r="18" fill={`url(#${glow})`}/>
        <path d="M-9 -23h6" stroke="#fff4cd" strokeWidth="3"/>
        <ellipse cy="-4" rx="36" ry="6" fill={`url(#${glow})`} opacity=".55"/>
        <path d="M-5 50L-3 71H4L6 50" fill="#ffcb7a" opacity=".39"/>
        <ellipse cy="36" rx="18" ry="21" fill={`url(#${glow})`} opacity=".72"/>
      </g>)}
      <g className="reflected-sources">
        {sources.map(({x,start,w,len,tint,alpha})=>
          <g key={x} opacity={alpha}>
            <ellipse cx={x} cy={start+len*.4} rx={w*1.15} ry={len*.4} fill={tint} opacity=".052"/>
            <path d={`M${x-w*.42} ${start}h${w*.84}`} stroke={tint} strokeWidth="2.4"/>
          </g>)}
      </g>
      {trails && <g className="light-trails" strokeWidth="1.45" strokeLinecap="round">
        {phases.map(p=><g key={p} className="ripple-phase">
          {sources.map(({x,start,w,len,tint,alpha},i)=>
            <path key={x} stroke={tint} style={{opacity:alpha}}
              d={flecks(x,start,w,len,Math.ceil(len/10)+2,p+3*i)}/>)}
        </g>)}
      </g>}
      <g className="boulevard">
        {(phone?[[366,1006],[733,1010]]:[[660,668],[1317,674]]).map(([x,h])=>
          <g key={x} transform={`translate(${x} ${h})`}>
            <circle r="24" opacity=".77" fill={`url(#${glow})`}/>
            <path d="M-5 0l10 -2" stroke="#fff2c7" strokeWidth="3"/>
            <ellipse cy="77" rx="70" ry="14" fill={`url(#${glow})`} opacity=".5"/>
          </g>)}
      </g>
    </g>
    </>}
  </>;
}
