import { fontString, radians, fonts } from "./transforms";
import { surface, type Surface, type Context } from "./surface";
import type { Point } from "./photo";

export type Kind = "base" | "photo" | "text" | "rect" | "ellipse" | "brush";
export type Stroke = { points: Point[]; width: number; color: string };
export type Layer = {
  kind: Kind;
  angle?: number;
  group?: number;
  font?: (typeof fonts)[number];
  bold?: boolean;
  align?: "left" | "center" | "right";
  outline?: boolean;
  shadow?: boolean;
  x: number;
  y: number;
  scale: number;
  alpha: number;
  locked: boolean;
  visible: boolean;
  color: string;
  text: string;
  file?: File;
  pixels?: number;
  lines: Stroke[];
  mask: Stroke[];
};
export const labels: Record<Kind, string> = {
  base: "원본 사진",
  photo: "사진",
  text: "텍스트",
  rect: "사각형",
  ellipse: "타원",
  brush: "브러시",
};
export const layer = (kind: Kind, color = "#ffbd5b"): Layer => ({
  kind,
  x: 0,
  y: 0,
  scale: 100,
  alpha: 100,
  locked: false,
  visible: true,
  color,
  text: "텍스트",
  lines: [],
  mask: [],
});
function stroke(ctx: Context, line: Stroke, w: number, h: number) {
  if (!line.points.length) return;
  ctx.strokeStyle = line.color;
  ctx.lineWidth = (line.width * Math.min(w, h)) / 100;
  ctx.lineJoin = ctx.lineCap = "round";
  ctx.beginPath();
  const first = line.points[0];
  ctx.moveTo(first.x * w, first.y * h);
  for (const p of line.points) ctx.lineTo(p.x * w, p.y * h);
  ctx.stroke();
}
function draw(
  ctx: Context,
  l: Layer,
  w: number,
  h: number,
  images: Map<File, ImageBitmap>,
) {
  const unit = Math.min(w, h);
  ctx.translate((0.5 + l.x) * w, (0.5 + l.y) * h);
  ctx.rotate(radians(l));
  ctx.scale(l.scale / 100, l.scale / 100);
  ctx.translate(-w / 2, -h / 2);
  ctx.fillStyle = l.color;
  switch (l.kind) {
    case "text": {
      ctx.save();
      ctx.font = fontString(l, unit);
      ctx.textAlign = l.align ?? "center";
      ctx.textBaseline = "middle";
      const lines = l.text.split("\n");
      const width = Math.min(
        0.94 * w,
        Math.max(...lines.map((t) => ctx.measureText(t).width)),
      );
      const x =
        w / 2 +
        (l.align === "left" ? -width / 2 : l.align === "right" ? width / 2 : 0);
      if (l.shadow) {
        ctx.shadowColor = "#05111ecc";
        ctx.shadowBlur = unit * 0.012;
        ctx.shadowOffsetY = unit * 0.008;
      }
      ctx.strokeStyle = "#132631";
      ctx.lineWidth = unit * 0.008;
      ctx.lineJoin = "round";
      lines.forEach((line, i) => {
        const y = h / 2 + (i - (lines.length - 1) / 2) * unit * 0.126;
        if (l.outline) ctx.strokeText(line, x, y, w * 0.94);
        ctx.fillText(line, x, y, w * 0.94);
      });
      ctx.restore();
      break;
    }
    case "photo": {
      const img = l.file && images.get(l.file);
      if (img) {
        const s = 0.6 * Math.min(w / img.width, h / img.height);
        ctx.drawImage(
          img,
          (w - img.width * s) / 2,
          (h - img.height * s) / 2,
          img.width * s,
          img.height * s,
        );
      }
      break;
    }
    case "rect":
      ctx.fillRect(w * 0.32, h * 0.39, w * 0.36, h * 0.22);
      break;
    case "ellipse":
      ctx.beginPath();
      ctx.ellipse(w / 2, h / 2, w * 0.17, h * 0.13, 0, 0, Math.PI * 2);
      ctx.fill();
      break;
    case "brush":
      for (const line of l.lines) stroke(ctx, line, w, h);
  }
}
export function composite(
  canvas: Surface,
  stack: Layer[],
  images: Map<File, ImageBitmap>,
  opaque: boolean,
  scratch?: Surface,
) {
  const { width: w, height: h } = canvas;
  const ctx = canvas.getContext("2d")!;
  ctx.save();
  ctx.shadowColor = "transparent";
  ctx.imageSmoothingEnabled = true;
  const base = stack[0];
  if (!base?.visible) ctx.clearRect(0, 0, w, h);
  else {
    ctx.globalCompositeOperation = "destination-out";
    for (const line of base.mask) stroke(ctx, line, w, h);
    ctx.globalAlpha = 1 - base.alpha / 100;
    ctx.fillRect(0, 0, w, h);
  }
  ctx.globalCompositeOperation = "source-over";
  for (const l of stack.slice(1)) {
    if (!l.visible || !l.alpha) continue;
    ctx.globalAlpha = l.alpha / 100;
    if (l.mask.length || (l.kind === "brush" && l.alpha !== 100)) {
      scratch ??= surface();
      if (scratch.width !== w || scratch.height !== h) {
        scratch.width = w;
        scratch.height = h;
      }
      const tmp = scratch.getContext("2d")!;
      tmp.clearRect(0, 0, w, h);
      tmp.save();
      draw(tmp, l, w, h, images);
      tmp.globalCompositeOperation = "destination-out";
      for (const line of l.mask) stroke(tmp, line, w, h);
      tmp.restore();
      ctx.drawImage(scratch, 0, 0);
    } else {
      ctx.save();
      draw(ctx, l, w, h, images);
      ctx.restore();
    }
  }
  if (opaque) {
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "destination-over";
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, w, h);
  }
  ctx.restore();
}
