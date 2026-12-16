import {useEffect,useRef,useState,type CSSProperties} from "react";
import {Move} from "lucide-react";

const names={lamp:"스탠드",paper:"노트",cup:"머그잔"};
type Item=keyof typeof names;
const items=Object.keys(names) as Item[];
type Point={x:number;y:number};
type MapXY=Record<Item,Point>;
const zero={lamp:{x:0,y:0},paper:{x:0,y:0},cup:{x:0,y:0}};
const portrait=matchMedia("(max-aspect-ratio:1/1)");
// Footprints in percentages of the drawing, not the viewport.
function geometry(tall:boolean){
 return tall?{
  lamp:[15,75.7,5.5,1.2],paper:[75.5,78.1,12.5,2.4],cup:[86,76.6,4,0.8],
  fixed:[[24.3,74,3.4,1],[49,74,9,1.5],[73,74,3.4,1],[37,78,16,1.6],[57,78,3.6,1.4]]
 }:{
  lamp:[12.5,86,4,2],paper:[70,89.7,8.5,4.4],cup:[82,90,3,1],
  fixed:[[21.5,85,2.5,1],[39,85,6,1],[57,85,2.5,1],[37,89,11,3.2],[52,89,2.6,2.6]]
 };
}
function legal(layout:MapXY,tall:boolean){
 const geo=geometry(tall);
 const taken=geo.fixed;
 for(const id of items){
   const [ox,oy,w,h]=geo[id],p=layout[id];
   if(!Number.isFinite(p?.x)||!Number.isFinite(p?.y))return false;
   const x=ox+p.x,y=oy+p.y;
   if(y-h<(tall?73.5:83)||y+h>(tall?81:95.8))return false;
   const edge=(tall?8:6)*Math.max(0,1-(y-h-(tall?73.5:83))/(tall?8:12));
   if(x-w<edge||x+w>100-edge||id==="lamp"&&x<11)return false;
   if(taken.some(([a,b,c,d])=>Math.abs(x-a)<w+c&&Math.abs(y-b)<h+d-(tall&&id==="cup"&&c===12.5&&x-a>=10&&y<b?1.8:0)))return false;
   taken.push([x,y,w,h]);
 }
 return true;
}
const key=()=>"minopack:placement:"+(portrait.matches?"tall":"wide");
function read(){
 try{const value=JSON.parse(localStorage.getItem(key())||"null");if(value&&legal(value,portrait.matches))return value as MapXY}catch{}
 return zero;
}
export function usePlacement(){
 const [points,set]=useState(read);
 const [editing,edit]=useState(false);
 const [message,say]=useState("");
 const start=useRef<{id:Item;x:number;y:number;origin:Point;pointer:number}|undefined>(undefined);
 useEffect(()=>{
   function switchLayout(){start.current=undefined;set(read());edit(false)}
   portrait.addEventListener("change",switchLayout);
   return ()=>portrait.removeEventListener("change",switchLayout);
 },[]);
 const style:Record<string,string>={};
 for(const id of items){
  style["--"+id+"-left"]=points[id].x+"%";
  style["--"+id+"-top"]=points[id].y+"%";
  style["--"+id+"-dx"]=points[id].x+"cqw";
  style["--"+id+"-dy"]=points[id].y+"cqh";
 }
 function move(id:Item,x:number,y:number){
   const next={...points,[id]:{x,y}};
   if(!legal(next,portrait.matches)){say("다른 소품과 겹치지 않는 상판 위로 옮겨 주세요.");return}
   set(next);say("");
 }
 function close(save:boolean){
   if(save){
     try{localStorage.setItem(key(),JSON.stringify(points))}
     catch{say("저장 공간을 확인해 주세요.");return}
   }else set(read());
   edit(false);
 }
 const panel=editing&&<div className="placement" onKeyDown={e=>{
   if(e.key==="Escape"){e.stopPropagation();close(false)}
 }}>
  <div className="placement-bar">
   <button onClick={()=>close(false)}>취소</button>
   <button onClick={()=>{set(zero);say("")}}>기본 위치</button>
   <button onClick={()=>close(true)}>저장</button>
   <small role="status">{message||"표시를 끌거나 방향키로 옮기세요."}</small>
  </div>
  {items.map(id=>{
    const [x,y]=geometry(portrait.matches)[id];
    return <button key={id} className="handle" aria-label={names[id]+" 이동"}
      style={{left:x+points[id].x+"%",top:y+points[id].y+"%"}} autoFocus={id==="lamp"}
      onKeyDown={e=>{
        if(!["ArrowLeft","ArrowRight","ArrowDown","ArrowUp"].includes(e.key))return;
        e.preventDefault();
        move(id,points[id].x+(Number(e.key==="ArrowRight")-Number(e.key==="ArrowLeft"))*.5,
          points[id].y+(Number(e.key==="ArrowDown")-Number(e.key==="ArrowUp"))*.25);
      }}
      onPointerDown={e=>{
        if(!e.isPrimary||e.button!==0)return;
        start.current={id,pointer:e.pointerId,x:e.clientX,y:e.clientY,origin:points[id]};
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onLostPointerCapture={()=>{start.current=undefined}}
      onPointerMove={e=>{
        const s=start.current;
        if(!s||s.id!==id||s.pointer!==e.pointerId)return;
        const b=e.currentTarget.parentElement!.getBoundingClientRect();
        move(id,s.origin.x+100*(e.clientX-s.x)/b.width,s.origin.y+100*(e.clientY-s.y)/b.height);
      }}><Move size={19}/></button>
  })}
 </div>;
 return {style:style as CSSProperties,panel,editing,begin:()=>{say("");edit(true)}};
}
