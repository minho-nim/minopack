import { useEffect, useRef, type RefObject } from "react";
import type { HistoryControls } from "./history";
export function QuickMenu({
  work,
  edits,
  preview,
}: {
  work: RefObject<HTMLDivElement | null>;
  edits: HistoryControls;
  preview: () => void;
}) {
  const menu = useRef<HTMLDivElement>(null);
  const get = (selector: string) =>
    work.current?.querySelector<HTMLElement>(selector);
  const actions = [
    [
      "파일 열기",
      "O",
      () => get("input[type=file]:not(:disabled):not(.ly-picker)")?.click(),
    ],
    ["되돌리기", "Z", edits.undo, !edits.canUndo],
    ["다시 실행", "⇧ Z", edits.redo, !edits.canRedo],
    ["미리보기 확대", "", preview],
    ["다운로드", "S", () => get(".mp-primary a[download]")?.click()],
  ] as const;
  useEffect(() => {
    const root = work.current!,
      el = menu.current!;
    const blocked = (e: Event) =>
      e.defaultPrevented ||
      document.querySelector("dialog[open]") ||
      (e.target as Element)?.closest?.(
        "input,textarea,select,[contenteditable]",
      );
    function open(x: number, y: number) {
      if (!el.showPopover) return;
      for (const [i, sel] of [
        [0, "input[type=file]:not(:disabled)"],
        [3, ".mp-preview"],
        [4, ".mp-primary a[download]"],
      ] as const)
        el.querySelectorAll("button")[i].disabled = !get(sel);
      el.showPopover();
      el.style.left =
        Math.max(6, Math.min(x, innerWidth - el.offsetWidth - 6)) + "px";
      el.style.top =
        Math.max(6, Math.min(y, innerHeight - el.offsetHeight - 6)) + "px";
      el.querySelector<HTMLButtonElement>("button:enabled")?.focus({
        preventScroll: true,
      });
    }
    function key(e: KeyboardEvent) {
      if (blocked(e) || e.altKey || e.isComposing) return;
      if (e.key === "F10" && e.shiftKey) {
        e.preventDefault();
        open(innerWidth / 2 - 100, innerHeight / 2 - 110);
        return;
      }
      if ((!e.ctrlKey && !e.metaKey) || e.shiftKey) return;
      const index = e.code === "KeyS" ? 4 : e.code === "KeyO" ? 0 : -1;
      if (index < 0) return;
      e.preventDefault();
      if (!e.repeat) (index === 4 ? actions[4] : actions[0])[2]();
    }
    function context(e: MouseEvent) {
      if (
        blocked(e) ||
        !el.showPopover ||
        window.getSelection()?.toString() ||
        (e.target as Element).closest("button,label,a")
      )
        return;
      e.preventDefault();
      open(e.clientX, e.clientY);
    }
    let timer = 0;
    function cancel() {
      clearTimeout(timer);
    }
    function down(e: PointerEvent) {
      cancel();
      if (
        e.pointerType !== "touch" ||
        blocked(e) ||
        (e.target as Element).closest(
          "button,label,a,canvas,svg,[role=img],.read-target",
        )
      )
        return;
      timer = window.setTimeout(() => open(e.clientX, e.clientY), 550);
    }
    root.addEventListener("contextmenu", context);
    root.addEventListener("pointerdown", down);
    window.addEventListener("keydown", key);
    const stops = ["pointermove", "pointerup", "pointercancel", "scroll"];
    stops.forEach((t) => window.addEventListener(t, cancel, true));
    return () => {
      cancel();
      root.removeEventListener("contextmenu", context);
      root.removeEventListener("pointerdown", down);
      window.removeEventListener("keydown", key);
      stops.forEach((t) => window.removeEventListener(t, cancel, true));
    };
  }, []);
  return (
    <div
      ref={menu}
      popover="auto"
      className="mp-quick"
      role="group"
      aria-label="캔버스 바로 가기"
    >
      {actions.map(([title, key, act, disabled]) => (
        <button
          key={title}
          disabled={disabled}
          onClick={() => {
            menu.current?.hidePopover();
            act();
          }}
        >
          {title}
          {key && (
            <kbd>
              {/Mac|iPhone|iPad/.test(navigator.platform) ? "⌘" : "Ctrl"} {key}
            </kbd>
          )}
        </button>
      ))}
    </div>
  );
}
