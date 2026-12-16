import {settle} from "./coffee.mjs";
import {memo,useEffect,useRef,type PointerEvent} from "react";

// Reuse the painted silhouettes. The hinge and hand coordinates stay in the
// artwork's coordinate system, independent of the display's aspect ratio.
const art=[
  {w:1000,h:563,src:"studio.webp",joint:"76 386",
   arm:"M70 386 Q70 379 81 378 L145 322 Q145 315 154 316 L160 305 Q171 296 183 318 Q201 315 222 334 Q221 345 190 355 Q165 365 156 361 L160 328 L155 331 L84 388 Q80 396 70 391Z",
   cup:"M793 456C793 449 842 449 842 456V465C865 459 865 499 841 497V504C841 513 794 513 794 504ZM842 471V492C857 493 857 466 842 471Z",
   edge:469,wall:422, sample:"607 422 166 47",cx:817,cy:507,
   table:"M64 469H909L1000 528V540H608Q603 520 544 528Q429 538 349 530Q317 526 307 540H0V529Z",
   monitor:"M254 312H531V454H411V466H445L450 481H341L347 466H378V454H254Z",
   leg:"M71 386L81 383L121 468V472Q165 471 163 483V491Q129 504 88 491V481Q88 475 106 474Z",
   speakers:"M193 420Q193 414 199 414H232Q238 414 238 420V477Q238 482 232 482H199Q193 482 193 476ZM551 420Q551 414 557 414H587Q593 414 593 420V477Q593 481 588 481H557Q551 481 551 476Z",
   note:"M614 495L622 487Q665 471 685 481Q703 475 745 484L786 527L632 530Z",
   inputs:"M264 514L278 482H473L485 517L265 519ZM497 497Q520 474 546 507Q537 529 497 501Z"},
  {w:500,h:888,src:"studio-phone.webp",joint:"31 597",
   arm:"M24 597Q24 591 32 590L68 547Q67 541 74 541L77 530Q85 523 94 540Q116 538 132 556Q129 571 80 580Q76 576 80 552L75 552L39 599Q31 606 24 600Z",
   cup:"M411 644C411 639 445 639 445 644V649C462 645 460 674 445 673V679C445 686 411 686 411 679ZM445 653V669C456 670 456 651 445 653Z",
   edge:653,wall:522,sample:"5 522 18 131",cx:428,cy:682,
   table:"M42 653H457L494 723H363Q354 709 323 716Q248 724 155 716Q135 713 126 723H6Z",
   monitor:"M145 532H342V642H257V654H280L285 669H204L209 654H233V642H145Z",
   leg:"M25 598L36 594L73 656V660Q102 660 102 667V679Q78 687 47 679V668L59 661Z",
   speakers:"M105 614Q105 611 109 611H135Q138 611 138 614V661Q138 664 135 664H109Q105 664 105 661ZM349 614Q349 611 353 611H376Q380 611 380 614V661Q380 664 376 664H353Q349 664 349 661Z",
   note:"M313 687Q338 665 367 676Q380 669 411 677L441 712L327 716Z",
   inputs:"M107 708L116 679L256 678L263 706ZM269 689Q285 665 305 696Q297 712 269 692Z"}
];

// Build a continuous wall and tabletop first. Only sample unoccupied paint
// from the source, so moving a prop never exposes its original silhouette.
export const DeskBase=memo(function DeskBase({wood,tall}:{wood?:string;tall:boolean}){
 return art.map(({w,h,src,wall,edge,sample,table,inputs},i)=>{
   if(Boolean(i)!==tall)return null;
   const paint=<image width={w} height={h} href={import.meta.env.BASE_URL+src}/>;
   return <div className={i?"portrait-finish":"wide-finish"} key={src}>
    <svg aria-hidden="true" viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none">
      <defs>
       <clipPath id={"table"+i}><path d={table}/></clipPath>
       <clipPath id={"inputs"+i}><path d={inputs}/></clipPath>
      </defs>
      <svg y={wall} width={w} height={edge-wall} viewBox={sample} preserveAspectRatio="none">{paint}</svg>
      <svg y={edge} width={w} height={h-edge} viewBox={`0 ${edge} ${w} ${h-edge}`}>{paint}</svg>
      <path d={i?"M457 653H500V728H494Z":"M909 469H1000V528Z"} fill="#cbb3a1"/>
      <g clipPath={`url(#table${i})`}>
       <svg y={edge} width={w} height={i?70:71} viewBox={i?"306 655 7 67":"596 471 16 64"} preserveAspectRatio="none">{paint}</svg>
       <rect y={edge} width={w} height="80" fill={`url(#grain${i})`}/>
       <linearGradient id={"grain"+i}>
        <stop stopColor="#8e4a20" stopOpacity=".2"/><stop offset=".42" stopColor="#fff1b8" stopOpacity=".15"/><stop offset="1" stopColor="#ba6838" stopOpacity=".22"/>
       </linearGradient>
       {wood&&wood!=="오크"&&<rect data-wood={wood} y={edge} width={w} height="80"/>}
       <g clipPath={`url(#inputs${i})`}>{paint}</g>
      </g>
    </svg>
   </div>
 });
});

