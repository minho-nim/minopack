import {concept,IdentityTime} from "./HomeIdentity";
import {useState,useRef,type ReactNode} from "react";
import {ChevronLeft,ChevronRight,X} from "lucide-react";
import {choices,homeOptions,monthGrid} from "./home.mjs";
import {atmosphere} from "./weather.mjs";

export type HomeOptions=ReturnType<typeof homeOptions>;
const presets=[
  {name:"기본",size:"보통",align:"가운데",placement:"아래"},
  {name:"풍경",size:"작게",align:"왼쪽",placement:"아래"},
  {name:"집중",size:"크게",align:"가운데",placement:"위"},
];
export function HomeSettings({value,save}:{value:HomeOptions;save:(v:HomeOptions)=>void}){
  const labels={start:"시작 화면",size:"시계 크기",align:"시계 위치",placement:"내 앱 위치"};
  return <section className="settings-section home-settings">
    <h2>홈 화면</h2>
    <p>다음에 미노팩을 열 때 처음 보일 화면을 선택하세요.</p>
    <label>시작 화면<select value={value.start} onChange={e=>save({...value,start:e.target.value})}>
      {choices.start.map(x=><option key={x}>{x}</option>)}</select></label>
    <div className="home-presets">
      {presets.map(({name,...preset})=><button key={name} onClick={()=>save({...value,...preset})}
        aria-pressed={preset.align===value.align&&preset.size===value.size&&preset.placement===value.placement}>
        <span aria-hidden="true" data-layout={name}><b>10:24</b><i/></span>{name}
      </button>)}
    </div>
    {(["size","align","placement"] as const).map(k=><label key={k}>{labels[k]}
      <select value={value[k]} onChange={e=>save({...value,[k]:e.target.value})}>
        {choices[k].map(x=><option key={x}>{x}</option>)}
      </select></label>)}
  </section>
}

export function HomeClock({now,date,time,weather,hours}:{now:number;date:string;time:string;weather:ReactNode;hours:{time:number;label:string;code:number;temp:number}[]}){
  const dialog=useRef<HTMLDialogElement>(null);
  const [calendar,setCalendar]=useState(true);
  const [offset,move]=useState(0);
  const month=monthGrid(now,offset);
  function open(showCalendar:boolean){
    setCalendar(showCalendar);
    move(0);
    dialog.current?.showModal();
  }
  return <>
    <div className="home-clock">
      <button onClick={()=>open(true)} aria-label={date+" 달력 열기"}>{date}</button>
      <time dateTime={time} aria-label={time}>
        {concept?<IdentityTime time={time}/>:<>{time.slice(0,2)}<span className="clock-colon" aria-hidden="true">:</span>{time.slice(3)}</>}
      </time>
      <button onClick={()=>open(false)} title="서울 시간별 예보" aria-haspopup="dialog">서울 {weather}</button>
    </div>
    <dialog ref={dialog} className="clock-detail" aria-label={calendar?"서울 달력":"서울 시간별 예보"}
      onClick={e=>{if(e.target===e.currentTarget)dialog.current?.close()}}>
      <section>
        <header><h2>{calendar?"서울 달력":"서울 시간별 예보"}</h2>
          <button aria-label="닫기" onClick={()=>dialog.current?.close()}><X/></button></header>
        {calendar?<>
          <div className="month-nav"><button aria-label="이전 달" onClick={()=>move(offset-1)}><ChevronLeft/></button>
            <strong>{month.year}년 {month.month}월</strong>
            <button aria-label="다음 달" onClick={()=>move(offset+1)}><ChevronRight/></button></div>
          <div className="month-grid">
            {[..."일월화수목금토"].map(d=><b key={d}>{d}</b>)}
            {Array.from({length:month.count},(_,i)=><span key={i} style={i===0?{gridColumnStart:month.first+1}:undefined}
              aria-current={month.today===i+1?"date":undefined}>{i+1}</span>)}
          </div>
          <button className="today" onClick={()=>move(0)}>오늘 · {date}</button>
        </>:<>
          {hours.length?hours.map(h=><div key={h.time} className="forecast-row">
            <strong>{h.label}</strong><span>{atmosphere({weather_code:h.code}).kind||"정보 없음"}</span><b>{h.temp}°</b>
          </div>):<p>지금은 시간별 예보를 불러올 수 없어요.</p>}
          <a href="https://open-meteo.com/" target="_blank" rel="noopener noreferrer">날씨 제공 · Open-Meteo ↗</a>
        </>}
      </section>
    </dialog>
  </>
}
