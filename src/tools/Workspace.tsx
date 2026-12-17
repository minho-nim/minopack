import type { HistoryControls } from "./history";
import { PanelRight, Plus, Minus, ArrowUp, Undo2, Redo2 } from "lucide-react";
import { createPortal } from "react-dom";
import {
  createContext,
  useContext,
  useLayoutEffect,
  useState,
  useRef,
  type ReactNode,
} from "react";
import {
  Maximize2,
  Minimize2,
  SlidersHorizontal,
  Eye,
  Play,
  RotateCcw,
} from "lucide-react";

import "./workspace.css";
import { DeskActions } from "./Desk";

const panelTarget = createContext<HTMLElement | null>(null);
export function Properties({ children }: { children: ReactNode }) {
  const target = useContext(panelTarget);
  return target ? createPortal(children, target) : children;
}
function jumpTo(id: string) {
  const panel = document.getElementById(id);
  const settings = document.getElementById("mp-properties");
  if (settings && typeof settings.showPopover === "function") {
    if (id === "mp-properties") {
      document
        .querySelector(".mp-source .mp-preview")
        ?.scrollIntoView({ block: "start" });
      settings.setAttribute("popover", "auto");
      settings.ontoggle = () => {
        if (!settings.matches(":popover-open"))
          settings.removeAttribute("popover");
      };
      settings.showPopover();
      settings.scrollTop = 0;
      settings.focus({ preventScroll: true });
      return;
    }
    if (settings.matches(":popover-open")) settings.hidePopover();
  }
  panel?.focus({ preventScroll: true });
  panel?.scrollIntoView({ block: "start" });
}
export function PanelSwitch() {
  const [open, setOpen] = useState(true);
  return (
    <>
      <button
        className="mp-panel-button mp-wide-only"
        aria-controls="mp-properties"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        <PanelRight />
        {open ? "설정 접기" : "설정 열기"}
      </button>
      <button
        className="mp-panel-button mp-narrow-only"
        aria-label="작업 설정으로 이동"
        onClick={() => jumpTo("mp-properties")}
      >
        <SlidersHorizontal />
      </button>
    </>
  );
}

type Props = {
  sources?: File[];
  results?: File[];
  layerEditor?: boolean;
  pendingEdit?: boolean;
  tools?: ReactNode;
  edits: HistoryControls;
  input: ReactNode;
  preview: ReactNode;
  children: ReactNode;
  list?: ReactNode;
  listInSettings?: boolean;
  example: () => Promise<void> | void;
  reset: () => void;
  active: boolean;
  status?: string;
  fileTitle?: string;
  toolbar?: ReactNode;
  settingsTitle?: string;
  output?: ReactNode;
};

