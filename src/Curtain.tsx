import {useLayoutEffect,useRef,useState,type PointerEvent,type CSSProperties} from "react";
import {clampLevel,stepLevel} from "./studioLevels.mjs";
import {clothRows,advanceCloth,gatherFold,releaseCloth,curtainWidth,liftRow,hemProfile,advanceHem} from "./cloth.mjs";
import "./curtain.css";

type Props={value:number;change:(v:number)=>void;cycle:()=>void;still:boolean;power:boolean;wind:number};
type Grab={raise:number;travel:number;id:number;x:number;y:number;row:number;level:number;range:number;lift:number;tension:number;right:number;lastX:number;lastY:number;vertical:number;lastTime:number;speed:number;next:number};
// Each ridge is defined at the rail and at the hem. Offsetting the two
// produces long, tapered planes of light as the curtain gathers on the right.
const ridges=[0,.08,.2,.3,.4,.55,.68,.79,.91,1];
const gathered=[0,.14,.28,.37,.48,.6,.69,.79,.87,1];
// A common tint at shared seams keeps the shading continuous when unfolded.
const tint=["#fffaf1","#fff3d9","#cfc0bf","#fff7e9","#fff3dc",
  "#c6b8bc","#fff4df","#ffebce","#c2b8bb","#fff4e2"];
const density=[.56,.32,.52,.45,.36,.46,.49,.32,.48,.38];
const clamp=(v:number)=>Math.min(1,Math.max(0,v));
const round=(v:number)=>Math.round(v*10)/10;

