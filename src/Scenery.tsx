import {useState} from "react";
import {Eye,RotateCcw,TrainFront,Car,Ship,BatteryMedium} from "lucide-react";
import {defaults,readScenery,times,seasons,skies} from "./scenery.mjs";
import type {usePanel} from "./Panel";
import "./scenery.css";

const key="minopack:scenery:v1";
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
  const {value:v,update,failed}=settings;
  const options=[
    ["time","시간대",times],["season","계절",seasons],["weather","날씨",skies]
  ] as const;
  const toggles=[
    ["train","기차",TrainFront],["cars","자동차",Car],["ferry","유람선",Ship],["power","저전력",BatteryMedium]
  ] as const;
  return <section className="settings-section scenery" aria-label="서울 배경">
    <div className="scenery-title">
      <h2>서울 배경</h2>
      <button className="button" onClick={preview}><Eye/>미리보기</button>
    </div>
    <p>자동으로 두면 서울의 시간과 계절, 날씨를 따라가요. 배경을 바꿔도 시계와 날씨 정보는 실제 서울 기준이에요.</p>
    <div className="scene-picks">
      {options.map(([id,label,choices])=><label key={id}>{label}
        <select value={v[id]} onChange={e=>update({[id]:e.target.value})}>
          {choices.map(item=><option key={item}>{item}</option>)}
        </select>
      </label>)}
    </div>
    <div className="scene-sliders">
      <label>배경 밝기<output>{v.brightness}%</output>
        <input type="range" aria-label="배경 밝기" min="45" max="120" value={v.brightness} onChange={e=>update({brightness:e.target.valueAsNumber})}/>
      </label>
      <label>패널 불투명도<output>{panel.v.opacity}%</output>
        <input type="range" aria-label="패널 불투명도" min="30" max="100" value={panel.v.opacity} onChange={e=>panel.set({...panel.v,opacity:e.target.valueAsNumber})}/>
      </label>
    </div>
    <div className="motion-options" role="group" aria-label="움직임">
      <strong>움직임</strong>
      {([["auto","기본"],["calm","잔잔하게"],["off","정지"]]).map(([mode,label])=>
        <button key={mode} aria-pressed={v.motion===mode} onClick={()=>update({motion:mode})}>{label}</button>)}
    </div>
    <div className="scene-switches">
      {toggles.map(([id,label,Icon])=><button key={id} role="switch" aria-checked={v[id]} onClick={()=>update({[id]:!v[id]})}>
        <Icon/>{label}<i/>
      </button>)}
    </div>
    <p>저전력은 물결과 강수 효과를 줄이고 구름을 멈춰요. 기기의 동작 줄이기 설정이 우선해요.</p>
    <div className="scene-foot">
      <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo · 15분마다 갱신</a>
      <button onClick={()=>{update(defaults);panel.set({...panel.v,opacity:61})}}><RotateCcw/>기본값 복원</button>
    </div>
    {failed && <p role="alert">배경 설정을 이 기기에 저장하지 못했어요.</p>}
  </section>;
}
