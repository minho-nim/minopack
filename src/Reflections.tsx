// Horizontal flecks get wider towards the viewer. Each group follows a
// different wave phase while the centre of each reflection stays fixed.
function flecks(x:number, y:number, spread:number, length:number, count:number, phase:number) {
  let d="";
  for (let i=0;i<count;i++) {
    const n=i*3+phase;
    const depth=((n*37)%101)/101;
    const left=x+Math.sin(n*19.7+x)*spread*(.3+depth);
    const width=(2+depth*13)*(.55+.45*Math.sin(n*7.3));
    d+="M"+left.toFixed(1)+" "+(y+length*depth).toFixed(1)+"h"+width.toFixed(1);
  }
  return d;
}

const waves=[0,1,2].map(phase=>({
  sun:flecks(468,7,52,141,35,phase)+flecks(385,8,22,92,14,phase),
  dusk:flecks(537,5,43,129,32,phase),
  lights:[395,427,492,563,601,658].map((x,i)=>
    flecks(x,4,8,27+(i*17)%53,10,phase)).join("")
}));

export function Reflections() {
  return <svg className="reflections" viewBox="0 0 1000 160" preserveAspectRatio="none">
    {waves.map((paths,i)=><g key={i}>
      <path className="solar" d={paths.sun}/>
      <path className="amber" d={paths.dusk}/>
      <path className="windows" d={paths.lights}/>
    </g>)}
  </svg>;
}
