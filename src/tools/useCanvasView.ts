import { useRef, useState, type PointerEvent } from "react";
type P = { x: number; y: number };
const home = { x: 0, y: 0, k: 1 };
const clamp = (n: number, max: number) => Math.max(-max, Math.min(max, n));
export function useCanvasView(cancel: () => void) {
  const [view, set] = useState(home);
  const touches = useRef(new Map<number, P>()).current;
  const start = useRef({ view: home, x: 0, y: 0, d: 1 });
  function measure(el: HTMLCanvasElement) {
    const [a, b] = touches.values();
    const box = el.getBoundingClientRect();
    return {
      x: (a.x + b.x) / 2 - box.left - box.width / 2 + view.x,
      y: (a.y + b.y) / 2 - box.top - box.height / 2 + view.y,
      d: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)),
    };
  }
  function down(e: PointerEvent<HTMLCanvasElement>) {
    if (e.pointerType !== "touch") return false;
    e.currentTarget.setPointerCapture(e.pointerId);
    touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (touches.size === 2) {
      cancel();
      start.current = { view, ...measure(e.currentTarget) };
    }
    return touches.size > 1;
  }
  function move(e: PointerEvent<HTMLCanvasElement>) {
    if (!touches.has(e.pointerId) || touches.size < 2) return false;
    touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const el = e.currentTarget,
      a = start.current,
      b = measure(el);
    const k = Math.max(1, Math.min(5, (a.view.k * b.d) / a.d));
    set({
      k,
      x: clamp(
        b.x + ((a.view.x - a.x) * k) / a.view.k,
        (el.offsetWidth * (k - 1)) / 2,
      ),
      y: clamp(
        b.y + ((a.view.y - a.y) * k) / a.view.k,
        (el.offsetHeight * (k - 1)) / 2,
      ),
    });
    return true;
  }
  function end(e: PointerEvent<HTMLCanvasElement>) {
    if (touches.delete(e.pointerId) && touches.size === 2)
      start.current = { view, ...measure(e.currentTarget) };
  }
  return {
    down,
    move,
    end,
    reset: () => set(home),
    percent: Math.ceil(view.k * 100),
    transform: `translate(${view.x}px,${view.y}px) scale(${view.k})`,
  };
}
