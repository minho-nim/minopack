import {useEffect,useState} from "react";
import "./landmarks.css";

export function Landmarks({train}:{train:boolean}){
  const [note,show]=useState("");
  useEffect(()=>{
    if(!note)return;
    const timer=setTimeout(()=>show(""),4300);
    return ()=>clearTimeout(timer);
  },[note]);
  useEffect(()=>{
    function select(event:MouseEvent){
      const carriage=event.target instanceof Element && event.target.closest(".commuter");
      if(carriage) show(carriage.classList.contains("outbound")
        ?"4호선 · 이촌역 방향으로 한강을 건너는 중"
        :"4호선 · 동작역 방향으로 한강을 건너는 중");
    }
    if(train) document.addEventListener("click",select);
    return ()=>document.removeEventListener("click",select);
  },[train]);
  return <div className="landmarks">
    <button className="tower-spot" aria-label="남산서울타워 정보"
      onClick={()=>show("남산서울타워 · 남산 정상에 세워진 높이 236.7m의 전파탑")}/>
    {train && <button className="rail-spot" aria-label="동작대교 열차 정보"
      onClick={()=>show("동작대교 · 4호선이 동작역과 이촌역 사이를 오가요")}/>}
    <output aria-live="polite">{note}</output>
  </div>;
}
