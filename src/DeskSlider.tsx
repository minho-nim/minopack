import {useRef,useState,type PointerEvent,type CSSProperties} from "react";
import {clampLevel,stepLevel} from "./studioLevels.mjs";

type Props={value:number;change:(value:number)=>void;cycle:()=>void};

export function DeskSlider({value,change,cycle}:Props){
  const track=useRef<{pointer:number;origin:number;level:number;range:number}|null>(null);
  const moved=useRef(false);
  const [dragging,drag]=useState(false);
  const label="조명 밝기";
  function finish(e:PointerEvent){
    const start=track.current;
    if(!start || start.pointer!==e.pointerId)return;
    if(e.type!=="pointerup")change(start.level);
    track.current=null;
    drag(false);
  }
  return <button className="object lamp" role="slider" aria-label={label}
    aria-orientation="vertical" aria-valuemin={0} aria-valuemax={100}
    aria-valuenow={value} aria-valuetext={value+"%"} data-dragging={dragging}
    onPointerDown={e=>{
      if(!e.isPrimary||e.button!==0)return;
      track.current={pointer:e.pointerId,origin:e.clientY,level:value,
        range:Math.min(190,innerHeight*.23)};
      moved.current=false;
      e.currentTarget.setPointerCapture(e.pointerId);
    }}
    onPointerMove={e=>{
      const start=track.current;
      if(!start || e.pointerId!==start.pointer)return;
      const delta=start.origin-e.clientY;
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
    <span>{label} {value}%<i style={{"--level":value+"%"} as CSSProperties}/><small>↕ 위아래로 조절</small></span>
  </button>;
}
