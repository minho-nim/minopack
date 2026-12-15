import { Board } from "./Board";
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
  Upload,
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
import { apps, type AppInfo } from "./data";
import { KEY, defaults, normalize, move, opened } from "./state.mjs";
import "./style.css";
import { BoardDim, Panel, usePanel } from "./Panel";
import "./panel.css";
type Kit = {
  version: number;
  pinned: string[];
  recent: string[];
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
      {app.icon ? (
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
          {app.id === "nutrifit" ? "Nutri\nFit" : "min\noom"}
        </span>
      )}
    </span>
  );
}
function App() {
  const panel = usePanel();
  const { phase, time, sky, widget, dayIndex } = useSeoul();
  const [toolsOpen, setToolsOpen] = useState(false);
  const [watch, setWatch] = useState(false),
    [hidden, setHidden] = useState(document.hidden);
  const [motion, setMotion] = useState(() => {
    try {
      return localStorage.getItem("minopack:motion") || "auto";
    } catch {
      return "auto";
    }
  });
  useEffect(() => {
    const change = () => setHidden(document.hidden);
    document.addEventListener("visibilitychange", change);
    return () => document.removeEventListener("visibilitychange", change);
  }, []);
  useEffect(() => {
    document.body.classList.toggle("watch", watch);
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
    [install, setInstall] = useState<any>(null),
    [update, setUpdate] = useState<ServiceWorker | null>(null);
  const [boardOpen, setBoardOpen] = useState(route === "#/kit" && !error);
  const initialKit = useRef(kit);
  const [view, setView] = useState<"grid" | "list">(readView),
    [pinnedOnly, setPinnedOnly] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null),
    main = useRef<HTMLElement>(null),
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
      lastRoute.current = location.hash;
      setRoute(location.hash || "#/kit");
      setEditing(false);
      requestAnimationFrame(() => {
        window.scrollTo(0, scrollPositions.current[location.hash] || 0);
        main.current?.focus({ preventScroll: true });
      });
    };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);
  useEffect(() => {
    try {
      if (!(recoveryRaw !== null && kit === initialKit.current))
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
    if (import.meta.env.PROD && "serviceWorker" in navigator)
      navigator.serviceWorker
        .register(import.meta.env.BASE_URL + "sw.js")
        .then((r) => {
          r.update().catch(() => {});
          if (r.waiting) setUpdate(r.waiting);
          r.addEventListener("updatefound", () =>
            r.installing?.addEventListener("statechange", () => {
              if (r.waiting && navigator.serviceWorker.controller)
                setUpdate(r.waiting);
            }),
          );
        })
        .catch(() => {});
    return () => window.removeEventListener("beforeinstallprompt", handler);
  }, []);
  useEffect(() => {
    const shortcut = (e: KeyboardEvent) => {
      if (document.querySelector("dialog[open]")) return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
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
  }, [editing, query, pinnedOnly, filter]);
  function toggle(id: string) {
    const prev = kit,
      has = kit.pinned.includes(id);
    setKit({
      ...kit,
      pinned: has ? kit.pinned.filter((x) => x !== id) : [...kit.pinned, id],
    });
    setNotice(has ? "내 앱에서 뺐어요." : "내 앱에 담았어요.");
    setUndo(has ? prev : null);
  }
  function launch(id: string) {
    setKit((k) => ({ ...k, recent: opened(k.recent, id) }));
  }
  function backup() {
    const blob = new Blob([JSON.stringify(kit, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "minopack-kit.json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  async function restore(file?: File) {
    if (!file) return;
    try {
      if (file.size > 1024 * 1024)
        throw Error("1MB 이하의 백업을 선택해 주세요.");
      const restored = normalize(JSON.parse(await file.text()), ids);
      if (!window.confirm("현재 앱 구성을 백업 파일의 설정으로 바꿀까요?"))
        return;
      setUndo(kit);
      setKit(restored);
      setNotice("앱 구성을 복원했어요.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "백업 파일을 읽지 못했어요.");
    } finally {
      if (fileInput.current) fileInput.current.value = "";
    }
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
  const visible = apps.filter(
    (a) =>
      (!pinnedOnly || kit.pinned.includes(a.id)) &&
      (filter === "전체" || a.category === filter) &&
      (a.name + " " + a.short + " " + a.description)
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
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
      target="_blank"
      rel="noopener noreferrer"
      onClick={() => launch(a.id)}
      aria-label={a.name + " 열기 (새 탭)"}
    >
      <AppIcon app={a} />
      <span className="app-copy">
        <strong>{a.name}</strong>
        <span>{a.short}</span>
        <span className="long-purpose">{a.description}</span>
      </span>
      <ExternalLink className="external" />
    </a>
  );
  const quick = (a: AppInfo) => (
    <div className="quick">
      <a href={"#/app/" + a.id}>앱 소개</a>
      <a
        href={a.url}
        target="_blank"
        rel="noopener noreferrer"
        onClick={() => launch(a.id)}
      >
        열기 <ExternalLink />
      </a>
    </div>
  );
  return (
    <>
      <Scene
        dayIndex={dayIndex}
        phase={phase}
        sky={sky}
        paused={hidden || motion === "off"}
      />
      {page==="kit" && !editing && !watch && <Board open={boardOpen && !error} setOpen={setBoardOpen} panel={panel} pinned={pinned} widget={widget} link={appLink} still={motion==="off"} />}
      {page==="kit" && !editing && !watch && <Studio phase={phase} time={time} wind={sky.wind} pinned={pinned} link={appLink} still={motion==="off"}/>}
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
      <header className="topbar" data-page={page}>
        <a className="brand" href="#/kit">
          <img src={import.meta.env.BASE_URL + "icons/minopack.svg"} width="28" height="28" alt="" />
          <span>미노팩</span>
        </a>
        {page === "kit" && widget}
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
          <a
            className="icon-button mobile-search"
            href="#/apps"
            aria-label="앱 검색"
            onClick={() => {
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
          {page==="kit" && !editing && <button className="icon-button studio-enter" aria-label="작업실" title="작업실" onClick={()=>moveToStudio(true)}><Monitor/><span className="dock-label">작업실</span></button>}
          <button
            className="icon-button"
            aria-label="배경 감상"
            title="배경 감상"
            onClick={() => setWatch(true)}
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
        {update && (
          <div className="alert">
            <span>새 버전이 준비됐어요.</span>
            <button
              onClick={() => {
                navigator.serviceWorker.addEventListener(
                  "controllerchange",
                  () => location.reload(),
                  { once: true },
                );
                update.postMessage("SKIP_WAITING");
              }}
            >
              새로 열기
            </button>
          </div>
        )}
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
                    기록은 기존 앱에서 관리해요.
                    <br />
                    <small>
                      미노팩에서는 앱을 열고 내 앱을 정리할 수 있어요.
                    </small>
                  </span>
                </div>
                <div className="related">
                  <h2>함께 둘러보기</h2>
                  {apps
                    .filter(
                      (a) =>
                        a.id !== detail.id && a.category === detail.category,
                    )
                    .map((a) => (
                      <a href={"#/app/" + a.id} key={a.id}>
                        <AppIcon app={a} />
                        <span>{a.name}</span>
                        <ArrowRight />
                      </a>
                    ))}
                </div>
              </section>
              <aside className="detail-actions">
                <a
                  className="button primary"
                  href={detail.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => launch(detail.id)}
                >
                  앱 열기
                  <ExternalLink />
                </a>
                <button className="button" onClick={() => toggle(detail.id)}>
                  {kit.pinned.includes(detail.id) ? <Check /> : <Plus />}
                  {kit.pinned.includes(detail.id)
                    ? "내 앱에 담았어요"
                    : "내 앱에 담기"}
                </button>
                <p>기존 앱을 새 탭으로 열어요.</p>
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
            <section className="kit-panel">
            <div className="page-heading">
              <div>
                <h1>내 앱</h1>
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
            {recent.length > 0 && (
              <section className="recent-section">
                <div className="section-heading">
                  <h2>최근 열었던 앱</h2>
                  <button
                    className="text-button"
                    onClick={() => {
                      setUndo(kit);
                      setKit({ ...kit, recent: [] });
                      setNotice("최근 실행 기록을 지웠어요.");
                    }}
                  >
                    기록 지우기
                  </button>
                </div>
                <div className="recent-list">
                  {recent.map((a) => (
                    <div className="recent-row" key={a.id}>
                      {appLink(a)}
                      <a
                        className="icon-button"
                        href={"#/app/" + a.id}
                        title="앱 소개"
                        aria-label={a.name + " 앱 소개"}
                      >
                        <Info />
                      </a>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </>
        ) : page === "apps" ? (
          <>
            <button
              className="filter-toggle"
              onClick={() => {
                if (toolsOpen) {
                  setQuery("");
                  setPinnedOnly(false);
                  setFilter("전체");
                }
                setToolsOpen(!toolsOpen);
              }}
              aria-expanded={toolsOpen}
            >
              {toolsOpen ? <X /> : <List />}
              {toolsOpen ? "닫기" : "필터"}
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
                    placeholder="앱 이름이나 용도 검색"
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
                {["전체", "생활", "건강", "도구", "게임"].map((f) => (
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
            {visible.length ? (
              <div className={"catalog view-" + view}>
                {visible.map((a, i) => (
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
                    {view === "grid" && i < 2 && quick(a)}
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
            <div className="page-heading">
              <div>
                <h1>설정</h1>
                <p>이 기기에 저장된 내 앱을 관리해요.</p>
              </div>
            </div>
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
              <h2>서울 배경</h2>
              <p>
                서울 날씨를 15분마다 확인해 구름과 비, 눈, 안개를 반영하고 일출과 일몰에 맞춰 밝기를 조절해요. 정지를 선택하거나 기기에서 동작
                줄이기를 켜면 움직임이 멈춰요.
              </p>
              <div className="theme-options">
                {[
                  ["auto", "자동"],
                  ["off", "정지"],
                ].map(([id, label]) => (
                  <button
                    key={id}
                    aria-pressed={motion === id}
                    className={motion === id ? "active" : ""}
                    onClick={() => {
                      setMotion(id);
                      try {
                        localStorage.setItem("minopack:motion", id);
                      } catch {
                        setError("동작 설정을 저장하지 못했어요.");
                      }
                    }}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <p>
                날씨와 일출·일몰 정보는{" "}
                <a
                  href="https://open-meteo.com/"
                  target="_blank"
                  rel="noreferrer"
                >
                  Open-Meteo
                </a>
                에서 받아요. 연결이 안 되면 기본 시간표를 사용해요.
              </p>
            </section>
            <section className="settings-section">
              <h2>대시보드</h2>
              <p>홈 위쪽 손잡이를 아래로 당기거나 눌러 열어요. 0%에서는 풍경의 밝기가 그대로 유지돼요.</p>
              <BoardDim {...panel}/>
            </section>
            <section className="settings-section">
              <h2>내 앱 백업</h2>
              <p>
                즐겨찾기, 앱 순서, 최근 실행과 테마를 파일로 보관해요.
                <br />각 앱 안의 기록은 포함되지 않아요.
              </p>
              <div className="setting-buttons">
                <button className="button" onClick={backup}>
                  <Download />
                  백업 저장
                </button>
                <button
                  className="button"
                  onClick={() => fileInput.current?.click()}
                >
                  <Upload />
                  백업 복원
                </button>
                <input
                  hidden
                  ref={fileInput}
                  type="file"
                  accept="application/json,.json"
                  onChange={(e) => restore(e.target.files?.[0])}
                />
              </div>
            </section>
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
            <p className="version">미노팩 0.5.8</p>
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
createRoot(document.getElementById("root")!).render(<App />);
