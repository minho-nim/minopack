import {useState} from "react";
import {Check,Plus,Trash2,X} from "lucide-react";
import {finishes,presetLimit,readLevels,readStudio,wallpaper} from "./studioLevels.mjs";
import {MonitorWallpaper} from "./MonitorWallpaper";

type Room=ReturnType<typeof readStudio>;
type Props={room:Room;change:(next:Room)=>void;apply:(next:Room)=>void;close:()=>void;phase:string;failed:boolean};
export function RoomDesign({room,change,apply,close,phase,failed}:Props){
  const [library,show]=useState(false);
  const [name,setName]=useState("");
  const [remove,confirm]=useState("");
  const [status,say]=useState("");
  const {presets}=room;
  const duplicate=presets.some(p=>p.name===name.trim());
  const current=readLevels(room);
  return <article>
    <div><strong>작업실 꾸미기</strong>
      <button aria-label="꾸미기 닫기" onClick={close}><X/></button>
    </div>
    <nav aria-label="꾸미기 메뉴">
      {["디자인","내 프리셋"].map((label,i)=><button key={label} aria-pressed={library===!!i}
        onClick={()=>{show(!!i);confirm("");say("")}}>{label}</button>)}
    </nav>
    {!library ? <>
      {(Object.keys(finishes) as (keyof typeof finishes)[]).map(key=>{
        const label={mug:"머그잔",wood:"책상",screen:"바탕화면",prop:"노트"}[key];
        return <div key={key} role="group" aria-label={label}>
          <b>{label}</b>
          {finishes[key].map(value=><button key={value} data-finish={value}
            aria-pressed={(room[key]??finishes[key][0])===value}
            onClick={()=>change({...room,[key]:value})}>
              {key==="screen"&&value!=="자동"&&<MonitorWallpaper night={value==="밤"}/>}
              {value}</button>)}
        </div>;
      })}
      <button onClick={()=>change({...room,mug:undefined,wood:undefined,prop:undefined,screen:undefined})}>기본 디자인 복원</button>
    </> : <>
      <p>디자인과 조명, 커튼 위치를 함께 저장해요.</p>
      <form onSubmit={e=>{
        e.preventDefault();
        const title=name.trim();
        if(!title||duplicate||presets.length>=presetLimit)return;
        change({...room,presets:[...presets,{name:title,room:current}]});
        setName("");say(title+" 저장됨");
      }}>
        <input maxLength={18} value={name} aria-label="프리셋 이름" placeholder="예) 저녁 독서" onChange={e=>{setName(e.target.value);say("")}}/>
        <button disabled={!name.trim()||duplicate||presets.length>=presetLimit}><Plus/>저장</button>
      </form>
      <small role="status">{duplicate?"이미 사용 중인 이름이에요.":presets.length===presetLimit?"최대 6개까지 저장할 수 있어요.":status||presets.length+" / "+presetLimit}</small>
      {presets.map(p=>{
        const screen=wallpaper(p.room.screen,phase);
        return <div key={p.name} className="saved-room">
          {remove===p.name ? <>
            <span>{p.name} 삭제할까요?</span>
            <button onClick={()=>confirm("")}>취소</button>
            <button onClick={()=>{change({...room,presets:presets.filter(x=>x!==p)});confirm("");say(p.name+" 삭제됨")}}>삭제</button>
          </>:<>
            <button data-finish={screen} aria-label={p.name+" 적용"} onClick={()=>{
              apply({...p.room,presets});say(p.name+" 적용됨");confirm("");
            }}>
              <MonitorWallpaper night={screen==="밤"}/>
              <span>{p.name}<small>조명 {p.room.lamp}% · 커튼 닫힘 {p.room.curtain}%</small></span>
              {JSON.stringify(current)===JSON.stringify(p.room)&&<Check/>}
            </button>
            <button aria-label={p.name+" 삭제"} onClick={()=>confirm(p.name)}><Trash2/></button>
          </>}
        </div>;
      })}
    </>}
    {failed&&<small role="alert">기기에 저장하지 못했어요. 저장 공간을 확인해 주세요.</small>}
  </article>;
}
