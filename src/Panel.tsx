import {useState,useEffect,useRef,useLayoutEffect} from "react";
import {SlidersHorizontal,RotateCcw,Check,Sun,Moon} from "lucide-react";
import {keys,originalPanel,readPanel} from "./backup.mjs";
export {originalPanel};
export function usePanel(){
 const [saveFailed,fail]=useState(false)
 const [v,set]=useState(()=>{
   try {
     return readPanel(JSON.parse(localStorage.getItem(keys.panel)||"{}"))
   } catch {return originalPanel}
 })
 useLayoutEffect(()=>{
 const body=document.body
 body.style.setProperty("--panel-alpha",String(v.opacity/100))
 body.style.setProperty("--panel-blur",v.blur+"px")
 body.dataset.tone=v.dark?"ink":"frost"
 try{localStorage.setItem(keys.panel,JSON.stringify(v));fail(false)}catch{fail(true)}
 },[v])
 return {v,set,saveFailed}
}
export function Panel({v,set}:ReturnType<typeof usePanel>){
 const [open,toggle]=useState(false)
 const trigger=useRef<HTMLButtonElement>(null)
 function finish(){toggle(false);trigger.current?.focus()}
 const root=useRef<HTMLDivElement>(null)
 useLayoutEffect(()=>{
   if(!open)return;
   const box=root.current!.querySelector<HTMLElement>(".adjust")!;
   function fit(){
     box.style.translate="none";
     const {top,bottom}=box.getBoundingClientRect();
     const safeTop=document.querySelector(".board-grip")?.getBoundingClientRect().bottom??10;
     const safeEnd=document.querySelector(".navigation")?.getBoundingClientRect().top??innerHeight;
     const shift=Math.max(safeTop+4-top,Math.min(0,safeEnd-6-bottom));
     box.style.translate="0 "+shift+"px";
   }
   fit();
   window.addEventListener("resize",fit);
   return ()=>window.removeEventListener("resize",fit);
 },[open])
 useEffect(()=>{
 if (!open) return
 function close(e:PointerEvent){if(!root.current?.contains(e.target as Node))toggle(false)}
 function escape(e:KeyboardEvent){if(e.key==="Escape")finish()}
 document.addEventListener('pointerdown',close)
 window.addEventListener('keydown',escape)
 return ()=>{document.removeEventListener('pointerdown',close);window.removeEventListener('keydown',escape)}
 },[open])
 return <div ref={root} className="panel-settings">
 <button ref={trigger} aria-label="패널 조절" title="패널 조절" className="tune" aria-expanded={open} onClick={()=>toggle(!open)}><SlidersHorizontal/></button>
 {open&&<section className="adjust" aria-label="패널 모양">
 <header><b>패널 모양</b><button className="done" onClick={finish}><Check/>완료</button></header>
 <div className="tones"><button aria-pressed={v.auto} onClick={()=>set({...v,auto:true,dark:false})}>자동</button>{[false,true].map(dark=><button key={String(dark)} aria-pressed={!v.auto&&dark===v.dark} onClick={()=>set({...v,dark,auto:false})}>{dark?<Moon/>:<Sun/>}{dark?"어둡게":"밝게"}</button>)}</div>
 {(["opacity","blur"] as const).map(k=><label key={k}>{k==="opacity"?"불투명도":"배경 흐림"}<output>{v[k]}{k==="opacity"?"%":"px"}</output><input type="range" aria-label={k==="opacity"?"불투명도":"배경 흐림"} min={k==="opacity"?30:0} max={k==="opacity"?100:36} value={v[k]} onChange={e=>set({...v,[k]:e.target.valueAsNumber})}/></label>)}
 <button className="reset" onClick={()=>set(originalPanel)}><RotateCcw/>기본값으로</button>
 </section>}
 </div>
}


export function BoardDim({v,set}:ReturnType<typeof usePanel>){
  return <label className="board-dim">
    <span>대시보드 배경 어둡기</span>
    <output>{v.dim}%</output>
    <input type="range" aria-label="대시보드 배경 어둡기" min="0" max="80" step="1"
      value={v.dim} onChange={e=>set({...v,dim:e.target.valueAsNumber})}/>
  </label>
}
