import {BoardOrder} from "./BoardOrder";
import {boardLayout} from "./state.mjs";
import {matchesApp} from "./appSearch.mjs";
import {useLayoutEffect,useRef,useState,type ReactNode,type PointerEvent} from "react";
import {ChevronDown,ChevronUp,Star,Search,ArrowUpRight,LayoutGrid,SlidersHorizontal,X} from "lucide-react";
import {BoardDim,type usePanel} from "./Panel";
import {apps,type AppInfo} from "./data";
import "./board.css";

type Layout={groups:string[],compact:boolean};
type Props={layout?:Layout,onLayout:(board:Layout)=>void,onSort:(ids:string[])=>void,open:boolean,setOpen:(show:boolean)=>void,panel:ReturnType<typeof usePanel>,pinned:AppInfo[],widget:ReactNode,link:(app:AppInfo)=>ReactNode,still:boolean};
export function Board({layout,onLayout,onSort,open,setOpen,panel,pinned,widget,link,still}:Props){
  const sheet=useRef<HTMLDialogElement>(null);
  const field=useRef<HTMLInputElement>(null);
  const pressed=useRef(0);
  const board:Layout=boardLayout(layout);
  const start=useRef<number|null>(null);
  const trigger=useRef<HTMLButtonElement>(null);
  const pointerClose=useRef(false);
  const wasOpen=useRef(false);
  useLayoutEffect(()=>{
    const dialog=sheet.current!;
    if(open){
      if(!dialog.open) dialog.showModal();
      dialog.focus({preventScroll:true});
      dialog.scrollTop=0;
      pointerClose.current=false;
    } else if(wasOpen.current) {
      dialog.close();
      if(!pointerClose.current)trigger.current?.focus({preventScroll:true});
      pointerClose.current=false;
    }
    wasOpen.current=open;
  },[open]);
  const [adjust,setAdjust]=useState(false);
  const [query,search]=useState("");
  const [offset,setOffset]=useState<number|null>(null);
  const skipClick=useRef(false);
  const remaining=apps.filter(a=>!pinned.includes(a));
  const groups=[{name:"즐겨찾기",items:pinned},...board.groups.map(name=>({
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
        {duration:Math.max(100,(show?310:240)*(1-distance/innerHeight)),easing:"cubic-bezier(.2,.7,.3,1)"}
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
    const distance=Math.min(innerHeight,open?-dy:dy);
    const flick=distance>22 && distance/(e.timeStamp-pressed.current)>.45;
    if(e.type!=="pointercancel" && (distance>52 || flick))toggle(!open,distance);
    else if(open && distance>5 && !still && !matchMedia("(prefers-reduced-motion: reduce)").matches)
      sheet.current?.animate([{clipPath:"inset(0 0 "+distance+"px 0)"},{clipPath:"inset(0)"}],{duration:160,easing:"ease-out"});
  }
  const grip=<button ref={open?undefined:trigger} type="button" className="board-grip" aria-expanded={open} aria-controls="board"
    aria-label={open?"대시보드 접기":"대시보드 펼치기"}
    onPointerDown={e=>{
      if(!e.isPrimary||e.button!==0)return;
      skipClick.current=false;
      pressed.current=e.timeStamp;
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
      onPointerDownCapture={()=>{pointerClose.current=true}}
      onKeyDown={e=>{
        pointerClose.current=false;
        if(e.nativeEvent.isComposing)return;
        if(["ArrowDown","ArrowUp"].includes(e.key) &&
           (e.target===field.current || (e.target as Element).closest(".board-cards .launch"))){
          const links=[...e.currentTarget.querySelectorAll<HTMLAnchorElement>(".board-cards .launch")];
          const current=links.indexOf(e.target as HTMLAnchorElement);
          const next=current+(e.key==="ArrowDown"?1:-1);
          e.preventDefault();
          if(next<0)field.current?.focus();
          else links[next]?.focus();
        } else if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="k"){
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
          <button type="button" className="dim-trigger" aria-label="대시보드 설정"
            title="대시보드 설정" aria-expanded={adjust} onClick={()=>setAdjust(!adjust)}><SlidersHorizontal/></button>
          <a href="#/apps"><LayoutGrid/>전체 앱</a>
        </div>
        {adjust&&<div className="board-options">
          <BoardDim {...panel}/>
          <label><input type="checkbox" checked={board.compact}
            onChange={e=>onLayout({...board,compact:e.target.checked})}/>작은 카드</label>
          <BoardOrder title="즐겨찾기 순서" items={pinned.map(a=>a.name)}
            save={names=>onSort(names.map(name=>pinned.find(a=>a.name===name)!.id))}/>
          <BoardOrder title="그룹 순서" items={board.groups}
            save={groups=>onLayout({...board,groups})}/>
          <button onClick={()=>{setAdjust(false);sheet.current?.querySelector<HTMLButtonElement>(".dim-trigger")?.focus()}}>완료</button>
        </div>}
        <div className="board-grid" data-compact={board.compact}>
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
