import {memo, type CSSProperties} from "react";
import {bridgeView} from "./Bridge";
import "./ferry.css";

const cabin = Array.from({length:9},(_,i)=>`M${i*6+7} -12h5v4H${i*6+7}Z`).join("");
const wheelhouse = "M44 -19h6v4h-6ZM51 -19h6l2 4h-8Z";
// Each wavelet widens and tapers as it leaves the propeller wash.
const waves = [-1,1].map(side=>Array.from({length:12},(_,n)=>{
  const x=-(n*10+n*n*.39),y=side*(1-x*(side<0 ? .14 : .107));
  return `M${x} ${y}q-4 ${side*1.8} -${6+n*.6} ${side*1.3}`;
}).join("")).join("");

// The stern clears the span between two piers. Clip both hull and trailing
// foam against the underside of the deck in the painting's coordinates.
function Passage({phone}:{phone:boolean}) {
  const {width,height,origin,slope,vanishing,piers}=bridgeView(phone);
  const span=phone?1:2;
  const crossing=(piers[span]+piers[span+1])/2;
  const underside=(x:number)=>origin-slope*x+59*(1-x/vanishing);
  const start=crossing-100;
  const end=width+215;
  const grade=phone ? .034 : .019;
  const waterline=(x:number)=>underside(crossing)+grade*(x-crossing);
  const id=phone?"ferry-tall":"ferry-wide";
  const style={
    "--start-x":start+"px","--start-y":waterline(start)+"px",
    "--end-x":end+"px","--end-y":waterline(end)+"px",
    "--trip":phone?"224s":"288s","--offset":phone?"-28s":"-38s"
  } as CSSProperties;
  return <svg className={"bank ferry "+(phone?"tall":"wide")} viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" style={style}>
    <defs>
      <clipPath id={id}><path d={`M0 ${underside(0)}L${vanishing} ${underside(vanishing)}H${width}V${height}H0Z`}/></clipPath>
      <linearGradient id={id+"-foam"}>
        <stop stopColor="#dbf6ff" stopOpacity="0"/>
        <stop offset=".65" stopColor="#f5ffff" stopOpacity=".74"/>
        <stop offset="1" stopColor="#fffef0"/>
      </linearGradient>
    </defs>
    <g clipPath={`url(#${id})`}>
      <g className="sailing">
        <g className="wake" fill="none" stroke={`url(#${id}-foam)`} strokeLinecap="round">
          <path d="M6 0Q-46 -2 -126 -2" strokeWidth="5" opacity=".3"/>
          <path className="wash" d="M4 0Q-53 1 -109 -4M2 1Q-23 4 -91 3" strokeWidth="1.8" strokeDasharray="4 2 1 3 7 4"/>
          <path d="M-3 0Q-53 4 -135 9L-17 0L-138 -17Q-54 -3 -3 0" fill="#255780" stroke="none" opacity=".18"/>
          <path className="crest" d={waves} strokeWidth="2" opacity=".72"/>
          <path className="crest" d={waves} transform="scale(.83 .64)" strokeWidth="1.9" opacity=".48"/>
        </g>
        <path d="M-5 1Q26 7 69 2L78 0L23 -2Z" fill="#153851" opacity=".48"/>
        <g className="ferry-body">
          <path fill="#f7f3e7" d="M0 -7H62L76 -10L69 -2L57 0H3Z"/>
          <path fill="#20617c" d="M1 -4H60L73 -7L68 -1L58 0H3Z"/>
          <path fill="#b3ced4" d="M5 -7V-13H59L63 -7Z"/>
          <path fill="#fffcf0" d="M3 -14H61L62 -12H3ZM40 -14V-20H57L61 -14Z"/>
          <path fill="#375973" d={cabin+wheelhouse}/>
          <path d="M6 -14V-18H35V-14M13 -18V-14M20 -18V-14M27 -18V-14M46 -20V-25" stroke="#c7d4cf" strokeWidth="1" fill="none"/>
          <path d="M26 -14V-20H32L34 -14Z" fill="#cd7351"/>
          <path d="M39 -20H58" stroke="#e8ece1" strokeWidth="1.5"/>
          <path d="M1 -6H60L73 -8" stroke="#e79663" strokeWidth="1"/>
        </g>
        <g className="ferry-lights" fill="#ffe5a1">
          <path d={cabin+wheelhouse}/>
          <circle cx="46" cy="-25" r="1.15" fill="#fff"/>
          <path className="ferry-shine" d="M8 3h46M15 5h15m4 0h15M19 8h8m8 1h9M25 12h6" stroke="#ffd480" strokeWidth="1.6" fill="none"/>
        </g>
        <path d="M52 1Q69 1 77 -3M-6 1L12 0" stroke="#f2ffff" strokeWidth="1.4" fill="none" opacity=".7"/>
      </g>
    </g>
  </svg>;
}

export const Ferry=memo(function Ferry({phone}:{phone:boolean}){
  return <Passage phone={phone}/>;
});
