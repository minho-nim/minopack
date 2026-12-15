import {useLayoutEffect,useRef,useState,type PointerEvent,type CSSProperties} from "react";
import {clampLevel,stepLevel} from "./studioLevels.mjs";
import {clothRows,advanceCloth,gatherFold,releaseCloth,curtainWidth,liftRow} from "./cloth.mjs";
import "./curtain.css";

type Props={value:number;change:(v:number)=>void;cycle:()=>void;still:boolean;power:boolean;wind:number};
type Grab={id:number;x:number;y:number;row:number;level:number;range:number;lift:number;tension:number;right:number;lastX:number;lastY:number;vertical:number;lastTime:number;speed:number;next:number};
// Uneven seams and light/shadow planes follow the folds of the painted curtain.
const pleats=[0,.095,.24,.34,.43,.58,.65,.84,.91,1];
const tones=["#fff5e1","#ffe7c8","#d9ccca","#fff2d8","#fff6e6","#cec4c6","#ffebd0","#ecdad1","#fff0d6"];
const opacity=[.96,.86,.76,.91,.82,.8,.88,.75,.89];
const clamp=(v:number)=>Math.min(1,Math.max(0,v));
const round=(v:number)=>Math.round(v*10)/10;

export function Curtain({value,change,cycle,still,power,wind}:Props){
  const svg=useRef<SVGSVGElement>(null);
  const handle=useRef<HTMLButtonElement>(null);
  const grab=useRef<Grab|null>(null);
  const moved=useRef(false);
  const release=useRef<{row:number;speed:number;vertical:number;age:number}|null>(null);
  // Preview locally during a gesture. Persist one value only after release.
  const [preview,setPreview]=useState<number|null>(null);
  const dragging=preview!==null;
  const shown=preview??value;
  const level=useRef(value);
  const wake=useRef(()=>{});
  useLayoutEffect(()=>{level.current=shown;wake.current()},[shown]);
  useLayoutEffect(()=>{
    const cloth=svg.current!,button=handle.current!,studio=cloth.closest("#studio")!;
    const paths=Array.from(cloth.querySelectorAll("path"));
    const rows=clothRows();
    const reduced=matchMedia("(prefers-reduced-motion:reduce)");
    let width=0,height=0,phone=false,frame=0,last=0,until=0;
    let center=.5;
    function draw(){
      const opening=1-level.current/100;
      const curl=opening*.72+.28;
      const point=(x:number,y:number)=>round(x)+","+round(y);
      const seam=(u:number)=>rows.map(({x,y,pinch},i)=>{
        const t=i/16;
        const slant=Math.sin(u*Math.PI)*t*(1-t)*(.45*opening+.16*Math.sin(9*u+3*t));
        const fold=gatherFold(u+slant,center,pinch);
        const px=width-x*(1-fold);
        const roll=u<.35?Math.sin(u/.35*Math.PI)*.035:0;
        const hem=.986-curl*(.085*(1-u)+roll)+.005*Math.sin(u*15);
        const gripWeight=1-Math.min(1,Math.abs(u-center)*1.45);
        const py=t*height*hem+y*(.62*(1-u)+.38*gripWeight);
        return {x:px,y:py};
      });
      const seams=pleats.map(seam);
      const tail=seams.map(line=>line[16]);
      // A turned-back corner catches cooler light below the leading fold.
      const corner=tail[0],turn=tail[3],drop=height*.048*curl;
      const lip=point(corner.x+(turn.x-corner.x)*.74,corner.y+drop*.82);
      paths[0].setAttribute("d",`M${point(corner.x,corner.y)} Q${point(corner.x,corner.y+drop*.4)} ${lip} L${point(turn.x,turn.y)} Q${point((turn.x+corner.x)/2,corner.y-drop*1.7)} ${point(corner.x,corner.y)} Z`);
      const trace=(line:typeof corner[])=>line.map(p=>point(p.x,p.y)).join("L");
      let left=trace(seams[0]);
      for(let i=0;i<tones.length;i++){
        const a=tail[i],b=tail[i+1];
        const hem=point((a.x+b.x)/2,(a.y+b.y)/2+height*(i<3?-.004:.005)*curl);
        const right=seams[i+1];
        paths[i+1].setAttribute("d","M"+left+"Q"+hem+" "+trace(right.slice().reverse())+"Z");
        left=trace(right);
      }
      // Tapered paint strokes run along the folds, not across the room.
      const brush=(j:number,k:number,from:number,to:number)=>{
        const a=seams[j].slice(from,to+1),b=seams[k];
        const inner=a.map((p,n)=>{
          const q=b[n+from],mix=.6*Math.sin(Math.PI*n/(to-from));
          return {x:p.x+(q.x-p.x)*mix,y:p.y+(q.y-p.y)*mix};
        });
        return "M"+trace(a)+"L"+trace(inner.reverse())+"Z";
      };
      paths[10].setAttribute("d",brush(2,1,1,15));
      paths[11].setAttribute("d",brush(4,5,4,16));
      paths[12].setAttribute("d",brush(7,6,0,13));
      const widest=Math.max(...rows.map(r=>r.x+6),44);
      button.style.width=widest+"px";
      const edge=seams[0].map(p=>round(Math.max(0,widest-Math.max(44,width-p.x+6)))+"px "+round(p.y)+"px");
      button.style.setProperty("--edge",edge.join(","));
    }
    function tick(now:number){
      frame=0;
      if(!width||document.hidden||!studio.hasAttribute("data-visible"))return;
      const held=grab.current,quiet=still||reduced.matches;
      const amount=level.current/100;
      const moving=held&&moved.current;
      if(moving){
        // The fabric widens under the hand. Locate the grip on the current
        // panel instead of keeping the initial fraction of the folded width.
        const edge=rows[Math.round(held.row)].x;
        center=clamp(1-(held.right-held.lastX)/Math.max(22,edge));
      }
      const speed=moving&&!quiet?held.speed*Math.exp(-Math.max(0,now-held.lastTime)/85):0;
      if(release.current){
        const {row,speed,age,vertical}=release.current;
        if(!quiet)releaseCloth(rows,row,speed,age,vertical);
        release.current=null;
      }
      const targets=rows.map((_,i)=>{
        const t=i/16;
        const lift=held?liftRow(t,held.row/16,held.lift,height):0;
        const tension=held?held.tension*Math.exp(-((i-held.row)**2)/20)*Math.min(1,t*5):0;
        const pinch=moving?Math.exp(-((i-held.row)**2)/10)*Math.min(1,t*6):0;
        const flutter=28*Math.tanh(Math.abs(speed)/900)*t**3*(1-pinch);
        return {x:Math.max(22,width*curtainWidth(t,phone,amount)+Math.abs(lift)*.14+tension),
          y:lift-flutter,pinch};
      });
      if(!last||quiet||now>=until){
        until=0;
        rows.forEach((r,i)=>Object.assign(r,targets[i],{vx:0,vy:0}));
      }else{
        let dt=Math.min(.05,(now-last)/1000);
        while(dt>0){const step=Math.min(dt,1/120);advanceCloth(rows,targets,held?.row??null,step);dt-=step}
      }
      last=now;
      draw();
      const settling=rows.some((r,i)=>Math.abs(r.vx)+Math.abs(r.vy)>1||
        Math.abs(r.pinch-targets[i].pinch)>.002);
      if(!quiet&&now<until&&settling)frame=requestAnimationFrame(tick);
    }
    function start(){
      until=performance.now()+(power?650:1050);
      if(!frame)frame=requestAnimationFrame(tick);
    }
    function resize(){
      width=cloth.clientWidth;height=cloth.clientHeight;
      phone=matchMedia("(max-aspect-ratio:1/1)").matches;
      last=0;start();
    }
    wake.current=start;
    const size=new ResizeObserver(resize);
    size.observe(cloth);
    const visible=new MutationObserver(resize);
    visible.observe(studio,{attributes:true,attributeFilter:["data-visible"]});
    document.addEventListener("visibilitychange",resize);
    reduced.addEventListener("change",resize);
    resize();
    return ()=>{cancelAnimationFrame(frame);size.disconnect();visible.disconnect();
      document.removeEventListener("visibilitychange",resize);reduced.removeEventListener("change",resize)};
  },[still,power]);
  function finish(e:PointerEvent){
    const g=grab.current;
    if(!g||g.id!==e.pointerId)return;
    grab.current=null;
    if(e.type==="pointerup"&&moved.current){
      release.current={row:g.row,speed:g.speed,vertical:g.vertical,age:e.timeStamp-g.lastTime};
      change(g.next);
    }
    setPreview(null);wake.current();
  }
  return <>
    <svg ref={svg} className="linen" aria-hidden="true" style={{"--airtime":(13-5*wind)+"s"} as CSSProperties}>
      <defs>
        {tones.map((color,i)=><linearGradient key={color} id={"fold-"+i} x1="0" y1="0" x2=".95" y2=".12">
          <stop stopColor={color}/>
          <stop offset=".58" stopColor={color} stopOpacity=".94"/>
          <stop offset="1" stopColor={tones[i+1]??color} stopOpacity=".88"/>
        </linearGradient>)}
      </defs>
      <g className="fabric" strokeLinejoin="round">
        <path fill="#b4a4a2" fillOpacity=".67" stroke="#fff0d8" strokeWidth="1"/>
        {tones.map((color,i)=><path key={color} fill={"url(#fold-"+i+")"} fillOpacity={opacity[i]} stroke={color} strokeOpacity=".8" strokeWidth=".85"/>)}
        <path fill="#fffaf1" opacity=".38"/>
        <path fill="#ffdfb6" opacity=".25"/>
        <path fill="#fffaf0" opacity=".48"/>
      </g>
    </svg>
    <button ref={handle} className="object curtain" role="slider" aria-label="커튼 닫힘"
      aria-valuenow={shown} aria-valuetext={shown+"%"} aria-valuemin={0} aria-valuemax={100}
      data-dragging={dragging}
      onPointerDown={e=>{
        if(!e.isPrimary||e.button!==0)return;
        const rect=svg.current!.getBoundingClientRect();
        const y=clamp((e.clientY-rect.top)/rect.height);
        const phone=matchMedia("(max-aspect-ratio:1/1)").matches;
        const span=curtainWidth(y,phone,1)-curtainWidth(y,phone,0);
        grab.current={id:e.pointerId,x:e.clientX,y:e.clientY,level:value,row:y*16,lift:0,tension:0,
          right:rect.right,lastX:e.clientX,lastY:e.clientY,vertical:0,lastTime:e.timeStamp,
          speed:0,next:value,range:rect.width*span};
        moved.current=false;e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={e=>{
        const g=grab.current;
        if(!g||g.id!==e.pointerId)return;
        const dx=g.x-e.clientX,dy=e.clientY-g.y;
        if(!moved.current&&Math.hypot(dx,dy)<4)return;
        moved.current=true;
        const dt=Math.max(4,e.timeStamp-g.lastTime);
        const velocity=(g.lastX-e.clientX)*1000/dt;
        g.speed+=(velocity-g.speed)*(1-Math.exp(-dt/42));
        g.vertical+=((e.clientY-g.lastY)*1000/dt-g.vertical)*(1-Math.exp(-dt/42));
        g.lastY=e.clientY;
        g.lastTime=e.timeStamp;
        g.lastX=e.clientX;
        g.lift=dy;
        const next=clampLevel(g.level+100*dx/g.range);
        const excess=dx-(next-g.level)*g.range/100;
        g.tension=68*Math.tanh(excess/72);
        g.next=next;setPreview(next);wake.current();
      }}
      onPointerUp={finish} onPointerCancel={finish} onLostPointerCapture={finish}
      onClick={e=>{if(!e.detail||!moved.current)cycle();moved.current=false}}
      onKeyDown={e=>{
        if(!["ArrowUp","ArrowDown","ArrowRight","ArrowLeft","Home","End"].includes(e.key))return;
        e.preventDefault();change(stepLevel(value,e.key));
      }}>
      <span>커튼 {shown}%<i style={{"--level":shown+"%"} as CSSProperties}/></span>
    </button>
  </>;
}
