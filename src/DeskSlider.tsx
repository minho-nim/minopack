import {useRef,useState,type PointerEvent,type CSSProperties} from "react";
import {clampLevel,stepLevel} from "./studioLevels.mjs";

type Props={id:"lamp"|"curtain";value:number;change:(value:number)=>void;cycle:()=>void};

export function DeskSlider({id,value,change,cycle}:Props){
  const lamp=id==="lamp";
  const track=useRef<{pointer:number;origin:number;level:number;range:number}|null>(null);
  const moved=useRef(false);
  const [dragging,drag]=useState(false);
  const position=(e:PointerEvent)=>lamp?e.clientY:e.clientX;
  const label=lamp?"조명 밝기":"커튼 닫힘";
  function finish(e:PointerEvent){
    const start=track.current;
    if(!start || start.pointer!==e.pointerId)return;
    if(e.type!=="pointerup")change(start.level);
    track.current=null;
    drag(false);
  }
  return <button className={"object "+id} role="slider" aria-label={label}
    aria-orientation={lamp?"vertical":"horizontal"} aria-valuemin={0} aria-valuemax={100}
    aria-valuenow={value} aria-valuetext={value+"%"} data-dragging={dragging}
    onPointerDown={e=>{
      if(!e.isPrimary||e.button!==0)return;
      const art=e.currentTarget.parentElement!;
      track.current={pointer:e.pointerId,origin:position(e),level:value,
        range:lamp?Math.min(190,innerHeight*.23):art.clientWidth*(matchMedia("(max-aspect-ratio:1/1)").matches?.41:.36)*.85};
      moved.current=false;
      e.currentTarget.setPointerCapture(e.pointerId);
    }}
    onPointerMove={e=>{
      const start=track.current;
      if(!start || e.pointerId!==start.pointer)return;
      const delta=start.origin-position(e);
      if(!moved.current && Math.abs(delta)<5)return;
      moved.current=true;
      drag(true);
      change(clampLevel(start.level+100*delta/start.range));
    }}
    onPointerUp={finish} onPointerCancel={finish} onLostPointerCapture={finish}
    onClick={e=>{if(!e.detail||!moved.current)cycle();moved.current=false}}
    onKeyDown={e=>{
      if(!["ArrowUp","ArrowDown","ArrowRight","ArrowLeft","Home","End"].includes(e.key))return;
      e.preventDefault();
      change(stepLevel(value,e.key));
    }}>
    <span>{label} {value}%<i style={{"--level":value+"%"} as CSSProperties}/><small>{lamp?"↕ 위아래로 조절":"↔ 좌우로 조절"}</small></span>
  </button>;
}
