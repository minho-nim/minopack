import {useRef,useState,type ReactNode} from "react";
import {RiverMark} from "./HomeIdentity";
import {ArrowUpRight,X} from "lucide-react";
import {apps,type AppInfo} from "./data";
import {companion,demo,searchApps} from "./appSearch.mjs";
import "./quickLaunch.css";

type Props={
  recent:AppInfo[];
  pinned:AppInfo[];
  lastDemo?:boolean;
  icon:(app:AppInfo)=>ReactNode;
  launch:(id:string,sample:boolean)=>void;
  clear:()=>void;
};
export function openLauncher(){
  const dialog=document.querySelector<HTMLDialogElement>("#launcher");
  if(!dialog)return;
  const viewport=window.visualViewport;
  function fit(){
    dialog?.style.setProperty("--visible-height",(viewport?.height??innerHeight)+"px");
  }
  fit();
  viewport?.addEventListener("resize",fit);
  dialog.addEventListener("close",()=>viewport?.removeEventListener("resize",fit),{once:true});
  dialog.showModal();
  dialog?.querySelector("input")?.focus();
}
export function QuickLaunch({recent,pinned,lastDemo,icon,launch,clear}:Props){
  const [query,setQuery]=useState("");
  const field=useRef<HTMLInputElement>(null);
  const results=useRef<HTMLDivElement>(null);
  const key=query.trim();
  const next=companion(apps,recent[0]?.id);
  const list=key ? searchApps(apps,key) : [...new Set([...pinned,...apps])]
    .filter(a=>!recent.includes(a) && next?.app!==a);
  const sampleFirst=/샘플|데모|둘러보기/.test(key);
  function row(a:AppInfo,hint=a.short,sample=false){
    return <a key={a.id+sample} href={a.url+(sample?demo.suffix:"")} target={a.id.startsWith("tool-") ? undefined : "_blank"}
      rel="noopener noreferrer" onClick={()=>launch(a.id,sample)}>
      {icon(a)}<span><strong>{a.name}</strong><small>{sample?demo.label:hint}</small></span>
      <ArrowUpRight aria-hidden="true"/>
    </a>;
  }
  function reset(){
    setQuery("");
    field.current?.focus();
    results.current?.scrollTo(0,0);
  }
  return <dialog id="launcher" aria-label="빠른 실행" onClose={()=>{setQuery("");results.current?.scrollTo(0,0)}}
    onClick={e=>{if(e.target===e.currentTarget)e.currentTarget.close()}}
    onKeyDown={e=>{
      if(e.nativeEvent.isComposing || e.keyCode===229 || e.altKey || e.metaKey || e.ctrlKey)return;
      const links=Array.from(results.current!.querySelectorAll("a"));
      if(e.target===field.current && e.key==="Enter"){
        e.preventDefault();
        if(!e.repeat)links[0]?.click();
      }
      if(e.key==="ArrowDown" || e.key==="ArrowUp"){
        const i=links.indexOf(e.target as HTMLAnchorElement);
        if(i<0 && e.target!==field.current)return;
        e.preventDefault();
        const n=i<0 && e.key==="ArrowUp"?links.length-1:i+(e.key==="ArrowDown"?1:-1);
        (links[n]??field.current)?.focus();
      }
    }}>
    <div className="finder">
      <div className="finder-input">
        <RiverMark/>
        <input ref={field} aria-label="이름이나 할 일로 앱 찾기" placeholder="앱 이름이나 할 일 검색" enterKeyHint="go"
          value={query} onChange={e=>{setQuery(e.target.value);results.current?.scrollTo(0,0)}}/>
        {query && <button aria-label="검색어 지우기" onClick={reset}><X/></button>}
        <button onClick={e=>e.currentTarget.closest("dialog")?.close()}>닫기</button>
      </div>
      <div ref={results} className="finder-list">
        {!key && recent.length>0 && <>
          <h2>최근 실행<button onClick={()=>{clear();field.current?.closest("dialog")?.close()}}>기록 지우기</button></h2>
          {row(recent[0],recent[0].short,lastDemo)}
          {recent.slice(1).filter(a=>a!==next?.app).map(a=>row(a))}
          {next && <><h2>{next.app.id==="nutrifit"?next.label:"이어서 하기"}</h2>{row(next.app,next.app.id==="nutrifit"?"앱에서 ‘식사 기록하기’ 선택":next.label)}</>}
        </>}
        {list.length>0 && <h2 role="status">{key?"검색 결과":recent.length?"다른 앱":"전체 앱"}</h2>}
        {list.map(a=>{
          if(!key || a.id!==demo.id)return row(a);
          const rows=[row(a),row(a,demo.label,true)];
          return sampleFirst?rows.reverse():rows;
        })}
        {!list.length && key && <div className="finder-empty" role="status">
          일치하는 앱이 없어요.
          <button onClick={reset}>다시 검색</button>
        </div>}
      </div>
    </div>
  </dialog>;
}