export function Curtain({value,change,cycle,still,power,wind}:Props){
  const svg=useRef<SVGSVGElement>(null);
  const handle=useRef<HTMLButtonElement>(null);
  const grab=useRef<Grab|null>(null);
  const moved=useRef(false);
  const release=useRef<{row:number;speed:number;vertical:number;age:number}|null>(null);
  // Preview locally during a gesture. Persist one value only after release.
  const [preview,setPreview]=useState<{level:number;raise:number}|null>(null);
  const dragging=preview!==null;
  const shown=preview?.level??value;
  const level=useRef(value);
  const keyLift=useRef(false);
  const visibleRaise=preview?.raise??0;
  const wake=useRef(()=>{});
  useLayoutEffect(()=>{
    level.current=shown;
    wake.current();
  },[shown]);
  useLayoutEffect(()=>{
    const cloth=svg.current!,button=handle.current!,studio=cloth.closest("#studio")!;
    const shape=cloth.querySelector<SVGPathElement>(".veil")!;
    const reverse=cloth.querySelector<SVGPathElement>(".reverse")!;
    const bottom=cloth.querySelector<SVGPathElement>(".hem")!;
    const edgeLight=cloth.querySelector<SVGPathElement>(".selvedge")!;
    const paint=cloth.querySelectorAll<SVGPathElement>(".wash");
    const creases=cloth.querySelectorAll<SVGPathElement>(".crease");
    const rows=clothRows();
    const hemNodes=ridges.map(()=>({offset:0,target:0,velocity:0}));
    const reduced=matchMedia("(prefers-reduced-motion:reduce)");
    let width=0,height=0,phone=false,frame=0,last=0,until=0;
    let center=.5,gripRow=.85;
    function draw(){
      // Use the simulated width, including overshoot, for the fabric's shape.
      const spread=curtainWidth(1,phone,1);
      const openness=clamp((spread-rows[16].x/width)/(spread-curtainWidth(1,phone,0)));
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
      const seams=ridges.map((u,j)=>rows.map(({x,y,pinch},i)=>{
        const t=i/16;
        const drape=openness*(gathered[j]-u)*(1-t);
        const arc=Math.sin(Math.PI*u)*t*(1-t)*(.32*openness+.13*Math.sin(10*u+3*t));
        const fold=gatherFold(u+drape+arc,center,pinch);
        const grip=1-Math.min(1,Math.abs(u-center)*1.45);
        const hem=.977-(.017+.076*openness)*(1-u)+.009*Math.sin(17*u);
        const rise=Math.min(.72,Math.max(0,hemNodes[j].offset));
        const gather=Math.exp(-((t-gripRow)**2)/.055);
        const bunch=rise*gather*.65;
        const pulled=fold+bunch*(center-fold);
        const pleat=Math.sin(t*16+u*2)*rise*t*.016;
        return {x:width-x*(1-pulled),y:height*(t*(hem+pleat)-rise*Math.min(1,t/gripRow))+y*(.62*(1-u)+.38*grip)};
      }));
      const tail=seams.map(line=>line[16]);
      // Short folds fan out from the lifted section and flatten as it falls.
      const peak=Math.max(...hemNodes.map(n=>n.offset));
      creases.forEach((path,i)=>{
        const row=15-Math.floor(i/2)*2;
        const line=seams.map((seam,j)=>{
          const p=seam[row];
          const weight=hemNodes[j].offset;
          const offset=height*weight*(i%2===0?.054:.035);
          return {x:p.x,y:p.y+offset};
        });
        const back=line.map((p,j)=>({x:p.x,y:p.y-height*hemNodes[j].offset*
          (.027+.017*Math.cos(ridges[j]*12+i))*Math.sin(Math.PI*ridges[j])}));
        path.setAttribute("d","M"+trace(line)+"L"+trace(back.reverse())+"Z");
        path.setAttribute("opacity",String(peak*(i%2===0?.75:.42)/(1+i*.16)));
      });
      const [a,b,c]=tail;
      const depth=Math.min(height*.023,rows[16].x*.12)*(.27+.73*openness);
      const bend=(p:Point,h:number)=>point(p.x,p.y+depth*h);
      // Round the turn between the free edge and the lifted hem.
      const turn=Math.min(1,peak*9);
      const corner=mix(a,seams[0][15],turn*.58);
      const lead="M"+trace([...seams[0].slice(0,-1),corner]);
      const lip="C"+bend(mix(a,b,.48),-.38)+" "+bend(b,-.92)+" "+bend(c,-.56);
      const rim=peak>.005
        ?"Q"+xy(a)+" "+xy(mix(a,b,.48*turn))+trace(tail).slice(xy(a).length)
        :lip+"Q"+xy(tail[3])+" "+trace([mix(tail[3],tail[4],.5),...tail.slice(4)]);
      reverse.setAttribute("d","M"+xy(a)+lip+"Q"+bend(c,.26)+" "+bend(b,.28)+"Z");
      shape.setAttribute("d",lead+rim+"L"+trace(seams[9].slice().reverse())+"Z");
      edgeLight.setAttribute("d",peak>.005?lead:lead+lip);
      reverse.style.opacity=String(Math.max(0,1-peak*200));
      bottom.setAttribute("d","M"+xy(corner)+rim);
      paint.forEach((path,index)=>{
        const side=seams[index],next=seams[index+1];
        path.setAttribute("d","M"+trace(side)+"L"+trace(next.slice().reverse())+"Z");
      });
      const widest=Math.max(...rows.map(r=>r.x+6),44);
      button.style.width=widest+"px";
      const edge=seams[0].map(p=>round(Math.max(0,widest-Math.max(44,width-p.x+6)))+"px "+round(p.y)+"px");
      for(const p of tail.slice(1)){
        edge.push(round(widest-width+p.x)+"px "+round(p.y+6)+"px");
      }
      button.style.setProperty("--edge",edge.join(","));
      button.style.setProperty("--hint-y",Math.max(28,tail[8].y*.49)+"px");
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
      if(moving)gripRow=Math.max(.05,held.row/16);
      if(keyLift.current){center=.45;gripRow=.85}
      const rise=moving ? held.raise/100*held.travel/height : (keyLift.current ? .32 : 0);
      hemNodes.forEach((node,j)=>{node.target=rise*hemProfile(ridges[j],center)});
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
        hemNodes.forEach(n=>{n.offset=n.target;n.velocity=0});
        rows.forEach((r,i)=>Object.assign(r,targets[i],{vx:0,vy:0}));
      }else{
        let dt=Math.min(.05,(now-last)/1000);
        while(dt>0){const step=Math.min(dt,1/120);advanceCloth(rows,targets,held?.row??null,step);advanceHem(hemNodes,step,!!moving||keyLift.current);dt-=step}
      }
      last=now;
      draw();
      const settling=hemNodes.some(n=>Math.abs(n.velocity)>.003||Math.abs(n.offset-n.target)>.004)||rows.some((r,i)=>Math.abs(r.vx)+Math.abs(r.vy)>1||
        Math.abs(r.pinch-targets[i].pinch)>.002);
      if(!quiet&&now<until&&settling)frame=requestAnimationFrame(tick);
    }
    function start(){
      until=performance.now()+(power?950:1300);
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
  function dropKey(){
    if(!keyLift.current)return;
    keyLift.current=false;
    setPreview(null);wake.current();
  }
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
        <linearGradient id="linen-day" x1="0" x2=".22" y1="0" y2="1">
          <stop stopColor="#fffaf0" stopOpacity=".72"/>
          <stop offset=".45" stopColor="#fff3de" stopOpacity=".54"/>
          <stop offset=".79" stopColor="#fff1df" stopOpacity=".6"/>
          <stop offset="1" stopColor="#ffe7cc" stopOpacity=".75"/>
        </linearGradient>
        <linearGradient id="linen-shade" x1="0" x2=".83" y1=".18" y2=".62">
          <stop stopColor="#ffe9d6" stopOpacity=".8"/>
          <stop offset=".68" stopColor="#decaba" stopOpacity=".79"/>
          <stop offset="1" stopColor="#b5a2a0" stopOpacity=".84"/>
        </linearGradient>
        {ridges.slice(1).map((u,i)=>
          <linearGradient key={u} id={"pleat-"+i} x1="0" x2="1" y1="0" y2=".08">
            <stop stopColor={tint[i]} stopOpacity={density[i]}/>
            <stop offset="1" stopColor={tint[i+1]} stopOpacity={density[i+1]}/>
          </linearGradient>)}
        <clipPath id="linen-outline"><use href="#linen-body"/></clipPath>
      </defs>
      <g className="fabric" strokeLinejoin="round">
        <path className="reverse" fill="url(#linen-shade)" stroke="none"/>
        <path className="veil" id="linen-body" fill="url(#linen-day)"/>
        <g clipPath="url(#linen-outline)">
          {ridges.slice(1).map((u,i)=><path key={u} className="wash" fill={"url(#pleat-"+i+")"}/>)}
          {[0,1,2,3,4,5].map(i=><path key={"crease-"+i} className="crease" fill={i%2===0?"#fffaf0":"#a68d92"}/>)}
        </g>
        <path className="hem" fill="none" stroke="#ffebd2" opacity=".66" strokeWidth="1.8"/>
        <path className="selvedge" fill="none" stroke="#fff9e9" strokeWidth="1.1" opacity=".94"/>
      </g>
    </svg>
    <button ref={handle} className="object curtain" role="slider" aria-label="커튼 닫힘"
      aria-valuenow={shown} aria-valuetext={"닫힘 "+shown+"%, 올림 "+visibleRaise+"%"} aria-description="좌우로 여닫고 위아래로 들어 올리거나 내립니다. 위쪽 화살표를 누르는 동안 들어 올리고 놓으면 내려옵니다." aria-valuemin={0} aria-valuemax={100}
      data-dragging={dragging}
      onPointerDown={e=>{
        if(!e.isPrimary||e.button!==0)return;
        const rect=svg.current!.getBoundingClientRect();
        const y=clamp((e.clientY-rect.top)/rect.height);
        const phone=matchMedia("(max-aspect-ratio:1/1)").matches;
        const span=curtainWidth(y,phone,1)-curtainWidth(y,phone,0);
        keyLift.current=false;
        const travel=rect.height*Math.min(.62,Math.max(.04,y)*.78);
        grab.current={raise:0,travel,id:e.pointerId,x:e.clientX,y:e.clientY,level:value,row:y*16,lift:0,tension:0,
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
        // Reject sideways finger jitter during a vertical pull and vice versa.
        const vertical=Math.abs(dy)>6?dy:0;
        g.raise=clampLevel(-vertical*100/g.travel);
        g.lift=Math.max(0,vertical)*.63;
        const next=clampLevel(g.level+(Math.abs(dx)>6?100*dx/g.range:0));
        const excess=dx-(next-g.level)*g.range/100;
        g.tension=68*Math.tanh(excess/72);
        g.next=next;setPreview({level:next,raise:g.raise});wake.current();
      }}
      onPointerUp={finish} onPointerCancel={finish} onLostPointerCapture={finish}
      onClick={e=>{if(!e.detail||!moved.current)cycle();moved.current=false}}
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
      <span>{visibleRaise?"올림 "+visibleRaise+"%":"커튼 "+shown+"%"}<i style={{"--level":(visibleRaise||shown)+"%"} as CSSProperties}/></span>
    </button>
  </>;
}
