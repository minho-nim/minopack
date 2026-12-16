// Horizontal flecks get wider towards the viewer. Each group follows a
// different wave phase while the centre of each reflection stays fixed.
export function flecks(x:number, y:number, spread:number, length:number, count:number, phase:number) {
  let d="";
  for (let i=0;i<count;i++) {
    const n=i*3+phase;
    const depth=((n*37)%101)/101;
    const drift=Math.sin(depth*11+x*.07)*.28;
    const left=x+(Math.sin(n*19.7+x)*.76+drift)*spread*(.28+depth);
    const width=(1.6+depth*Math.min(16,spread*1.8))*(.62+.35*Math.sin(n*7.3));
    d+="M"+left.toFixed(1)+" "+(y+length*depth).toFixed(1)+"h"+width.toFixed(1);
  }
  return d;
}

const waves=[0,1,2].map(phase=>({
  sun:flecks(468,7,48,141,31,phase)+flecks(468,4,10,118,18,phase),
  dusk:flecks(500,5,46,142,29,phase)+flecks(500,4,13,132,16,phase)
}));

export function Reflections() {
  return <svg className="reflections" viewBox="0 0 1000 160" preserveAspectRatio="none">
    {waves.map((paths,i)=><g key={i}>
      <path className="solar" d={paths.sun}/>
      <path style={{transform:"translateX(calc(var(--glint-x,50%) - 50%))"}} className="amber" d={paths.dusk}/>
    </g>)}
  </svg>;
}
