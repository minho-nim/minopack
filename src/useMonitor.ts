import {useLayoutEffect,useRef} from "react";

// Measure in viewport coordinates so the transition starts on the actual
// monitor even when the desk has shifted with the pointer.
export function useMonitor(still:boolean){
  const monitor=useRef<HTMLDialogElement>(null);
  const origin=useRef<DOMRect|null>(null);
  const flight=useRef<Animation|null>(null);
  const quiet=()=>still||matchMedia("(prefers-reduced-motion: reduce)").matches;
  function stop(){
    flight.current?.cancel();
    flight.current=null;
  }
  useLayoutEffect(()=>stop,[]);
  function travel(opening:boolean){
    const dialog=monitor.current;
    const screen=dialog?.closest("#studio")?.querySelector(".desk-screen");
    if(!dialog||!screen||dialog.open===opening)return;
    if(!opening&&flight.current?.playbackRate===-1)return;
    // The room zooms behind the dialog. Return to the unzoomed screen.
    if(opening)origin.current=screen.getBoundingClientRect();
    const source=origin.current??screen.getBoundingClientRect();
    if(opening)dialog.showModal();
    if(quiet()||!source.width){
      if(!opening)dialog.close();
      return;
    }
    const previous=flight.current;
    if(previous&&!opening&&previous.playState==="running"){
      previous.reverse();
      previous.onfinish=()=>{flight.current=null;dialog.close()};
      return;
    }
    stop();
    const target=dialog.getBoundingClientRect();
    const dx=source.x+source.width/2-target.x-target.width/2;
    const dy=source.y+source.height/2-target.y-target.height/2;
    const scale=Math.min(source.width/target.width,source.height/target.height);
    const start=`translate(${dx}px,${dy}px) scale(${scale})`;
    const anim=dialog.animate([
      {transform:start,opacity:.12},
      {opacity:1,offset:.44},
      {transform:"translate(0,0) scale(1)",opacity:1}
    ],{duration:opening?410:300,direction:opening?"normal":"reverse",easing:opening?"cubic-bezier(.25,.68,.19,1)":"cubic-bezier(.46,0,.68,.36)"});
    flight.current=anim;
    anim.onfinish=()=>{
      flight.current=null;
      if(!opening)dialog.close();
    };
  }
  return {monitor,openMonitor:()=>travel(true),closeMonitor:()=>{
    if(monitor.current?.hasAttribute("data-returning"))return;
    monitor.current?.setAttribute("data-returning","");
    travel(false);
  },resetMonitor:()=>{
    stop();
    monitor.current?.removeAttribute("data-returning");
  }};
}
