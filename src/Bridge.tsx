import {Car} from "./Vehicles";
// Both decks converge on the same vanishing point as the centre railway.
// Coordinates are in source painting pixels, before the panorama moves.
export function Bridge({phone,front}:{phone:boolean;front:boolean}) {
  const origin = phone ? 945 : 664, slope = phone ? .32 : .252;
  const vanishing=phone?436:636;
  const landing=phone?367:538;
  const end=phone?396:582;
  const offset=front?26:-23;
  const y=(x:number,d:number)=>origin-slope*x+d*(1-x/vanishing);

  // A tapered strip keeps the same perspective as the railway, even on land.
  const strip=(a:number,b:number,to=end,from=0)=>
    `M${from} ${y(from,a)}L${to} ${y(to,a)}L${to} ${y(to,b)}L${from} ${y(from,b)}Z`;
  const spans=phone?[0,49,133,177,220,265,304,335,367]:[0,61,181,258,321,390,440,480,510,538];
  return <g>
    {!front && <g>
      <path d={strip(-36,42,end)} fill="#b8b6aa"/>
      <path d={strip(-12,16,end)} fill="#726e68"/>
      <path fill="#a59a87" d={Array.from({length:108},(_,i)=>{
        const x=vanishing*(1-Math.exp(-i*.022));
        const k=1-x/vanishing;
        return `M${x-8*k} ${y(x,-6)}l${16*k} ${12*k}h${4*k}l${-16*k} ${-12*k}Z`;
      }).join("")}/>
      {[-6,5].map(d=><path key={d} d={strip(d,d+1.7,end)} fill="#dce1de"/>)}
    </g>}
    <path d={strip(offset-10,offset+12)} fill="#748595"/>
    <path fill="#deded3" d={Array.from({length:48},(_,i)=>{
      const at=(n:number)=>vanishing*(1-Math.exp(-n*.05));
      return strip(offset,offset+1.25,at(i+.48),at(i));
    }).join("")}/>
    {[-10,10].map(d=><path key={d} d={strip(offset+d-1,offset+d+1)} fill="#eee5ce"/>)}
    <g transform={"translate("+vanishing+" "+y(vanishing,0)+")"}>
      {[0,1,2,3].map(i=><g key={i} className="bridge-auto"
        style={{animationDirection:front?"normal":"reverse",animationDelay:-(i*5.5+(front?1:3))+"s"}}>
        <g transform={"translate("+(-vanishing)+" "+(slope*vanishing+offset+(i%2?5:-3))+")"}>
          <Car index={i} bridge inbound={front} slope={-slope-offset/vanishing}/>
        </g>
      </g>)}
    </g>
    <path d={strip(offset+11,offset+16)} fill="#4e8298"/>
    {front && <path d={`M${landing-5} ${y(landing-5,40)}l-2 6h9l-1 -8Z`} fill="#bab9ab"/>}
    {spans.slice(1).map((b,i)=>{
      const a=spans[i],h=(b-a)*.31, mid=(a+b)/2;
      const deck=(x:number)=>y(x,offset+10);
      const arch="M"+a+" "+deck(a)+" Q"+mid+" "+(deck(mid)-2*h)+" "+b+" "+deck(b);
      const weight=5*(1-mid/vanishing);
      return <g key={b} fill="none">
        {[.2,.4,.6,.8].map(t=>{
          const x=a+(b-a)*t;
          return <path key={t} d={"M"+x+" "+deck(x)+"v"+(-4*h*t*(1-t))}
            stroke="#6397ae" strokeWidth={weight*.26}/>;
        })}
        <path d={arch} stroke="#3981a4" strokeWidth={weight}/>
        <path d={arch} stroke="#bbdbe3" strokeWidth={weight*.3} transform="translate(0 -1)"/>
      </g>;
    })}
  </g>
}
