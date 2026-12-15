import {useEffect,useState} from "react";
import {Dumbbell,Utensils,Wallet} from "lucide-react";
import {apps} from "./data";
import {today,preference,storageKeys,readSummary} from "./daily.mjs";

const options=[
  {id:"valumin",label:"구매",unit:"원",icon:Wallet},
  {id:"nutrifit",label:"식단",unit:"kcal",icon:Utensils},
  {id:"musclemap",label:"운동",unit:"분",icon:Dumbbell}
];
function choices():string[]{
  try{
    const value=JSON.parse(localStorage.getItem(preference)??"[]");
    return options.filter(o=>Array.isArray(value)&&value.includes(o.id)).map(o=>o.id);
  }catch{return []}
}
export function useDaily(){
  const [enabled,set]=useState(choices);
  const [failed,fail]=useState(false);
  useEffect(()=>{
    function sync(e:StorageEvent){if(!e.key||e.key===preference)set(choices())}
    window.addEventListener("storage",sync);
    return ()=>window.removeEventListener("storage",sync);
  },[]);
  const controls=<fieldset className="daily-settings">
    <legend>오늘의 기록</legend>
    <p>선택한 앱의 기록을 이 브라우저에서만 읽어요. 서울 기준으로 합산하며 백업에는 포함하지 않아요.</p>
    <div>{options.map(({id,label})=><label key={id}>
      <input type="checkbox" checked={enabled.includes(id)} onChange={e=>{
        const next=e.target.checked?[...enabled,id]:enabled.filter(k=>k!==id);
        set(next);
        try{localStorage.setItem(preference,JSON.stringify(next));fail(false)}catch{fail(true)}
      }}/><span>{label}<small>{apps.find(a=>a.id===id)!.name}</small></span>
    </label>)}</div>
    {failed&&<p role="alert">설정을 저장하지 못했어요. 새로고침하면 이전 설정으로 돌아가요.</p>}
  </fieldset>;
  return {enabled,controls};
}

type Value=Awaited<ReturnType<typeof readSummary>>|"error";
export function Daily({enabled,launch}:{enabled:string[],launch:(id:string)=>void}){
  const [results,set]=useState<Record<string,Value>>({});
  useEffect(()=>{
    let version=0;
    function refresh(){
      const seq=++version;
      if(document.hidden)return;
      const day=today();
      for(const id of enabled){
        const apply=(result:Value)=>{
          if(seq===version)set(prev=>({...prev,[id]:result}));
        };
        readSummary(id,day).then(apply,()=>apply("error"));
      }
    }
    function changed(e:StorageEvent){if(!e.key||Object.values(storageKeys).includes(e.key))refresh()}
    refresh();
    let timer:number;
    function schedule(){
      timer=window.setTimeout(()=>{refresh();schedule()},60000-Date.now()%60000);
    }
    schedule();
    window.addEventListener("focus",refresh);
    document.addEventListener("visibilitychange",refresh);
    window.addEventListener("storage",changed);
    return ()=>{
      version++;clearTimeout(timer);
      window.removeEventListener("focus",refresh);
      document.removeEventListener("visibilitychange",refresh);
      window.removeEventListener("storage",changed);
    };
  },[enabled]);
  return <section className="daily-strip" aria-label="오늘의 기록">
    {options.filter(o=>enabled.includes(o.id)).map(({id,label,icon:Icon,unit})=>{
      const app=apps.find(a=>a.id===id)!;
      const value=results[id];
      const metric=value===undefined?"확인 중":value==="error"?"확인 불가":!value?"기록 없음":
        id==="musclemap"&&!value.total?value.count+"회":value.total.toLocaleString("ko-KR")+(unit==="kcal"?" ":"")+unit;
      return <a key={id} href={app.url} target="_blank" rel="noopener noreferrer" onClick={()=>launch(id)}
        aria-label={`오늘 ${label} ${metric}, ${app.name} 새 탭에서 열기`}>
        <span><Icon/>오늘 {label}</span><strong>{metric}</strong>
      </a>
    })}
  </section>;
}
