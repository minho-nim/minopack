import { drafts } from "./drafts";
import { useLayoutEffect, useRef, useState } from "react";

export type HistoryControls = {
  undo: () => void;
  redo: () => void;
  canUndo: boolean;
  canRedo: boolean;
};

// Only the explicitly supplied inputs are held in memory, never generated files.
export function useEdits<T extends object>(
  current: T,
  restore: (snapshot: T) => void,
  empty: boolean,
  session?: { mode: string; resume: boolean; active: boolean },
): HistoryControls {
  const restored = useRef(false);
  const previous = useRef(current);
  const wasEmpty = useRef(empty);
  const past = useRef<T[]>([]),
    future = useRef<T[]>([]);
  const pending = useRef(false);
  const last = useRef({ field: "", time: 0 });
  const [, refresh] = useState(0);
  useLayoutEffect(() => {
    if (session) {
      const { mode, resume, active } = session;
      if (!restored.current && resume && drafts.has(mode)) {
        restored.current = true;
        pending.current = true;
        restore(drafts.get(mode) as T);
        return;
      }
      restored.current = true;
      if (active) {
        drafts.delete(mode);
        drafts.set(mode, current);
      } else if (wasEmpty.current === false && empty) drafts.delete(mode);
    }
    const before = previous.current;
    previous.current = current;
    const first = wasEmpty.current;
    wasEmpty.current = empty;
    if (pending.current) {
      pending.current = false;
      last.current.field = "";
      return;
    }
    const changed = (Object.keys(current) as (keyof T)[]).filter(
      (k) => current[k] !== before[k],
    );
    if (!changed.length) return;
    if (empty || first) {
      past.current = [];
      future.current = [];
      last.current.field = "";
    } else {
      const field = changed.length === 1 ? String(changed[0]) : "";
      const now = performance.now();
      const grouped =
        [
          "input",
          "text",
          "find",
          "replacement",
          "range",
          "quality",
          "width",
        ].includes(field) &&
        last.current.field === field &&
        now - last.current.time < 550;
      if (!grouped) {
        past.current.push(before);
        if (past.current.length > 12) past.current.shift();
      }
      last.current = { field, time: now };
      future.current = [];
    }
    refresh((i) => i + 1);
  });
  function step(from: T[], to: T[]) {
    const next = from.pop();
    if (!next) return;
    to.push(previous.current);
    pending.current = true;
    restore(next);
  }
  return {
    undo: () => step(past.current, future.current),
    redo: () => step(future.current, past.current),
    canUndo: !!past.current.length,
    canRedo: !!future.current.length,
  };
}
