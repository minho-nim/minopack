import {useCup} from "./DeskMotion";
import {coolingTime,warmth} from "./coffee.mjs";
import {useRef,useEffect,useState,type RefObject} from "react";
import {Coffee,Pause,Play,RotateCcw,X} from "lucide-react";
import {clockText,durations,left,readFocus,toggleFocus} from "./focus.mjs";

const key="minopack:focus:v1";
function restore(){
  try{return readFocus(JSON.parse(sessionStorage.getItem(key)??"null"),Date.now())}
  catch{return readFocus(null,Date.now())}
}

type FocusProps={
  presetPicker:React.ReactNode;
  dialog:RefObject<HTMLDialogElement|null>;
  light:boolean;
  setLight:(value:boolean)=>void;
  onRunning:(value:boolean)=>void;
};
export function FocusCup({presetPicker,dialog,light,setLight,onRunning}:FocusProps){
  const cup=useCup();
  const steam=useRef<SVGSVGElement>(null);
  useEffect(()=>{
    const el=steam.current!;
    let started:number|undefined;
    let timer:number;
    function cool(){
      clearTimeout(timer);
      if(document.hidden||!document.body.classList.contains("at-desk"))return;
      const now=Date.now();
      started??=now;
      const age=now-started;
      el.style.setProperty("--heat",String(warmth(age)));
      if(age>=coolingTime){el.style.display="none";return}
      timer=window.setTimeout(cool,Math.min(15000,coolingTime-age));
    }
    const observer=new MutationObserver(cool);
    observer.observe(document.body,{attributes:true,attributeFilter:["class"]});
    document.addEventListener("visibilitychange",cool);
    cool();
    return ()=>{observer.disconnect();clearTimeout(timer);document.removeEventListener("visibilitychange",cool)};
  },[]);
  const [timer,setTimer]=useState(restore);
  const [now,tick]=useState(Date.now);
  const remaining=left(timer,now);
  const done=!remaining;
  const running=!!timer.end&&!done;
  useEffect(()=>onRunning(running),[running,onRunning]);
  const idle=!timer.end&&remaining===timer.minutes*60000;
  const text=clockText(remaining);
  function save(next:typeof timer){
    tick(Date.now());
    setTimer(next);
    try{sessionStorage.setItem(key,JSON.stringify(next))}catch{/* The timer stays in memory. */}
  }
  useEffect(()=>{
    if(!timer.end)return;
    let handle:number;
    function sync(){
      clearTimeout(handle);
      if(document.hidden || !document.body.classList.contains("at-desk"))return;
      const current=Date.now();
      tick(current);
      const ms=left(timer,current);
      if(ms>0)handle=window.setTimeout(sync,ms%1000||1000);
    }
    const observer=new MutationObserver(sync);
    observer.observe(document.body,{attributes:true,attributeFilter:["class"]});
    document.addEventListener("visibilitychange",sync);
    sync();
    return ()=>{clearTimeout(handle);observer.disconnect();document.removeEventListener("visibilitychange",sync)};
  },[timer]);
  return <>
    <button {...cup} className="object cup" aria-label="집중 타이머 열기" aria-haspopup="dialog"
      data-running={running} onClick={()=>dialog.current?.showModal()}>
      <span data-active={!idle}>{idle?"집중 타이머":done?"집중 완료":(running?"":"일시정지 ")+text}</span>
      <svg ref={steam} className="steam" aria-hidden="true" viewBox="0 0 44 72">
        <path d="M14 70C29 51 1 48 12 29Q23 16 16 7"/>
        <path d="M29 69C13 54 42 40 29 25Q22 17 30 4"/>
      </svg>
    </button>
    <dialog className="focus-cup" ref={dialog} aria-label="집중 타이머"
      onClick={e=>{if(e.target===e.currentTarget)dialog.current?.close()}}>
      <header><Coffee/><strong>집중 타이머</strong>
        <button aria-label="타이머 닫기" onClick={()=>dialog.current?.close()}><X/></button>
      </header>
      <p role="status">{done?"집중을 마쳤어요. 잠깐 쉬어 가요.":running?"작업실을 나가도 이 탭에서 계속돼요.":idle?"집중할 시간을 골라 보세요.":"잠시 멈췄어요."}</p>
      <time role="timer">{text}</time>
      <progress value={timer.minutes*60000-remaining} max={timer.minutes*60000} aria-label="집중 진행률"/>
      {presetPicker}
      <label><input type="checkbox" checked={light} onChange={e=>setLight(e.target.checked)}/>집중 중 스탠드 밝히기</label>
      <footer>
        {idle||done?durations.map(minutes=><button key={minutes} aria-pressed={minutes===timer.minutes}
          onClick={()=>save(readFocus({minutes},Date.now()))}>{minutes}분</button>):
          <button aria-label="타이머 초기화" onClick={()=>save(readFocus({minutes:timer.minutes},Date.now()))}><RotateCcw/></button>}
        <button className="focus-toggle" onClick={()=>save(toggleFocus(timer,Date.now()))}>
          {running?<Pause/>:<Play/>}{running?"일시정지":idle?"시작":done?"다시 시작":"계속"}
        </button>
      </footer>
    </dialog>
  </>;
}