export const DeskObjects=memo(function DeskObjects({angle,mug,shade,prop,tall}:{tall:boolean;angle:number;mug?:string;shade?:string;prop?:string}){
 return art.map(({w,h,src,joint,arm,leg,speakers,monitor,note,cup,cx,cy},i)=>{
   if(Boolean(i)!==tall)return null;
   const parts={leg,arm,monitor,speakers,note,cup};
   const part=(name:keyof typeof parts)=><image width={w} height={h} href={import.meta.env.BASE_URL+src} clipPath={`url(#${name}${i})`}/>;
   return <div key={src} className={i?"portrait-finish":"wide-finish"}>
    <svg className="desk-objects" aria-hidden="true" viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none">
     <defs>{Object.entries(parts).map(([key,d])=><clipPath key={key} id={key+i}><path d={d} clipRule="evenodd"/></clipPath>)}</defs>
     <g className="cast">
       <ellipse className="lamp-shadow" cx={i?74:125} cy={i?679:490} rx={i?29:42} ry="6"/>
       <ellipse cx={i?244:394} cy={i?664:477} rx={i?49:63} ry="5"/>
       <ellipse cx={i?121:215} cy={i?663:480} rx={i?20:27} ry="4"/>
       <ellipse cx={i?365:572} cy={i?663:480} rx={i?20:27} ry="4"/>
       <ellipse className="mug-shadow" cx={cx} cy={cy} rx={i?20:27} ry="5"/>
     </g>
     <path d={i?"M268 656Q316 659 316 640":"M444 452C487 450 470 480 558 470"} stroke="#524034" strokeWidth="2" fill="none" opacity=".76"/>
     <g className="equipment">{part("monitor")}{part("speakers")}</g>
     <g className="task-lamp" data-shade={shade}>
       {part("leg")}
       <g transform={`rotate(${angle*.39} ${joint})`}>
         {part("arm")}
         {shade&&shade!=="클래식"&&<g transform={i?"translate(105 567) rotate(-22) scale(.78)":"translate(189 348) rotate(-22)"}>
           <path d={shade==="포레스트"?"M-35 0Q-34 -32 0 -32Q34 -32 35 0Z":"M-36 0L-21 -31H21L36 0Z"} fill={shade==="포레스트"?"#30514c":"#3f4857"}/>
           <path d="M-21 -12Q-15 -24 -5 -25" stroke="#ffffff44" strokeWidth="4" strokeLinecap="round" fill="none"/>
           <ellipse rx="35" ry="6" fill="#ffdea0" stroke="#846849"/>
         </g>}
       </g>
     </g>
     <g className="desk-book">
       {part("note")}
       <path className="leaf-tip" d={i?"M328 713L343 712Q327 708 322 700Z":"M633 527L655 526Q637 522 625 510Z"} fill="#fff2d6" stroke="#b19a77" strokeWidth=".65"/>
       <g transform={i?"translate(338 696) scale(.78)":"translate(646 506)"}>
        {prop==="책갈피"&&<path fill="#aa4934" d="M0 0l10 -1 15 29 -7 -2 -3 4Z"/>}
        {prop==="클립"&&<path fill="none" stroke="#38657c" strokeWidth="1.7" strokeLinecap="round" d="M1 12l15 -3q7 -1 6 4q0 3 -5 4l-16 3q-5 1 -5 -3q0 -2 4 -3l14 -3"/>}
       </g>
     </g>
     <g className="held-mug">
      <g className="ceramic">
        {part("cup")}
        {mug&&mug!=="블루"&&<path d={cup} fillRule="evenodd" style={{mixBlendMode:"color"}} fill={mug==="세이지"?"#75a384":"#ce6848"}/>}
       <g transform={i?"translate(428 644) scale(.69 .73)":"translate(817.5 456)"}>
        <defs>
          <clipPath id={"mouth"+i}><ellipse rx="21.5" ry="4.1"/></clipPath>
          <linearGradient id={"coffee"+i} x2="0" y2="1">
            <stop stopColor="#40251d"/><stop offset=".66" stopColor="#764026"/>
            <stop offset="1" stopColor="#c88852"/>
          </linearGradient>
        </defs>
        <g clipPath={`url(#mouth${i})`}>
         <ellipse rx="22" ry="4.2" fill="#2e2c2a"/>
         <g className="coffee">
          <ellipse cy="1.4" rx="23" ry="4.1" fill={`url(#coffee${i})`}/>
          <path d="M-16 -.6Q-9 -2.5 -2 -1.7M5 -1.6L11 -1" stroke="#ffda9a" strokeWidth=".95" strokeLinecap="round" fill="none"/>
          <path d="M-15 3Q0 5 17 2" fill="none" stroke="#f6b46a" opacity=".65"/>
         </g>
        </g>
       </g>
      </g>
     </g>
    </svg>
   </div>
 });
});

