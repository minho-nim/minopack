import {useLayoutEffect,useRef,useState,type PointerEvent,type CSSProperties} from "react";
import {deskLight,clampLevel,stepLevel} from "./studioLevels.mjs";
import {createLinen,pickThread,stepLinen,curtainWidth,railSlack,followRail} from "./cloth.mjs";
import "./curtain.css";
import {linenLight} from "./linenLight";

type Props={value:number;change:(v:number)=>void;cycle:()=>void;still:boolean;power:boolean;wind:number;crosswind:number;wet:number};
type Grip=ReturnType<typeof pickThread>;
type Grab={id:number;x:number;y:number;level:number;range:number;next:number;
  origin:Grip;grip:Grip;slack:number;direction:number;since:number;peak:number};
const round=(v:number)=>Math.round(v*10)/10;

export function Curtain({value,change,cycle,still,power,wind,crosswind,wet}:Props){
  const draft=useRef(0);
  useLayoutEffect(()=>{draft.current=crosswind/3*(1-.42*wet)},[crosswind,wet]);
  const svg=useRef<SVGSVGElement>(null);
  const shade=useRef<HTMLCanvasElement>(null);
  const handle=useRef<HTMLButtonElement>(null);
  const grab=useRef<Grab|null>(null);
  const second=useRef<Grab|null>(null);
  const moved=useRef(false);
  const mesh=useRef<ReturnType<typeof createLinen>|null>(null);
  // Preview locally during a gesture. Persist one value only after release.
  const [preview,setPreview]=useState<{level:number;raise:number}|null>(null);
  const dragging=preview!==null;
  const shown=preview?.level??value;
  const level=useRef(value);
  const keyLift=useRef(false);
  const visibleRaise=preview?.raise??0;
  const wake=useRef(()=>{});
  useLayoutEffect(()=>{
    level.current=value;
    wake.current();
  },[value]);
  useLayoutEffect(()=>{
    const cloth=svg.current!,button=handle.current!,studio=cloth.closest("#studio")!;
    const surface=cloth.closest<HTMLElement>(".desk-art")!;
    const shape=cloth.querySelector<SVGPathElement>(".veil")!;
    const reverse=cloth.querySelector<SVGPathElement>(".reverse")!;
    const lining=cloth.querySelector<SVGPathElement>(".lining")!;
    const bottom=cloth.querySelector<SVGPathElement>(".hem")!;
    const edgeLight=cloth.querySelector<SVGPathElement>(".selvedge")!;
    const light=linenLight(shade.current!);
    const reduced=matchMedia("(prefers-reduced-motion:reduce)");
    let width=0,height=0,frame=0,last=0,until=0,elapsed=0;
    let keyboard:Grip|null=null;
    function draw(){
      const {seams:threads,amount}=mesh.current!;
      const seams=threads.map(line=>line.map((p,i)=>{
        const a=line[i-1]??p,b=line[i+1]??p;
        const weight=i===0||i===16?0:.23;
        const z=p.z+weight*(a.z+b.z-2*p.z);
        const tilt=(p.restZ*.65+z*.35)*i/16;
        // The projected fold can overlap its neighbour, while the physical
        // fingers remain pinned to their material coordinate.
        const overlap=(z-p.restZ)*p.gather*.34;
        return {x:p.x+weight*(a.x+b.x-2*p.x)-tilt*.32-overlap,
          y:p.y+weight*(a.y+b.y-2*p.y)+tilt*.52,z,gather:p.gather};
      }));
      const daylight=deskLight(threads,width,height);
      surface.style.setProperty("--coverage",daylight.closed.toFixed(3));
      surface.style.setProperty("--fold",daylight.fold.toFixed(3));
      const openness=1-amount;
      const point=(x:number,y:number)=>round(x)+","+round(y);
      type Point={x:number;y:number};
      const xy=(p:Point)=>point(p.x,p.y);
      const mix=(a:Point,b:Point,f:number)=>({x:a.x+(b.x-a.x)*f,y:a.y+(b.y-a.y)*f});
      function trace(line:Point[]){
        // Quadratic segments share tangents at the midpoints of each spring.
        let d=xy(line[0]);
        for(let i=1;i<line.length-2;i++){
          d+="Q"+xy(line[i])+" "+xy(mix(line[i],line[i+1],.5));
        }
        return d+"Q"+xy(line[line.length-2])+" "+xy(line[line.length-1]);
      }
      const lifts=threads.map(line=>Math.max(0,(line[16].restY-line[16].y)/height));
      const tail=seams.map(line=>line[16]);
      const peak=Math.max(...lifts);
      light(seams,width,height,mesh.current!.creases);
      const [a,b,c]=tail;
      const depth=Math.min(height*.023,(width-tail[0].x)*.12)*(.27+.73*openness);
      const bend=(p:Point,h:number)=>point(p.x,p.y+depth*h);
      // Round the turn between the free edge and the lifted hem.
      const turn=Math.min(1,peak*9);
      const corner=mix(a,seams[0][15],turn*.58);
      const lead="M"+trace([...seams[0].slice(0,-1),corner]);
      const lip="C"+bend(mix(a,b,.48),-.38)+" "+bend(b,-.92)+" "+bend(c,-.56);
      // Fade the rolled corner into the raised hem continuously.
      const curl=1-turn;
      const right=mix(tail[9],seams[9][15],turn*.46);
      const hem=tail.map((p,j)=>({
        x:p.x,y:p.y-depth*curl*(j===1 ? .92 : j===2 ? .56 : 0)
      }));
      const rim=trace([corner,...hem,right]).slice(xy(corner).length);
      reverse.setAttribute("d","M"+xy(a)+lip+"Q"+bend(c,.26)+" "+bend(b,.28)+"Z");
      shape.setAttribute("d",lead+rim+"L"+trace([...seams[9].slice(0,-1),right].reverse())+"Z");
      edgeLight.setAttribute("d",lead);
      reverse.style.opacity=String(curl);
      bottom.setAttribute("d","M"+xy(corner)+rim);
      const inner=hem.map(p=>({x:p.x,y:p.y-height*.007}));
      lining.setAttribute("d","M"+trace(inner));
      shade.current!.style.clipPath='path("'+shape.getAttribute("d")+'")';
      const widest=Math.max(...seams[0].map(p=>width-p.x+6),44);
      button.style.width=widest+"px";
      const edge=seams[0].map(p=>round(Math.max(0,widest-Math.max(44,width-p.x+6)))+"px "+round(p.y)+"px");
      for(const p of tail.slice(1)){
        edge.push(round(widest-width+p.x)+"px "+round(p.y+6)+"px");
      }
      button.style.setProperty("--edge",edge.join(","));
      button.style.setProperty("--hint-y",Math.max(28,tail[8].y*.49)+"px");
    }
    function stop(){
      studio.removeAttribute("data-cloth-moving");
      last=0;
    }
    function tick(now:number){
      frame=0;
      if(!width||document.hidden||!studio.hasAttribute("data-visible"))return stop();
      const quiet=still||reduced.matches;
      const g=grab.current;
      let waiting=false;
      if(g&&moved.current&&!second.current){
        const dx=g.origin.x-g.grip.x;
        const travel=followRail(g,dx,now);
        waiting=g.direction!==0&&now-g.since<210;
        const next=clampLevel(g.level+100*travel/g.range);
        if(next!==g.next){
          g.next=next;
          setPreview(prev=>prev&&{...prev,level:next});
        }
      }
      const amount=(g?.next??level.current)/100;
      const fabric=mesh.current!;
      if(!keyLift.current)keyboard=null;
      else if(!keyboard){
        const point=fabric.seams[4][14];
        keyboard={point,x:point.x,y:point.restY-height*.32};
      }
      const grip=moved.current&&grab.current?grab.current.grip:keyboard;
      let motion=0;
      if(quiet&&!grip){
        mesh.current=createLinen(width,height,fabric.phone,amount,fabric.obstacles);
      }else{
        elapsed+=last?Math.min(8,(now-last)*.12):2;
        const steps=quiet?24:Math.floor(elapsed);
        elapsed=quiet?0:elapsed-steps;
        // Interpolate between input samples so the last substep still
        // carries the hand's velocity when the user lets go.
        const aim=grip?{...grip}:null;
        const extra=second.current?.grip;
        const pair=extra?{...extra}:null;
        for(let i=0;i<steps;i++){
          if(aim&&grip){
            aim.x=aim.point.x+(grip.x-aim.point.x)/(steps-i);
            aim.y=aim.point.y+(grip.y-aim.point.y)/(steps-i);
          }
          if(extra&&pair){
            pair.x=pair.point.x+(extra.x-pair.point.x)/(steps-i);
            pair.y=pair.point.y+(extra.y-pair.point.y)/(steps-i);
          }
          motion=stepLinen(fabric,amount,aim,1/120,aim?pair:null,quiet||power?0:draft.current);
        }
        if(!steps)motion=1;
      }
      last=now;
      draw();
      if(waiting||(!quiet&&now<until&&(motion>.65||fabric.spread[16]!==amount)))frame=requestAnimationFrame(tick);
      else stop();
    }
    function start(interacting=true){
      if(interacting && studio.hasAttribute("data-active"))studio.toggleAttribute("data-cloth-moving",true);
      until=performance.now()+(power?1400:2100);
      if(!frame)frame=requestAnimationFrame(tick);
    }
    function resize(){
      if(document.hidden||!studio.hasAttribute("data-visible")){
        cancelAnimationFrame(frame);
        frame=0;
        return stop();
      }
      width=cloth.clientWidth;height=cloth.clientHeight;
      const phone=matchMedia("(max-aspect-ratio:1/1)").matches;
      // Measure once per layout change, not on every physics step.
      const art=studio.querySelector<HTMLElement>(".desk-art")!.getBoundingClientRect();
      const bounds=cloth.getBoundingClientRect();
      const gap=Math.min(width*.034,height*.042)*1.7;
      const obstacles=[".desk-screen",".speaker",".second"].map((selector,index)=>{
        const r=studio.querySelector<HTMLElement>(selector)!.getBoundingClientRect();
        const padding=index?-.1*r.width:.01*r.width;
        return {left:r.left-bounds.left-padding,right:r.right-bounds.left+padding,
          top:r.top-bounds.top-(index?0:.01*r.height),back:gap,slide:height*.11};
      });
      obstacles.push({left:0,right:width,top:art.top-bounds.top+art.height*(phone ? .739 : .75),
        back:gap*1.25,slide:height*.07});
      mesh.current=createLinen(width,height,phone,level.current/100,obstacles);
      keyboard=null;
      if(grab.current){grab.current=null;second.current=null;setPreview(null)}
      last=0;elapsed=0;start(false);
    }
    wake.current=start;
    const size=new ResizeObserver(resize);
    size.observe(cloth);
    const visible=new MutationObserver(resize);
    visible.observe(studio,{attributes:true,attributeFilter:["data-visible"]});
    document.addEventListener("visibilitychange",resize);
    reduced.addEventListener("change",resize);
    resize();
    return ()=>{stop();cancelAnimationFrame(frame);size.disconnect();visible.disconnect();
      document.removeEventListener("visibilitychange",resize);reduced.removeEventListener("change",resize)};
  },[still,power]);
  function dropKey(){
    if(!keyLift.current)return;
    keyLift.current=false;
    setPreview(null);wake.current();
  }
  function finish(e:PointerEvent){
    const g=grab.current;
    const other=second.current;
    if(!g||(g.id!==e.pointerId&&other?.id!==e.pointerId))return;
    if(other&&e.type==="pointerup"){
      // Rebase the remaining touch so releasing either finger never
      // transfers the twist into a jump along the rail.
      const keep=g.id===e.pointerId?other:g;
      keep.x+=keep.grip.x-keep.origin.x;
      keep.y+=keep.grip.y-keep.origin.y;
      keep.origin={...keep.grip};
      keep.level=keep.next=g.next;
      keep.peak=keep.direction=0;
      grab.current=keep;second.current=null;
      wake.current();return;
    }
    second.current=null;grab.current=null;
    if(e.type==="pointerup"&&moved.current){
      if(g.next!==value)change(g.next);
    }
    setPreview(null);wake.current();
  }
  return <>
    <div className="linen" aria-hidden="true" style={{"--sway":-(.12+.74*wind)*(1-.48*wet)*(1-.44*value/100)+"deg",
      "--airtime":(15-7*wind+wet*3)+"s","--rain-cover":wet} as CSSProperties}>
      <div className="fabric">
      <svg ref={svg} width="100%" height="100%">
      <defs>
        <linearGradient id="linen-day" x1="0" x2=".22" y1="0" y2="1">
          <stop stopColor="#fffaf0" stopOpacity=".49"/>
          <stop offset=".45" stopColor="#fff3de" stopOpacity=".32"/>
          <stop offset=".79" stopColor="#fff1df" stopOpacity=".35"/>
          <stop offset="1" stopColor="#ffe7cc" stopOpacity=".46"/>
        </linearGradient>
        <linearGradient id="linen-shade" x1="0" x2=".83" y1=".18" y2=".62">
          <stop stopColor="#ffe9d6" stopOpacity=".8"/>
          <stop offset=".68" stopColor="#decaba" stopOpacity=".79"/>
          <stop offset="1" stopColor="#b5a2a0" stopOpacity=".84"/>
        </linearGradient>
        <clipPath id="linen-outline"><use href="#linen-body"/></clipPath>
      </defs>
      <g strokeLinejoin="round">
        <path className="reverse" fill="url(#linen-shade)" stroke="none"/>
        <path className="veil" id="linen-body" fill="url(#linen-day)"/>
        <path className="lining" fill="none" stroke="#fff4e2" strokeWidth="1.4" opacity=".22" clipPath="url(#linen-outline)"/>
        <path className="hem" clipPath="url(#linen-outline)" fill="none" stroke="#ffebd2" opacity=".65" strokeWidth="1.1"/>
        <path className="selvedge" fill="none" stroke="#fff9e9" strokeWidth=".9" opacity=".72"/>
      </g>
      </svg>
      <canvas ref={shade}/>
      </div>
    </div>
    <button ref={handle} className="object curtain" role="slider" aria-label="커튼 닫힘"
      aria-valuenow={shown} aria-valuetext={"닫힘 "+shown+"%, 접힘 "+visibleRaise+"%"} aria-description="가운데를 짧게 흔들거나 위로 당겨 접을 수 있습니다. 두 손가락으로 서로 다른 곳을 잡아 비틀 수 있습니다. 끝자락을 당기거나 길게 끌면 여닫힙니다. 위쪽 화살표를 누르는 동안 접히고 놓으면 풀립니다." aria-valuemin={0} aria-valuemax={100}
      data-dragging={dragging}
      onPointerDown={e=>{
        if(e.button!==0||second.current||(!e.isPrimary&&!grab.current))return;
        const rect=svg.current!.getBoundingClientRect();
        const y=Math.min(1,Math.max(0,(e.clientY-rect.top)/rect.height));
        const phone=matchMedia("(max-aspect-ratio:1/1)").matches;
        const span=curtainWidth(y,phone,1)-curtainWidth(y,phone,0);
        keyLift.current=false;
        if(!mesh.current)return;
        const first=grab.current;
        const origin=pickThread(mesh.current,e.clientX-rect.left,e.clientY-rect.top,first?.grip.point);
        const touch={id:e.pointerId,x:e.clientX,y:e.clientY,level:value,
          origin,grip:{...origin},direction:0,since:0,peak:0,slack:railSlack(mesh.current,origin.point,e.clientX-rect.left),next:value,range:rect.width*span};
        if(first){
          second.current=touch;moved.current=true;
          setPreview({level:first.next,raise:0});wake.current();
        }else{
          grab.current=touch;moved.current=false;
        }
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={e=>{
        const g=second.current?.id===e.pointerId?second.current:grab.current;
        if(!g||g.id!==e.pointerId)return;
        const dx=g.x-e.clientX,dy=e.clientY-g.y;
        if(!moved.current&&Math.hypot(dx,dy)<4)return;
        moved.current=true;
        g.grip.x=g.origin.x-dx;
        g.grip.y=g.origin.y+dy;
        const raise=clampLevel(-dy*100/Math.max(1,g.origin.y));
        const next=second.current?grab.current!.next:clampLevel(g.level+100*followRail(g,dx,performance.now())/g.range);
        g.next=next;setPreview({level:next,raise});wake.current();
      }}
      onPointerUp={finish} onPointerCancel={finish} onLostPointerCapture={finish}
      onClick={e=>{if(!grab.current&&(!e.detail||!moved.current))cycle()}}
      onKeyDown={e=>{
        if(!["ArrowUp","ArrowDown","ArrowRight","ArrowLeft","Home","End"].includes(e.key))return;
        e.preventDefault();
        if(grab.current)return;
        keyLift.current=e.key==="ArrowUp";
        setPreview(keyLift.current?{level:value,raise:52}:null);
        if(e.key!=="ArrowUp"&&e.key!=="ArrowDown")change(stepLevel(value,e.key));
        wake.current();
      }}
      onKeyUp={e=>{if(e.key==="ArrowUp")dropKey()}}
      onBlur={dropKey}>
      <span>{visibleRaise?"접힘 "+visibleRaise+"%":"커튼 "+shown+"%"}<i style={{"--level":(visibleRaise||shown)+"%"} as CSSProperties}/></span>
    </button>
  </>;
}
