import {BoardOrder} from "./BoardOrder";
import {boardLayout,boardOrder,cardStyle,sizes,details} from "./state.mjs";
import {matchesApp} from "./appSearch.mjs";
import {useLayoutEffect,useRef,useState,type ReactNode,type PointerEvent} from "react";
import {Monitor,ChevronDown,ChevronUp,Star,Search,ArrowUpRight,LayoutGrid,SlidersHorizontal,X,Eye,EyeOff,RotateCcw} from "lucide-react";
import {BoardDim,type usePanel} from "./Panel";
import {apps,type AppInfo} from "./data";
import "./board.css";

type Card={size?:string,info?:string,hidden?:boolean};
export type Layout={groups:string[],compact:boolean,alpha?:number,appOrder?:string[],favoriteAt?:number,cards?:Record<string,Card>};

function Choices({label,values,current,change}:{
  label:string,values:string[],current:string,change:(v:string)=>void
}){
  return <div className="board-choice" role="group" aria-label={label}>
    <span>{label}</span>
    {values.map(value=><button key={value} aria-pressed={current===value}
      onClick={()=>change(value)}>{value}</button>)}
  </div>;
}
type Props={enterStudio:()=>void,layout?:Layout,onLayout:(board:Layout)=>void,onSort:(ids:string[])=>void,open:boolean,setOpen:(show:boolean)=>void,panel:ReturnType<typeof usePanel>,pinned:AppInfo[],widget:ReactNode,link:(app:AppInfo)=>ReactNode,still:boolean};
export function Board({enterStudio,layout,onLayout,onSort,open,setOpen,panel,pinned,widget,link,still}:Props){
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
  const ordered=[...new Set([...(board.appOrder??[]),...apps.map(a=>a.id)])];
  const remaining=apps.filter(a=>!pinned.includes(a)).sort((a,b)=>ordered.indexOf(a.id)-ordered.indexOf(b.id));
  const alpha=board.alpha??Math.max(56,panel.v.opacity);
  const order=boardOrder(board);
  const groups=order.map(name=>({
    name,items:name==="즐겨찾기"?pinned:remaining.filter(a=>a.category===name)
  })).filter(g=>g.items.length);
  const [selection,select]=useState("");
  const selected=groups.find(g=>g.name===selection)?.name??groups[0].name;
  const selectedApps=groups.find(g=>g.name===selected)!.items;
  function sortApps(names:string[]){
    const ids=names.map(name=>selectedApps.find(a=>a.name===name)!.id);
    if(selected==="즐겨찾기")return onSort(ids);
    let index=0;
    onLayout({...board,appOrder:ordered.map(id=>ids.includes(id)?ids[index++]:id)});
  }
  const current=cardStyle(board,selected);
  const visible=groups.filter(g=>!cardStyle(board,g.name).hidden);
  // A full-width favorites row splits the desktop grid into two runs.
  const split=visible.findIndex(group=>group.name==="즐겨찾기");
  function groupClass(name:string,index:number){
    if(key)return "wide-group results";
    if(name==="즐겨찾기")return "wide-group favorites";
    const start=index<split?0:split+1;
    const end=index<split?split:visible.length;
    return index===end-1 && (index-start)%2===0?"single-group":"";
  }
  function customize(patch:Card|null){
    const cards={...board.cards};
    if(patch) cards[selected]={...cards[selected],...patch};
    else delete cards[selected];
    onLayout(boardLayout({...board,cards}));
  }
  function reorder(names:string[]){
    // Keep empty categories in their slots for apps moved out of favorites later.
    let index=0;
    const next=order.map(name=>names.includes(name)?names[index++]:name);
    onLayout(boardLayout({...board,groups:next.filter(n=>n!=="즐겨찾기"),favoriteAt:next.indexOf("즐겨찾기")}));
  }
  function done(){
    setAdjust(false);
    sheet.current?.querySelector<HTMLButtonElement>(".dim-trigger")?.focus();
  }
  const key=query.trim().toLowerCase();
  const matches=apps.filter(a=>matchesApp(a,key));
  // The dock is fixed to the viewport and extends beyond its header.
  const homeClip=(edge:number,top:number)=>`inset(${edge-top}px -100vw -100vh)`;
  useLayoutEffect(()=>{
    if(offset===null||still||matchMedia("(prefers-reduced-motion: reduce)").matches)return;
    const nodes=document.querySelectorAll<HTMLElement>("#root > main,#root > .topbar");
    const edge=open?innerHeight-offset:offset;
    nodes.forEach(node=>{node.style.clipPath=homeClip(edge,node.getBoundingClientRect().top)});
    return ()=>nodes.forEach(node=>node.style.removeProperty("clip-path"));
  },[offset,open,still]);
  const motion=useRef<Animation|null>(null);
  const toDesk=useRef(false);
  function toggle(show:boolean, distance=0, desk=false){
    motion.current?.cancel();
    toDesk.current=desk;
    const dialog=sheet.current!;
    const slide = !still && !matchMedia("(prefers-reduced-motion: reduce)").matches;
    const startEdge = show ? "calc(100% - "+distance+"px)" : distance+"px";
    const endEdge = show ? "0px" : "100%";
    if(show) setOpen(true);
    const done=()=>{if(!show) dialog.close()};
    if (slide) {
      dialog.dataset.sliding="true";
      const timing={duration:Math.max(100,(show?310:240)*(1-distance/innerHeight)),easing:"cubic-bezier(.2,.7,.3,1)"};
      // Hide the home controls under the advancing edge of the transparent sheet.
      const covered=show?distance:innerHeight-distance;
      for(const node of document.querySelectorAll("#root > main,#root > .topbar")){
        const {top}=node.getBoundingClientRect();
        node.animate([{clipPath:homeClip(covered,top)},{clipPath:homeClip(show?innerHeight:0,top)}],timing);
      }
      const transition = motion.current = dialog.animate(
        [{clipPath:"inset(0 0 "+startEdge+" 0)"},{clipPath:"inset(0 0 "+endEdge+" 0)"}],
        timing
      );
      transition.onfinish=()=>{
        delete dialog.dataset.sliding;
        motion.current=null;
        done();
      };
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
      data-still={still} data-pulling={offset!==null&&!still&&!matchMedia("(prefers-reduced-motion: reduce)").matches}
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
            done();
          } else {
            search("");
            field.current?.focus();
          }
        }
      }}
      onCancel={e=>{e.preventDefault();toggle(false)}}
      onClose={()=>{
        setOpen(false);setAdjust(false);search("");setOffset(null);
        if(toDesk.current)requestAnimationFrame(enterStudio);
        toDesk.current=false;
      }}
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
          <button type="button" aria-label="작업실로 이동" title="작업실로 이동" onClick={()=>toggle(false,0,true)}><Monitor/></button>
          <button type="button" className="dim-trigger" aria-label="대시보드 설정"
            title="대시보드 설정" aria-expanded={adjust} onClick={()=>setAdjust(!adjust)}><SlidersHorizontal/></button>
          <a aria-label="전체 앱" href="#/apps"><LayoutGrid/>전체 앱</a>
        </div>
        {adjust&&<div className="board-options">
          <div className="board-edit">
            <div className="board-pick">
              <select aria-label="편집할 그룹" value={selected} onChange={e=>select(e.target.value)}>
                {groups.map(g=><option value={g.name} key={g.name}>{g.name} · {g.items.length}개{cardStyle(board,g.name).hidden?" (숨김)":""}</option>)}
              </select>
              <button aria-label={selected+" 표시"} aria-pressed={!current.hidden}
                onClick={()=>customize({hidden:!current.hidden})}>
                {current.hidden?<EyeOff/>:<Eye/>}{current.hidden?"숨김":"표시"}
              </button>
              <button aria-label={selected+" 기본값 복원"} title="이 그룹 기본값 복원"
                disabled={!board.cards?.[selected]} onClick={()=>customize(null)}><RotateCcw/></button>
            </div>
            <Choices label="카드 크기" values={sizes} current={current.size} change={size=>customize({size})}/>
            <Choices label="표시 정보" values={details} current={current.info} change={info=>customize({info})}/>
            <BoardOrder key={selected} title={selected+" 앱 순서"} items={selectedApps.map(a=>a.name)} save={sortApps}/>
          </div>
          <div className="board-defaults">
            <label><input type="checkbox" checked={board.compact}
              onChange={e=>onLayout({...board,compact:e.target.checked})}/><span>작은 카드</span><small>기본 설정</small></label>
            <BoardDim {...panel}/>
            <label className="board-dim">
              <span>카드 불투명도</span><output>{alpha}%</output>
              <input aria-label="카드 불투명도" type="range" min="50" max="100" value={alpha}
                onChange={e=>onLayout({...board,alpha:e.target.valueAsNumber})}/>
            </label>
            <BoardOrder title="그룹 순서" items={groups.map(g=>g.name)} save={reorder}/>
          </div>
          <button className="board-done" onClick={done}>완료</button>
        </div>}
        <div className="board-grid" style={{"--card-alpha":alpha/100} as React.CSSProperties} data-compact={board.compact}>
          {(key?[{name:"검색 결과",items:matches}]:visible).map(({name,items},index)=>{
            const {size,info}=cardStyle(board,name);
            return items.length>0&&(
            <section key={name} data-size={size} data-info={info}
              className={groupClass(name,index)} style={{"--count":items.length} as React.CSSProperties}>
              <h2>{name==="즐겨찾기"&&<Star/>}{name}<small>{items.length}</small></h2>
              <div className="board-cards">
                {items.map(a=><article key={a.id}>
                  {link(a)}
                  {key && <span className="category">{a.category}</span>}<ArrowUpRight/>
                </article>)}
              </div>
            </section>
          )})}
          {!key&&!visible.length&&<p role="status">모든 그룹이 숨겨져 있어요. <button onClick={()=>{
            setAdjust(true);
            sheet.current?.scrollTo(0,0);
            requestAnimationFrame(()=>sheet.current?.querySelector("select")?.focus());
          }}>그룹 설정</button></p>}
          {!matches.length&&<p role="status">검색 결과가 없어요. <button onClick={()=>search("")}>전체 보기</button></p>}
        </div>
      </div>
    </dialog>
  </>
}