// A tap still opens the timer. Dragging lifts the cup until release.
export function useCup(){
 const drag=useRef<{x:number;y:number;id:number;desk:HTMLElement;width:number;height:number}|undefined>(undefined);
 const lifted=useRef(false);
 const wave=useRef({angle:0,velocity:0,target:0,last:0,frame:0});
 useEffect(()=>()=>{
   cancelAnimationFrame(wave.current.frame);
   wave.current.frame=0;
 },[]);
 function tilt(desk:HTMLElement,degrees:number){
   const state=wave.current;
   const quiet=desk.dataset.power==="true"||document.body.hasAttribute("data-still")||
     matchMedia("(prefers-reduced-motion:reduce)").matches;
   desk.style.setProperty("--tilt",(quiet?0:degrees)+"deg");
   state.target=quiet?0:-degrees;
   if(quiet){
     cancelAnimationFrame(state.frame);
     state.frame=state.angle=state.velocity=0;
     desk.style.removeProperty("--wave");
     return;
   }
   if(state.frame)return;
   state.last=performance.now();
   function step(now:number){
     Object.assign(state,settle(state.angle,state.velocity,state.target,(now-state.last)/1000));
     state.last=now;
     const rest=Math.abs(state.angle-state.target)<.03&&Math.abs(state.velocity)<.25;
     if(rest){state.angle=state.target;state.velocity=0}
     desk.style.setProperty("--wave",state.angle+"deg");
     state.frame=rest?0:requestAnimationFrame(step);
   }
   state.frame=requestAnimationFrame(step);
 }
 function finish(e:PointerEvent){
   const start=drag.current;
   if(start?.id!==e.pointerId)return;
   drag.current=undefined;
   const desk=start.desk;
   desk.removeAttribute("data-lifting");
   tilt(desk,0);
   desk.style.removeProperty("--drift");
   desk.style.removeProperty("--grip-x");
   desk.style.removeProperty("--grip-y");
   desk.style.setProperty("--cup-x","0px");
   desk.style.setProperty("--cup-y","0px");
   setTimeout(()=>{if(!desk.hasAttribute("data-lifting"))desk.removeAttribute("data-held")},255);
 }
 return {
   onPointerDown(e:PointerEvent<HTMLButtonElement>){
     if(!e.isPrimary||e.button!==0)return;
     lifted.current=false;
     const desk=e.currentTarget.closest<HTMLElement>(".desk-art")!;
     const {width,height}=desk.getBoundingClientRect();
     drag.current={id:e.pointerId,x:e.clientX,y:e.clientY,desk,width,height};
     e.currentTarget.setPointerCapture(e.pointerId);
   },
   onPointerMove(e:PointerEvent){
     const start=drag.current;
     if(start?.id!==e.pointerId)return;
     const x=e.clientX-start.x,y=e.clientY-start.y;
     if(!lifted.current&&Math.hypot(x,y)<7)return;
     lifted.current=true;
     const desk=start.desk;
     desk.style.setProperty("--drift",Math.max(-22,Math.min(22,-x*.32))+"px");
     tilt(desk,Math.max(-8,Math.min(8,x*70/innerWidth))*Math.min(1,Math.max(0,-y/30)));
     desk.dataset.held="";
     desk.dataset.lifting="";
     const dx=Math.max(-innerWidth*.15,Math.min(innerWidth*.055,x));
     const dy=Math.max(-innerHeight*.16,Math.min(-5,y));
     // SVG uses the painting's coordinates. Steam and light use CSS pixels.
     desk.style.setProperty("--grip-x",100*dx/start.width+"%");
     desk.style.setProperty("--grip-y",100*dy/start.height+"%");
     desk.style.setProperty("--cup-x",dx+"px");
     desk.style.setProperty("--cup-y",dy+"px");
   },
   onPointerUp:finish,onPointerCancel:finish,onLostPointerCapture:finish,
   onClickCapture(e:React.MouseEvent){if(lifted.current&&e.detail)e.stopPropagation();lifted.current=false}
 };
}
