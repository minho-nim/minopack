import {useState,useEffect,type RefObject} from "react";
import {Bookmark,ChevronLeft,ChevronRight,Plus,X} from "lucide-react";
import {keys,replaceSettings,validBookmark} from "./backup.mjs";

function load(){
  try{
    const raw=localStorage.getItem(keys.note)??"";
    const index=Number(localStorage.getItem(keys.bookmark)??-1);
    return {pages:raw.split("\f"),pin:validBookmark(raw,index)?index:-1,failed:false};
  }catch{return {pages:[""],pin:-1,failed:true}}
}

type Props={dialog:RefObject<HTMLDialogElement|null>;mark:(value:string)=>void};
export function Notebook({dialog,mark}:Props){
  const [book,setBook]=useState(load);
  const {pages,pin,failed}=book;
  const [sheet,turn]=useState(Math.max(pin,0));
  const [saved,setSaved]=useState(false);
  const indicator=pin>=0?"pinned":pages.some(p=>p.trim())?"written":"empty";
  useEffect(()=>mark(indicator),[mark,indicator]);

  function save(next:string[],index=pin){
    if(!next[index]?.trim())index=-1;
    const raw=next.join("\f");
    try{
      if(index===pin&&!failed)localStorage.setItem(keys.note,raw);
      else replaceSettings(localStorage,[[keys.bookmark,index<0?null:String(index)],[keys.note,raw]]);
      setBook({pages:next,pin:index,failed:false});
      setSaved(true);
    }catch{setBook({pages:next,pin:index,failed:true})}
  }
  function add(){
    const blank=pages.findIndex(p=>!p.trim());
    if(blank>=0){turn(blank);return}
    save([...pages,""]);
    turn(pages.length);
  }
  return <dialog className="notebook" ref={dialog} aria-label="작업실 메모"
    onClose={()=>{if(pin>=0)turn(pin)}}
    onClick={e=>{if(e.target===e.currentTarget&&!failed)dialog.current?.close()}}>
    <header><strong>작업실 메모</strong>
      <button aria-label="메모 닫기" onClick={()=>dialog.current?.close()}><X size={20}/></button>
    </header>
    <section>
      <select aria-label="메모 목록" value={sheet} onChange={e=>turn(Number(e.target.value))}>
        {pages.map((page,i)=><option key={i} value={i}>
          {i===pin?"고정 · ":""}{i+1}. {Array.from(page.trim().split("\n",1)[0].slice(0,80)).slice(0,32).join("")||"빈 페이지"}
        </option>)}
      </select>
      <button className="bookmark" aria-pressed={sheet===pin}
        aria-label={sheet===pin?"고정 해제":"이 장 고정"} disabled={!pages[sheet].trim()}
        onClick={()=>save(pages,pin===sheet?-1:sheet)}>
        <Bookmark size={17} fill={sheet===pin?"currentColor":"none"}/>{sheet===pin?"고정됨":"고정"}
      </button>
    </section>
    <textarea key={sheet} autoFocus aria-label="메모 내용" placeholder="떠오른 생각을 적어 보세요."
      value={pages[sheet]} onChange={e=>{
        const next=pages.slice();
        next[sheet]=e.target.value.replaceAll("\f","\n");
        save(next);
      }}/>
    <nav className="sheet-nav" aria-label="메모 페이지">
      <button aria-label="이전 장" disabled={!sheet} onClick={()=>turn(sheet-1)}><ChevronLeft/></button>
      <span aria-live="polite">{sheet+1} / {pages.length}</span>
      <button aria-label="다음 장" disabled={sheet===pages.length-1} onClick={()=>turn(sheet+1)}><ChevronRight/></button>
      <button aria-label="새 장" onClick={add}><Plus size={18}/>새 장</button>
    </nav>
    <small role="status">{failed?"저장하지 못했어요. 닫기 전에 내용을 복사해 주세요.":
      pin>=0?(pin+1)+"장을 고정했어요. 다음에 이 장부터 열려요.":
      saved?"이 기기에 저장했어요.":"이 브라우저에 자동 저장돼요."}</small>
  </dialog>;
}
