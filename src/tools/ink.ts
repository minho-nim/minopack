import type { PointerEvent } from "react";
import type { Point } from "./photo";
export type Path = { points: Point[]; width: number };
export type Retouch = Path & { restore: boolean };
export function point(e: PointerEvent<HTMLElement>) {
  const r = e.currentTarget.getBoundingClientRect();
  return relativePoint(e.nativeEvent, r);
}
function relativePoint(e: MouseEvent, r: DOMRect) {
  const clamp = (n: number) => Math.max(0, Math.min(1, n));
  return {
    x: clamp((e.clientX - r.left) / r.width),
    y: clamp((e.clientY - r.top) / r.height),
  };
}
// Fast pen and touch input can deliver several samples in one frame.
export function appendSamples(path: Path, e: PointerEvent<HTMLElement>) {
  const rect = e.currentTarget.getBoundingClientRect();
  const samples = e.nativeEvent.getCoalescedEvents?.() ?? [];
  const start = path.points.length;
  for (const sample of [...samples, e.nativeEvent]) {
    const p = relativePoint(sample, rect);
    const last = path.points.at(-1);
    if (last?.x !== p.x || last.y !== p.y) path.points.push(p);
  }
  return start;
}

// Use the same midpoint curves for the live canvas and the PDF.
export function traceSignature(
  points: Point[],
  curve: (control: Point, end: Point) => void,
) {
  for (let i = 1; i < points.length - 1; i++) {
    const p = points[i],
      next = points[i + 1];
    curve(p, { x: (p.x + next.x) / 2, y: (p.y + next.y) / 2 });
  }
}
export function stroke(
  ctx: CanvasRenderingContext2D,
  path: Path,
  w: number,
  h: number,
  smooth = false,
) {
  const p = path.points[0];
  if (!p) return;
  ctx.lineCap = ctx.lineJoin = "round";
  ctx.lineWidth = path.width * Math.min(w, h);
  ctx.beginPath();
  ctx.moveTo(p.x * w, p.y * h);
  if (path.points.length === 1) ctx.lineTo(p.x * w + 0.01, p.y * h);
  else if (smooth) {
    traceSignature(path.points, (a, b) =>
      ctx.quadraticCurveTo(a.x * w, a.y * h, b.x * w, b.y * h),
    );
    const end = path.points.at(-1)!;
    ctx.lineTo(end.x * w, end.y * h);
  } else
    for (let i = 1; i < path.points.length; i++) {
      const v = path.points[i];
      ctx.lineTo(v.x * w, v.y * h);
    }
  ctx.stroke();
}
