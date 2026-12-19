import {shortcut} from "./tools/shortcuts";
import { version as appVersion } from "../package.json";
import {Intake,type Parcel} from "./tools/Intake";
import {RiverMark} from "./HomeIdentity";
import {Landmarks} from "./Landmarks";
import {ToolIcon} from "./tools/ToolIcon";
import {History} from "lucide-react";
import {QuickLaunch,openLauncher} from "./QuickLaunch";
import {companion,demo,searchApps} from "./appSearch.mjs";
import { Board, type Layout } from "./Board";
import { Studio, moveToStudio } from "./Studio";
import { Scene, useSeoul } from "./Seoul";
import React, { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  BriefcaseBusiness,
  LayoutGrid,
  Settings,
  Search,
  Plus,
  Check,
  Info,
  ExternalLink,
  ArrowLeft,
  ArrowUp,
  ArrowDown,
  X,
  Pencil,
  Compass,
  Zap,
  FileCheck2,
  Download,

  Sun,
  Moon,
  Monitor,
  Heart,
  Star,
  Eye,
  EyeOff,
  ArrowRight,
  GripVertical,
  List,
  Pin,
} from "lucide-react";
import { apps, toolEditors, catalogTool, type AppInfo } from "./data";
import { KEY, defaults, normalize, move, opened } from "./state.mjs";
import "./style.css";
import { BoardDim, Panel, usePanel } from "./Panel";
import "./panel.css";
import "./library.css";
import {SceneryControls,useScenery} from "./Scenery";
import {Backup} from "./Backup";
import {HomeSettings,type HomeOptions} from "./Home";
import {homeOptions} from "./home.mjs";
import "./home.css";
import "./identity.css";
export type Kit = {
  home?:HomeOptions;
  board?: Layout;
  version: number;
  pinned: string[];
  recent: string[];
  lastDemo?: boolean;
  folders?:import("./MonitorLibrary").AppFolder[];
  theme: string;
};
const ids = apps.map((a) => a.id);
let loadError = "";
let recoveryRaw: string | null = null;
function read(): Kit {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(KEY);
    try {
      recoveryRaw = localStorage.getItem(KEY + ":recovery");
    } catch {}
    return raw ? normalize(JSON.parse(raw), ids) : defaults();
  } catch {
    if (raw) {
      recoveryRaw = raw;
      try {
        localStorage.setItem(KEY + ":recovery", raw);
      } catch {}
    }
    loadError =
      "저장된 앱 구성을 읽지 못했어요. 원본은 보존하고 기본 구성으로 열었습니다. 설정에서 원본을 내려받거나 백업을 복원할 수 있어요.";
    return defaults();
  }
}
function readView(): "grid" | "list" {
  try {
    return localStorage.getItem(KEY + ":view") === "list" ? "list" : "grid";
  } catch {
    return "grid";
  }
}
function AppIcon({ app, large = false }: { app: AppInfo; large?: boolean }) {
  return (
    <span
      className={"app-icon " + (large ? "large" : "")}
      style={
        {
          "--app-color": app.color,
          "--app-tint": app.tint,
        } as React.CSSProperties
      }
    >
      {app.id.startsWith("tool-") ? <ToolIcon name={app.symbol!}/> : app.icon ? (
        <img src={import.meta.env.BASE_URL + "icons/" + app.icon} alt="" />
      ) : app.symbol === "compass" ? (
        <span className="choice-symbol">
          <Compass />
        </span>
      ) : app.symbol === "zap" ? (
        <span className="muscle-symbol">
          <Zap />
        </span>
      ) : app.symbol === "file" ? (
        <span className="file-symbol">
          <FileCheck2 />
        </span>
      ) : (
        <span className="word-symbol">
          {wordTiles[app.id] ?? app.name}
        </span>
      )}
    </span>
  );
}
const wordTiles:Record<string,string>={nutrifit:"Nutri\nFit",minoom:"min\noom",miniglass:"MINI\nGLASS"};
function UpdateNotice({worker}:{worker:ServiceWorker}) {
  return <div className="alert" role="status">
    <span>새 버전이 준비됐어요.</span>
    <button onClick={()=>{
      if(worker.state==="activated"||worker.state==="redundant") return location.reload();
      navigator.serviceWorker.addEventListener("controllerchange",()=>location.reload(),{once:true});
      worker.postMessage("SKIP_WAITING");
    }}>새로 열기</button>
  </div>;
}

