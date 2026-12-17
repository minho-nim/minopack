import type { HistoryControls } from "./history";
import { Undo2, Redo2 } from "lucide-react";
import { createPortal } from "react-dom";
import { useLayoutEffect, useState, useRef, type ReactNode } from "react";
import {
  Maximize2,
  Minimize2,
  SlidersHorizontal,
  Eye,
  Play,
  RotateCcw,
} from "lucide-react";

type Props = {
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
        e.key.toLowerCase() !== "z" ||
        e.isComposing ||
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      )
        return;
      e.preventDefault();
      if (e.shiftKey) edits.redo();
      else edits.undo();
    }
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, [edits]);
  const controls = (
    <span className="mp-history">
      <button
        disabled={!edits.canUndo}
        title="되돌리기"
        aria-label="되돌리기"
        onClick={edits.undo}
      >
        <Undo2 />
      </button>
      <button
        disabled={!edits.canRedo}
        title="다시 실행"
        aria-label="다시 실행"
        onClick={edits.redo}
      >
        <Redo2 />
      </button>
    </span>
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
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
      <div className="mp-source">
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
                  expand(true);
                  dialog.current?.showModal();
                }}
              >
                <Maximize2 />
                크게 보기
              </button>
            </div>
            <div ref={inline} />
            {createPortal(preview, surface)}
          </div>
        )}
        {output}
        {!listInSettings && list}
        <dialog
          className="mp-expanded"
          ref={dialog}
          aria-label="작업 미리보기"
          onClose={() => {
            expand(false);
            trigger.current?.focus();
          }}
        >
          <div className="mp-bar">
            <h2>
              <Eye />
              작업 미리보기
            </h2>
            {expanded && controls}
            <button onClick={() => dialog.current?.close()}>
              <Minimize2 />
              닫기
            </button>
          </div>
          <div ref={full} />
        </dialog>
      </div>
      <div className="mp-settings">
        {listInSettings && list}
        <h2>
          <SlidersHorizontal />
          {settingsTitle || "내보내기 설정"}
        </h2>
        {children}
      </div>
    </div>
  );
}
