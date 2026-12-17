import type { PDFDocument, PDFPage } from "pdf-lib";
import { stroke, type Path } from "./ink";
export type Note = Path & {
  stamp?: string;
  kind: "서명" | "형광펜" | "텍스트" | "메모";
  angle: number;
  color: string;
  text: string;
};
export type Notes = Record<number, Note[]>;
export function paintNotes(
  c: HTMLCanvasElement,
  notes: Note[],
  rotation: number,
) {
  const ctx = c.getContext("2d")!;
  ctx.clearRect(0, 0, c.width, c.height);
  for (const note of notes) {
    const a = rotation - note.angle,
      side = a % 180 !== 0;
    const w = side ? c.height : c.width,
      h = side ? c.width : c.height;
    ctx.save();
    ctx.translate(c.width / 2, c.height / 2);
    ctx.rotate((a * Math.PI) / 180);
    ctx.translate(-w / 2, -h / 2);
    if (note.kind === "서명" || note.kind === "형광펜") {
      ctx.globalAlpha = note.kind === "서명" ? 1 : 0.4;
      ctx.strokeStyle = note.color;
      stroke(ctx, note, w, h);
    } else {
      const p = note.points[0],
        size = note.width * Math.min(w, h),
        pad = size * 0.3;
      ctx.font = "500 " + size + "px sans-serif";
      ctx.textBaseline = "top";
      const textWidth = Math.min(w - 2 * pad, ctx.measureText(note.text).width);
      const x = Math.max(pad, Math.min(p.x * w, w - pad - textWidth)),
        y = Math.max(pad, Math.min(p.y * h, h - size - pad));
      if (note.kind === "메모") {
        ctx.fillStyle = "#ffeb97";
        ctx.fillRect(x - pad, y - pad, textWidth + 2 * pad, size + 2 * pad);
      }
      ctx.fillStyle = note.color;
      ctx.fillText(note.text, x, y, w - 2 * pad);
    }
    ctx.restore();
  }
}
// Place a transparent overlay in unrotated crop-box coordinates. The PDF
// viewer rotates the complete page, including these marks, at display time.
export async function addNotes(doc: PDFDocument, page: PDFPage, notes: Note[]) {
  const { x, y, width, height } = page.getCropBox();
  const c = document.createElement("canvas"),
    scale = 2400 / Math.max(width, height);
  c.width = Math.max(1, Math.round(width * scale));
  c.height = Math.max(1, Math.round(height * scale));
  paintNotes(c, notes, 0);
  const blob = await new Promise<Blob>((resolve, reject) =>
    c.toBlob(
      (b) => (b ? resolve(b) : reject(Error("필기를 저장할 수 없어요."))),
      "image/png",
    ),
  );
  page.drawImage(await doc.embedPng(await blob.arrayBuffer()), {
    x,
    y,
    width,
    height,
  });
}
