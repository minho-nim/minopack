import {useRef,type PointerEvent} from "react";

// Reuse the painted silhouettes. The hinge and hand coordinates stay in the
// artwork's coordinate system, independent of the display's aspect ratio.
const art=[
  {w:1000,h:563,src:"studio.webp",joint:"76 386",
   arm:"M70 386 Q70 379 81 378 L145 322 Q145 315 154 316 L160 305 Q171 296 183 318 Q201 315 222 334 Q221 345 190 355 Q165 365 156 361 L160 328 L155 331 L84 388 Q80 396 70 391Z",
   cup:"M793 456C793 449 842 449 842 456V465C865 459 865 499 841 497V504C841 513 794 513 794 504ZM842 471V492C857 493 857 466 842 471Z",
   cover:"M791 447H844V461H861V501Q881 512 858 516H791Z",edge:469,cx:822,cy:507},
  {w:500,h:888,src:"studio-phone.webp",joint:"31 597",
   arm:"M24 597Q24 591 32 590L68 547Q67 541 74 541L77 530Q85 523 94 540Q116 538 132 556Q129 571 80 580Q76 576 80 552L75 552L39 599Q31 606 24 600Z",
   cup:"M411 644C411 639 445 639 445 644V649C462 645 460 674 445 673V679C445 686 411 686 411 679ZM445 653V669C456 670 456 651 445 653Z",
   cover:"M409 639H446L458 650V682Q455 688 418 686L409 676Z",edge:653,cx:431,cy:682}
];
export function SwingLamp({angle}:{angle:number}){
 return art.map(({w,h,src,joint,arm},i)=><div className={i?"portrait-finish":"wide-finish"} key={src}>
  <svg aria-hidden="true" className="lamp-arm" viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none">
    <defs><clipPath id={"arm"+i}><path d={arm}/></clipPath></defs>
    <g transform={`rotate(${angle*.39} ${joint})`}>
      <image width={w} height={h} href={import.meta.env.BASE_URL+src} clipPath={`url(#arm${i})`}/>
    </g>
  </svg>
 </div>);
}
export function MovingCup({lift=false,mug}:{lift?:boolean;mug?:string}){
 return art.map(({w,h,src,cup,cover,cx,cy,edge},i)=><div key={src} className={i?"portrait-finish":"wide-finish"}>
   <svg className={lift?"moving-cup raised":"moving-cup patch"} aria-hidden="true" viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none">
     <defs>
       {lift?<clipPath id={"cup"+i}><path d={cup} clipRule="evenodd"/></clipPath>
       :<clipPath id={"patch"+i}><path d={cover}/></clipPath>}
     </defs>
     {lift?<g className="held-mug">
       <image href={import.meta.env.BASE_URL+src} width={w} height={h} clipPath={`url(#cup${i})`}/>
       {mug&&mug!=="블루"&&<path d={cup} fillRule="evenodd" style={{mixBlendMode:"color"}} fill={mug==="세이지"?"#75a384":"#ce6848"}/>}
     </g>:<g clipPath={`url(#patch${i})`}>
       <svg x={cx-36} y={edge-25} width="100" height="75" viewBox={i?"382 628 25 75":"779 444 11 75"} preserveAspectRatio="none">
         <image href={import.meta.env.BASE_URL+src} width={w} height={h}/>
       </svg>
       {i===1&&<rect x="408" y="631" width="50" height="21" fill="#ba997d" opacity=".85"/>}
       {i===1&&<svg x="407" y="671" width="56" height="19" viewBox="442 686 24 18" preserveAspectRatio="none">
         <image href={import.meta.env.BASE_URL+src} width={w} height={h}/>
       </svg>}
       <ellipse cx={cx+6} cy={cy} rx={i?20:34} ry="4" fill="#60341c" opacity=".14"/>
     </g>}
   </svg>
 </div>);
}

// A tap still opens the timer. Dragging lifts the cup until release.
export function useCup(){
 const drag=useRef<{x:number;y:number;id:number;desk:HTMLElement}|undefined>(undefined);
 const lifted=useRef(false);
 function finish(e:PointerEvent){
   const start=drag.current;
   if(start?.id!==e.pointerId)return;
   drag.current=undefined;
   const desk=start.desk;
   desk.removeAttribute("data-lifting");
   desk.style.setProperty("--cup-x","0px");
   desk.style.setProperty("--cup-y","0px");
   setTimeout(()=>{if(!desk.hasAttribute("data-lifting"))desk.removeAttribute("data-held")},255);
 }
 return {
   onPointerDown(e:PointerEvent<HTMLButtonElement>){
     if(!e.isPrimary||e.button!==0)return;
     lifted.current=false;
     drag.current={id:e.pointerId,x:e.clientX,y:e.clientY,desk:e.currentTarget.closest<HTMLElement>(".desk-art")!};
     e.currentTarget.setPointerCapture(e.pointerId);
   },
   onPointerMove(e:PointerEvent){
     const start=drag.current;
     if(start?.id!==e.pointerId)return;
     const x=e.clientX-start.x,y=e.clientY-start.y;
     if(!lifted.current&&Math.hypot(x,y)<7)return;
     lifted.current=true;
     const desk=start.desk;
     desk.dataset.held="";
     desk.dataset.lifting="";
     desk.style.setProperty("--cup-x",Math.max(-innerWidth*.15,Math.min(innerWidth*.055,x))+"px");
     desk.style.setProperty("--cup-y",Math.max(-innerHeight*.16,Math.min(-5,y))+"px");
   },
   onPointerUp:finish,onPointerCancel:finish,onLostPointerCapture:finish,
   onClickCapture(e:React.MouseEvent){if(lifted.current&&e.detail)e.stopPropagation();lifted.current=false}
 };
}
