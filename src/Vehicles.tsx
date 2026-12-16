import { memo } from "react";

// Project longitudinal position, distance across the track and height
// together. The parent scales about the vanishing point during travel.
export const Train = memo(function Train({ distance, slope, outbound=false }: { distance: number; slope: number; outbound?:boolean }) {
  // Project the reflection with the same carriage depth and scale as the windows.
  // Local y increases into the water, compensating for the second rail's offset.
  const glints=Array.from({length:7*18},(_,i)=>{
    const u=Math.floor(i/18)+.06+.88*((i*7)%18)/18;
    const k=1/(1+u*.18);
    const x=(-distance+10)*k;
    const ripple=(Math.sin(i*7.13)+Math.cos(i*3.7))*10;
    const y=(distance*slope+(outbound?118:104)+ripple)*k;
    return `M${x.toFixed(1)} ${y.toFixed(1)}h${((2+i*13%9)*k).toFixed(1)}`;
  }).join("");
  const stripe=outbound?"#418c80":"#477c9d";
  return <>
    <path className="train-glints" d={glints} stroke={outbound?"#ffdb91":"#fff5c3"}
      strokeWidth="2.2" strokeLinecap="round" fill="none" pointerEvents="none"/>
    {Array.from({length:7}, (_, index) => {
    const car = 6-index;
    const p = (u:number, v:number, h:number) => {
      const scale = 1/(1+(car+u)*.18);
      return [(-distance+v*.97)*scale,(distance*slope+v*.19-h)*scale]
        .map(n=>n.toFixed(2)).join(" ");
    };
    const side = (a:number,b:number,low:number,high:number,v=11) =>
      `M${p(a,v,low)}L${p(b,v,low)}L${p(b,v,high)}L${p(a,v,high)}Z`;
    const top = (a:number,b:number,h:number,w:number) =>
      `M${p(a,-w,h)}L${p(b,-w,h)}L${p(b,w,h)}L${p(a,w,h)}Z`;
    const face = (v:number,w:number,low:number,high:number) =>
      `M${p(0,v,low)}L${p(0,w,low)}L${p(0,w,high)}L${p(0,v,high)}Z`;
    const glass = Array.from({length:9},(_,i)=>side(.038+i*.105,.117+i*.105,12,20)).join("");
    const doors = [.13,.445,.76].map(u=>side(u,u+.105,5,23)).join("");
    return <g key={car}>
      <path d={top(0,1,0,14)} fill="#243448" opacity=".46"/>
      <path d={side(0,1,1,24,9)} fill="#344455"/>
      <path d={side(0,.97,4,25)} fill="#bfccd0"/>
      <path d={side(0,.982,22,25)+side(0,.982,9,11)} fill="#dce5e6"/>
      <path d={side(0,.982,6,9)} fill={stripe}/>
      <path d={doors} opacity=".27" fill="#52677b"/>
      <path d={glass} fill="#435f76"/>
      <path d={glass} fill="#ffe3a7" opacity="var(--night,0)"/>
      <path d={top(0,.982,25,11)} fill="#dadfdc"/>
      <path d={top(.15,.39,25,7)+top(.62,.86,25,7)} fill="#adbcc2"/>
      <path d={top(.16,.38,26,6)+top(.63,.85,26,6)} fill="#cbd6db"/>
      {!car && <>
        <path d={face(-11,11,3,25)} fill="#8197a9"/>
        <path d={face(-10,10,8,24)} fill="#20364b"/>
        <path d={face(-9,-.5,12,21)+face(.5,9,12,21)} fill="#46637c"/>
        <path d={face(-11,11,6,9)} fill={stripe}/>
        <path d={face(-9,-5,7,9)+face(5,9,7,9)} fill={outbound?"#ff604e":"#fff7ce"}/>
        <path d={face(-4,4,22,23)} fill="#ffa961"/>
      </>}
    </g>;
  })}
  </>;
});

export const carColors=["#f0ece1","#43596b","#c3cccf","#a85c49","#e2e6e3","#667985"];

