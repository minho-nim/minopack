import { marked, readable, type Mark } from "./photo";
import { paint, original as defaults, type Effects } from "./effects";
import { pages } from "./pages.mjs";
import type { PDFDocument } from "pdf-lib";
export function encode(
  canvas: HTMLCanvasElement,
  type = "image/jpeg",
  quality = 0.92,
) {
  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      (blob) => {
        if (blob?.type === type) resolve(blob);
        else reject(Error("이 브라우저에서 저장할 수 없는 형식이에요."));
      },
      type,
      quality,
    ),
  );
}
export async function image(
  file: File,
  type: string,
  width: number,
  quality: number,
  limit = 0,
  signal?: AbortSignal,
  effects = defaults,
  mark?: Mark,
) {
  const bitmap = await createImageBitmap(await readable(file));
  const canvas = document.createElement("canvas");
  try {
    signal?.throwIfAborted();
    paint(
      mark ? marked(bitmap, mark) : bitmap,
      canvas,
      effects,
      width,
      type === "image/jpeg",
    );
    const original = await encode(canvas, type, quality);
    if (!limit || original.size <= limit) return original;
    // Keep pixel dimensions fixed while looking for the highest fitting quality.
    let low = 1,
      high = Math.round(quality * 100) - 1,
      best: Blob | undefined;
    while (low <= high) {
      signal?.throwIfAborted();
      const mid = Math.floor((low + high) / 2);
      const candidate = await encode(canvas, type, mid / 100);
      if (candidate.size <= limit) {
        best = candidate;
        low = mid + 1;
      } else high = mid - 1;
    }
    if (!best)
      throw Error(
        file.name +
          "의 목표 용량을 맞출 수 없어요. 가로 크기를 줄이거나 목표 용량을 늘려 주세요.",
      );
    return best;
  } finally {
    bitmap.close();
  }
}
export async function addPage(
  doc: PDFDocument,
  photo: Blob,
  landscape: boolean | "auto" = false,
  inset = 20,
) {
  const jpg = await doc.embedJpg(await photo.arrayBuffer());
  const wide = landscape === "auto" ? jpg.width > jpg.height : landscape;
  const page = doc.addPage(wide ? [842, 595] : [595, 842]);
  const { width: w, height: h } = page.getSize();
  const { width, height } = jpg.scaleToFit(w - inset * 2, h - inset * 2);
  page.drawImage(jpg, {
    width,
    height,
    x: (w - width) / 2,
    y: (h - height) / 2,
  });
}
export type Layout = {
  sheet: string;
  area: string;
  direction: string;
  margin: number;
  repeat: boolean;
};
type Settings = {
  asPdf: boolean;
  effects: Effects;
  marks: Map<File, Mark>;
  dpi: number;
  pageFormat: string;
  compress: boolean;
  numbered: boolean;
  target: number;
  ranges: string[];
  separate: boolean;
  format: string;
  width: number;
  quality: number;
  layout: Layout;
  range: string;
  turns: Map<File, number>;
  angles: Record<number, number>;
};
export async function prepare(
  mode: string,
  files: File[],
  settings: Settings,
  signal: AbortSignal,
  progress: (n: number, total: number) => void = () => {},
): Promise<{ items: File[]; download: File }> {
  const { format, width, quality, layout, range, angles } = settings;
  const base = (file: File) =>
    file.name
      .replace(/\.[^.]*$/, "")
      .replace(/(-mino)+$/i, "")
      .replace(/[\\/:*?"<>|]/g, "_");
  if (mode === "image") {
    const items: File[] = [];
    for (const file of files) {
      signal.throwIfAborted();
      const blob = await image(
        file,
        "image/" + format,
        width,
        settings.target ? 1 : quality / 100,
        settings.target * 1024,
        signal,
        settings.effects,
        settings.marks.get(file),
      );
      progress(items.length + 1, files.length);
      const prefix =
        files.length === 1
          ? ""
          : String(items.length + 1).padStart(2, "0") + "-";
      const name =
        prefix + base(file) + "-mino." + (format === "jpeg" ? "jpg" : format);
      items.push(new File([blob], name, { type: blob.type }));
    }
    if (settings.asPdf) {
      const pdf = await prepare(
        "photos",
        items,
        { ...settings, asPdf: false, quality: 94 },
        signal,
        progress,
      );
      return { items, download: pdf.download };
    }
    if (items.length === 1) return { items, download: items[0] };
    const { default: Zip } = await import("jszip");
    const zip = new Zip();
    for (const file of items) zip.file(file.name, file);
    return {
      items,
      download: new File(
        [await zip.generateAsync({ type: "blob" })],
        "minopack.zip",
        { type: "application/zip" },
      ),
    };
  }
  const { PDFDocument, degrees } = await import("pdf-lib");
  let doc = await PDFDocument.create();
  if (mode === "xlsx-to-pdf") {
    const { table } = await import("./table");
    await table(doc, files[0], layout, signal);
  } else
    for (const [position, file] of files.entries()) {
      signal.throwIfAborted();
      progress(position, files.length);
      if (mode === "photos" && !/\.pdf$/i.test(file.name)) {
        await addPage(
          doc,
          await image(file, "image/jpeg", 2400, quality / 100, 0, signal, {
            ...defaults,
            turn: settings.turns.get(file) ?? 0,
          }),
          layout.direction === "auto"
            ? "auto"
            : layout.direction === "landscape",
          (layout.margin * 72) / 25.4,
        );
      } else {
        const src = await PDFDocument.load(await file.arrayBuffer());
        const selection = mode === "split" ? range : settings.ranges[position];
        let indices: number[];
        try {
          indices = selection?.trim()
            ? pages(selection, src.getPageCount())
            : src.getPageIndices();
        } catch (e) {
          throw Error(file.name + " · " + (e as Error).message);
        }
        const copies = await doc.copyPages(src, indices);
        copies.forEach((page, i) => {
          const turn = angles[indices[i]];
          if (turn)
            page.setRotation(degrees((page.getRotation().angle + turn) % 360));
          doc.addPage(page);
        });
      }
    }
  if (!doc.getPageCount()) throw Error("저장할 페이지가 없어요.");
  if (settings.compress)
    doc = await (await import("./pdfExtras")).compact(doc, signal, progress);
  if (settings.numbered)
    doc.getPages().forEach((page, i) => {
      const { x, y, width, height } = page.getCropBox();
      const angle = ((page.getRotation().angle % 360) + 360) % 360;
      const size = Math.min(10, width / 15, height / 15);
      const offset = 1.2 * size;
      const px =
        angle === 90 ? offset : angle === 270 ? width - offset : width / 2;
      const py =
        angle === 0 ? offset : angle === 180 ? height - offset : height / 2;
      page.drawText(String(i + 1), {
        x: x + px,
        y: y + py,
        size,
        rotate: degrees(angle),
      });
    });
  const download = new File(
    [new Uint8Array(await doc.save())],
    base(files[0]) + "-mino.pdf",
    { type: "application/pdf" },
  );
  signal.throwIfAborted();
  if (mode === "split" && settings.pageFormat) {
    const archive = await (
      await import("./pdfExtras")
    ).pageImages(download, settings.pageFormat, settings.dpi, signal, progress);
    return { items: [download], download: archive };
  }
  if (mode === "split" && settings.separate) {
    const { default: Zip } = await import("jszip");
    const zip = new Zip();
    for (const index of doc.getPageIndices()) {
      signal.throwIfAborted();
      progress(index, doc.getPageCount());
      const single = await PDFDocument.create();
      const [page] = await single.copyPages(doc, [index]);
      single.addPage(page);
      zip.file(
        String(index + 1).padStart(3, "0") + ".pdf",
        await single.save(),
      );
    }
    const archive = new File(
      [await zip.generateAsync({ type: "blob" })],
      base(files[0]) + "-pages.zip",
      { type: "application/zip" },
    );
    return { items: [download], download: archive };
  }
  return { items: [download], download };
}
