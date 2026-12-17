import { createContext, useEffect, useState, type RefObject } from "react";
export const exportSlot = createContext<{
  slot: HTMLElement | null;
  name: string;
  rename: (v: string) => void;
}>({ slot: null, name: "", rename: () => {} });
export function useWorkflow(
  root: RefObject<HTMLDivElement | null>,
  pending: boolean,
  receive?: (files: File[]) => void,
  fill?: (text: string) => void,
) {
  const [over, drag] = useState(false);
  const [notice, say] = useState("");
  useEffect(() => {
    const work = root.current!;
    const blocked = () => !!document.querySelector("dialog[open]");
    const picker = () =>
      work.querySelector<HTMLInputElement>(
        ".mp-drop input,.mp-scanner input,.mp-open-text input",
      );
    function accept(files: File[]) {
      if (!files.length || blocked()) return;
      if (pending) {
        say("현재 편집을 적용하거나 취소한 뒤 파일을 여세요.");
        return;
      }
      say("");
      if (receive) {
        receive(files);
        return;
      }
      const p = picker();
      if (
        !p ||
        files.length !== 1 ||
        !files[0].type.startsWith("image/") ||
        files[0].size > 50 * 1024 * 1024
      ) {
        say(
          p
            ? "50MB 이하의 QR 사진 한 장을 선택하세요."
            : "텍스트를 복사한 뒤 붙여 넣으세요.",
        );
        return;
      }
      const dt = new DataTransfer();
      dt.items.add(files[0]);
      p.files = dt.files;
      p.dispatchEvent(new Event("change", { bubbles: true }));
    }
    function paste(e: ClipboardEvent) {
      if (
        blocked() ||
        e.defaultPrevented ||
        !e.clipboardData ||
        (e.target as Element)?.closest?.("textarea,input,[contenteditable]")
      )
        return;
      const data = e.clipboardData;
      if (data.files.length) {
        e.preventDefault();
        accept([...data.files]);
      } else if (
        fill &&
        data.getData("text/plain") &&
        work.dataset.active === "false"
      ) {
        e.preventDefault();
        say("");
        fill(data.getData("text/plain"));
      }
    }
    function hover(e: DragEvent) {
      if (!e.dataTransfer?.types.includes("Files")) return;
      e.preventDefault();
      if (
        (e.target as Element)?.closest?.(".mp-thumbs button[data-position]")
      ) {
        drag(false);
        return;
      }
      if (!blocked() && !work.querySelector(".mp-thumbs button[data-position]"))
        drag(true);
    }
    function leave(e: DragEvent) {
      if (!e.relatedTarget) drag(false);
    }
    function drop(e: DragEvent) {
      drag(false);
      if (e.defaultPrevented || !e.dataTransfer?.files.length) return;
      e.preventDefault();
      if (work.querySelector(".mp-thumbs button[data-position]")) {
        say("삽입할 위치의 쪽 위에 PDF를 놓아 주세요.");
        return;
      }
      accept([...e.dataTransfer.files]);
    }
    function key(e: KeyboardEvent) {
      if (
        e.defaultPrevented ||
        e.altKey ||
        e.shiftKey ||
        e.isComposing ||
        blocked() ||
        !(e.ctrlKey || e.metaKey)
      )
        return;
      if (e.code === "KeyS" && pending) {
        if (!work.querySelector(".ly-canvas")) {
          e.preventDefault();
          say("편집을 적용하면 다운로드할 수 있어요.");
        }
        return;
      }
      if (e.code === "KeyS") {
        e.preventDefault();
        const link = work.querySelector<HTMLAnchorElement>(
          ".mp-primary a[download]",
        );
        if (link) {
          if (!e.repeat) link.click();
        } else say("결과가 준비되면 다운로드할 수 있어요.");
      }
      if (e.code === "KeyO" && picker()) {
        e.preventDefault();
        if (pending) say("현재 편집을 적용하거나 취소한 뒤 파일을 여세요.");
        else if (!e.repeat) picker()?.click();
      }
    }
    function feedback(e: MouseEvent) {
      if (e.target instanceof Element && e.target.closest("a[download]"))
        say("다운로드를 요청했어요.");
    }
    work.addEventListener("click", feedback);
    window.addEventListener("keydown", key);
    window.addEventListener("paste", paste);
    window.addEventListener("dragover", hover);
    window.addEventListener("dragleave", leave);
    window.addEventListener("drop", drop);
    return () => {
      work.removeEventListener("click", feedback);
      window.removeEventListener("keydown", key);
      window.removeEventListener("paste", paste);
      window.removeEventListener("dragover", hover);
      window.removeEventListener("dragleave", leave);
      window.removeEventListener("drop", drop);
    };
  }, [pending, receive, fill, root]);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => say(""), 1800);
    return () => clearTimeout(timer);
  }, [notice]);
  return { over, notice };
}
