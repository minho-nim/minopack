import { useLayoutEffect, useRef, type RefObject } from "react";

// Keep the point under the pinch midpoint stationary, including when both fingers move.
export function usePreviewZoom(
  full: RefObject<HTMLDivElement | null>,
  enabled: boolean,
  zoom: number,
  setZoom: (value: number) => void,
) {
  const current = useRef(zoom);
  current.current = zoom;
  useLayoutEffect(() => {
    const content = full.current,
      area = content?.parentElement;
    if (!enabled || !area || !content) return;
    function measure(t: TouchList, box: DOMRect) {
      const [a, b] = [t[0], t[1]];
      return {
        x: (a.clientX + b.clientX) / 2 - box.left,
        y: (a.clientY + b.clientY) / 2 - box.top,
        d: Math.max(
          1,
          Math.hypot(b.clientX - a.clientX, b.clientY - a.clientY),
        ),
      };
    }
    let start: { x: number; y: number; d: number; z: number } | undefined;
    const reset = () => {
      start = undefined;
    };
    const begin = (e: TouchEvent) => {
      reset();
      if (e.touches.length !== 2) return;
      e.preventDefault();
      const m = measure(e.touches, area.getBoundingClientRect());
      start = {
        ...m,
        z: current.current,
        x: m.x + area.scrollLeft,
        y: m.y + area.scrollTop,
      };
    };
    const move = (e: TouchEvent) => {
      if (!start || e.touches.length !== 2) return;
      e.preventDefault();
      const m = measure(e.touches, area.getBoundingClientRect());
      const z = Math.min(
        250,
        Math.max(75, Math.round((start.z * m.d) / start.d)),
      );
      content.style.zoom = String(z / 100);
      content.style.width = Math.max(z, 100) + "%";
      area.scrollTo(
        (start.x * z) / start.z - m.x,
        (start.y * z) / start.z - m.y,
      );
      setZoom(z);
    };
    area.addEventListener("touchstart", begin, { passive: false });
    area.addEventListener("touchmove", move, { passive: false });
    area.addEventListener("touchend", reset);
    area.addEventListener("touchcancel", reset);
    return () => {
      area.removeEventListener("touchstart", begin);
      area.removeEventListener("touchmove", move);
      area.removeEventListener("touchend", reset);
      area.removeEventListener("touchcancel", reset);
    };
  }, [enabled, full, setZoom]);
}
