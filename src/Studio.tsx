import type { AppInfo } from "./data";
import { useEffect, useRef, useState, type ReactNode, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import {
  ArrowUp,
  Blinds,
  LampDesk,
  LayoutGrid,
  NotebookPen,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import "./studio.css";

const noteKey = "minopack:studio-note";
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
function startMusic(ctx: AudioContext) {
  const chords = [
    [50, 57, 61, 66, 69],
    [47, 54, 57, 62, 66],
    [43, 50, 54, 59, 62],
    [45, 52, 55, 59, 64],
  ];
  let step = 0;
  function play() {
    const chord = chords[Math.floor(step / 8) % chords.length];
    const pitch = chord[[0, 2, 3, 1, 4, 3, 2, 1][step++ % 8]];
    const tone = ctx.createOscillator(),
      gain = ctx.createGain(),
      now = ctx.currentTime;
    tone.frequency.value = 440 * Math.pow(2, (pitch - 69) / 12);
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(0.055, now + 0.09);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 3);
    tone.connect(gain).connect(ctx.destination);
    tone.start();
    tone.stop(now + 3);
  }
  play();
  const loop = setInterval(play, 650);
  return () => {
    clearInterval(loop);
    void ctx.close();
  };
}

type StudioProps = {
  phase: string;
  time: string;
  wind: number;
  still: boolean;
  pinned: AppInfo[];
  link: (app: AppInfo) => ReactNode;
};

export function Studio({ phase, time, wind, still, pinned, link }: StudioProps) {
  const section = useRef<HTMLElement>(null),
    dialog = useRef<HTMLDialogElement>(null);
  const stop = useRef<() => void>(undefined);
  const [brightness, light] = useState(0);
  const [drawn, draw] = useState(false);
  const lit = brightness > 0;
  const lampLabel = ["조명", "약한 빛", "밝은 빛"][brightness];
  const [playing, music] = useState(false);
  const [saved, setSaved] = useState(false);
  const [note, write] = useState(""),
    [failed, fail] = useState(false),
    [audioError, error] = useState(false);
  function silence() {
    stop.current?.();
    stop.current = undefined;
    music(false);
  }
  async function toggleMusic() {
    if (stop.current) {
      silence();
      return;
    }
    error(false);
    try {
      const ctx = new AudioContext();
      stop.current = startMusic(ctx);
      music(true);
      await ctx.resume();
    } catch {
      silence();
      error(true);
    }
  }
  useEffect(() => {
    try {
      write(localStorage.getItem(noteKey) ?? "");
    } catch {
      fail(true);
    }
    const node = section.current!,
      body = document.body;
    if (still) body.dataset.still = "true";
    const home = document.getElementById("root")!;
    function sync() {
      const box = node.getBoundingClientRect();
      const progress = Math.max(0, Math.min(1, 1 - box.top / box.height));
      const active = progress > 0.5;
      const changed = body.classList.contains("at-desk") !== active;
      body.classList.toggle("at-desk", active);
      home.inert = active;
      node.inert = !active;
      node.toggleAttribute("data-visible", progress > 0);
      body.style.setProperty("--pan", String(progress));
      // Ease the skyline into place as the desk enters the foreground.
      const t = Math.max(0, (progress - 0.52) / 0.48);
      body.style.setProperty("--sky-pan", String(t * t * (3 - 2 * t)));
      node.toggleAttribute("data-active", active);
      if (changed)
        document
          .querySelector<HTMLButtonElement>(
            active ? ".studio-back" : ".studio-enter",
          )
          ?.focus({ preventScroll: true });
      if (!active && stop.current) silence();
    }
    sync();
    window.addEventListener("scroll", sync, { passive: true });
    window.addEventListener("resize", sync);
    return () => {
      window.removeEventListener("scroll", sync);
      window.removeEventListener("resize", sync);
      home.inert = false;
      body.classList.remove("at-desk");
      body.style.removeProperty("--pan");
      body.style.removeProperty("--sky-pan");
      delete body.dataset.still;
      stop.current?.();
      stop.current = undefined;
      music(false);
    };
  }, [still]);
  useEffect(() => {
    function leave(event: KeyboardEvent) {
      if (event.key === "Escape" && section.current?.hasAttribute("data-active") && !dialog.current?.open)
        moveToStudio(false);
    }
    window.addEventListener("keydown", leave);
    return () => window.removeEventListener("keydown", leave);
  }, []);
  const actions = [
    {
      label: "전체 앱",
      id: "monitor",
      icon: LayoutGrid,
      run: () => {
        location.hash = "#/apps";
      },
    },
    {
      label: "메모",
      id: "paper",
      icon: NotebookPen,
      run: () => dialog.current?.showModal(),
    },
    {
      label: "음악",
      id: "speaker",
      icon: playing ? Volume2 : VolumeX,
      run: toggleMusic,
      pressed: playing,
    },
    {
      label: lampLabel,
      id: "lamp",
      icon: LampDesk,
      run: () => light((level) => (level + 1) % 3),
      pressed: lit,
    },
    {
      label: "커튼",
      id: "curtain",
      icon: Blinds,
      run: () => draw(!drawn),
      pressed: drawn,
    },
  ];
  return createPortal(
    <section id="studio" ref={section} aria-label="내 작업실">
      <div className={"studio-view " + phase + (lit ? " illuminated" : "")}>
        <div className="desk-art" data-playing={playing} data-drawn={drawn}
          style={{"--lamp": [0,.48,1][brightness], "--breeze": (19 - 10 * wind) + "s"} as CSSProperties}>
          <div className="drape" aria-hidden="true"><div /></div>
          <div className="interior">
            <div className="air"><div className="morning-light" /></div>
          </div>
          <div className="sheer" aria-hidden="true" />
          <div className="light-pool" />
          <div className="desk-screen">
            <button onClick={() => { location.hash = "#/apps"; }} aria-label="모니터에서 전체 앱 열기">
              <time>{time}</time>
            </button>
            {pinned.length > 0 && <div className="screen-dock" role="group" aria-label="즐겨찾는 앱">
              {pinned.slice(0,4).map(app => <div key={app.id} title={app.name}>{link(app)}</div>)}
            </div>}
          </div>
          {actions.filter(a=>a.id!=="monitor").map(({ id, label, run, pressed }) => (
            <button
              key={id}
              className={"object " + id}
              aria-label={id==="lamp" ? "조명 밝기 변경 · " + (lit ? label : "꺼짐") : label}
              aria-pressed={pressed}
              onClick={run}
            >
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
            <span>음악</span>
          </button>
        </div>
        <button className="studio-back" onClick={() => moveToStudio(false)}>
          <ArrowUp />
          풍경으로
        </button>
        <div className="desk-tools">
          {actions.map(({ id, label, icon: Icon, run, pressed }) => (
            <button key={id} data-object={id} aria-label={id==="lamp" ? "조명 밝기 변경 · " + (lit ? label : "꺼짐") : label} aria-pressed={pressed} onClick={run}>
              <Icon />
              {label}
            </button>
          ))}
        </div>
        {audioError && (
          <p role="alert">이 브라우저에서 음악을 재생할 수 없어요.</p>
        )}
      </div>
      <dialog ref={dialog} aria-label="작업실 메모">
        <div>
          <strong>작업실 메모</strong>
          <button
            aria-label="메모 닫기"
            onClick={() => dialog.current?.close()}
          >
            <X />
          </button>
        </div>
        <textarea
          autoFocus
          aria-label="메모 내용"
          placeholder="떠오른 생각을 적어 보세요."
          value={note}
          onChange={(e) => {
            const value = e.target.value;
            write(value);
            try {
              localStorage.setItem(noteKey, value);
              fail(false);
              setSaved(true);
            } catch {
              fail(true);
            }
          }}
        />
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