// Side profile in local road coordinates. A separate visible end face
// shows the bonnet when approaching and the tailgate when receding.
export function Car({index,bridge=false,inbound=false,slope=0}:{
  index:number;bridge?:boolean;inbound?:boolean;slope?:number;
}) {
  const van=index===2;
  const compact=index===5;
  const suv=index%3===1 || van;
  const left=bridge?inbound:index%2===1;
  const depth=bridge?7:2.5;
  const rise=bridge?4.1:3.3;
  const front=left?-1:1;
  const color=carColors[index%carColors.length];
  const roof=van?12:suv?9.5:8;
  const back=van?10:suv?9:6;
  const size=bridge?1.07:1.45;
  const length=size*(compact ? .83 : van ? 1.12 : 1);
  const end=left?-8:suv?-11:-9;
  const corner=left?-3:-back;
  return <g transform={`matrix(${length} ${slope*length} 0 ${size} 0 0)`}>
    <ellipse cx={-depth*.45} cy="-1.4" rx={12+depth*.55} ry="2.6" fill="#162d41" opacity=".4"/>
    <g className="car-body" fill={`var(--paint,${color})`}>
      <path d={`M-12 -1l${-depth} ${-rise}v-3L${end-depth} ${-5-rise}L${corner-depth} ${-roof-rise}h${3+back}l${depth} ${rise}L12 -4v3Z`}/>
      <path d={`M-12 -4L${-12-depth} ${-4-rise}L${end-depth} ${-5-rise}L${end} -5Z`} fill="white" opacity=".32"/>
      <path d={`M${corner} ${-roof}l${-depth} ${-rise}h${3+back}l${depth} ${rise}Z`} fill="#f2f6f6" opacity=".49"/>
      <path d={`M${end} -5l${-depth} ${-rise}L${corner-depth} ${-roof-rise}L${corner} ${-roof}Z`} fill="#425e75"/>
      <path d={`M-12 -1l${-depth} ${-rise}v-3l${depth} ${rise}Z`} fill="#182c40" opacity=".42"/>
      <g transform={`scale(${-front} 1)`}>
        <path d={`M-12 -1.4Q-13 -4.7 -8 -5L-4 ${1-roof}Q-3 ${-roof} -1 ${-roof}H${back-1}Q${back} ${-roof} ${back+1} ${1-roof}L11 -5Q12 -4 12 -1.4Z`}/>
        <path d={`M-7 -5L-3 ${.8-roof}H0V-5Z M1 -5V${.8-roof}H${back-.3}L${suv?10:8} -5Z`} fill="#253f57"/>
        {van && <path d="M1 -5V-11H9V-5Z" fill="#d4dce1"/>}
        <path d="M-11 -4.6H10" stroke="#fff" strokeWidth=".55" opacity=".65"/>
        <path d="M-12 -3.3h2.6" stroke="#ffefc4" strokeWidth="1.3"/>
        <path d="M10 -3.6h2" stroke="#d24e3c" strokeWidth="1.5"/>
      </g>
    </g>
    {[-7.5,7.5].map(x=><g key={x}>
      <circle cx={x} cy="-1.65" r="2.1" fill="#233347"/>
      <circle cx={x} cy="-1.65" r="1.05" fill="#97a6ac"/>
    </g>)}
    <path d={`M-12 -3l${-depth*.24} ${-rise*.24} M${-12-depth} ${-3-rise}l${depth*.24} ${rise*.24}`} stroke={left?"#fff4c6":"#fa694e"} strokeWidth="1.4"/>
    <g className="headlights" transform={`scale(${front} 1)`}>
      <g className="wet-lights">
        <path d="M8 3Q19 1 32 4Q19 5 8 3M13 5h8v.6h-8Z" fill="#ffedbd"/>
        <path d="M-19 4h8m-5 1.2h3" stroke="#ff9a60" opacity=".65"/>
        <ellipse cx="-13" cy="3" rx="4" ry="1.3" fill="#ff6449"/>
      </g>
      <path className="beam" transform={`translate(12 0) scale(${.78+index%4*.09} 1) translate(-12 0)`} d="M12 -4L39 -4Q45 -1 38 2L12 -2Z" fill="url(#head-beam)" />
      <circle cx="-12" cy="-3.5" r="1.65" fill="#ff6348"/>
      <circle cx="12" cy="-3" r="1.55" fill="#fff7c5"/>
    </g>
  </g>;
}
