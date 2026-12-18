import {keys} from "./backup.mjs";
import {useEffect,useRef,useState} from "react";
import {Eye,RotateCcw,ChevronDown,Sun,Wind,TrainFront} from "lucide-react";
import {defaults,readScenery,times,seasons,skies} from "./scenery.mjs";
import {originalPanel,type usePanel} from "./Panel";
import "./scenery.css";

const key=keys.scene;
export type Scenery = typeof defaults;
export function useScenery(){
  const [value,set]=useState(()=>{
    try {
      return readScenery(JSON.parse(localStorage.getItem(key) || "null"),localStorage.getItem("minopack:motion"));
    } catch {return defaults}
  });
  const [failed,fail]=useState(false);
  function update(change:Partial<Scenery>){
    const next={...value,...change};
    set(next);
    try {localStorage.setItem(key,JSON.stringify(next));fail(false)}
    catch {fail(true)}
  }
  return {value,update,failed};
}

export function SceneryControls({settings,panel,preview}:{
  settings:ReturnType<typeof useScenery>;
  panel:ReturnType<typeof usePanel>;
  preview:()=>void;
}){
  const {value:v,failed}=settings;
  const light=useRef<HTMLDetailsElement>(null);
  useEffect(()=>{
    const section=light.current!;
    const observer=new IntersectionObserver(([entry])=>{
      section.toggleAttribute("data-offscreen",!entry.isIntersecting);
    });
    observer.observe(section);
    return ()=>observer.disconnect();
  },[]);
  function update(change:Partial<Scenery>){setUndo(null);settings.update(change)}
  const [undo,setUndo]=useState<{scene:Scenery;opacity:number} | null>(null);
  function reset(){
    setUndo({scene:v,opacity:panel.v.opacity});
    settings.update(defaults);
    panel.set({...panel.v,opacity:originalPanel.opacity});
  }
  function restore(){
    if (!undo) return;
    settings.update(undo.scene);
    panel.set({...panel.v,opacity:undo.opacity});
    setUndo(null);
  }
  const options=[
    ["time","시간대",times],["season","계절",seasons],["weather","날씨",skies]
  ] as const;
  const traffic=[["train","기차"],["cars","자동차"],["ferry","유람선"],["aircraft","비행기"]] as const;
  const modes=[["auto","기본"],["calm","잔잔하게"],["off","정지"]] as const;
  const visible=traffic.filter(([key])=>v[key]).map(([,name])=>name);
  const movement=modes.find(([key])=>key===v.motion)?.[1];
  const automatic=options.every(([key])=>v[key]==="자동");
  return <section className="settings-section scenery" aria-label="서울 배경">
    <div className="scenery-title">
      <h2>서울 배경</h2>
      <button className="button" onClick={preview}><Eye/>미리보기</button>
    </div>
    <div className="scene-sync">
      {automatic ? <span>서울의 시간과 계절, 날씨를 따라가요.</span> : <>
        <span>시계와 날씨 정보는 서울 기준이에요.</span>
        <button onClick={()=>update({time:"자동",season:"자동",weather:"자동"})}>모두 자동</button>
      </>}
    </div>
    <div className="scene-picks">
      {options.map(([id,label,choices])=><label key={id}>{label}
        <select value={v[id]} onChange={e=>update({[id]:e.target.value})}>
          {choices.map(item=><option key={item}>{item}</option>)}
        </select>
        <ChevronDown aria-hidden="true"/>
      </label>)}
    </div>
    <details ref={light} className="scene-light">
      <summary><Sun/>밝기와 불투명도<small>{v.brightness}% · {panel.v.opacity}%</small><ChevronDown/></summary>
      <div className="scene-sliders">
        <label>배경 밝기<output>{v.brightness}%</output>
          <input type="range" aria-label="배경 밝기" min="45" max="120" value={v.brightness} onChange={e=>update({brightness:e.target.valueAsNumber})}/>
        </label>
        <label>패널 불투명도<output>{panel.v.opacity}%</output>
          <input type="range" aria-label="패널 불투명도" min="30" max="100" value={panel.v.opacity} onChange={e=>{setUndo(null);panel.set({...panel.v,opacity:e.target.valueAsNumber})}}/>
        </label>
      </div>
    </details>
    <details className="scene-motion">
      <summary><Wind/>움직임<small>{movement}{v.power && " · 저전력"}</small><ChevronDown/></summary>
      <div className="motion-options" role="group" aria-label="움직임">
        {modes.map(([mode,label])=>
          <button key={mode} aria-pressed={v.motion===mode} onClick={()=>update({motion:mode})}>{label}</button>)}
      </div>
      <button role="switch" aria-checked={v.power} onClick={()=>update({power:!v.power})}>저전력<i/></button>
      {v.power && <small>12초 동안 조작이 없으면 배경 움직임을 잠시 멈춰요.</small>}
      <p>저전력을 켜면 구름이 멈추고 물결과 빗방울, 눈송이가 줄어들어요.</p>
      <p className="reduce-note">기기에서 동작 줄이기가 켜져 있어요.</p>
    </details>
    <details className="scene-traffic">
      <summary><TrainFront/>교통수단<small>{visible.length===traffic.length ? "모두 표시" : visible.join(" · ") || "모두 숨김"}</small><ChevronDown/></summary>
      <div className="scene-switches">
        {traffic.map(([id,label])=><button key={id} role="switch" aria-checked={v[id]} onClick={()=>update({[id]:!v[id]})}>
          {label}<i/>
        </button>)}
      </div>
    </details>
    <div className="scene-foot">
      <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">날씨 출처 · Open-Meteo</a>
      <button onClick={undo ? restore : reset}><RotateCcw/>{undo ? "복원 취소" : "기본값 복원"}</button>
    </div>
    {(failed || panel.saveFailed) && <p role="alert">이 기기에 저장하지 못했어요. 새로고침하면 변경한 설정이 사라질 수 있어요.</p>}
  </section>;
}
