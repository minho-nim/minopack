import {Ambience} from "./Ambience";
import {AudioLines} from "lucide-react";
import {useRoomRoutine} from "./useRoomRoutine";
import {RoomDesign,PresetPicker} from "./RoomDesign";
import {MonitorDock} from "./MonitorDock";
import {RainGlass} from "./RainGlass";
import {MonitorWallpaper} from "./MonitorWallpaper";
import {useMonitor} from "./useMonitor";
import {DeskControls} from "./DeskControls";
import {Curtain} from "./Curtain";
import {FocusCup} from "./FocusCup";
import {matchesApp} from "./appSearch.mjs";
import {keys} from "./backup.mjs";
import {DeskSlider} from "./DeskSlider";
import {readStudio,wallpaper} from "./studioLevels.mjs";
import {apps,type AppInfo} from "./data";
import { useLayoutEffect, useEffect, useRef, useState, type ReactNode, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import {
  Star, Palette, ArrowUp, Ellipsis, ChevronLeft, ChevronRight, Plus,
  Blinds,
  Coffee,
  LampDesk,
  LayoutGrid,
  NotebookPen,
  Search,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import {RiverArch} from "./RiverArch";
import {RiverMark} from "./HomeIdentity";
import "./studio.css";
import "./workroom.css";
import {DeskFinish} from "./DeskFinish";
import "./finish.css";
import "./routines.css";

const levelsKey=keys.studio;
const noteKey = keys.note;
export function moveToStudio(open: boolean) {
  const target = document.getElementById(open ? "studio" : "root");
  target?.scrollIntoView({
    behavior:
      document.body.dataset.still ||
      matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth",
  });
}

// Soft, overlapping bell tones. Start audio only in response to a speaker press.
function startMusic(ctx: AudioContext, volume:number, slow:boolean, pulse:(strength:number)=>void) {
  const output=ctx.createGain();
  output.gain.value=volume/100;
  output.connect(ctx.destination);
  let loop:number;
  const chords = [
    [50, 57, 61, 66, 69],
    [47, 54, 57, 62, 66],
    [43, 50, 54, 59, 62],
    [45, 52, 55, 59, 64],
  ];
  let step = 0;
  function play() {
    const chord = chords[Math.floor(step / 8) % chords.length];
    const pattern=slow?[0, 3, 1, 2, 4, 1, 2, 3]:[0, 2, 3, 1, 4, 3, 2, 1];
    const pitch = chord[pattern[step++ % 8]] - (slow?12:0);
    const tone = ctx.createOscillator(),
      gain = ctx.createGain(),
      now = ctx.currentTime;
    tone.frequency.value = 440 * Math.pow(2, (pitch - 69) / 12);
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(0.055, now + 0.09);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 3);
    tone.connect(gain).connect(output);
    tone.start();
    if(volume) pulse(Math.sqrt(volume/100)*(1.35-pitch/100));
    tone.stop(now + 3);
    loop=window.setTimeout(play,slow?1050:650);
  }
  play();
  return {
    changeVolume(value:number){volume=value;output.gain.setTargetAtTime(value/100,ctx.currentTime,.035)},
    changeTempo(value:boolean){slow=value},
    close(){clearTimeout(loop);void ctx.close()}
  };
}

type StudioProps = {
  updateNotice: ReactNode;
  sky:{kind:string;strength:number;cloud:number;crosswind:number};
  power:boolean;
  phase: string;
  time: string;
  weather: ReactNode;
  wind: number;
  still: boolean;
  calm: boolean;
  pinned: AppInfo[];
  onSort:(ids:string[])=>void;
  onPin:(id:string)=>void;
  link: (app: AppInfo) => ReactNode;
};

export function Studio({ updateNotice, weather, sky, power, phase, time, wind, still, calm, pinned, onSort, onPin, link }: StudioProps) {
  const decor=useRef<HTMLDialogElement>(null);
  const section = useRef<HTMLElement>(null),
    dialog = useRef<HTMLDialogElement>(null);
  const player = useRef<ReturnType<typeof startMusic>>(undefined);
  const [volume,setVolume]=useState(60);
  const [slow,setSlow]=useState(false);
  const {monitor,openMonitor,closeMonitor,resetMonitor}=useMonitor(still);
  const focusTimer=useRef<HTMLDialogElement>(null);
  const [query,search]=useState("");
  const [category,setCategory]=useState("전체");
  const [tools,setTools]=useState(false);
  const sound=useRef<HTMLDialogElement>(null);
  const [ambient,setAmbient]=useState(false);
  const ordered=[...pinned,...apps.filter(a=>!pinned.includes(a))];
  const results=ordered.filter(a=>(category==="전체"||category===a.category)&&matchesApp(a,query));
  function resetSearch(){search("");setCategory("전체")}
  const [levels,setLevels]=useState(()=>{
    try{return readStudio(JSON.parse(localStorage.getItem(levelsKey)??"null"))}
    catch{return readStudio(null)}
  });

  const [saveError,setSaveError]=useState(false);
  const [focusLamp,setFocusLamp]=useState(false);
  const [running,setRunning]=useState(false);
  const {view,active,assign,change}=useRoomRoutine(levels,setLevels,time,running);
  const screen=wallpaper(view.screen,phase);
  const {lamp,curtain,angle=0,kelvin=3200}=view;
  const cool=(kelvin-2700)/3300;
  const brightness=focusLamp&&running?Math.max(lamp,75):lamp;
  const lit=brightness>0;
  const drawn=curtain>0;
  const update=(key:"lamp"|"curtain"|"angle"|"kelvin",value:number)=>{
    if(key==="lamp")setFocusLamp(false);
    if(view[key]!==value)change({...view,[key]:value});
  };
  const cycleLamp=()=>update("lamp",brightness<50?50:brightness<100?100:0);
  const cycleCurtain=()=>update("curtain",drawn?0:100);
  const pending=useRef<typeof levels|null>(null);
  const initial=useRef(levels);
  function flushLevels(){
    if(!pending.current)return;
    try{
      localStorage.setItem(levelsKey,JSON.stringify(pending.current));
      pending.current=null;
      setSaveError(false);
    }catch{setSaveError(true)}
  }
  useEffect(()=>{
    window.addEventListener("pagehide",flushLevels);
    return ()=>{
      window.removeEventListener("pagehide",flushLevels);
      flushLevels();
    };
  },[]);
  useEffect(()=>{
    if(levels===initial.current)return;
    pending.current=levels;
    const timer=setTimeout(flushLevels,180);
    return ()=>clearTimeout(timer);
  },[levels]);
  const [playing, music] = useState(false);
  const [saved, setSaved] = useState(false);
  const [note, write] = useState(""),
    [failed, fail] = useState(false),
    [audioError, error] = useState(false);
  const [page,turn]=useState(0);
  const pages=note.split("\f");
  const sheet=Math.min(page,pages.length-1);
  function saveSheets(values:string[]){
    const value=values.join("\f");
    write(value);
    try{
      localStorage.setItem(noteKey,value);
      fail(false);setSaved(true);
    }catch{fail(true)}
  }
  function silence() {
    player.current?.close();
    player.current = undefined;
    music(false);
  }
  async function toggleMusic() {
    if (player.current) {
      silence();
      return;
    }
    error(false);
    try {
      const ctx = new AudioContext();
      player.current = startMusic(ctx,volume,slow,strength=>{
        const room=section.current;
        if(!room?.hasAttribute("data-active") || document.body.hasAttribute("data-still") ||
          matchMedia("(prefers-reduced-motion: reduce)").matches) return;
        room.querySelectorAll('[data-power=false] .cone').forEach(cone=>cone.animate([
          {opacity:0,transform:"scale(.87)"},
          {opacity:strength,transform:"scale(1.03)",offset:.15},
          {opacity:0,transform:"scale(1.6)"}
        ],600));
      });
      music(true);
      await ctx.resume();
    } catch {
      silence();
      error(true);
    }
  }
  useLayoutEffect(() => {
    try {
      write(localStorage.getItem(noteKey) ?? "");
    } catch {
      fail(true);
    }
    const node = section.current!,
      body = document.body;
    if (still) body.dataset.still = "true";
    // Defer the desk image until the home scene has had time to paint.
    // Scrolling directly to the desk bypasses the delay.
    const warmup=window.setTimeout(()=>node.setAttribute("data-ready",""),1800);
    const home = document.getElementById("root")!;
    function sync() {
      const box = node.getBoundingClientRect();
      const progress = Math.max(0, Math.min(1, 1 - box.top / box.height));
      const active = progress > 0.5;
      const changed = body.classList.contains("at-desk") !== active;
      const transferFocus = changed && document.activeElement !== body;
      body.classList.toggle("at-desk", active);
      home.inert = active;
      node.inert = !active;
      node.toggleAttribute("data-visible", progress > 0);
      body.style.setProperty("--pan", String(progress));
      // Ease the skyline into place as the desk enters the foreground.
      const t = Math.max(0, (progress - 0.24) / 0.76);
      body.style.setProperty("--sky-pan", String(t * t * (3 - 2 * t)));
      node.toggleAttribute("data-active", active);
      if (transferFocus)
        document
          .querySelector<HTMLButtonElement>(
            active ? ".room-home" : ".studio-enter",
          )
          ?.focus({ preventScroll: true });
      if(!active)node.querySelector<HTMLElement>("#desk-light")?.hidePopover?.();
      if (!active && player.current) silence();
      if(changed&&!active)setAmbient(false);
    }
    sync();
    const firstFrame=requestAnimationFrame(sync);
    window.addEventListener("scroll", sync, { passive: true });
    window.addEventListener("resize", sync);
    return () => {
      clearTimeout(warmup);
      cancelAnimationFrame(firstFrame);
      window.removeEventListener("scroll", sync);
      window.removeEventListener("resize", sync);
      home.inert = false;
      body.classList.remove("at-desk");
      body.style.removeProperty("--pan");
      body.style.removeProperty("--sky-pan");
      delete body.dataset.still;
      player.current?.close();
      player.current = undefined;
      music(false);
    };
  }, [still]);
  useEffect(() => {
    function leave(event: KeyboardEvent) {
      if (event.key === "Escape" && section.current?.hasAttribute("data-active") && !section.current.querySelector("dialog[open],:popover-open"))
        moveToStudio(false);
    }
    window.addEventListener("keydown", leave);
    return () => window.removeEventListener("keydown", leave);
  }, []);
  const actions = [
    {
      label: "모니터",
      id: "monitor",
      icon: LayoutGrid,
      run: openMonitor,
    },
    {
      label: "메모",
      id: "paper",
      icon: NotebookPen,
      run: () => dialog.current?.showModal(),
    },
    {
      label: "집중",
      id: "cup",
      icon: Coffee,
      run: () => focusTimer.current?.showModal(),
    },
    {
      label: "음악",
      id: "speaker",
      icon: playing ? Volume2 : VolumeX,
      run: toggleMusic,
      pressed: playing,
    },
    {
      label: "조명",
      id: "lamp",
      icon: LampDesk,
      run: cycleLamp,
      pressed: lit,
    },
    {
      label: "커튼",
      id: "curtain",
      icon: Blinds,
      run: cycleCurtain,
      pressed: drawn,
    },
  ];
  return createPortal(
    <section id="studio" data-screen={screen} ref={section} aria-label="내 작업실">
      <div className={"studio-view " + phase + (lit ? " illuminated" : "")}>
        <div className="desk-art" data-power={power} data-playing={playing} data-drawn={drawn}
          style={{"--spill":(angle+30)/60,"--beam":-angle+"deg","--aim":angle*.39+"%",
            "--glow":"rgba("+(255-38*cool)+","+(179+54*cool)+","+(86+169*cool)+",.78)",
            "--steam-x":sky.crosswind*18+"px","--overcast":sky.cloud, "--lamp": brightness/100, "--closed":curtain/100} as CSSProperties}>
          {(sky.kind==="비" || sky.kind==="뇌우") && <RainGlass
            strength={sky.strength} wind={sky.crosswind} quiet={still} power={power} calm={calm}/>}
          <div className="window-post" aria-hidden="true"/>
          <div className="interior">
            <DeskFinish {...view}/>
            <div className="sill" aria-hidden="true"/>
            <div className="air"><div className="morning-light" /></div>
          </div>
          <Curtain value={curtain} change={v=>update("curtain",v)} cycle={cycleCurtain} still={still} power={power} wind={wind}/>
          <div className="light-pool" aria-hidden="true">
            <i className="key-light"/><i className="paper-light"/><i className="cup-light"/>
          </div>
          <div className="desk-screen">
            <button onClick={openMonitor} aria-label="모니터 확대">
              <MonitorWallpaper night={screen==="밤"}/>
            </button>
            <MonitorDock apps={pinned} link={link} onSort={onSort} open={openMonitor}/>
          </div>
          {actions.filter(a=>["speaker","paper","cup"].includes(a.id)).map(a=>
            <button key={a.id} className={"desk-tag tag-"+a.id} onClick={a.run}
              aria-pressed={a.pressed} hidden={a.id==="cup"&&running}>
              <span>{a.id==="speaker"&&playing?"정지":a.label}</span>
            </button>)}
          <FocusCup presetPicker={levels.presets.length?
            <PresetPicker room={levels} label="집중 중" slot="focus" assign={assign}/>:
            <p className="first-preset">꾸미기에서 프리셋을 저장하면 집중할 때 불러올 수 있어요.</p>}
            dialog={focusTimer} light={focusLamp} setLight={setFocusLamp} onRunning={setRunning}/>
          <DeskSlider value={brightness} change={v=>update("lamp",v)} cycle={cycleLamp}/>
          {actions.filter(a=>a.id==="speaker"||a.id==="paper").map(({ id, label, run, pressed }) => (
            <button
              key={id}
              className={"object " + id}
              data-written={id==="paper"&&!!note.trim()}
              aria-label={label}
              aria-pressed={pressed}
              onClick={run}
            >
              {id==="speaker" && <i className="cone" aria-hidden="true"/>}
              <span>{label}</span>
            </button>
          ))}
          <button
            className="object second"
            tabIndex={-1}
            aria-label="왼쪽 스피커"
            aria-pressed={playing}
            onClick={toggleMusic}
          >
            <i className="cone" aria-hidden="true"/><span>음악</span>
          </button>
        </div>
        <div className="room-heading">
          <button className="room-home" onClick={()=>moveToStudio(false)} aria-label="풍경으로">
            <ArrowUp/><RiverMark/><em>Mino</em><span>작업실</span>
          </button>
          <time>{time}</time><span className="room-weather">서울 {weather}</span>
          <button aria-label="작업실 도구" aria-expanded={tools} onClick={()=>setTools(!tools)}><Ellipsis/></button>
        </div>
        <div className="desk-tools" hidden={!tools}>
          {actions.map(({ id, label, icon: Icon, run, pressed }) => (
            <button key={id} data-object={id} aria-label={id==="lamp" ? "조명 조절 · "+brightness+"%" : label}
              popoverTarget={id==="lamp"?"desk-light":undefined}
              aria-pressed={id==="lamp"?undefined:pressed} data-lit={id==="lamp"&&lit}
              onClick={id==="lamp"?undefined:run}>
              <Icon />
              {label}
            </button>
          ))}
          <button aria-label="공간 소리" aria-pressed={ambient} onClick={()=>{setTools(false);sound.current?.showModal()}}><AudioLines/>공간음</button>
          <button aria-label="작업실 꾸미기" onClick={()=>{
            setTools(false);
            decor.current?.showModal();
          }}><Palette/>꾸미기</button>
        </div>
        <DeskControls studio={section} brightness={brightness} angle={angle} kelvin={kelvin}
          update={update} quiet={power||still}/>
        {playing && <div className="desk-mixer" role="group" aria-label="작업실 음악">
          <button aria-label="느린 연주" aria-pressed={slow} onClick={()=>{
            player.current?.changeTempo(!slow);
            setSlow(!slow);
          }}>{slow?"느리게":"보통"}</button>
          <input type="range" aria-label="음악 볼륨" value={volume} aria-valuetext={volume+"%"}
            onChange={e=>{
              const value=e.currentTarget.valueAsNumber;
              player.current?.changeVolume(value);
              setVolume(value);
            }}/>
          <span>{volume}%</span>
        </div>}
        {updateNotice}
        {saveError && !audioError && <p role="alert">작업실 설정을 이 기기에 저장할 수 없어요.</p>}
        {audioError && (
          <p role="alert">이 브라우저에서 음악을 재생할 수 없어요.</p>
        )}
      </div>
      <dialog className="decor" ref={decor} aria-label="작업실 꾸미기"
        onClose={()=>section.current?.querySelector<HTMLButtonElement>(".room-heading button:last-child")?.focus()}
        onClick={event=>{if(event.target===event.currentTarget)decor.current?.close()}}>
        <RoomDesign room={view} time={time} active={active} assign={assign} change={change} phase={phase} failed={saveError}
          apply={next=>{setFocusLamp(false);change(next)}} close={()=>decor.current?.close()}/>
      </dialog>
      <Ambience dialog={sound} playing={ambient} setPlaying={setAmbient} kind={sky.kind} strength={sky.strength} wind={wind}/>
      <dialog ref={monitor} className="monitor-view room-catalog" aria-label="작업실 모니터"
        onCancel={e=>{e.preventDefault();closeMonitor()}}
        onClose={()=>{resetMonitor();resetSearch()}}
        onKeyDown={e=>{
          if(e.nativeEvent.isComposing)return;
          if(e.key==="Escape"&&query){
            e.preventDefault();
            search("");
            monitor.current?.querySelector("input")?.focus();
          }
          if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==="k"){
            e.preventDefault();
            const input=monitor.current?.querySelector("input");
            input?.focus();
            input?.select();
          }
        }}
        onClick={e=>{if(e.target===e.currentTarget)closeMonitor()}}>
        <section className="tool-layout">
          <aside><RiverArch/><time>{time}</time><span>서울　·　한강 작업실</span></aside>
          <article>
          <h1>전체 앱</h1>
          <button className="close-tools" aria-label="모니터 닫기" onClick={closeMonitor}><X/></button>
          <label className="monitor-search">
            <Search/>
            <input type="search" placeholder="이름이나 용도로 검색" aria-label="작업실 앱 검색"
              value={query} onChange={e=>search(e.target.value)}
              onKeyDown={e=>{
                if(e.nativeEvent.isComposing)return;
                const first=monitor.current?.querySelector<HTMLAnchorElement>(".launch");
                if(e.key==="ArrowDown"){e.preventDefault();first?.focus()}
                if(e.key==="Enter"&&results.length===1)first?.click();
              }}/>
          </label>
          <nav aria-label="앱 분류">
            {["전체",...new Set(apps.map(a=>a.category))].map(name=>
              <button key={name} aria-pressed={category===name} onClick={()=>setCategory(name)}>{name}</button>)}
          </nav>
          <p className="pin-help">내 앱 첫 4개가 모니터에 표시돼요.</p>
          <ol>
            {results.map(app=><li key={app.id}>
              {link(app)}
              <button className="pin-app" aria-pressed={pinned.includes(app)}
                aria-label={app.name+(pinned.includes(app)?" 내 앱에서 빼기":" 내 앱에 담기")}
                onClick={()=>onPin(app.id)}><Star fill={pinned.includes(app)?"currentColor":"none"}/></button>
            </li>)}
          </ol>
          {!results.length&&<p role="status">일치하는 앱이 없어요. <button onClick={resetSearch}>전체 앱 보기</button></p>}
          <a className="manage-apps" href="#/apps">전체 앱 관리 <LayoutGrid/></a>
          </article>
        </section>
      </dialog>
      <dialog ref={dialog} aria-label="작업실 메모"
        onClick={e=>{if(e.target===e.currentTarget&&!failed)dialog.current?.close()}}>
        <div>
          <strong>작업실 메모</strong>
          <button
            aria-label="메모 닫기"
            onClick={() => dialog.current?.close()}
          >
            <X />
          </button>
        </div>
        <textarea key={sheet}
          autoFocus
          aria-label="메모 내용"
          placeholder="떠오른 생각을 적어 보세요."
          value={pages[sheet]}
          onChange={e=>{
            const next=pages.slice();
            next[sheet]=e.target.value.replaceAll("\f","\n");
            saveSheets(next);
          }}
        />
        <nav className="sheet-nav" aria-label="메모 페이지">
          <button aria-label="이전 장" disabled={!sheet} onClick={()=>turn(sheet-1)}><ChevronLeft/></button>
          <span aria-live="polite">{sheet+1} / {pages.length}</span>
          <button aria-label="다음 장" disabled={sheet===pages.length-1} onClick={()=>turn(sheet+1)}><ChevronRight/></button>
          <button aria-label="새 장" onClick={()=>{
            if(!pages.at(-1)?.trim()){turn(pages.length-1);return}
            saveSheets([...pages,""]);turn(pages.length);
          }}><Plus size={18}/>새 장</button>
        </nav>
        <small role="status">
          {failed
            ? "저장하지 못했어요. 닫기 전에 내용을 복사해 주세요."
            : saved ? "이 기기에 저장했어요." : "이 브라우저에 자동 저장돼요."}
        </small>
      </dialog>
    </section>,
    document.body,
  );
}
