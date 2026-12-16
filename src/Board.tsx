import {RiverMark} from "./HomeIdentity";
import {peekHeight,landing,pullSpeed,glide} from "./boardMotion.mjs";
import {BoardOrder} from "./BoardOrder";
import {boardLayout,boardOrder,cardStyle,sizes,details} from "./state.mjs";
import {matchesApp} from "./appSearch.mjs";
import {Fragment,useLayoutEffect,useRef,useState,type ReactNode,type PointerEvent} from "react";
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
type Props={recent:AppInfo[],phase:string,enterStudio:()=>void,layout?:Layout,onLayout:(board:Layout)=>void,onSort:(ids:string[])=>void,open:boolean,setOpen:(show:boolean)=>void,panel:ReturnType<typeof usePanel>,pinned:AppInfo[],widget:ReactNode,link:(app:AppInfo)=>ReactNode,still:boolean};
export function Board({recent,phase,enterStudio,layout,onLayout,onSort,open,setOpen,panel,pinned,widget,link,still}:Props){
  const sheet=useRef<HTMLDialogElement>(null);
  const field=useRef<HTMLInputElement>(null);
  const [peek,setPeek]=useState(false);
  const [offset,setOffset]=useState<number|null>(null);
  const [height,resize]=useState(innerHeight);
  useLayoutEffect(()=>{
    const update=()=>resize(innerHeight);
    window.addEventListener("resize",update);
    return ()=>window.removeEventListener("resize",update);
  },[]);
  const board:Layout=boardLayout(layout);
  const start=useRef<{y:number;time:number;from:number;id:number;speed:number;last:number}|null>(null);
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
  // Measure the two real layouts once per change, never on each pointer move.
  const rendered=open||offset!==null;
  useLayoutEffect(()=>{
    const dialog=sheet.current!;
    const home=document.querySelector(".home-clock");
    if(!rendered||!home)return;
    const sync=()=>{
      for(const [source,target] of [["time","time"],["button:last-child svg","a"]]){
        const from=home.querySelector(source);
        const to=dialog.querySelector<HTMLElement>(".seoul "+target);
        if(!to||!from)continue;
        to.style.transform="none";
        const a=from.getBoundingClientRect(),b=to.getBoundingClientRect();
        if(a.width&&b.width){
          const center=target==="time";
          to.style.setProperty("--dx",a.left-b.left+(center?(a.width-b.width)/2:0)+"px");
          to.style.setProperty("--dy",a.top-b.top+(a.height-b.height)/2+"px");
          to.style.setProperty("--grow",String(center?a.width/b.width-1:0));
        }
        to.style.removeProperty("transform");
      }
    };
    sync();
    const observer=new ResizeObserver(sync);
    observer.observe(home);
    observer.observe(dialog.querySelector(".seoul")!);
    return ()=>observer.disconnect();
  },[rendered,peek]);
  const [adjust,setAdjust]=useState(false);
  const [query,search]=useState("");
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
  const stage=open?(peek?1:2):0;
  const stops=[0,peekHeight(height),height];
  const quiet=still||matchMedia("(prefers-reduced-motion: reduce)").matches;
  const edge=offset!==null&&!quiet?offset:stops[stage];
  const quick=offset!==null&&!quiet?edge<(height+stops[1])/2:peek;
  // Use the same reveal curve under the finger and during the release animation.
  const reveal=(px:number)=>Math.min(1,px/stops[1]);
  const toDesk=useRef(false);
  const motion=useRef<Animation|null>(null);
  const content=useRef<HTMLDivElement>(null);
  const hold=useRef<number|undefined>(undefined);
  const suppress=useRef(false);
  const pressAt=useRef({x:0,y:0});
  function cancelHold(){clearTimeout(hold.current)}
  useLayoutEffect(()=>()=>{clearTimeout(hold.current);motion.current?.cancel()},[]);
  function settle(next:number,from=edge,speed=0){
    const dialog=sheet.current!;
    cancelHold();
    motion.current?.cancel();
    setOffset(null);
    if(next!==2){
      setAdjust(false);search("");
      if(content.current)content.current.scrollTop=0;
    }
    if(next){
      setPeek(next===1);setOpen(true);
    }
    const finish=()=>{
      motion.current=null;
      if(!next&&dialog.open)dialog.close();
    };
    const to=stops[next];
    if(!open&&!next){finish();return}
    if(quiet||Math.abs(to-from)<2){finish();return}
    const timing=glide(to-from,speed);
    const anim=dialog.animate([from,to].map(px=>({
      height:px+"px","--board-reveal":String(reveal(px))
    })),
      timing);
    motion.current=anim;
    anim.onfinish=finish;
  }
  function editOrder(name:string){
    suppress.current=true;
    select(name);setAdjust(true);
    if(peek)settle(2);
    requestAnimationFrame(()=>{
      const list=sheet.current?.querySelector<HTMLDetailsElement>(".board-edit details");
      if(!list)return;
      list.open=true;
      list.querySelector("summary")?.focus({preventScroll:true});
      list.scrollIntoView({block:"nearest"});
    });
  }
  function finish(e:PointerEvent<HTMLButtonElement>){
    const g=start.current;
    if(!g||g.id!==e.pointerId)return;
    start.current=null;
    const dy=e.clientY-g.y;
    skipClick.current=Math.abs(dy)>6||e.type!=="pointerup";
    const speed=e.timeStamp-g.time>95?0:g.speed;
    const next=e.type==="pointerup"?landing(stage,height,dy,speed):stage;
    if(offset!==null||next!==stage)settle(next,edge,speed);
  }
  const grip=<button ref={open?undefined:trigger} type="button" className="board-grip" aria-expanded={open} aria-controls="board"
    aria-label={peek&&open?"대시보드 전체 펼치기":open?"대시보드 접기":"대시보드 펼치기"}
    onKeyDown={e=>{
      if(e.key!=="ArrowDown"&&e.key!=="ArrowUp")return;
      e.preventDefault();
      settle(Math.max(0,Math.min(2,stage+(e.key==="ArrowDown"?1:-1))));
    }}
    onPointerDown={e=>{
      if(!e.isPrimary||e.button!==0)return;
      skipClick.current=false;
      const from=sheet.current!.getBoundingClientRect().height;
      start.current={id:e.pointerId,y:e.clientY,last:e.clientY,time:e.timeStamp,speed:0,from};
      e.currentTarget.setPointerCapture(e.pointerId);
    }}
    onPointerMove={e=>{
      const g=start.current;
      if(!g||e.pointerId!==g.id)return;
      const dy=e.clientY-g.y;
      if(Math.abs(dy)<6&&offset===null)return;
      motion.current?.cancel();
      g.speed=pullSpeed(g.speed,e.clientY-g.last,e.timeStamp-g.time);
      g.time=e.timeStamp;g.last=e.clientY;
      const y=Math.min(height,Math.max(0,g.from+dy));
      setOffset(y);
    }}
    onPointerUp={finish} onPointerCancel={finish} onLostPointerCapture={finish}
    onClick={e=>{if(!skipClick.current||!e.detail)settle(stage===2?0:stage+1);skipClick.current=false}}>
    {open&&!peek?<ChevronUp/>:<ChevronDown/>}{!open?"대시보드":peek?"전체 펼치기":"접기"}
  </button>;
  const favorites=visible.filter(g=>g.name==="즐겨찾기");
  const history=recent.filter(a=>visible.some(g=>g.items.includes(a))).slice(0,3);
  const sections=key?[{name:"검색 결과",items:matches}]:quick?favorites:visible;
  const recentRow=!key&&!quick&&history.length>0&&<section className="wide-group board-history">
            <h2>최근 실행</h2>
            <div className="board-cards">{history.map(a=><article key={a.id}>{link(a)}</article>)}</div>
          </section>;
  return <>
    {!open&&grip}
    <dialog ref={sheet} id="board" aria-label={quick?"간편 대시보드":"대시보드"}
      data-still={quiet} data-quick={quick} data-phase={phase} data-pulling={offset!==null&&!quiet}
      style={{
        height:edge+"px",
        "--board-reveal":reveal(edge),
        "--shade-level":panel.v.dim+"%",
        "--frost":Math.min(panel.v.blur,1+edge/height*1.5)+"px"
      } as React.CSSProperties}
      onPointerDownCapture={()=>{pointerClose.current=true}}
      onPointerCancelCapture={cancelHold}
      onKeyDown={e=>{
        pointerClose.current=false;
        if(e.nativeEvent.isComposing)return;
        if(e.target===e.currentTarget&&["ArrowDown","ArrowUp"].includes(e.key)){
          e.preventDefault();settle(Math.min(2,stage+(e.key==="ArrowDown"?1:-1)));
        }else if(["ArrowDown","ArrowUp"].includes(e.key) &&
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
      onCancel={e=>{e.preventDefault();settle(0)}}
      onClose={()=>{
        cancelHold();setPeek(false);setOpen(false);setAdjust(false);search("");setOffset(null);
        if(toDesk.current)requestAnimationFrame(enterStudio);
        toDesk.current=false;
      }}
      onClick={e=>{if(e.target===e.currentTarget)settle(0)}}>
      <div className="board-content">
        <header><h1><RiverMark/>미노팩</h1>{widget}</header>
        <div className="board-scroll" ref={content}>
        <div className="board-tools">
          <div role="search"><Search/><input ref={field} type="search" placeholder="앱 검색" aria-label="보드에서 앱 검색"
            value={query} onChange={e=>{
              if(peek&&e.target.value)settle(2);
              search(e.target.value);
              if(content.current)content.current.scrollTop=0;
            }}
            onKeyDown={e=>{
              if(e.key==="Enter"&&!e.nativeEvent.isComposing && matches.length===1)
                sheet.current?.querySelector<HTMLAnchorElement>(".board-cards .launch")?.click();
            }}/>
            {query ? <button aria-label="검색어 지우기" onClick={()=>{search("");field.current?.focus()}}><X/></button>
              : <kbd>{navigator.userAgent.includes("Mac")?"⌘ K":"Ctrl K"}</kbd>}
          </div>
          <button type="button" aria-label="작업실로 이동" title="작업실로 이동" onClick={()=>{toDesk.current=true;settle(0)}}><Monitor/></button>
          <button type="button" className="dim-trigger" aria-label="대시보드 설정"
            title="대시보드 설정" aria-expanded={adjust} onClick={()=>{if(peek)settle(2);setAdjust(!adjust)}}><SlidersHorizontal/></button>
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
          {split<0&&recentRow}
          {sections.map(({name,items},index)=>{
            const {size,info}=cardStyle(board,name);
            return items.length>0&&(
            <Fragment key={name}><section data-total={items.length} data-size={size} data-info={info}
              className={groupClass(name,index)} style={{"--count":items.length} as React.CSSProperties}>
              <h2>{name==="즐겨찾기"&&<Star/>}{name}<small>{items.length}</small></h2>
              <div className="board-cards">
                {items.map(a=><article key={a.id}
                  onPointerDown={e=>{
                    cancelHold();suppress.current=false;
                    pressAt.current={x:e.clientX,y:e.clientY};
                    if(!key&&items.length>1&&e.button===0&&e.isPrimary)
                      hold.current=window.setTimeout(()=>editOrder(name),500);
                  }}
                  onPointerMove={e=>{if(Math.hypot(e.clientX-pressAt.current.x,e.clientY-pressAt.current.y)>9)cancelHold()}}
                  onPointerUp={cancelHold} onPointerCancel={cancelHold} onPointerLeave={cancelHold}
                  onContextMenu={e=>{if(suppress.current)e.preventDefault()}}
                  onClickCapture={e=>{
                    if(suppress.current&&e.detail){e.preventDefault();e.stopPropagation()}
                    suppress.current=false;
                  }}>
                  {link(a)}
                  {key && <span className="category">{a.category}</span>}<ArrowUpRight/>
                </article>)}
              </div>
            </section>
            {name==="즐겨찾기"&&recentRow}</Fragment>
          )})}
          {quick&&!key&&!favorites.length&&<p role="status">표시할 즐겨찾기가 없어요. <button onClick={()=>settle(2)}>전체 펼치기</button></p>}
          {!quick&&!key&&!visible.length&&<p role="status">모든 그룹이 숨겨져 있어요. <button onClick={()=>{
            setAdjust(true);
            sheet.current?.scrollTo(0,0);
            requestAnimationFrame(()=>sheet.current?.querySelector("select")?.focus());
          }}>그룹 설정</button></p>}
          {!matches.length&&<p role="status">검색 결과가 없어요. <button onClick={()=>search("")}>전체 보기</button></p>}
        </div>
      </div>
      </div>
      <footer className="board-foot">
        {open&&grip}
        {open&&peek&&<button className="board-close" aria-label="대시보드 접기" onClick={()=>settle(0)}><X/></button>}
      </footer>
    </dialog>
  </>
}
