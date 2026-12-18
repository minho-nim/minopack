import type { PDFDocument, PDFPage } from "pdf-lib";
import { traceSignature, stroke, type Path } from "./ink";
export type Note = Path & {
  stamp?: string;
  kind: "서명" | "형광펜" | "텍스트" | "메모";
  angle: number;
  color: string;
  text: string;
};
export type Notes = Record<number, Note[]>;
export function orient(n: Note, rotation: number) {
  const turns = ((rotation - n.angle + 360) % 360) / 90;
  return {
    ...n,
    angle: rotation,
    points: n.points.map((p) =>
      turns === 1
        ? { x: 1 - p.y, y: p.x }
        : turns === 2
          ? { x: 1 - p.x, y: 1 - p.y }
          : turns === 3
            ? { x: p.y, y: 1 - p.x }
            : p,
    ),
  };
}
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
      stroke(ctx, note, w, h, note.kind === "서명");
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
  // Avoid encoding and decoding a page-sized PNG for every pen stroke.
  // Mixed annotations retain the canvas compositor for text and transparency.
  if (notes.every((n) => n.kind === "서명")) {
    const pdf = await import("pdf-lib");
    const X = (v: number) => x + v * width;
    const Y = (v: number) => y + (1 - v) * height;
    for (const note of notes) {
      const { points, color } = orient(note, 0);
      if (!points.length) continue;
      const rgb = parseInt(color.slice(1), 16);
      let prev = points[0];
      page.pushOperators(
        pdf.pushGraphicsState(),
        pdf.setStrokingRgbColor(
          (rgb >> 16) / 255,
          ((rgb >> 8) & 255) / 255,
          (rgb & 255) / 255,
        ),
        pdf.setLineWidth(note.width * Math.min(width, height)),
        pdf.setLineCap(pdf.LineCapStyle.Round),
        pdf.setLineJoin(pdf.LineJoinStyle.Round),
        pdf.moveTo(X(prev.x), Y(prev.y)),
      );
      // PDF uses cubic curves. Convert the canvas quadratic exactly.
      traceSignature(points, (a, b) => {
        page.pushOperators(
          pdf.appendBezierCurve(
            X((prev.x + 2 * a.x) / 3),
            Y((prev.y + 2 * a.y) / 3),
            X((b.x + 2 * a.x) / 3),
            Y((b.y + 2 * a.y) / 3),
            X(b.x),
            Y(b.y),
          ),
        );
        prev = b;
      });
      const end = points.at(-1)!;
      page.pushOperators(
        pdf.lineTo(X(end.x) + (points.length === 1 ? 0.01 : 0), Y(end.y)),
        pdf.stroke(),
        pdf.popGraphicsState(),
      );
    }
    return;
  }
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
