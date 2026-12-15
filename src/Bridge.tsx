// Both decks converge on the same vanishing point as the centre railway.
// Coordinates are in source painting pixels, before the panorama moves.
export function Bridge({phone,front}:{phone:boolean;front:boolean}) {
  const origin = phone ? 945 : 664, slope = phone ? .32 : .252;
  const vanishing=phone?436:636;
  const landing=phone?367:538;
  const end=phone?396:582;
  const offset=front?26:-23;
  const y=(x:number,d:number)=>origin-slope*x+d*(1-x/vanishing);
  const line=(d:number,to=end)=>"M0 "+y(0,d)+" L"+to+" "+y(to,d);
  // A tapered strip keeps the same perspective as the railway, even on land.
  const strip=(a:number,b:number,to=end,from=0)=>
    `M${from} ${y(from,a)}L${to} ${y(to,a)}L${to} ${y(to,b)}L${from} ${y(from,b)}Z`;
  const spans=phone?[0,49,133,177,220,265,304,335,367]:[0,61,181,258,321,390,440,480,510,538];
  return <g>
    {!front && <g>
      <path d={strip(-36,42,end,landing-12)} fill="#b8b6aa"/>
      <path d={strip(-12,16,end,landing-12)} fill="#8d9393"/>
      {[-8,0,8].map(d=><path key={d} d={strip(d,d+2.5,end,landing-12)} fill="#dce1de"/>)}
    </g>}
    <path d={strip(offset-10,offset+12)} fill="#748595"/>
    <path d={line(offset+1,landing)} stroke="#e8dfc8" strokeDasharray="6 7" strokeWidth=".8"/>
    {[-10,10].map(d=><path key={d} d={strip(offset+d-1,offset+d+1)} fill="#eee5ce"/>)}
    <g transform={"translate("+vanishing+" "+y(vanishing,0)+")"}>
      {[0,1,2,3].map(i=><g key={i} className="bridge-auto"
        style={{animationDirection:front?"normal":"reverse",animationDelay:-(i*5.5+(front?1:3))+"s"}}>
        <g transform={"translate("+(-vanishing)+" "+(slope*vanishing+offset+(i%2?5:-3))+") rotate("+(-Math.atan(slope+offset/vanishing)*180/Math.PI)+")"}>
          <path d="M-13 0v-5l5-1 4-5h9l5 5 4 2v4Z" fill={i%2?"#f2e7d9":"#3a546b"}/>
          <path d="M-6 -6l3-4h7l4 4Z" fill="#506478"/>
          <path d="M-9 0h4M6 0h4" stroke="#303f51" strokeWidth="3"/>
          <circle cx={front?-11:11} cy="-3" r="2" fill="#ffecc1"/>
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
