import {useRef,useState} from "react";
import {PanelsTopLeft,X} from "lucide-react";
import {MonitorWallpaper} from "./MonitorWallpaper";
import type {LibraryProps} from "./MonitorLibrary";

const storageKey="minopack:desktop:v1";
function read():Record<string,number>{
 try{
  const raw=JSON.parse(localStorage.getItem(storageKey)??"{}");
  if(raw&&typeof raw==="object"&&!Array.isArray(raw))return raw;
 }catch{}
 return {};
}

type Props=Pick<LibraryProps,"pinned"|"link">&{screen:string;restore:()=>void;close:()=>void};

export function WallpaperDesk({screen,pinned,link,restore,close}:Props){
 const [saved,set]=useState(read);
 const [failed,fail]=useState(false);
 const drag=useRef<{id:string;x:number;y:number;pointer:number}|null>(null);
 const moved=useRef(false);
 const [hover,over]=useState(-1);
 const positions:Record<string,number>={};
 const count=Math.max(16,Math.ceil(pinned.length/4)*4);
 for(const {id} of pinned){
   const n=saved[id];
   if(Number.isInteger(n)&&n>=0&&n<count&&!Object.values(positions).includes(n))positions[id]=n;
 }
 for(const {id} of pinned){
   let n=0;
   while(Object.values(positions).includes(n))n++;
   positions[id]??=n;
 }
 function move(id:string,to:number){
   if(to<0||to>=count||to===positions[id])return;
   const other=pinned.find(a=>positions[a.id]===to);
   const next={...positions,[id]:to};
   if(other)next[other.id]=positions[id];
   set(next);
   try{localStorage.setItem(storageKey,JSON.stringify(next));fail(false)}catch{fail(true)}
 }
 return <div className="wall-desk" data-finish={screen}>
   <MonitorWallpaper night={screen==="밤"}/>
   <div className="wall-grid" style={{gridTemplateRows:"repeat("+count/4+",minmax(68px,1fr))"}}>
    {hover>=0&&<i style={{gridArea:Math.floor(hover/4)+1+" / "+(hover%4+1)}}/>}
    {pinned.map(app=>{
      const n=positions[app.id];
      return <div className="wall-shortcut" key={app.id} style={{gridArea:Math.floor(n/4)+1+" / "+(n%4+1)}}
       onKeyDown={e=>{
        if(!e.shiftKey)return;
        const step=({ArrowLeft:-1,ArrowRight:1,ArrowUp:-4,ArrowDown:4} as Record<string,number>)[e.key];
        if(step){e.preventDefault();move(app.id,n+step)}
       }}
       onDragStart={e=>e.preventDefault()}
       onPointerDown={e=>{
         if(!e.isPrimary||e.button!==0)return;
         moved.current=false;
         drag.current={id:app.id,pointer:e.pointerId,x:e.clientX,y:e.clientY};
         e.currentTarget.querySelector("a")!.setPointerCapture(e.pointerId);
       }}
       onPointerMove={e=>{
         const d=drag.current;
         if(!d||d.id!==app.id||d.pointer!==e.pointerId)return;
         const dx=e.clientX-d.x,dy=e.clientY-d.y;
         if(!moved.current&&Math.hypot(dx,dy)<7)return;
         moved.current=true;
         const el=e.currentTarget;
         el.style.translate=dx+"px "+dy+"px";
         el.style.zIndex="2";
         const parent=el.parentElement!,box=parent.getBoundingClientRect();
         const col=Math.floor((e.clientX-box.left)/box.width*4);
         const row=Math.floor((e.clientY-box.top+parent.scrollTop)/parent.scrollHeight*(count/4));
         over(col>=0&&col<4&&row>=0&&row<count/4?row*4+col:-1);
       }}
       onPointerUp={()=>{if(drag.current?.id===app.id&&moved.current)move(app.id,hover)}}
       onLostPointerCapture={e=>{
         e.currentTarget.style.translate="";e.currentTarget.style.zIndex="";
         drag.current=null;over(-1);
       }}
       onClickCapture={e=>{if(moved.current&&e.detail){e.preventDefault();e.stopPropagation()}}}>
        {link(app)}
      </div>
    })}
   </div>
   {!pinned.length&&<p>작업실 앱에서 별표를 누르면 여기에 표시돼요.</p>}
   <footer>
    <button autoFocus onClick={restore}><PanelsTopLeft size={17}/>작업실 앱</button>
    <span role="status">{failed?"배치를 저장하지 못했어요.":pinned.length?"아이콘을 끌어 옮기세요.":""}</span>
    <button aria-label="모니터 닫기" onClick={close}><X size={18}/></button>
   </footer>
 </div>;
}
