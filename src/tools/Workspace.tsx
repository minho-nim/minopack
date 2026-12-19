import "./studio.css";
import { usePreviewZoom } from "./usePreviewZoom";
import { PanelTop, Download } from "lucide-react";
import { QuickMenu } from "./QuickMenu";
import { exportSlot, useWorkflow } from "./workflow";
import "./workflow.css";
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
} from "lucide-react";

import "./workspace.css";
import { DeskActions } from "./Desk";

const editTarget = createContext<HTMLElement | null>(null);
export function EditActions({ children }: { children: ReactNode }) {
  const dest = useContext(editTarget);
  return dest ? createPortal(children, dest) : children;
}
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
  const [focusMode, focus] = useState(false);
  useLayoutEffect(() => {
    function shortcut(e: KeyboardEvent) {
      if (e.defaultPrevented || e.repeat || e.isComposing || e.ctrlKey || e.metaKey ||
          e.altKey || document.querySelector("dialog[open], :popover-open") ||
          (e.target instanceof Element && e.target.closest("input,textarea,select,[contenteditable]"))) return;
      if (e.code === "Backslash" && document.querySelector(".mp-work[data-active=true]") && matchMedia("(min-width:761px)").matches) {
        e.preventDefault();
        setOpen(value => !value);
      } else if (e.key === "Escape" && focusMode) {
        focus(false);
      }
    }
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown",shortcut);
  }, [focusMode]);
  return (
    <>
      <button className="mp-panel-button mp-focus" aria-pressed={focusMode}
        title={focusMode ? "집중 모드 종료 (Esc)" : "집중 모드"} aria-label="집중 모드"
        onClick={() => focus(!focusMode)}>
        {focusMode ? <Minimize2/> : <Maximize2/>}
      </button>
      <button
        title="설정 패널 열기·접기 (\\)"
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
  receive?: (files: File[]) => void;
  fill?: (value: string) => void;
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
  listFirst?: boolean;
  phoneSheet?: boolean;
  example: () => Promise<void> | void;
  reset: () => void;
  active: boolean;
  status?: string;
  fileTitle?: string;
  toolbar?: ReactNode;
  settingsTitle?: string;
  output?: ReactNode;
  settingsLater?: boolean;
};