function App({update,toolOpen,resume}:{update:ServiceWorker|null;toolOpen:boolean;resume?:string}) {
  const panel = usePanel();
  const scenery = useScenery();
  const {motion} = scenery.value;
  const { phase, time, sky, widget, studioWeather, homeClock, dayIndex, skyTime, traffic, damp, litCity } = useSeoul(scenery.value);
  const [toolsOpen, setToolsOpen] = useState(false);
  const [watch, setWatch] = useState(false),
    [hidden, setHidden] = useState(document.hidden);
  useEffect(() => {
    const change = () => setHidden(document.hidden);
    document.addEventListener("visibilitychange", change);
    return () => document.removeEventListener("visibilitychange", change);
  }, []);
  const previewScroll = useRef<number | null>(null);
  React.useLayoutEffect(() => {
    document.body.classList.toggle("watch", watch);
    if (!watch && previewScroll.current !== null) {
      const trigger = document.querySelector<HTMLButtonElement>(".scenery-title button");
      if (trigger) {
        window.scrollTo({top:previewScroll.current,behavior:"instant"});
        trigger.focus({preventScroll:true});
      }
      previewScroll.current = null;
    }
    if (watch) document.querySelector<HTMLButtonElement>(".exit")?.focus();
  }, [watch]);

  const [online, setOnline] = useState(navigator.onLine);
  const [kit, setKit] = useState<Kit>(read),
    [route, setRoute] = useState(location.hash || "#/kit"),
    [editing, setEditing] = useState(false),
    [query, setQuery] = useState(""),
    [filter, setFilter] = useState("전체"),
    [notice, setNotice] = useState(""),
    [undo, setUndo] = useState<Kit | null>(null),
    [error, setError] = useState(loadError),
    [install, setInstall] = useState<any>(null);
  const home=homeOptions(kit.home);
  const startInStudio=new URLSearchParams(location.search).get("studio")==="1";
  const [boardOpen, setBoardOpen] = useState(route === "#/kit" && !error && !startInStudio && home.start==="대시보드");
  React.useLayoutEffect(()=>{
    if(route!=="#/kit"||error)return;
    history.scrollRestoration="manual";
    if(startInStudio||home.start==="작업실")document.getElementById("studio")?.scrollIntoView({behavior:"instant"});
    else window.scrollTo(0,0);
  },[]);
  const initialKit = useRef(kit);
  useEffect(()=>{
    function refreshKit(){
      const current=read();
      if(loadError || recoveryRaw)return;
      receivedKit.current=current;
      setKit(current);
    }
    window.addEventListener("minopack-kit",refreshKit);
    return ()=>window.removeEventListener("minopack-kit",refreshKit);
  },[]);
  useEffect(()=>{
    if(toolOpen) document.querySelector<HTMLDialogElement>("#launcher[open]")?.close();
  },[toolOpen]);
  function returnHome(action:()=>void){
    if(!toolOpen){action();return}
    window.addEventListener("hashchange",()=>requestAnimationFrame(action),{once:true});
    location.hash="#/kit";
  }
  const [view, setView] = useState<"grid" | "list">(readView),
    [pinnedOnly, setPinnedOnly] = useState(false);
  const [restores,resetScene]=useState(0);
  const main = useRef<HTMLElement>(null),
    scrollPositions = useRef<Record<string, number>>({}),
    lastRoute = useRef(route),
    dragged = useRef("");
  useEffect(() => {
    const changed = () => setOnline(navigator.onLine);
    window.addEventListener("online", changed);
    window.addEventListener("offline", changed);
    return () => {
      window.removeEventListener("online", changed);
      window.removeEventListener("offline", changed);
    };
  }, []);
  const detail = route.startsWith("#/app/")
    ? apps.find((a) => a.id === route.slice(6))
    : undefined;
  const page =
    route === "#/settings"
      ? "settings"
      : route === "#/apps" || route.startsWith("#/app/")
        ? "apps"
        : "kit";
  useEffect(() => {
    const onHash = () => {
      setBoardOpen(false);
      setWatch(false);
      scrollPositions.current[lastRoute.current] = document.body.classList.contains("at-desk") ? 0 : window.scrollY;
      const lastWindow=lastRoute.current.startsWith("#/tools");
      lastRoute.current = location.hash;
      setRoute(location.hash || "#/kit");
      setEditing(false);
      requestAnimationFrame(() => {
        window.scrollTo(0, scrollPositions.current[location.hash] || 0);
        if (location.hash==="#/kit" && lastWindow) {
          document.querySelector<HTMLElement>(".tools-enter")?.focus({preventScroll:true});
        } else if (main.current && !location.hash.startsWith("#/tools")) {
          main.current.scrollTop=0;
          main.current.focus({ preventScroll: true });
        }
      });
    };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);
  const receivedKit=useRef<Kit|null>(null);
  useEffect(()=>{
    function sync(event:StorageEvent){
      if(event.key!==KEY||!event.newValue)return;
      try{
        const next=normalize(JSON.parse(event.newValue),ids);
        if(localStorage.getItem(KEY)!==event.newValue)return;
        receivedKit.current=next;
        setKit(next);
      }catch{}
    }
    window.addEventListener("storage",sync);
    return ()=>window.removeEventListener("storage",sync);
  },[]);
  useEffect(() => {
    try {
      if (kit!==receivedKit.current && !(recoveryRaw !== null && kit === initialKit.current))
        localStorage.setItem(KEY, JSON.stringify(kit));
    } catch {
      setError(
        "기기에 저장하지 못했어요. 변경 내용은 현재 화면에만 유지됩니다. 설정에서 백업해 주세요.",
      );
    }
    document.documentElement.dataset.theme = kit.theme;
  }, [kit]);
  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => {
      setNotice("");
      setUndo(null);
    }, 6500);
    return () => clearTimeout(t);
  }, [notice]);
  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setInstall(e);
    };
    window.addEventListener("beforeinstallprompt", handler);
    return () => window.removeEventListener("beforeinstallprompt", handler);
  }, []);
  useEffect(() => {
    const shortcut = (e: KeyboardEvent) => {
      if (document.querySelector("dialog[open]")) return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if(page==="kit" && !editing && !watch && !boardOpen){openLauncher();return}
        setToolsOpen(true);
        location.hash = "#/apps";
        setTimeout(
          () =>
            document.querySelector<HTMLInputElement>(".search input")?.focus(),
          80,
        );
      }
      if (e.key === "Escape") {
        setWatch(false);
        if (!query && !pinnedOnly && filter === "전체") setToolsOpen(false);
        if (editing) {
          setEditing(false);
          setTimeout(
            () =>
              document
                .querySelector<HTMLButtonElement>(".page-heading .button")
                ?.focus(),
            0,
          );
        } else if (document.activeElement instanceof HTMLInputElement) {
          setQuery("");
          document.activeElement.blur();
        }
      }
    };
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, [editing, query, pinnedOnly, filter, page, watch, boardOpen]);
  function toggle(id: string, inRoom=false) {
    const prev = kit,
      has = kit.pinned.includes(id);
    setKit({
      ...kit,
      pinned: has ? kit.pinned.filter((x) => x !== id) : [...kit.pinned, id],
    });
    if(inRoom){setNotice("");setUndo(null);return}
    setNotice(has ? "내 앱에서 뺐어요." : "내 앱에 담았어요.");
    setUndo(has ? prev : null);
  }
  function launch(id: string,lastDemo=false) {
    setKit((k) => ({ ...k, lastDemo, recent: opened(k.recent, id) }));
  }
  function shift(id: string, delta: number) {
    setKit((k) => ({ ...k, pinned: move(k.pinned, id, delta) }));
    setNotice("앱 순서를 바꿨어요.");
  }
  const pinned = kit.pinned
      .map((id) => apps.find((a) => a.id === id)!)
      .filter(Boolean),
    recent = kit.recent
      .map((id) => apps.find((a) => a.id === id)!)
      .filter(Boolean);
  useEffect(() => {
    try {
      localStorage.setItem(KEY + ":view", view);
    } catch {}
  }, [view]);
  const next=detail && companion(apps,detail.id);
  const visible = searchApps(apps,query).filter(
    (a) =>
      (!pinnedOnly || kit.pinned.includes(a.id)) &&
      (filter === "전체" || a.category === filter || (filter==="간편 도구" && a.id.startsWith("tool-"))),
  );
  const nav = (
    <>
      <a href="#/kit" aria-current={page === "kit" ? "page" : undefined}>
        <BriefcaseBusiness />
        <span>내 앱</span>
      </a>
      <a href="#/apps" aria-current={page === "apps" ? "page" : undefined}>
        <LayoutGrid />
        <span>전체 앱</span>
      </a>
    </>
  );
  const add = (a: AppInfo) => {
    const has = kit.pinned.includes(a.id);
    return (
      <button
        className={"icon-button add " + (has ? "added" : "")}
        onClick={() => toggle(a.id)}
        aria-label={a.name + (has ? " 내 앱에서 빼기" : " 내 앱에 담기")}
        title={has ? "내 앱에서 빼기" : "내 앱에 담기"}
        aria-pressed={has}
      >
        <Star fill={has ? "currentColor" : "none"} />
      </button>
    );
  };
  const appLink = (a: AppInfo, cls = "") => (
    <a
      className={"launch " + cls}
      href={a.url}
      target={a.id.startsWith("tool-") ? undefined : "_blank"}
      rel="noopener noreferrer"
      onClick={() => launch(a.id)}
      aria-label={a.name + (a.id.startsWith("tool-") ? " 열기" : " 열기 (새 탭)")}
    >
      <AppIcon app={a} />
      <span className="app-copy">
        <strong>{a.name}</strong>
        <span>{a.short}</span>
        <span className="long-purpose">{a.description}</span>
      </span>
      {!a.id.startsWith("tool-") && <ExternalLink className="external" />}
    </a>
  );
  const quick = (a: AppInfo) => (
    <div className="quick">
      <span>{a.category}</span>
      <a href={"#/app/" + a.id} aria-label={a.name+" 앱 소개"}>앱 소개</a>
      <a
        aria-label={a.name+" 열기 (새 탭)"}
        href={a.url}
        target={a.id.startsWith("tool-") ? undefined : "_blank"}
        rel="noopener noreferrer"
        onClick={() => launch(a.id)}
      >
        열기 {!a.id.startsWith("tool-") && <ExternalLink />}
      </a>
    </div>
  );
  return (
    <>
      {page==="kit" && <QuickLaunch recent={recent} pinned={pinned} lastDemo={kit.lastDemo}
        icon={app=><AppIcon app={app}/>} launch={launch}
        clear={()=>{
          setUndo(kit);
          setKit(k=>({...k,recent:[],lastDemo:false}));
          setNotice("최근 실행 기록을 지웠어요.");
        }}/>}
      <Scene
        settings={scenery.value}
        litCity={litCity} dayIndex={dayIndex} skyTime={skyTime} traffic={traffic} damp={damp}
        phase={phase}
        sky={sky}
        paused={hidden || toolOpen || motion === "off"}
      />
      {page==="kit" && !toolOpen && !editing && !watch && <Board enterStudio={()=>moveToStudio(true)} layout={kit.board}
        onLayout={board=>setKit(k=>({...k,board}))}
        onSort={pinned=>setKit(k=>({...k,pinned}))}
        open={boardOpen && !error} setOpen={setBoardOpen} recent={recent} phase={phase} panel={panel} pinned={pinned} widget={widget} link={appLink} still={motion==="off"} />}
      {page==="kit" && !toolOpen && !editing && !watch && <Studio recent={recent} folders={kit.folders??[]} saveFolders={folders=>setKit(k=>({...k,folders}))} onPin={id=>toggle(id,true)} onSort={pinned=>{setUndo(null);setKit(k=>({...k,pinned}))}}
          calm={motion==="calm"} updateNotice={update && <UpdateNotice worker={update}/>} weather={studioWeather} damp={damp} sky={sky} power={scenery.value.power} phase={phase} time={time} wind={sky.wind} pinned={pinned} link={appLink} still={motion==="off"}/>}
      {watch && <Landmarks train={scenery.value.train}/>}
      {watch && (
        <button
          className="exit"
          aria-label="앱 화면으로 돌아가기"
          onClick={() => setWatch(false)}
        >
          <EyeOff />
        </button>
      )}
      <a
        className="skip"
        onClick={(e) => {
          e.preventDefault();
          main.current?.focus();
        }}
        href="#main"
      >
        본문으로 건너뛰기
      </a>
      <header className="topbar" data-window={toolOpen || undefined} data-page={page} data-align={home.align} data-placement={home.placement}
        data-phase={page==="kit"?phase:undefined} data-rain={page==="kit"&&sky.strength>0?true:undefined} data-size={home.size} data-night={phase==="night" && panel.v.auto}>
        <a className="brand" href="#/kit">
          {page==="kit"?<RiverMark/>:<img src={import.meta.env.BASE_URL + "icons/minopack.svg"} width="28" height="28" alt="" />}
          <span>미노팩</span>
        </a>
        {page === "kit" && !toolOpen && homeClock}
        <div className="navigation">
        <nav className="desktop-nav" aria-label="주 메뉴">
          {nav}
        </nav>
        <div className="toolbar-actions">
          {page !== "kit" && widget}
          <form
            className="toolbar-search"
            role="search"
            onSubmit={(e) => {
              e.preventDefault();
              setToolsOpen(true);
              location.hash = "#/apps";
              setTimeout(
                () =>
                  document
                    .querySelector<HTMLInputElement>(".search input")
                    ?.focus(),
                80,
              );
            }}
          >
            <Search />
            <input
              aria-label="전체 앱 검색"
              placeholder="앱 검색"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                if (page !== "apps" || detail) {
                  setToolsOpen(true);
                  location.hash = "#/apps";
                  setTimeout(
                    () =>
                      document
                        .querySelector<HTMLInputElement>(".search input")
                        ?.focus(),
                    80,
                  );
                }
              }}
            />
            <kbd>{navigator.userAgent.includes("Mac") ? "⌘ K" : "Ctrl K"}</kbd>
          </form>
          {page === "kit" && !editing && (
            <a className="icon-button tools-enter" href={resume || "#/tools"} data-running={!!resume || toolOpen}
              aria-label={resume ? "간편 도구 다시 열기" : "간편 도구"} title={resume ? "간편 도구 다시 열기" : "간편 도구"}>
              <BriefcaseBusiness aria-hidden="true" />
            </a>
          )}
          <a
            className="icon-button mobile-search"
            href="#/apps"
            aria-label="앱 검색"
            onClick={e => {
              if(page==="kit" && !editing && !e.ctrlKey && !e.metaKey){
                e.preventDefault();
                openLauncher();
                return;
              }
              setToolsOpen(true);
              setTimeout(
                () =>
                  document
                    .querySelector<HTMLInputElement>(".search input")
                    ?.focus(),
                80,
              );
            }}
          >
            <Search /><span className="dock-label">검색</span>
          </a>
          {page==="kit" && !editing && <button className="icon-button studio-enter" aria-label="작업실" title="작업실" onClick={()=>returnHome(()=>moveToStudio(true))}><Monitor/><span className="dock-label">작업실</span></button>}
          <button
            className="icon-button"
            aria-label="배경 감상"
            title="배경 감상"
            onClick={() => returnHome(()=>setWatch(true))}
          >
            <Eye /><span className="dock-label">풍경</span>
          </button>
          <a
            className="icon-button"
            href="#/settings"
            aria-current={page === "settings" ? "page" : undefined}
            aria-label="설정"
          >
            <Settings /><span className="dock-label">설정</span>
          </a>
        </div>
        </div>
      </header>
      {page==="settings" && <div aria-hidden="true" className="sample-apps">
        {pinned.length ? pinned.slice(0,4).map(app=>
          <div key={app.id}><AppIcon app={app}/><strong>{app.name}</strong></div>
        ) : <strong>내 앱</strong>}
      </div>}
      <main
        id="main"
        className={detail ? "detail-page" : ""}
        ref={main}
        tabIndex={-1}
      >
        {!online && (
          <div className="offline-note" role="status">
            <Info />
            <span>
              오프라인이에요. 앱 구성은 정리할 수 있지만, 외부 앱 실행에는
              인터넷이 필요할 수 있어요.
            </span>
          </div>
        )}
        {error && (
          <div className="alert" role="alert">
            <Info />
            <span>{error}</span>
            <button
              className="icon-button"
              onClick={() => setError("")}
              aria-label="안내 닫기"
            >
              <X />
            </button>
          </div>
        )}
        {update && <UpdateNotice worker={update}/>}
        {detail ? (
          <>
            <a className="back" href="#/apps">
              <ArrowLeft />
              전체 앱
            </a>
            <div className="detail-header">
              <AppIcon app={detail} large />
              <div>
                <span className="eyebrow">{detail.category}</span>
                <h1>{detail.name}</h1>
                <p>{detail.short}</p>
              </div>
            </div>
            <div className="detail-layout">
              <section className="detail-body">
                <p className="description">{detail.description}</p>
                <div className="use-cases">
                  <h2>이런 때 써요</h2>
                  <ul>
                    {detail.uses.map((t) => (
                      <li key={t}>{t}</li>
                    ))}
                  </ul>
                </div>
                <div className="info-note">
                  <Info />
                  <span>
                    {detail.id.startsWith("tool-")?"기기 안에서만 처리해요.":"기록은 기존 앱에서 관리해요."}
                    <br />
                    <small>
                      미노팩에서는 앱을 열고 내 앱을 정리할 수 있어요.
                    </small>
                  </span>
                </div>
                {detail.id===demo.id && <a className="button" href={detail.url+demo.suffix}
                  target="_blank" rel="noopener noreferrer" onClick={()=>launch(detail.id,true)}>
                  {demo.label} <ExternalLink/>
                </a>}
                {next && <div className="related">
                  <h2>이어서 하기</h2>
                  <a href={next.app.url} target={next.app.id.startsWith("tool-") ? undefined : "_blank"} rel="noopener noreferrer" onClick={()=>launch(next.app.id)}>
                    <AppIcon app={next.app}/><span>{next.app.name} · {next.label}</span><ArrowRight/>
                  </a>
                </div>}
              </section>
              <aside className="detail-actions">
                <a
                  className="button primary"
                  href={detail.url}
                  target={detail.id.startsWith("tool-") ? undefined : "_blank"}
                  rel="noopener noreferrer"
                  onClick={() => launch(detail.id)}
                >
                  앱 열기
                  {!detail.id.startsWith("tool-") && <ExternalLink />}
                </a>
                <button className="button" onClick={() => toggle(detail.id)}>
                  {kit.pinned.includes(detail.id) ? <Check /> : <Plus />}
                  {kit.pinned.includes(detail.id)
                    ? "내 앱에 담았어요"
                    : "내 앱에 담기"}
                </button>
                <p>{detail.id.startsWith("tool-") ? "미노팩 안에서 열어요." : "기존 앱을 새 탭으로 열어요."}</p>
              </aside>
            </div>
          </>
        ) : route.startsWith("#/app/") ? (
          <section className="empty">
            <h1>앱을 찾지 못했어요</h1>
            <a className="button primary" href="#/apps">
              전체 앱 보기
            </a>
          </section>
        ) : page === "kit" ? (
          <>
            <section className="kit-panel" data-count={editing?0:pinned.length}>
            <div className="page-heading">
              <div>
                <h1><RiverMark/>내 앱</h1>
                {!editing && recent[0] && <a className="resume-app" target={recent[0].id.startsWith("tool-") ? undefined : "_blank"} rel="noopener noreferrer"
                  href={recent[0].url+(kit.lastDemo?demo.suffix:"")}
                  onClick={()=>launch(recent[0].id,kit.lastDemo)}>
                  <History aria-hidden="true"/><span>다시 열기</span><strong>{kit.lastDemo?"Valumin 샘플":recent[0].name}</strong>
                </a>}
              </div>
              <button
                className={"button compact " + (editing ? "selected" : "")}
                onClick={() => setEditing(!editing)}
                aria-pressed={editing}
              >
                {editing ? <Check /> : <Pencil />}
                <span>{editing ? "완료" : "편집"}</span>
              </button>
              {!editing && <Panel {...panel}/>}
            </div>
            {editing && (
              <div className="edit-note">
                <GripVertical />
                <span>
                  화살표로 순서를 바꾸거나 앱을 빼보세요.
                  <br className="mobile-only" /> PC에서는 끌어서 옮길 수도
                  있어요.
                </span>
              </div>
            )}
            {pinned.length ? (
              <div className="kit-grid" role="region" aria-label="고정한 앱">
                {pinned.map((a, i) => (
                  <article
                    className={"kit-card " + (editing ? "is-editing" : "")}
                    key={a.id}
                    draggable={editing}
                    onDragStart={() => {
                      dragged.current = a.id;
                    }}
                    onDragOver={(e) => {
                      if (editing) e.preventDefault();
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      const from = kit.pinned.indexOf(dragged.current),
                        to = kit.pinned.indexOf(a.id);
                      if (editing && from >= 0 && to >= 0) {
                        const next = [...kit.pinned];
                        next.splice(to, 0, next.splice(from, 1)[0]);
                        setKit({ ...kit, pinned: next });
                      }
                    }}
                    style={
                      {
                        "--app-color": a.color,
                        "--app-tint": a.tint,
                      } as React.CSSProperties
                    }
                  >
                    {editing ? (
                      <div className="editing-app">
                        <AppIcon app={a} />
                        <strong>{a.name}</strong>
                        <span>{a.short}</span>
                      </div>
                    ) : (
                      appLink(a, "tile")
                    )}
                    <div className="card-foot">
                      {editing ? (
                        <>
                          <button
                            className="icon-button"
                            disabled={i === 0}
                            onClick={() => shift(a.id, -1)}
                            aria-label={a.name + " 앞으로 이동"}
                          >
                            <ArrowUp />
                          </button>
                          <button
                            className="icon-button"
                            disabled={i === pinned.length - 1}
                            onClick={() => shift(a.id, 1)}
                            aria-label={a.name + " 뒤로 이동"}
                          >
                            <ArrowDown />
                          </button>
                          <button
                            className="icon-button remove"
                            onClick={() => toggle(a.id)}
                            aria-label={a.name + " 내 앱에서 빼기"}
                          >
                            <X />
                          </button>
                        </>
                      ) : (
                        <>
                          <a
                            href={"#/app/" + a.id}
                            className="icon-button tile-info"
                            title="앱 소개"
                            aria-label={a.name + " 앱 소개"}
                          >
                            <Info />
                          </a>
                        </>
                      )}
                    </div>

                  </article>
                ))}
              </div>
            ) : (
              <section className="empty">
                <Heart />
                <h2>자주 쓰는 앱을 고정해 보세요</h2>
                <p>전체 앱에서 마음에 드는 앱의 별 버튼을 눌러주세요.</p>
                <a className="button primary" href="#/apps">
                  앱 둘러보기
                  <ArrowRight />
                </a>
              </section>
            )}
            </section>
            {!editing && (
              <details className="home-shelf">
                <summary>다른 앱 둘러보기</summary>
                <div className="section-heading">

                  <a className="text-link" href="#/apps">
                    전체 앱<ArrowRight />
                  </a>
                </div>
                <div className="shelf-grid">
                  {apps
                    .filter((a) => !kit.pinned.includes(a.id))
                    .map((a) => (
                      <article className="shelf-item" key={a.id}>
                        {appLink(a, "shelf-launch")}
                        <a
                          className="icon-button shelf-info"
                          href={"#/app/" + a.id}
                          title="앱 소개"
                          aria-label={a.name + " 앱 소개"}
                        >
                          <Info />
                        </a>
                        {add(a)}
                      </article>
                    ))}
                </div>
                {apps.every((a) => kit.pinned.includes(a.id)) && (
                  <p className="shelf-empty">
                    모든 앱을 내 앱에 담았어요. 편집에서 순서를 바꿔보세요.
                  </p>
                )}
                <p className="shelf-note">
                  <ExternalLink />
                  앱을 누르면 새 탭으로 열려요.
                </p>
              </details>
            )}
          </>
        ) : page === "apps" ? (
          <>
            {!toolsOpen && <div className="mp-mobile-tabs">
              {["전체","내 앱","간편 도구"].map(name=><button key={name}
                aria-pressed={name==="내 앱"?pinnedOnly:!pinnedOnly&&filter===name}
                onClick={()=>{setQuery("");setPinnedOnly(name==="내 앱");setFilter(name==="간편 도구"?name:"전체")}}>
                {name}
              </button>)}
            </div>}
            <button
              className="filter-toggle"
              onClick={() => setToolsOpen(!toolsOpen)}
              aria-expanded={toolsOpen}
            >
              {toolsOpen ? <X /> : <List />}
              {toolsOpen ? "접기" : (query || pinnedOnly || filter!=="전체") ? "필터 적용 중" : "필터"}
            </button>
            <div className={"tools " + (toolsOpen ? "expanded" : "")}>
              <div className="page-heading library-heading">
                <div>
                  <h1>전체 앱</h1>
                  <p>생활 도구부터 게임까지, 나에게 맞는 앱을 찾아요.</p>
                </div>
                <div role="search" className="search">
                  <Search />
                  <input
                    aria-label="앱 찾기"
                    onKeyDown={e=>{
                      if(e.key==="Enter" && query.trim() && !e.repeat && !e.nativeEvent.isComposing && e.keyCode!==229)
                        document.querySelector<HTMLAnchorElement>(".catalog .launch")?.click();
                    }}
                    placeholder="이름, 분류, 용도 검색"
                    type="search"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                  />
                  {query && <button type="button" aria-label="검색어 지우기" onClick={(event) => {
                    setQuery("");
                    event.currentTarget.parentElement?.querySelector("input")?.focus();
                  }}><X /></button>}
                </div>
              </div>
              <div className="filters" role="group" aria-label="앱 분류">
                {["전체", "생활", "건강", "도구", "게임", "간편 도구"].map((f) => (
                  <button
                    key={f}
                    className={filter === f ? "active" : ""}
                    aria-pressed={filter === f}
                    onClick={() => setFilter(f)}
                  >
                    {f}
                  </button>
                ))}
              </div>
              <div className="browse-tools">
                <button
                  className={"pin-filter " + (pinnedOnly ? "active" : "")}
                  aria-pressed={pinnedOnly}
                  onClick={() => setPinnedOnly(!pinnedOnly)}
                >
                  <Pin />
                  담은 앱만
                </button>
                <div
                  className="view-switch"
                  role="group"
                  aria-label="앱 보기 방식"
                >
                  <button
                    className={view === "grid" ? "active" : ""}
                    aria-label="아이콘 보기"
                    aria-pressed={view === "grid"}
                    onClick={() => setView("grid")}
                  >
                    <LayoutGrid />
                  </button>
                  <button
                    className={view === "list" ? "active" : ""}
                    aria-label="목록 보기"
                    aria-pressed={view === "list"}
                    onClick={() => setView("list")}
                  >
                    <List />
                  </button>
                </div>
              </div>
              <div className="catalog-summary">
                <div className="catalog-count" role="status" aria-live="polite">
                  {query.trim()
                    ? `“${query.trim()}” 검색 결과 ${visible.length}개`
                    : `${filter === "전체" ? "전체" : filter} 앱 ${visible.length}개`}
                </div>
                {(query || filter !== "전체" || pinnedOnly) && (
                  <button
                    className="text-button"
                    onClick={() => {
                      setQuery("");
                      setFilter("전체");
                      setPinnedOnly(false);
                    }}
                  >
                    초기화
                  </button>
                )}
              </div>
            </div>
            {filter==="간편 도구" && <a className="mp-gallery-link" href="#/tools"><LayoutGrid/> 도구 홈에서 미리보기 <ArrowRight/></a>}
            {visible.length ? (
              <div className={"catalog view-" + view}>
                {visible.map(a => (
                  <article className="catalog-row" key={a.id}>
                    {appLink(a)}
                    <div className="row-controls">
                      <a
                        className="icon-button"
                        href={"#/app/" + a.id}
                        title="앱 소개"
                        aria-label={a.name + " 앱 소개"}
                      >
                        <Info />
                      </a>
                      {add(a)}
                    </div>
                    {view === "grid" && quick(a)}
                  </article>
                ))}
              </div>
            ) : (
              <section className="empty">
                <Search />
                <h2>찾는 앱이 없어요</h2>
                <p>다른 이름이나 분류로 찾아보세요.</p>
                <button
                  className="button"
                  onClick={() => {
                    setQuery("");
                    setFilter("전체");
                    setPinnedOnly(false);
                  }}
                >
                  검색 초기화
                </button>
              </section>
            )}
            <p className="catalog-foot">
              <ExternalLink />
              앱을 누르면 기존 앱이 새 탭으로 열려요.
            </p>
          </>
        ) : (
          <>
            <h1 className="settings-name">설정</h1>
            <HomeSettings value={home} save={home=>setKit(k=>({...k,home}))}/>
            <SceneryControls key={restores} settings={scenery} panel={panel}
              preview={()=>{previewScroll.current=window.scrollY;setWatch(true)}}/>
            <section className="settings-section">
              <h2>화면 테마</h2>
              <div className="theme-options">
                {[
                  ["system", "기기 설정", Monitor],
                  ["light", "밝게", Sun],
                  ["dark", "어둡게", Moon],
                ].map(([value, label, Icon]) => (
                  <button
                    key={value as string}
                    className={kit.theme === value ? "active" : ""}
                    aria-pressed={kit.theme === value}
                    onClick={() => setKit({ ...kit, theme: value as string })}
                  >
                    {React.createElement(Icon as typeof Sun)}
                    {label as string}
                  </button>
                ))}
              </div>
            </section>
            {recoveryRaw !== null && (
              <section className="settings-section recovery-section">
                <h2>복구용 원본 보관 중</h2>
                <p>
                  읽지 못한 저장 데이터를 별도로 보관했어요. 원본 파일을
                  내려받아 안전하게 확인할 수 있어요.
                </p>
                <button
                  className="button"
                  onClick={() => {
                    const url = URL.createObjectURL(
                      new Blob([recoveryRaw!], { type: "application/json" }),
                    );
                    const a = document.createElement("a");
                    a.href = url;
                    a.download = "minopack-recovery.json";
                    a.click();
                    setTimeout(() => URL.revokeObjectURL(url), 1000);
                  }}
                >
                  <Download />
                  원본 내려받기
                </button>
              </section>
            )}
            <section className="settings-section">
              <h2>대시보드</h2>
              <p>홈 위쪽 손잡이를 당겨 열고 검색창 옆 설정에서 그룹 순서와 카드 크기, 표시 정보를 바꿀 수 있어요. 배경 어둡기를 0%로 두면 풍경의 밝기가 유지돼요.</p>
              <BoardDim {...panel}/>
            </section>
            <Backup settings={{kit,view,scene:scenery.value,panel:panel.v}}
              apply={(next,full)=>{
                setUndo(null);setNotice("");setKit(next.kit);
                if(full){
                  panel.set(next.panel);
                  scenery.update(next.scene);
                  setView(next.view);
                  resetScene(n=>n+1);
                }
              }}/>
            <section className="settings-section">
              <h2>홈 화면에 설치</h2>
              {window.matchMedia("(display-mode: standalone)").matches ? (
                <p>앱으로 사용하고 있어요.</p>
              ) : install ? (
                <button
                  className="button primary"
                  onClick={async () => {
                    await install.prompt();
                    const result = await install.userChoice;
                    if (result.outcome === "accepted") setInstall(null);
                  }}
                >
                  <Download />
                  미노팩 설치
                </button>
              ) : (
                <>
                  <p>
                    아이폰 Safari에서 공유 버튼을 누른 뒤<br />
                    <strong>홈 화면에 추가</strong>를 선택하세요.
                  </p>
                  <p className="muted">
                    PC·안드로이드는 브라우저의 설치 메뉴를 이용하세요.
                    <br />
                    개별 앱의 오프라인 사용은 각 앱의 지원 여부에 따라 달라요.
                  </p>
                </>
              )}
            </section>
            <section className="settings-section">
              <h2>이 기기에서 사용 중</h2>
              <p>
                로그인 없이 사용할 수 있어요. 지금은 이 기기의 브라우저에 앱
                구성을 저장해요. 다른 기기로 옮길 때는 백업 파일을 이용하세요.
              </p>
            </section>
            <p className="version">미노팩 {appVersion}</p>
          </>
        )}
      </main>
      <div className="toast-region" aria-live="polite">
        {notice && (
          <div className="toast">
            <Check />
            <span>{notice}</span>
            {undo && (
              <button
                onClick={() => {
                  setKit(undo);
                  setUndo(null);
                  setNotice("되돌렸어요.");
                }}
              >
                되돌리기
              </button>
            )}
            <button
              aria-label="알림 닫기"
              onClick={() => {
                setNotice("");
                setUndo(null);
              }}
            >
              <X />
            </button>
          </div>
        )}
      </div>
    </>
  );
}
const Tools=React.lazy(()=>import("./tools/Tools"));
function pinTool(id:string,active:boolean) {
  const current=read();
  if(loadError || recoveryRaw)throw Error();
  const pinned=current.pinned.filter(item=>item!==id);
  if(active)pinned.push(id);
  localStorage.setItem(KEY,JSON.stringify({...current,pinned}));
  window.dispatchEvent(new Event("minopack-kit"));
  return pinned;
}
function Root(){
  const [update, setUpdate] = useState<ServiceWorker | null>(null);
  useEffect(()=>{
    if (import.meta.env.PROD && import.meta.env.MODE !== "design" && "serviceWorker" in navigator)
      navigator.serviceWorker
        .register(import.meta.env.BASE_URL + "sw.js")
        .then((r) => {
          // Registration checks for updates. It may already be installing when we subscribe.
          const observe = () => {
            const candidate = r.installing;
            if (!candidate) return;
            const check = () => {
              if (candidate.state === "installed" && r.active && navigator.serviceWorker.controller)
                setUpdate(candidate);
            };
            candidate.addEventListener("statechange", check);
            check();
          };
          r.addEventListener("updatefound", observe);
          observe();
          if (r.waiting) setUpdate(r.waiting);
        })
        .catch(() => {});
  },[]);
  const [parcel,send]=useState<Parcel>();
  const [intakeId,newIntake]=useState(0);
  const [hash,change]=useState(location.hash);
  const [parked,park]=useState<string>();
  const showing=hash==="#/tools" || hash.startsWith("#/tools/");
  const route=showing ? hash : parked;
  const app=route && route.startsWith("#/tools/") ? toolEditors.find(a=>a.id==="tool-"+(shortcut(route)?.mode??route.slice(8))) : undefined;
  useEffect(()=>{
    if(showing)park(undefined);
  },[hash,showing]);
  useEffect(()=>{
    if(!app)return;
    window.scrollTo(0,0);
    const entry=catalogTool(app);if(!apps.includes(entry))return;
    const k=read();
    if(k.recent[0]===entry.id||loadError||recoveryRaw)return;
    try{localStorage.setItem(KEY,JSON.stringify({...k,recent:opened(k.recent,entry.id),lastDemo:false}));window.dispatchEvent(new Event("minopack-kit"))}catch{}
  },[app]);
  useEffect(()=>{
    const update=()=>change(location.hash);
    window.addEventListener("hashchange",update);
    return ()=>window.removeEventListener("hashchange",update);
  },[]);
  const home=route==="#/tools"||route==="#/tools/";
  return <>
    <App update={update} toolOpen={showing} resume={!showing ? parked : undefined}/>
    {(!showing || home) && <Intake key={hash} start={data=>{newIntake(id=>id+1);send(data);location.hash="#/tools/"+data.mode}}/>}
    {route && <React.Activity mode={showing ? "visible" : "hidden"}>
      {home||app ? <React.Suspense fallback={<p className="tool-loading" role="status">도구 여는 중…</p>}>
        <Tools key={intakeId} route={route} minimize={()=>{park(route);location.hash="#/kit"}}
          getKit={read} pin={pinTool} app={app} parcel={parcel} consumed={()=>send(undefined)}/>
      </React.Suspense> : <a className="tool-loading" href="#/apps">도구를 찾지 못했어요. 전체 앱 보기</a>}
    </React.Activity>}
  </>
}
createRoot(document.getElementById("root")!).render(<Root />);
