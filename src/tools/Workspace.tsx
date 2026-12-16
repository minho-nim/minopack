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
  input: ReactNode;
  preview: ReactNode;
  children: ReactNode;
  list?: ReactNode;
  example: () => Promise<void> | void;
  reset: () => void;
  active: boolean;
  status?: string;
};

export function Workspace({
  input,
  preview,
  children,
  list,
  example,
  reset,
  active,
  status,
}: Props) {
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
    <div className="mp-work">
      <div className="mp-source">
        <div className="mp-bar">
          <h2>
            <Eye />
            작업 미리보기
          </h2>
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
        <fieldset disabled={loading}>{input}</fieldset>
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
        {list}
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
            <button onClick={() => dialog.current?.close()}>
              <Minimize2 />
              닫기
            </button>
          </div>
          <div ref={full} />
        </dialog>
      </div>
      <div className="mp-settings">
        <h2>
          <SlidersHorizontal />
          설정 및 저장
        </h2>
        {children}
      </div>
    </div>
  );
}