export function Workspace({
  edits,
  pendingEdit,
  layerEditor,
  sources,
  results,
  tools,
  input,
  preview,
  children,
  list,
  listInSettings,
  example,
  reset,
  active,
  status,
  fileTitle,
  toolbar,
  settingsTitle,
  output,
}: Props) {
  useLayoutEffect(() => {
    function shortcut(e: KeyboardEvent) {
      if (
        !(e.metaKey || e.ctrlKey) ||
        !["z", "y"].includes(e.key.toLowerCase()) ||
        pendingEdit ||
        e.isComposing ||
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      )
        return;
      e.preventDefault();
      if (e.shiftKey || e.key.toLowerCase() === "y") edits.redo();
      else edits.undo();
    }
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, [edits, pendingEdit]);
  const controls = (
    <span className="mp-history">
      <button
        disabled={pendingEdit || !edits.canUndo}
        title="되돌리기"
        aria-label="되돌리기"
        onClick={edits.undo}
      >
        <Undo2 />
      </button>
      <button
        disabled={pendingEdit || !edits.canRedo}
        title="다시 실행"
        aria-label="다시 실행"
        onClick={edits.redo}
      >
        <Redo2 />
      </button>
    </span>
  );
  const [tall, setTall] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const [zoom, setZoom] = useState(100);
  const slot = useRef<HTMLDivElement>(null);
  const [target, setTarget] = useState<HTMLElement | null>(null);
  useLayoutEffect(() => {
    const el = slot.current!;
    const media = matchMedia("(min-width:1000px)");
    const update = () =>
      setTarget(media.matches && el.offsetWidth > 0 ? el : null);
    const observer = new ResizeObserver(update);
    observer.observe(el);
    media.addEventListener("change", update);
    update();
    return () => {
      observer.disconnect();
      media.removeEventListener("change", update);
    };
  }, []);
  const [expanded, expand] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  // Move the live preview so zooming never reloads a PDF or loses its page.
  const [surface] = useState(() => document.createElement("div"));
  const inline = useRef<HTMLDivElement>(null);
  const full = useRef<HTMLDivElement>(null);
  const hasPreview = !!preview;
  useLayoutEffect(() => {
    const parent = expanded ? full.current : inline.current;
    parent?.appendChild(surface);
    return () => surface.remove();
  }, [expanded, surface, hasPreview]);
  useLayoutEffect(() => {
    if (
      expanded &&
      dialog.current?.classList.contains("ly-screen") &&
      !layerEditor
    )
      dialog.current.close();
  }, [layerEditor, expanded]);
  async function show() {
    setError(false);
    setLoading(true);
    try {
      await example();
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }
  return (
    <div className="mp-work" data-file={!!fileTitle} data-active={active}>
      <div
        className="mp-source"
        role="region"
        aria-label="작업 영역"
        tabIndex={-1}
        id="mp-stage"
      >
        <div className="mp-bar">
          {fileTitle && active ? (
            <fieldset className="mp-add">{input}</fieldset>
          ) : (
            <h2>
              <Eye />
              {fileTitle || "작업 미리보기"}
            </h2>
          )}
          {active && !loading && controls}
          {!active ? (
            <button disabled={loading} onClick={show}>
              <Play />
              {loading ? "준비 중…" : "예제로 미리보기"}
            </button>
          ) : (
            <button
              onClick={() => {
                setError(false);
                reset();
              }}
            >
              <RotateCcw />
              비우기
            </button>
          )}
        </div>
        <DeskActions
          edits={edits}
          sources={sources}
          results={results}
          locked={!!pendingEdit}
        />
        {error && <p role="alert">예제를 열 수 없어요. 다시 시도해 주세요.</p>}
        {(!fileTitle || !active) && (
          <fieldset disabled={loading}>{input}</fieldset>
        )}
        {toolbar}
        {preview && (
          <div className="mp-preview">
            <div className="mp-bar">
              <small>{status || "결과 미리보기"}</small>
              <button
                ref={trigger}
                onClick={() => {
                  dialog.current?.classList.toggle("ly-screen", !!layerEditor);
                  expand(true);
                  dialog.current?.showModal();
                }}
              >
                <Maximize2 />
                {layerEditor ? "전체 화면" : "크게 보기"}
              </button>
            </div>
            <div ref={inline} />
            {createPortal(
              <panelTarget.Provider value={expanded ? null : target}>
                {tools ? (
                  <div className="mp-studio">
                    <div className="mp-stage-main">{preview}</div>
                    {tools}
                  </div>
                ) : (
                  preview
                )}
              </panelTarget.Provider>,
              surface,
            )}
          </div>
        )}
        {output}
        {!listInSettings && list}
        <dialog
          className="mp-expanded"
          ref={dialog}
          aria-label={layerEditor ? "전체 화면 편집" : "작업 미리보기"}
          onClose={() => {
            expand(false);
            setZoom(100);
            trigger.current?.focus();
          }}
        >
          <div className="mp-bar">
            <h2>
              <Eye />
              {layerEditor ? "레이어 편집" : "작업 미리보기"}
            </h2>
            {expanded && !layerEditor && controls}
            <button onClick={() => dialog.current?.close()}>
              <Minimize2 />
              닫기
            </button>
          </div>
          <div className="mp-magnify" role="group" aria-label="미리보기 배율">
            <button
              aria-label="축소"
              disabled={zoom === 75}
              onClick={() => setZoom(zoom - 25)}
            >
              <Minus />
            </button>
            <button aria-label="기본 배율로 복원" onClick={() => setZoom(100)}>
              {zoom}%
            </button>
            <button
              aria-label="확대"
              disabled={zoom === 250}
              onClick={() => setZoom(zoom + 25)}
            >
              <Plus />
            </button>
          </div>
          <div
            className="mp-viewport"
            tabIndex={0}
            aria-label="확대 미리보기"
            role="region"
          >
            <div
              ref={full}
              style={{
                zoom: zoom / 100,
                width: zoom > 100 ? zoom + "%" : "100%",
              }}
            />
          </div>
        </dialog>
      </div>
      <div
        className="mp-settings"
        role="region"
        aria-label="작업 설정"
        tabIndex={-1}
        id="mp-properties"
        data-tall={tall}
      >
        <div ref={slot} className="mp-inspector" />
        {listInSettings && list}
        <h2>
          <SlidersHorizontal />
          {settingsTitle || "내보내기 설정"}
          <button
            className="mp-panel-button desk-height"
            aria-expanded={tall}
            onClick={() => setTall(!tall)}
          >
            {tall ? "줄이기" : "넓히기"}
          </button>
          <button
            className="mp-panel-button mp-narrow-only"
            onClick={() => jumpTo("mp-stage")}
          >
            <ArrowUp />
            작업으로
          </button>
        </h2>
        {children}
      </div>
    </div>
  );
}
