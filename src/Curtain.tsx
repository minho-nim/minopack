import {useLayoutEffect,useRef,useState,type PointerEvent,type CSSProperties} from "react";
import {clampLevel,stepLevel} from "./studioLevels.mjs";
import {clothRows,advanceCloth} from "./cloth.mjs";
import "./curtain.css";

type Props={value:number;change:(v:number)=>void;cycle:()=>void;still:boolean;power:boolean;wind:number};
type Grab={id:number;x:number;y:number;row:number;level:number;range:number;lift:number;tension:number};
const pleats=[0,.19,.29,.48,.72,.84,1];
const tones=["#fff3dc","#f8e8d8","#fff5e5","#ffecd4","#fff8eb","#f7e3ce"];
const clamp=(v:number)=>Math.min(1,Math.max(0,v));
const round=(v:number)=>Math.round(v*10)/10;

export function Curtain({value,change,cycle,still,power,wind}:Props){
  const svg=useRef<SVGSVGElement>(null);
  const handle=useRef<HTMLButtonElement>(null);
  const grab=useRef<Grab|null>(null);
  const moved=useRef(false);
  const [dragging,setDragging]=useState(false);
  const level=useRef(value);
  const wake=useRef(()=>{});
  useLayoutEffect(()=>{level.current=value;wake.current()},[value]);
  useLayoutEffect(()=>{
    const cloth=svg.current!,button=handle.current!,studio=cloth.closest("#studio")!;
    const paths=Array.from(cloth.querySelectorAll("path"));
    const rows=clothRows();
    const reduced=matchMedia("(prefers-reduced-motion:reduce)");
    let width=0,height=0,phone=false,frame=0,last=0,until=0;
    function draw(){
      // Folds fan out towards the free edge. The lifted corner has a rolled hem.
      const lines=(u:number,depth:number)=>rows.map(({x,y},i)=>{
        const t=i/(rows.length-1);
        const fold=u+.035*Math.sin(11*u+4*t)*Math.sin(Math.PI*u)*t;
        const px=width-x*(1-fold)+depth*x*.02*t;
        const py=t*height*(.92+.065*u)+y*(1-u)+height*t**6*(.009*Math.sin(u*18)+depth*.007);
        return round(px)+","+round(py);
      });
      const band=(a:number,b:number,d=0)=>{
        const left=lines(a,d),right=lines(b,d);
        return "M"+left.join("L")+"Q"+round(width-rows[16].x*(1-(a+b)/2))+","+round(height*(.945+.061*(a+b)/2)+rows[16].y*(1-(a+b)/2))+" "+right.reverse().join("L")+"Z";
      };

      pleats.slice(1).forEach((b,i)=>{
        const a=pleats[i];
        paths[i*3].setAttribute("d",band(a,b));
        paths[1+i*3].setAttribute("d",band(a,a+(b-a)*(.24+.12*Math.cos(i*2)),.3));
        paths[2+i*3].setAttribute("d",band(a+(b-a)*(.74+.11*Math.sin(i*3)),b,.15));
      });
      const widest=Math.max(...rows.map(r=>r.x),44);
      button.style.width=widest+"px";
      button.style.setProperty("--edge",rows.map((r,i)=>round(Math.max(0,widest-Math.max(44,r.x+7)))+"px "+i*100/16+"%").join(","));
    }
    function tick(now:number){
      frame=0;
      if(!width||document.hidden||!studio.hasAttribute("data-visible"))return;
      const held=grab.current,quiet=still||reduced.matches;
      const amount=level.current/100;
      const targets=rows.map((_,i)=>{
        const t=i/16;
        const gather=phone ? .09+.15*t**1.45 : .045+.085*t**1.45;
        const span=(phone ? .60 : .435)-gather;
        const lift=held?held.lift*Math.exp(-((i-held.row)**2)/23)*Math.min(1,t*4):0;
        const tension=held?held.tension*Math.exp(-((i-held.row)**2)/15):0;
        return {x:Math.max(22,width*(gather+span*amount)+Math.abs(lift)*.25+tension),y:lift};
      });
      if(!last||quiet){
        until=0;
        rows.forEach((r,i)=>Object.assign(r,targets[i],{vx:0,vy:0}));
      }else{
        let dt=Math.min(.05,(now-last)/1000);
        while(dt>0){const step=Math.min(dt,1/120);advanceCloth(rows,targets,held?.row??null,step);dt-=step}
      }
      last=now;
      draw();
      if(!quiet&&now<until)frame=requestAnimationFrame(tick);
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
    if(e.type!=="pointerup")change(g.level);
    setDragging(false);wake.current();
  }
  return <>
    <svg ref={svg} className="linen" aria-hidden="true" style={{"--airtime":(13-5*wind)+"s"} as CSSProperties}>
      <defs>
        <linearGradient id="linen-light" x1="0" y1="0" x2="1" y2=".02">
          <stop stopColor="#fffbf2" stopOpacity=".89"/>
          <stop offset=".43" stopColor="#fff5e7" stopOpacity=".75"/>
          <stop offset="1" stopColor="#dfd6d6" stopOpacity=".52"/>
        </linearGradient>
      </defs>
      <g className="fabric">
        {tones.map(color=><g key={color}>
        <path fill="url(#linen-light)" stroke={color} strokeOpacity=".66" strokeWidth=".8"/>
        <path fill={color} fillOpacity=".54"/>
        <path fill="#897e93" fillOpacity=".12"/>
      </g>)}
      </g>
    </svg>
    <button ref={handle} className="object curtain" role="slider" aria-label="커튼 닫힘"
      aria-valuenow={value} aria-valuetext={value+"%"} aria-valuemin={0} aria-valuemax={100}
      data-dragging={dragging}
      onPointerDown={e=>{
        if(!e.isPrimary||e.button!==0)return;
        const rect=svg.current!.getBoundingClientRect();
        const y=clamp((e.clientY-rect.top)/rect.height);
        const phone=matchMedia("(max-aspect-ratio:1/1)").matches;
        grab.current={id:e.pointerId,x:e.clientX,y:e.clientY,level:value,row:y*16,lift:0,tension:0,
          range:svg.current!.clientWidth*(phone ? .51-.15*y**1.45 : .39-.085*y**1.45)};
        moved.current=false;e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={e=>{
        const g=grab.current;
        if(!g||g.id!==e.pointerId)return;
        const dx=g.x-e.clientX,dy=e.clientY-g.y;
        if(!moved.current&&Math.hypot(dx,dy)<4)return;
        moved.current=true;setDragging(true);
        g.lift=45*Math.tanh(dy/55);
        const next=clampLevel(g.level+100*dx/g.range);
        const excess=dx-(next-g.level)*g.range/100;
        g.tension=32*Math.tanh(excess/60);
        change(next);wake.current();
      }}
      onPointerUp={finish} onPointerCancel={finish} onLostPointerCapture={finish}
      onClick={e=>{if(!e.detail||!moved.current)cycle();moved.current=false}}
      onKeyDown={e=>{
        if(!["ArrowUp","ArrowDown","ArrowRight","ArrowLeft","Home","End"].includes(e.key))return;
        e.preventDefault();change(stepLevel(value,e.key));
      }}>
      <span>커튼 {value}%<i style={{"--level":value+"%"} as CSSProperties}/></span>
    </button>
  </>;
}
