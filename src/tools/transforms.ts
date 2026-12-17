import type { Point } from "./photo";
import type { Layer } from "./layers";

export const fonts = ["sans-serif", "serif", "monospace"] as const;
export function fontString(l: Layer, unit: number) {
  return (
    (l.bold === false ? 400 : 700) +
    " " +
    unit * 0.105 +
    "px " +
    (l.font || fonts[0])
  );
}
export const radians = (l: Layer) => ((l.angle ?? 0) * Math.PI) / 180;
export function toLocal(p: Point, l: Layer, w: number, h: number) {
  const a = radians(l),
    x = (p.x - 0.5 - l.x) * w,
    y = (p.y - 0.5 - l.y) * h;
  return {
    x:
      0.5 +
      ((x * Math.cos(a) + y * Math.sin(a)) * 100) /
        ((l.scale * w * (l.stretchX ?? 100)) / 100),
    y:
      0.5 +
      ((y * Math.cos(a) - x * Math.sin(a)) * 100) /
        ((l.scale * h * (l.stretchY ?? 100)) / 100),
  };
}
export function linked(a: Layer, b: Layer) {
  return !!a.group && a.group === b.group;
}
export function transform(
  stack: Layer[],
  index: number,
  l: Layer,
  w: number,
  h: number,
) {
  const prev = stack[index];
  const a = radians(l) - radians(prev),
    s = l.scale / prev.scale;
  return stack.map((v, i) => {
    if (i === index) return l;
    if (!linked(prev, v) || v.locked) return v;
    const x = (v.x - prev.x) * w,
      y = (v.y - prev.y) * h;
    return {
      ...v,
      angle:
        (((v.angle ?? 0) + (l.angle ?? 0) - (prev.angle ?? 0) + 540) % 360) -
        180,
      scale: Math.max(10, Math.min(300, v.scale * s)),
      x: l.x + (s * (x * Math.cos(a) - y * Math.sin(a))) / w,
      y: l.y + (s * (y * Math.cos(a) + x * Math.sin(a))) / h,
    };
  });
}
export type Handle = {
  x: number;
  y: number;
  kind: "scale" | "rotate" | "stretchX" | "stretchY";
};
export function handles(
  c: HTMLCanvasElement,
  l: Layer,
  images: Map<File, ImageBitmap>,
  guides: (number | null)[],
) {
  const ctx = c.getContext("2d")!,
    w = c.width,
    h = c.height,
    unit = Math.min(w, h);
  const px = w / Math.max(1, c.getBoundingClientRect().width);
  ctx.save();
  ctx.strokeStyle = "#10cdd3";
  ctx.lineWidth = px * 1.6;
  if (guides[0] != null) ctx.strokeRect(w * (0.5 + guides[0]), 0, 0, h);
  if (guides[1] != null) ctx.strokeRect(0, h * (0.5 + guides[1]), w, 0);
  const a = radians(l),
    s = l.scale / 100;
  const bounds = layerBounds(ctx, w, h, l, images);
  if (!bounds) {
    ctx.restore();
    return [];
  }
  const { x, y, bw, bh } = bounds;
  const cx = (0.5 + l.x) * w,
    cy = (0.5 + l.y) * h;
  ctx.translate(cx, cy);
  ctx.rotate(a);
  ctx.translate(x * s, y * s);
  const dx = Math.max(16 * px, (bw * s) / 2 + 4 * px),
    dy = Math.max(13 * px, (bh * s) / 2 + 4 * px);
  ctx.shadowColor = "#001f34";
  ctx.shadowBlur = 2 * px;
  ctx.strokeStyle = "white";
  ctx.lineWidth = 1.4 * px;
  ctx.strokeRect(-dx, -dy, dx * 2, dy * 2);
  ctx.beginPath();
  ctx.moveTo(0, -dy);
  ctx.lineTo(0, -dy - 25 * px);
  ctx.stroke();
  const result: Handle[] = [];
  for (const [u, v] of [
    [-dx, -dy],
    [dx, -dy],
    [dx, dy],
    [-dx, dy],
    [0, -dy - 25 * px],
    ...(l.kind !== "brush" && dx > 30 * px && dy > 22 * px
      ? [
          [dx, 0],
          [0, dy],
        ]
      : []),
  ]) {
    const { x: tx, y: ty } = ctx.getTransform().transformPoint({ x: u, y: v });
    result.push({
      x: tx / w,
      y: ty / h,
      kind: v === 0 ? "stretchX" : u ? "scale" : v > 0 ? "stretchY" : "rotate",
    });
    ctx.fillStyle =
      v === 0 || (!u && v > 0) ? "#008e89" : u ? "#115b67" : "#ed8b33";
    ctx.beginPath();
    ctx.arc(u, v, (u ? 5 : 7) * px, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
  return result;
}

export function layerBounds(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  l: Layer,
  images: Map<File, ImageBitmap>,
) {
  const unit = Math.min(w, h);
  let x = 0,
    y = 0,
    bw = w * 0.36,
    bh = h * 0.22;
  if (l.kind === "text") {
    ctx.font = fontString(l, unit);
    const lines = l.text.split("\n");
    bw = Math.min(
      0.94 * w,
      Math.max(unit * 0.08, ...lines.map((t) => ctx.measureText(t).width)),
    );
    bh = unit * 0.126 * lines.length;
  } else if (l.kind === "photo") {
    const img = l.file && images.get(l.file);
    if (img) {
      const f = 0.6 * Math.min(w / img.width, h / img.height);
      bw = img.width * f;
      bh = img.height * f;
    }
  } else if (l.kind === "ellipse") {
    bw = 0.34 * w;
    bh = 0.26 * h;
  } else if (l.kind === "brush") {
    let left = Infinity,
      right = -Infinity,
      top = Infinity,
      bottom = -Infinity;
    for (const line of l.lines)
      for (const p of line.points) {
        const d = (line.width * unit) / 200;
        left = Math.min(left, p.x * w - d);
        right = Math.max(right, p.x * w + d);
        top = Math.min(top, p.y * h - d);
        bottom = Math.max(bottom, p.y * h + d);
      }
    if (!isFinite(left)) {
      return null;
    }
    x = (right + left - w) / 2;
    y = (bottom + top - h) / 2;
    bw = right - left;
    bh = bottom - top;
  }
  bw *= (l.stretchX ?? 100) / 100;
  bh *= (l.stretchY ?? 100) / 100;
  return { x, y, bw, bh };
}