export function Workspace({
  receive,
  fill,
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
  listFirst,
  phoneSheet,
  example,
  reset,
  active,
  status,
  fileTitle,
  toolbar,
  settingsTitle,
  output,
  settingsLater,
}: Props) {
  useLayoutEffect(() => {
    function shortcut(e: KeyboardEvent) {
      if (
        e.defaultPrevented ||
        document.querySelector(".desk-dialog[open],.ly-shelf[open]") ||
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
  const root = useRef<HTMLDivElement>(null);
  const [name, rename] = useState("");
  useLayoutEffect(() => {
    if (!active) rename("");
  }, [active]);
  const [destination, mount] = useState<HTMLDivElement | null>(null);
  const { over, notice } = useWorkflow(root, !!pendingEdit, receive, fill);
  const desk = (
    <DeskActions
      edits={edits}
      sources={sources}
      results={results}
      locked={!!pendingEdit}
      onClear={
        active
          ? () => {
              setError(false);
              reset();
            }
          : undefined
      }
    />
  );
  const [panelWidth, setWidth] = useState(() => {
    try {
      const width = Number(localStorage.getItem("minopack:inspector"));
      if (width >= 280 && width <= 420) return width;
    } catch { /* Storage may be blocked. */ }
    return 350;
  });
  useLayoutEffect(() => {
    const remember = () => {
      try { localStorage.setItem("minopack:inspector", String(panelWidth)); } catch { /* session only */ }
    };
    const timer = window.setTimeout(remember, 180);
    return () => window.clearTimeout(timer);
  }, [panelWidth]);
  const swipe = useRef<{ y: number; id: number } | null>(null);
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
  usePreviewZoom(full, expanded && !layerEditor, zoom, setZoom);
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
    <div
      ref={root}
      style={{ "--inspector-width": panelWidth + "px" } as React.CSSProperties}
      className="mp-work"
      data-file={!!fileTitle}
      data-settings-later={!!settingsLater}
      data-phone-sheet={!!phoneSheet}
      data-active={active}
    >
      {!pendingEdit && (
        <QuickMenu
          work={root}
          edits={edits}
          preview={() => trigger.current?.click()}
        />
      )}
      <div className="mp-bar mp-command">
        {fileTitle && active ? (
          <fieldset className="mp-add" disabled={pendingEdit}>
            {input}
          </fieldset>
        ) : (
          <h2 className={!active && fileTitle ? "mp-quiet" : undefined}>
            <Eye />
            {fileTitle || "작업 미리보기"}
          </h2>
        )}

        {pendingEdit && <strong className="mp-edit-title">{status}</strong>}
        {!active && (
          <button disabled={loading} onClick={show}>
            <Play />
            {loading ? "준비 중…" : "예제로 미리보기"}
          </button>
        )}
        {desk}
        {active && !loading && !pendingEdit && controls}
        <div ref={mount} className="mp-primary" />
        {notice && (
          <div className="mp-tip" role="status">
            {notice}
          </div>
        )}
      </div>
      {over && (
        <div className="mp-drop-screen" role="status">
          {pendingEdit
            ? "편집을 먼저 마쳐 주세요"
            : receive || !fill
              ? "여기에 파일을 놓으세요"
              : "사진이나 TXT 파일을 놓으세요"}
        </div>
      )}
      <div
        className="mp-source"
        role="region"
        aria-label="작업 영역"
        tabIndex={-1}
        id="mp-stage"
      >
        {!active && fileTitle && (
          <p className="mp-input-hint">
            파일을 끌어 놓거나 클립보드에서 붙여 넣으세요.
          </p>
        )}
        {error && <p role="alert">예제를 열 수 없어요. 다시 시도해 주세요.</p>}
        {(!fileTitle || !active) && (
          <fieldset disabled={loading}>{input}</fieldset>
        )}
        {toolbar}
        {listFirst && list}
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
              <editTarget.Provider value={expanded ? null : destination}>
                <panelTarget.Provider value={expanded ? null : target}>
                  {tools ? (
                    <div className="mp-studio">
                      <div className="mp-stage-main">{preview}</div>
                      {tools}
                    </div>
                  ) : (
                    preview
                  )}
                </panelTarget.Provider>
              </editTarget.Provider>,
              surface,
            )}
          </div>
        )}
        <exportSlot.Provider value={{ slot: destination, name, rename }}>
          {output}
        </exportSlot.Provider>
        {!listInSettings && !listFirst && list}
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
              disabled={zoom <= 75}
              onClick={() => setZoom(Math.max(75, zoom - 25))}
            >
              <Minus />
            </button>
            <button aria-label="기본 배율로 복원" onClick={() => setZoom(100)}>
              {zoom}%
            </button>
            <button
              aria-label="확대"
              disabled={zoom >= 250}
              onClick={() => setZoom(Math.min(250, zoom + 25))}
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
        <div className="studio-resize">
          <div
            role="separator"
            aria-label="설정 패널 너비"
            aria-orientation="vertical"
            aria-valuemin={280}
            aria-valuemax={420}
            aria-valuenow={panelWidth}
            tabIndex={0}
            title="끌어서 설정 너비 조절 · 두 번 눌러 초기화"
            onDoubleClick={() => setWidth(350)}
            onKeyDown={(e) => {
              if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key))
                return;
              e.preventDefault();
              setWidth(
                e.key === "Home"
                  ? 280
                  : e.key === "End"
                    ? 420
                    : Math.max(
                        280,
                        Math.min(
                          420,
                          panelWidth + (e.key === "ArrowLeft" ? 10 : -10),
                        ),
                      ),
              );
            }}
            onPointerDown={(e) => {
              if (e.button === 0)
                e.currentTarget.setPointerCapture(e.pointerId);
            }}
            onPointerMove={(e) => {
              if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
              const right = root.current!.getBoundingClientRect().right;
              setWidth(
                Math.round(Math.max(280, Math.min(420, right - e.clientX))),
              );
            }}
          />
        </div>
        <div ref={slot} className="mp-inspector" />
        {listInSettings && list}
        <h2
          onPointerDown={(e) => {
            if (
              e.pointerType !== "touch" ||
              (e.target as Element).closest("button") ||
              !e.currentTarget.parentElement?.matches(":popover-open")
            )
              return;
            swipe.current = { y: e.clientY, id: e.pointerId };
            e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onPointerCancel={() => (swipe.current = null)}
          onPointerUp={(e) => {
            const start = swipe.current;
            swipe.current = null;
            if (!start || start.id !== e.pointerId) return;
            const delta = e.clientY - start.y;
            if (delta > 48) {
              if (tall) setTall(false);
              else e.currentTarget.parentElement?.hidePopover();
            }
            if (delta < -48) setTall(true);
          }}
        >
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
      {active && !pendingEdit && !expanded && (
        <div className="studio-dock" role="group" aria-label="빠른 작업">
          <button onClick={() => jumpTo("mp-stage")}>
            <PanelTop />
            작업
          </button>
          <button
            aria-label="되돌리기"
            disabled={!edits.canUndo}
            onClick={edits.undo}
          >
            <Undo2 />
            실행 취소
          </button>
          <button
            aria-label="다시 실행"
            disabled={!edits.canRedo}
            onClick={edits.redo}
          >
            <Redo2 />
            다시
          </button>
          <button aria-controls="mp-properties" onClick={() => jumpTo("mp-properties")}>
            <SlidersHorizontal />
            설정
          </button>
          <button className="studio-save" disabled={!results?.length}
            onClick={()=>{
              const output=root.current?.querySelector<HTMLElement>(".mp-output");
              if(output && typeof output.showPopover==="function"){
                output.setAttribute("popover","auto");
                output.ontoggle=()=>{if(!output.matches(":popover-open"))output.removeAttribute("popover");};
                output.showPopover();
                output.querySelector<HTMLElement>(".save-close")?.focus({preventScroll:true});
              } else {
                const files=output ?? root.current?.querySelector<HTMLElement>(".extra-files");
                files?.scrollIntoView({block:"start"});
                files?.querySelector("a")?.focus({preventScroll:true});
              }
            }}>
            <Download/>
            내보내기
          </button>
        </div>
      )}
    </div>
  );
}
