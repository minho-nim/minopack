import {useEffect,useRef} from "react";
import {advanceDrops} from "./rainGlass.mjs";

type Drop={x:number;y:number;r:number;v:number;seed:number};
type Props={residue:number;strength:number;wind:number;quiet:boolean;power:boolean;calm:boolean};

export function RainGlass({residue,strength,wind,quiet,power,calm}:Props){
  const ref=useRef<HTMLCanvasElement>(null);
  const drying=residue>0;
  useEffect(()=>{
    const canvas=ref.current!,ctx=canvas.getContext("2d");
    if(!ctx)return;
    const room=canvas.closest("#studio")!;
    const reduced=matchMedia("(prefers-reduced-motion:reduce)");
    let w=0,h=0,last=0,timer=0,limit=0;
    let drops:Drop[]=[];
    function bead(){
      const r=.95+Math.random()**2*3.65;
      return {x:Math.random()*w,y:Math.random()*h,r,v:0,seed:Math.random()*6.28};
    }
    // Paint the meniscus just once and reuse it at different sizes.
    const sprite=document.createElement("canvas");
    sprite.width=sprite.height=32;
    const paint=sprite.getContext("2d")!;
    const tint=paint.createLinearGradient(0,2,0,30);
    tint.addColorStop(0,"#061d3985");
    tint.addColorStop(.55,"#3155750d");
    tint.addColorStop(.94,"#effaffb0");
    paint.fillStyle=tint;
    paint.beginPath();paint.arc(16,16,14,0,Math.PI*2);paint.fill();
    paint.strokeStyle="#fffD";paint.lineWidth=2.5;
    paint.beginPath();paint.arc(16,16,10,3.75,4.63);paint.stroke();
    function draw(){
      const c=ctx!;
      c.clearRect(0,0,w,h);
      for(const {x,y,r,v} of drops){
        if(v>6){
          c.strokeStyle="#d5edff42";c.lineWidth=r*.53;
          c.beginPath();c.moveTo(x,y);c.lineTo(x-wind*v*.031,y-v*.33);c.stroke();
        }
        c.drawImage(sprite,x-r,y-r-v*.04,2*r,2*r+v*.04);
      }
    }
    function covered(){
      return room.hasAttribute("data-cloth-moving") || room.querySelector("dialog[open]");
    }
    function frame(){
      const now=performance.now();
      const dt=Math.min(.08,(now-last)/1000);
      last=now;
      if(drops.length<limit && Math.random()<dt*(2+strength*6))drops.push(bead());
      drops=advanceDrops(drops,dt,h,wind,strength);
      draw();
      timer=window.setTimeout(frame,calm?76:42);
    }
    function sync(){
      clearTimeout(timer);
      if(document.hidden||!room.hasAttribute("data-active"))return;
      if(w!==canvas.clientWidth||h!==canvas.clientHeight){
        w=canvas.clientWidth;h=canvas.clientHeight;
        if(!w||!h)return;
        const ratio=Math.min(devicePixelRatio,power?1:1.5,Math.sqrt(1300000/(w*h)));
        canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);
        ctx!.setTransform(canvas.width/w,0,0,canvas.height/h,0,0);
        limit=drying?24:power?16:Math.min(132,Math.round((40+w*.07)*(.62+strength)));
        drops=Array.from({length:limit},bead);
        if(drying)for(const d of drops)d.r*=.65;
      }
      if(covered() && drops.length){draw();return}
      if(!drying&&!quiet&&!power&&!reduced.matches){last=performance.now();frame()}
      else draw();
    }
    const resize=new ResizeObserver(sync);
    const active=new MutationObserver(sync);
    resize.observe(canvas);
    active.observe(room,{attributes:true,attributeFilter:["data-active","data-cloth-moving"]});
    room.querySelectorAll("dialog").forEach(d=>active.observe(d,{attributes:true,attributeFilter:["open"]}));
    reduced.addEventListener("change",sync);
    document.addEventListener("visibilitychange",sync);
    sync();
    return ()=>{
      clearTimeout(timer);resize.disconnect();active.disconnect();
      reduced.removeEventListener("change",sync);
      document.removeEventListener("visibilitychange",sync);
    };
  },[drying,strength,wind,quiet,power,calm]);
  return <canvas ref={ref} className="window-rain" style={{opacity:drying?residue:1}} aria-hidden="true"/>;
}
