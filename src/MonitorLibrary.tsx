import {useState,type ReactNode} from "react";
import {Folder,FolderPlus,History,Pencil,Star,Trash2} from "lucide-react";
import {drafts,recovered,useDesk} from "./tools/drafts";
import {apps,toolEditors,type AppInfo} from "./data";
import {matchesApp} from "./appSearch.mjs";

export type AppFolder={name:string;ids:string[]};
export type LibraryProps={
 recent:AppInfo[];folders:AppFolder[];saveFolders:(items:AppFolder[])=>void;
 pinned:AppInfo[];onPin:(id:string)=>void;link:(app:AppInfo)=>ReactNode;
};
type Props=LibraryProps&{query:string;clear:()=>void};

export function MonitorLibrary({recent,folders,saveFolders,pinned,onPin,link,query,clear}:Props){
 useDesk();
 const last=[...drafts.keys()].at(-1);
 const resume=last&&toolEditors.find(app=>app.symbol===last);
 const [tab,show]=useState("전체");
 const [index,select]=useState(0);
 const [draft,edit]=useState<AppFolder|null>(null);
 const [creating,create]=useState(false);
 const [confirm,ask]=useState(false);
 const folder=folders[index];
 const inFolder=tab==="폴더";
 const name=draft?.name.trim();
 const duplicate=folders.some((f,i)=>f.name===name&&(creating||i!==index));
 const ordered=[...pinned,...apps.filter(a=>!pinned.includes(a))];
 const list=tab==="최근"?recent:inFolder?ordered.filter(a=>folder?.ids.includes(a.id)):
   ordered.filter(a=>tab==="전체"||a.category===tab);
 const results=list.filter(a=>matchesApp(a,query));
 function begin(newFolder:boolean){
   clear();create(newFolder);edit(newFolder?{name:"",ids:[]}:folder);ask(false);
 }
 function changeTab(t:string){show(t);edit(null);ask(false);if(draft)clear()}
 return <>
  <nav aria-label="앱 분류">
    {["전체",...new Set(apps.map(a=>a.category)),"최근","폴더"].map(t=>
      <button key={t} aria-pressed={tab===t} onClick={()=>changeTab(t)}>
        {t==="최근"?<History/>:t==="폴더"?<Folder/>:null}{t}
      </button>)}
  </nav>
  {draft?<form className="folder-form" onSubmit={e=>{
    e.preventDefault();
    if(!name||duplicate||!draft.ids.length||confirm)return;
    const next={...draft,name};
    saveFolders(creating?[...folders,next]:folders.map((f,i)=>i===index?next:f));
    if(creating)select(folders.length);
    edit(null);
  }}>
    <input aria-label="폴더 이름" placeholder="폴더 이름" maxLength={24} value={draft.name}
      onChange={e=>edit({...draft,name:e.target.value})}/>
    <p role="status">{duplicate?"이미 있는 이름이에요.":"폴더에 담을 앱을 골라 주세요."}</p>
    <fieldset aria-label="앱 선택">{apps.map(a=><label key={a.id}>
      <input type="checkbox" checked={draft.ids.includes(a.id)} onChange={e=>edit({...draft,
        ids:e.target.checked?[...draft.ids,a.id]:draft.ids.filter(id=>id!==a.id)})}/>{a.name}
    </label>)}</fieldset>
    {confirm?<footer>
      <span>앱은 그대로 두고 폴더만 삭제할까요?</span>
      <button type="button" onClick={()=>ask(false)}>취소</button>
      <button type="button" onClick={()=>{saveFolders(folders.filter((_,i)=>i!==index));select(0);edit(null);ask(false)}}>삭제</button>
    </footer>:<footer>
      {!creating&&<button type="button" aria-label="폴더 삭제" onClick={()=>ask(true)}><Trash2/></button>}
      <button type="button" onClick={()=>edit(null)}>취소</button>
      <button disabled={!name||duplicate||!draft.ids.length} type="submit">저장</button>
    </footer>}
  </form>:<>
    {inFolder&&<section className="folder-bar">
      {folder&&<>
        <select aria-label="폴더 목록" value={index} onChange={e=>{select(Number(e.target.value));clear()}}>
          {folders.map((f,i)=><option key={f.name} value={i}>{f.name} · {f.ids.length}</option>)}
        </select>
        <button aria-label="폴더 편집" onClick={()=>begin(false)}><Pencil/></button>
      </>}
      <button onClick={()=>begin(true)}><FolderPlus/>새 폴더</button>
    </section>}
    {results.length>0?<><p className="pin-help">{!query&&resume&&last&&(tab==="전체"||tab==="최근")?<button className="resume-work" onClick={()=>{recovered.add(last);location.hash="#/tools/"+last}}><History/> {resume.name} 이어서 작업 →</button>:tab==="최근"?"최근에 연 앱부터 보여요.":inFolder?"별을 눌러 내 앱에 담을 수 있어요.":"내 앱 첫 4개가 모니터에 표시돼요."}</p>
      <ol>{results.map(app=><li key={app.id}>{link(app)}
        <button className="pin-app" aria-pressed={pinned.includes(app)}
          aria-label={app.name+(pinned.includes(app)?" 내 앱에서 빼기":" 내 앱에 담기")}
          onClick={()=>onPin(app.id)}><Star fill={pinned.includes(app)?"currentColor":"none"}/></button>
      </li>)}</ol></>:<p role="status">{!list.length?(inFolder?"함께 쓰는 앱을 폴더에 모아 보세요.":"아직 미노팩에서 연 앱이 없어요."):"일치하는 앱이 없어요."}
        {" "}<button onClick={()=>changeTab("전체")}>전체 앱 보기</button></p>}
  </>}
 </>;
}
