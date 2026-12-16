import {useRef,useState,type PointerEvent} from "react";

export function InkPad({strokes,write}:{strokes:number[][];write:(next:number[][])=>void}){
 const pen=useRef<{id:number;line:number[]}|null>(null);
 const [preview,draw]=useState<number[]>([]);
 function append(e:PointerEvent<SVGSVGElement>){
   const current=pen.current;
   if(current?.id!==e.pointerId)return;
   const rect=e.currentTarget.getBoundingClientRect();
   const unit=(n:number)=>Math.round(Math.max(0,Math.min(1,n))*1000);
   const x=unit((e.clientX-rect.left)/rect.width),y=unit((e.clientY-rect.top)/rect.height);
   const line=current.line;
   if(x===line.at(-2)&&y===line.at(-1))return;
   line.push(x,y);
   draw(line.slice());
 }
 function finish(e:PointerEvent<SVGSVGElement>){
   if(pen.current?.id!==e.pointerId)return;
   if(e.type==="pointerup")append(e);
   const line=pen.current.line;
   pen.current=null;draw([]);
   if(line.length)write([...strokes,line]);
 }
 return <svg className="ink-pad" aria-label="손글씨 영역" viewBox="0 0 1000 1000" preserveAspectRatio="none"
   onPointerDown={e=>{
     if(!e.isPrimary||e.button!==0||pen.current)return;
     e.currentTarget.setPointerCapture(e.pointerId);
     pen.current={id:e.pointerId,line:[]};
     append(e);
   }}
   onPointerMove={append}
   onPointerUp={finish} onLostPointerCapture={finish}>
   {[...strokes,preview].map((line,i)=>line.length>0&&<polyline key={i} points={(line.length===2?[...line,...line]:line).join(" ")}
     vectorEffect="non-scaling-stroke" stroke="#244965" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" fill="none"/>)}
 </svg>
}
