import {useRef,useState,type ReactNode} from "react";
import {Star} from "lucide-react";
import type {AppInfo} from "./data";

type Props={apps:AppInfo[];link:(app:AppInfo)=>ReactNode;onSort:(ids:string[])=>void;open:()=>void};
export function MonitorDock({apps,link,onSort,open}:Props){
  const grab=useRef<{index:number;pointer:number;x:number;y:number;step:number}|null>(null);
  const suppress=useRef(false);
  const [drag,setDrag]=useState<{from:number;to:number;dx:number}|null>(null);
  const [message,say]=useState("");
  const shown=apps.slice(0,4);
  function reorder(from:number,to:number){
    if(from===to||to<0||to>=shown.length)return;
    const ids=apps.map(a=>a.id);
    ids.splice(to,0,...ids.splice(from,1));
    onSort(ids);
    say(shown[from].name+" · 내 앱 "+(to+1)+"번째");
  }
  if(!shown.length)return <button className="empty-dock" onClick={open} aria-label="내 앱 추가"><Star/>내 앱 추가</button>;
  return <nav className="screen-dock" aria-label="작업실 바로가기"
    onDragStart={e=>e.preventDefault()}
    onClickCapture={e=>{if(suppress.current&&e.detail){e.preventDefault();e.stopPropagation();suppress.current=false}}}>
    {shown.map((app,index)=>{
      const offset=!drag?0:index===drag.from?drag.dx:
        index>drag.from&&index<=drag.to?"-100%":index<drag.from&&index>=drag.to?"100%":0;
      return <span key={app.id} className="dock-item" data-moving={drag?.from===index}
        title={app.name+" · 끌어서 순서 변경 (Alt + ←/→)"}
        style={{translate:typeof offset==="number"?offset+"px":offset}}
        onKeyDown={e=>{
          if(!e.altKey||!["ArrowLeft","ArrowRight"].includes(e.key))return;
          e.preventDefault();reorder(index,index+(e.key==="ArrowLeft"?-1:1));
        }}
        onPointerDown={e=>{
          if(!e.isPrimary||e.button!==0)return;
          suppress.current=false;
          grab.current={index,pointer:e.pointerId,x:e.clientX,y:e.clientY,step:e.currentTarget.getBoundingClientRect().width};
          e.currentTarget.querySelector("a")!.setPointerCapture(e.pointerId);
        }}
        onPointerMove={e=>{
          const g=grab.current;
          if(!g||g.pointer!==e.pointerId)return;
          const delta=e.clientX-g.x;
          if(!suppress.current&&Math.hypot(delta,e.clientY-g.y)<5)return;
          suppress.current=true;
          const dx=Math.min((shown.length-1-index)*g.step,Math.max(-index*g.step,delta));
          setDrag({from:index,to:index+Math.round(dx/g.step),dx});
        }}
        onPointerUp={e=>{
          const g=grab.current;
          if(!g||g.pointer!==e.pointerId)return;
          if(suppress.current&&Math.abs(e.clientY-g.y)<Math.max(40,g.step))
            reorder(g.index,Math.max(0,Math.min(shown.length-1,g.index+Math.round((e.clientX-g.x)/g.step))));
          grab.current=null;setDrag(null);
        }}
        onLostPointerCapture={e=>{
          if(grab.current?.pointer===e.pointerId){grab.current=null;setDrag(null)}
        }}>{link(app)}</span>;
    })}
    <span className="dock-status" aria-live="polite">{message}</span>
  </nav>;
}
