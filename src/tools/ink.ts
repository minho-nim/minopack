import type { PointerEvent } from "react";
import type { Point } from "./photo";
export type Path = { points: Point[]; width: number };
export type Retouch = Path & { restore: boolean };
export function point(e: PointerEvent<HTMLElement>) {
  const r = e.currentTarget.getBoundingClientRect();
  const clamp = (n: number) => Math.max(0, Math.min(1, n));
  return {
    x: clamp((e.clientX - r.left) / r.width),
    y: clamp((e.clientY - r.top) / r.height),
  };
}
export function stroke(
  ctx: CanvasRenderingContext2D,
  path: Path,
  w: number,
  h: number,
) {
  const [p, ...rest] = path.points;
  if (!p) return;
  ctx.lineCap = ctx.lineJoin = "round";
  ctx.lineWidth = path.width * Math.min(w, h);
  ctx.beginPath();
  ctx.moveTo(p.x * w, p.y * h);
  if (!rest.length) ctx.lineTo(p.x * w + 0.01, p.y * h);
  for (const v of rest) ctx.lineTo(v.x * w, v.y * h);
  ctx.stroke();
}
