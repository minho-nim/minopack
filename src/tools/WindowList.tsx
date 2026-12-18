import { useRef } from "react";
import { AppWindow, RotateCcw, X, PanelsTopLeft } from "lucide-react";
import { drafts, examples } from "./drafts";
import { ToolIcon, toolsByMode } from "./ToolIcon";
import { shortcut } from "./shortcuts";

// Only the foreground tool mounts an editor. The rest share the existing
// per-tool undo snapshots. Routes and example data never leave this tab.
const opened = new Map<string, string>();
const closed = new Map<string, string>();
export function openWindow(mode: string, route: string) {
  closed.delete(mode);
  opened.delete(mode);
  opened.set(mode, route);
}
export function closeWindow(mode: string, route: string) {
  opened.delete(mode);
  closed.set(mode, route);
}
export function lastRoute(mode: string) {
  return opened.get(mode) || closed.get(mode) || "#/tools/" + mode;
}
export function WindowList({
  mode,
  resume,
  center,
}: {
  mode?: string;
  resume: (mode: string) => void;
  center: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const others = [...opened.keys()].reverse().filter((k) => k !== mode);
  const recent = [...closed.keys()].reverse().filter((k) => k !== mode);
  function row(key: string) {
    const tool = toolsByMode.get(key);
    if (!tool) return null;
    const name = shortcut(lastRoute(key))?.title ?? tool.name;
    const state = drafts.get(key) ?? examples.get(key)?.data;
    const { files, file } = (state ?? {}) as { files?: File[]; file?: File };
    return (
      <button
        key={key}
        onClick={() => {
          dialog.current?.close();
          resume(key);
        }}
      >
        <ToolIcon name={key} />
        <span>
          {name}
          <small>
            {file?.name ??
              files?.[0]?.name ??
              (state ? "이어서 작업" : "새 작업")}
          </small>
        </span>
      </button>
    );
  }
  return (
    <>
      <button
        className="win-switch"
        title="창 전환"
        aria-label="창 전환"
        aria-haspopup="dialog"
        onClick={() => dialog.current?.showModal()}
      >
        <PanelsTopLeft />
        {others.length > 0 && <small>{others.length}</small>}
      </button>
      <dialog
        ref={dialog}
        className="win-picker"
        aria-label="창 전환"
        onClick={(e) => {
          if (e.target === e.currentTarget) dialog.current?.close();
        }}
      >
        <div>
          <div className="win-picker-title">
            작업창
            <button
              aria-label="목록 닫기"
              onClick={() => dialog.current?.close()}
            >
              <X />
            </button>
          </div>
          {others.length > 0 && (
            <>
              <h3>열린 창</h3>
              {others.map(row)}
            </>
          )}
          {recent.length > 0 && (
            <>
              <h3>최근 닫은 창</h3>
              {recent.map(row)}
            </>
          )}
          {mode && (
            <a href="#/tools" onClick={() => dialog.current?.close()}>
              <AppWindow />
              다른 도구 열기
            </a>
          )}
          <button
            className="win-reset"
            onClick={() => {
              center();
              dialog.current?.close();
            }}
          >
            <RotateCcw />
            위치와 크기 초기화
          </button>
        </div>
      </dialog>
    </>
  );
}
