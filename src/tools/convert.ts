import { stem } from "./names";
import { addNotes, type Notes } from "./pdfInk";
import { processPhoto } from "./processPhoto";
import { type Mark } from "./photo";
import { original as defaults, type Effects } from "./effects";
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
  return processPhoto(
    file,
    { type, width, quality, limit, effects, mark },
    signal,
  );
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
  widths?: Record<string, number>;
  breaks?: number[];
  area: string;
  direction: string;
  margin: number;
  repeat: boolean;
};
export type BatchCache = WeakMap<
  File,
  { key: string; mark?: Mark; blob: Blob }
>;
type Settings = {
  join?: import("./Join").JoinOptions;
  cache?: BatchCache;
  prefix?: string;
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
  notes?: Notes;
};
// Only copy pages from this source. All edits belong to the new document.
const sources = new WeakMap<File, Promise<PDFDocument>>();
export async function prepare(
  mode: string,
  files: File[],
  settings: Settings,
  signal: AbortSignal,
  progress: (n: number, total: number) => void = () => {},
): Promise<{
  items: File[];
  download: File;
  bySource?: (File | undefined)[];
  failed?: number[];
}> {
  const { format, width, quality, layout, range, angles } = settings;
  const base = (file: File) => stem(file.name);
  if (mode === "image") {
    const items: File[] = [];
    const key = JSON.stringify([
      format,
      width,
      quality,
      settings.target,
      settings.effects,
    ]);
    const bySource: (File | undefined)[] = [],
      failed: number[] = [];
    const prefix = (settings.prefix ?? "")
      .trim()
      .replace(/[\\/:*?"<>|\x00-\x1f]/g, "_")
      .replace(/^[. ]+/, "");
    for (const [index, file] of files.entries()) {
      signal.throwIfAborted();
      const mark = settings.marks.get(file);
      const cached = settings.cache?.get(file);
      try {
        const blob =
          cached?.key === key && cached.mark === mark
            ? cached.blob
            : await image(
                file,
                "image/" + format,
                width,
                settings.target ? 1 : quality / 100,
                settings.target * 1024,
                signal,
                settings.effects,
                mark,
              );
        signal.throwIfAborted();
        settings.cache?.set(file, { key, mark, blob });
        const seq = String(index + 1).padStart(2, "0");
        const stem =
          files.length > 1 && prefix
            ? prefix + "-" + seq
            : (files.length > 1 ? seq + "-" : "") + base(file) + "-편집";
        const out = new File(
          [blob],
          stem + "." + (format === "jpeg" ? "jpg" : format),
          { type: blob.type },
        );
        bySource[index] = out;
        items.push(out);
      } catch (error) {
        signal.throwIfAborted();
        if (files.length === 1 || settings.asPdf || settings.join) throw error;
        failed.push(index);
      }
      progress(index + 1, files.length);
    }
    if (!items.length)
      throw Error(
        "변환할 수 있는 사진이 없어요. 파일 형식을 확인하고 다시 시도하세요.",
      );
    if (settings.join) {
      const { joinImages } = await import("./Join");
      const download = await joinImages(items, settings.join, signal);
      return { items: [download], download };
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
    if (files.length === 1) return { items, download: items[0] };
    const { default: Zip } = await import("jszip");
    const zip = new Zip();
    for (const file of items) zip.file(file.name, file);
    return {
      items,
      bySource,
      failed,
      download: new File(
        [await zip.generateAsync({ type: "blob" })],
        base(files[0]) + " 외 " + (items.length - 1) + "장.zip",
        { type: "application/zip" },
      ),
    };
  }
  const { PDFDocument, degrees } = await import("pdf-lib");
  let doc = await PDFDocument.create();
  if (mode === "xlsx-to-pdf") {
    const { table } = await import("./table");
    await table(doc, files[0], layout, signal, progress);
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
        let source = sources.get(file);
        if (!source) {
          source = file.arrayBuffer().then((bytes) => PDFDocument.load(bytes));
          if (mode === "split") {
            sources.set(file, source);
            source.catch(() => sources.delete(file));
          }
        }
        const src = await source;
        signal.throwIfAborted();
        const selection = mode === "split" ? range : settings.ranges[position];
        let indices: number[];
        try {
          indices = selection?.trim()
            ? pages(selection, src.getPageCount())
            : src.getPageIndices();
        } catch (e) {
          throw Error(file.name + " · " + (e as Error).message);
        }
        signal.throwIfAborted();
        const copies = await doc.copyPages(src, indices);
        for (const [i, page] of copies.entries()) {
          signal.throwIfAborted();
          const notes = settings.notes?.[indices[i]];
          if (mode === "split" && notes?.length)
            await addNotes(doc, page, notes);
          const turn = angles[indices[i]];
          if (turn)
            page.setRotation(degrees((page.getRotation().angle + turn) % 360));
          doc.addPage(page);
          if (
            mode === "split" &&
            (i % 16 === 0 || notes?.length || i === copies.length - 1)
          ) {
            progress(i + 1, copies.length);
            if (i < copies.length - 1)
              await new Promise((resolve) => setTimeout(resolve, 0));
          }
        }
      }
    }
  signal.throwIfAborted();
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
    base(files[0]) +
      (mode === "merge" ? "-합본" : mode === "split" ? "-편집" : "") +
      ".pdf",
    { type: "application/pdf" },
  );
  signal.throwIfAborted();
  if (mode === "split" && settings.pageFormat) {
    const archive = await (
      await import("./pdfExtras")
    ).pageImages(
      download,
      settings.pageFormat,
      settings.dpi,
      signal,
      progress,
      base(files[0]) + "-쪽별.zip",
    );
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
      base(files[0]) + "-쪽별.zip",
      { type: "application/zip" },
    );
    return { items: [download], download: archive };
  }
  return { items: [download], download };
}
