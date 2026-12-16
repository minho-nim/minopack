import {openingPlate,syncStart} from "./launch.mjs";
import {seasonLayers} from "./season.mjs";
import {useLayoutEffect,useEffect, useRef, useState, type CSSProperties} from "react";
import {landscape, portrait, planes} from "./landscape.mjs";
import {paint} from "./paint";
import "./landscape.css";

export function Landscape({speed,dayIndex,staticSky}:{speed:number,dayIndex:number,staticSky:boolean}) {
  const shade=useRef<HTMLDivElement>(null);
  const root=useRef<HTMLDivElement>(null);
  const [generation,refresh]=useState(0);
  const [fallback,setFallback]=useState(false);
  const plateName=fallback?"seoul":"opening/"+openingPlate(dayIndex);
  useEffect(()=>{
    const node=root.current!;
    const media=matchMedia("(orientation:portrait)");
    let request=0;
    async function load() {
      const id=++request;
      const phone=media.matches;
      const suffix=phone?"-phone.webp":".webp";
      async function plate(name:string,ext=suffix) {
        const image=new Image();
        image.src=import.meta.env.BASE_URL+name+ext;
        await image.decode();
        return image;
      }
      if (!node.querySelector("canvas") || node.dataset.phone!==String(phone))
        node.removeAttribute("data-painted");
      try {
        const base=plate("seoul");
        const shore=plate("yongsan",".webp");
        const seasonalPromise=Promise.all(seasonLayers(dayIndex).map(async ({name,opacity})=>({
          image:await (name==="seoul"?base:plate(String(name))),opacity:Number(opacity)
        })));
        const [source,skyline,seasonal]=await Promise.all([base,shore,seasonalPromise]);
        if (id!==request) return;
        const layers=await paint(source,phone,dayIndex,seasonal,skyline,()=>id===request,staticSky);
        if(!layers || id!==request) return;
        node.dataset.phone=String(phone);
        shade.current!.replaceChildren();
        layers.forEach(({canvas,clouds,cover},i)=>{
          const layer=node.children[i];
          layer.replaceChildren(canvas);
          if(cover)layer.append(cover);
          clouds?.forEach((tile,n)=>{
            const band=document.createElement("div");
            band.className="cloud-band "+(n?"close":"distant");
            const top=n===0?canvas.height-tile.height:0;
            band.style.top=top/source.naturalHeight*100+"%";
            band.style.height=tile.height/source.naturalHeight*100+"%";
            const copy=tile.cloneNode() as HTMLCanvasElement;
            copy.getContext("2d")!.drawImage(tile,0,0);
            band.append(tile,copy);
            layer.append(band);
            if (n===1) {
              // Project the same moving cloud silhouettes onto the river at low resolution.
              const strip=document.createElement("canvas");
              strip.width=384;
              strip.height=48;
              const ctx=strip.getContext("2d");
              if(!ctx)return;
              // Reflect the sky vertically. Break the silhouette into shallow
              // horizontal ripples once, rather than filtering the whole river per frame.
              for(let y=0;y<48;y++){
                const depth=y/48;
                const row=Math.floor((1-depth)*canvas.height);
                if(row>=tile.height)continue;
                const offset=Math.round((1+depth*3)*Math.sin(2.37*y));
                for(let x=offset>0?-192:0;x+offset<384;x+=192){
                  ctx.drawImage(tile,0,row,tile.width,1,x+offset,y,192,1);
                }
              }
              ctx.globalCompositeOperation="source-in";
              const tint=ctx.createLinearGradient(0,0,0,48);
              tint.addColorStop(0,"#173958");
              tint.addColorStop(.64,"#294c65");
              tint.addColorStop(1,"#31516ba0");
              ctx.fillStyle=tint;
              ctx.fillRect(0,0,384,48);
              strip.className="cloud-band shade-strip";
              shade.current!.append(strip);
            }
          });
        });
        setFallback(false);
        node.dataset.painted="";
        refresh(n=>n+1);
      } catch {
        // Keep the registered still if a moving layer could not load.
        if (id!==request || node.hasAttribute("data-painted")) return;
        try {
          await plate("opening/"+openingPlate(dayIndex));
        } catch {
          if(id===request) setFallback(true);
        }
      }
    }
    load();
    media.addEventListener("change",load);
    return ()=>{request++;media.removeEventListener("change",load)};
  },[dayIndex,staticSky]);
  useLayoutEffect(()=>{
    const media=matchMedia("(prefers-reduced-motion: reduce)");
    function sync(){
      const now=Date.now();
      for (const band of root.current!.querySelectorAll(".cloud-band")) {
        for (const motion of band.getAnimations()) {
          syncStart(motion,now,speed);
          motion.updatePlaybackRate(speed);
        }
      }
    }
    sync();
    media.addEventListener("change",sync);
    return ()=>media.removeEventListener("change",sync);
  },[speed,generation]);
  return <div ref={root} className="landscape" style={{
    "--wide-plate":`url("${import.meta.env.BASE_URL}${plateName}.webp")`,
    "--phone-plate":`url("${import.meta.env.BASE_URL}${plateName}-phone.webp")`
  } as CSSProperties}>
    {planes.map(name=><div key={name} className={"plane "+name}
      style={{"--wide-edge":landscape[name],"--tall-edge":portrait[name]} as CSSProperties}/>)}
    <div className="river-shade" ref={shade}/>
  </div>;
}
