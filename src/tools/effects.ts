import { surface, type Surface } from "./surface";
import { grade, neutral } from "./tone";
export const original = {
  crop: "full",
  turn: 0,
  mosaic: "off",
  stamp: "",
  tone: neutral,
};
export type Effects = typeof original;
export function paint(
  bitmap: ImageBitmap | Surface,
  canvas: Surface,
  e: Effects,
  width: number,
  opaque: boolean,
) {
  const swap = e.turn % 180 !== 0;
  const w = swap ? bitmap.height : bitmap.width,
    h = swap ? bitmap.width : bitmap.height;
  const ratio =
    ({ square: 1, id: 7 / 9, wide: 16 / 9 } as Record<string, number>)[
      e.crop
    ] || w / h;
  const cw = Math.min(w, h * ratio),
    ch = Math.min(h, w / ratio);
  canvas.width = Math.max(1, Math.round(Math.min(width || cw, cw)));
  canvas.height = Math.max(1, Math.round((canvas.width * ch) / cw));
  if (canvas.width * canvas.height > 32e6)
    throw Error("가로 크기를 줄여 주세요.");
  const ctx = canvas.getContext("2d")!;
  const x = canvas.width,
    y = canvas.height;
  if (opaque) {
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, x, y);
  }
  ctx.save();
  ctx.translate(x / 2, y / 2);
  ctx.rotate((e.turn * Math.PI) / 180);
  ctx.scale(x / cw, x / cw);
  ctx.drawImage(bitmap, -bitmap.width / 2, -bitmap.height / 2);
  ctx.restore();
  if (e.mosaic !== "off") {
    const height = e.mosaic === "all" ? y : Math.ceil(y / 3);
    const top =
      e.mosaic === "bottom"
        ? y - height
        : e.mosaic === "middle"
          ? Math.floor((y - height) / 2)
          : 0;
    const mini = surface();
    mini.width = Math.max(1, Math.min(30, Math.floor(x / 8)));
    mini.height = Math.max(1, Math.round((height * mini.width) / x));
    mini
      .getContext("2d")!
      .drawImage(canvas, 0, top, x, height, 0, 0, mini.width, mini.height);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(mini, 0, top, x, height);
  }
  if (e.stamp.trim()) {
    const size = Math.max(1, Math.round(Math.min(x, y) * 0.053));
    ctx.font = "600 " + size + "px sans-serif";
    ctx.textAlign = "right";
    ctx.shadowColor = "#000";
    ctx.shadowBlur = size / 5;
    ctx.fillStyle = "#ffffffe6";
    ctx.fillText(e.stamp, x - size * 0.65, y - size * 0.65, x * 0.9);
  }
  grade(ctx, e.tone);
}
