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
) {
  const bitmap = await createImageBitmap(file);
  const canvas = document.createElement("canvas");
  try {
    canvas.width = Math.min(width || bitmap.width, bitmap.width);
    canvas.height = Math.max(
      1,
      Math.round((bitmap.height * canvas.width) / bitmap.width),
    );
    if (canvas.width * canvas.height > 32e6)
      throw Error("가로 크기를 줄여 주세요.");
    const ctx = canvas.getContext("2d")!;
    if (type === "image/jpeg") {
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return await encode(canvas, type, quality);
  } finally {
    bitmap.close();
  }
}
export async function addPage(
  doc: PDFDocument,
  photo: Blob,
  landscape = false,
  inset = 20,
) {
  const jpg = await doc.embedJpg(await photo.arrayBuffer());
  const page = doc.addPage(landscape ? [842, 595] : [595, 842]);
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
};
type Settings = {
  format: string;
  width: number;
  quality: number;
  layout: Layout;
  range: string;
  angles: Record<number, number>;
};
export async function prepare(
  mode: string,
  files: File[],
  settings: Settings,
  signal: AbortSignal,
) {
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
      const blob = await image(file, "image/" + format, width, quality / 100);
      const prefix =
        files.length === 1
          ? ""
          : String(items.length + 1).padStart(2, "0") + "-";
      const name =
        prefix + base(file) + "-mino." + (format === "jpeg" ? "jpg" : format);
      items.push(new File([blob], name, { type: blob.type }));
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
  const doc = await PDFDocument.create();
  if (mode === "xlsx-to-pdf") {
    const { table } = await import("./table");
    await table(doc, files[0], layout, signal);
  } else
    for (const file of files) {
      signal.throwIfAborted();
      if (mode === "photos") {
        await addPage(doc, await image(file, "image/jpeg", 2400, 0.93));
      } else {
        const src = await PDFDocument.load(await file.arrayBuffer());
        const indices =
          mode === "split" && range.trim()
            ? pages(range, src.getPageCount())
            : src.getPageIndices();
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
  const download = new File(
    [new Uint8Array(await doc.save())],
    base(files[0]) + "-mino.pdf",
    { type: "application/pdf" },
  );
  return { items: [download], download };
}
