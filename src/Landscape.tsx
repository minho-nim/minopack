import {useEffect, useRef, useState, type CSSProperties} from "react";
import {landscape, portrait, planes} from "./landscape.mjs";
import {paint} from "./paint";
import "./landscape.css";

export function Landscape({speed,dayIndex}:{speed:number,dayIndex:number}) {
  const root=useRef<HTMLDivElement>(null);
  const [generation,refresh]=useState(0);
  useEffect(()=>{
    const node=root.current!;
    const media=matchMedia("(orientation:portrait)");
    let request=0;
    async function load() {
      const id=++request;
      const phone=media.matches;
      const source=new Image();
      source.src=import.meta.env.BASE_URL+(phone?"seoul-phone.webp":"seoul.webp");
      node.removeAttribute("data-painted");
      try {
        await source.decode();
        if (id!==request) return;
        const layers=paint(source,phone,dayIndex);
        layers.forEach(({canvas,clouds},i)=>{
          const layer=node.children[i];
          layer.replaceChildren(canvas);
          clouds?.forEach((tile,n)=>{
            const band=document.createElement("div");
            band.className="cloud-band "+(n?"close":"distant");
            band.style.height=canvas.style.height;
            const copy=tile.cloneNode() as HTMLCanvasElement;
            copy.getContext("2d")!.drawImage(tile,0,0);
            band.append(tile,copy);
            layer.append(band);
          });
        });
        node.dataset.painted="";
        refresh(n=>n+1);
      } catch {
        // The original CSS scene stays available if decoding or canvas fails.
        if (id===request) node.removeAttribute("data-painted");
      }
    }
    load();
    media.addEventListener("change",load);
    return ()=>{request++;media.removeEventListener("change",load)};
  },[dayIndex]);
  useEffect(()=>{
    const media=matchMedia("(prefers-reduced-motion: reduce)");
    function sync(){
      for (const band of root.current!.querySelectorAll(".cloud-band")) {
        for (const motion of band.getAnimations()) {
          // Leave room for westward travel without changing phase at a wind shift.
          if (Number(motion.currentTime)<1e7) motion.currentTime=Number(motion.currentTime)+100*Number(motion.effect!.getTiming().duration);
          motion.updatePlaybackRate(speed);
        }
      }
    }
    sync();
    media.addEventListener("change",sync);
    return ()=>media.removeEventListener("change",sync);
  },[speed,generation]);
  return <div ref={root} className="landscape">
    {planes.map(name=><div key={name} className={"plane "+name}
      style={{"--wide-edge":landscape[name],"--tall-edge":portrait[name]} as CSSProperties}/>)}
  </div>;
}
