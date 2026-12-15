import {matchesApp} from "./appSearch.mjs";
import {useLayoutEffect,useRef,useState,type ReactNode,type PointerEvent} from "react";
import {ChevronDown,ChevronUp,Star,Search,ArrowUpRight,LayoutGrid,Sun,X} from "lucide-react";
import {BoardDim,type usePanel} from "./Panel";
import {apps,type AppInfo} from "./data";
import "./board.css";

type Props={open:boolean,setOpen:(show:boolean)=>void,panel:ReturnType<typeof usePanel>,pinned:AppInfo[],widget:ReactNode,link:(app:AppInfo)=>ReactNode,still:boolean};
export function Board({open,setOpen,panel,pinned,widget,link,still}:Props){
  const sheet=useRef<HTMLDialogElement>(null);
  const field=useRef<HTMLInputElement>(null);
  const start=useRef<number|null>(null);
  const trigger=useRef<HTMLButtonElement>(null);
  const wasOpen=useRef(false);
  useLayoutEffect(()=>{
    const dialog=sheet.current!;
    if(open){
      if(!dialog.open) dialog.showModal();
      dialog.focus({preventScroll:true});
      dialog.scrollTop=0;
    } else if(wasOpen.current) {
      dialog.close();
      trigger.current?.focus({preventScroll:true});
    }
    wasOpen.current=open;
  },[open]);
  const [adjust,setAdjust]=useState(false);
  const [query,search]=useState("");
  const [offset,setOffset]=useState<number|null>(null);
  const skipClick=useRef(false);
  const remaining=apps.filter(a=>!pinned.includes(a));
  const groups=[{name:"즐겨찾기",items:pinned},...["생활","건강","도구","게임"].map(name=>({
    name,items:remaining.filter(a=>a.category===name)
  }))];
  const key=query.trim().toLowerCase();
  const matches=apps.filter(a=>matchesApp(a,key));
  function toggle(show:boolean, distance=0){
    const dialog=sheet.current!;
    const slide = !still && !matchMedia("(prefers-reduced-motion: reduce)").matches;
    const startEdge = show ? "calc(100% - "+distance+"px)" : distance+"px";
    const endEdge = show ? "0px" : "100%";
    if(show) setOpen(true);
    const done=()=>{if(!show) dialog.close()};
    if (slide) {
      const transition = dialog.animate(
        [{clipPath:"inset(0 0 "+startEdge+" 0)"},{clipPath:"inset(0 0 "+endEdge+" 0)"}],
        {duration:show?280:200,easing:"cubic-bezier(.2,.7,.3,1)"}
      );
      transition.onfinish=done;
    } else done();
  }
  function finish(e:PointerEvent<HTMLButtonElement>){
    if(start.current===null)return;
    const dy=e.clientY-start.current;
    start.current=null;
    setOffset(null);
    skipClick.current=Math.abs(dy)>6;
    if(e.type!=="pointercancel" && (open?-dy:dy)>52)toggle(!open,Math.min(innerHeight,Math.abs(dy)));
  }
  const grip=<button ref={open?undefined:trigger} type="button" className="board-grip" aria-expanded={open} aria-controls="board"
    aria-label={open?"대시보드 접기":"대시보드 펼치기"}
    onPointerDown={e=>{
      if(!e.isPrimary||e.button!==0)return;
      skipClick.current=false;
      start.current=e.clientY;
      e.currentTarget.setPointerCapture(e.pointerId);
    }}
    onPointerMove={e=>{
      if(start.current===null||!e.isPrimary)return;
      const distance=(open?-1:1)*(e.clientY-start.current);
      if(distance>5||offset!==null)setOffset(Math.max(0,Math.min(innerHeight,distance)));
    }}
    onPointerUp={finish} onPointerCancel={finish}
    onClick={e=>{if(!skipClick.current||e.detail===0)toggle(!open);skipClick.current=false}}>
    {open?<ChevronUp/>:<ChevronDown/>}{open?"접기":"대시보드"}
  </button>;
  return <>
    {!open&&grip}
    <dialog ref={sheet} id="board" aria-label="대시보드"
      data-still={still} data-pulling={offset!==null}
      style={{
        backgroundColor: "rgb(6 19 35 / "+panel.v.dim+"%)",
        clipPath:offset===null||still||matchMedia("(prefers-reduced-motion: reduce)").matches
          ? undefined : "inset(0 0 "+(open?offset+"px":"calc(100% - "+offset+"px)")+" 0)"
      }}
      onKeyDown={e=>{
        if(e.nativeEvent.isComposing)return;
        if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="k"){
          e.preventDefault();
          field.current?.select();
          field.current?.focus();
        } else if(e.key==="Escape" && (adjust||query)){
          e.preventDefault();
          if(adjust) {
            setAdjust(false);
            sheet.current?.querySelector<HTMLButtonElement>(".dim-trigger")?.focus();
          } else {
            search("");
            field.current?.focus();
          }
        }
      }}
      onClose={()=>{setOpen(false);setAdjust(false);search("");setOffset(null)}}
      onClick={e=>{if(e.target===e.currentTarget)toggle(false)}}>
      {open&&grip}
      <div className="board-content">
        <header><h1><img src={import.meta.env.BASE_URL+"icons/minopack.svg"} alt=""/>미노팩</h1>{widget}</header>
        <div className="board-tools">
          <div role="search"><Search/><input ref={field} type="search" placeholder="앱 검색" aria-label="보드에서 앱 검색"
            value={query} onChange={e=>search(e.target.value)}
            onKeyDown={e=>{
              if(e.key==="Enter"&&!e.nativeEvent.isComposing && matches.length===1)
                sheet.current?.querySelector<HTMLAnchorElement>(".board-cards .launch")?.click();
            }}/>
            {query ? <button aria-label="검색어 지우기" onClick={()=>{search("");field.current?.focus()}}><X/></button>
              : <kbd>{navigator.userAgent.includes("Mac")?"⌘ K":"Ctrl K"}</kbd>}
          </div>
          <button type="button" className="dim-trigger" aria-label="배경 밝기 조절"
            title="배경 밝기 조절" aria-expanded={adjust} onClick={()=>setAdjust(!adjust)}><Sun/></button>
          <a href="#/apps"><LayoutGrid/>전체 앱</a>
        </div>
        {adjust&&<BoardDim {...panel}/>}
        <div className="board-grid">
          {(key?[{name:"검색 결과",items:matches}]:groups).map(({name,items})=>items.length>0&&(
            <section key={name} className={name==="즐겨찾기"?"wide-group favorites":key?"wide-group":""}>
              <h2>{name==="즐겨찾기"&&<Star/>}{name}<small>{items.length}</small></h2>
              <div className="board-cards">
                {items.map(a=><article key={a.id}>
                  {link(a)}
                  {key && <span className="category">{a.category}</span>}<ArrowUpRight/>
                </article>)}
              </div>
            </section>
          ))}
          {!matches.length&&<p role="status">검색 결과가 없어요. <button onClick={()=>search("")}>전체 보기</button></p>}
        </div>
      </div>
    </dialog>
  </>
}
