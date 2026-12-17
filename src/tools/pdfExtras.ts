import { PDFDocument } from "pdf-lib";
import { encode } from "./convert";
import type { PDFDocumentProxy } from "pdfjs-dist";
import * as pdf from "pdfjs-dist/legacy/build/pdf.mjs";
pdf.GlobalWorkerOptions.workerSrc = new URL(
  "pdfjs-dist/legacy/build/pdf.worker.min.mjs",
  import.meta.url,
).href;

async function withPdf<T>(
  data: Uint8Array,
  signal: AbortSignal,
  run: (doc: PDFDocumentProxy) => Promise<T>,
) {
  signal.throwIfAborted();
  const task = pdf.getDocument({
    data,
    useWorkerFetch: false,
    disableAutoFetch: true,
    enableXfa: false,
  });
  const stop = () => {
    void task.destroy();
  };
  signal.addEventListener("abort", stop, { once: true });
  try {
    return await run(await task.promise);
  } finally {
    signal.removeEventListener("abort", stop);
    if (!signal.aborted) await task.destroy();
  }
}
export async function compact(
  source: PDFDocument,
  signal: AbortSignal,
  progress: (n: number, t: number) => void,
) {
  const bytes = await source.save();
  const size = bytes.length;
  return withPdf(new Uint8Array(bytes), signal, async (doc) => {
    const out = await PDFDocument.create();
    const canvas = document.createElement("canvas");
    for (let i = 1; i <= doc.numPages; i++) {
      signal.throwIfAborted();
      const page = await doc.getPage(i);
      progress(i - 1, doc.numPages);
      const { width, height } = page.getViewport({ scale: 1 });
      const viewport = page.getViewport({
        scale: Math.min(1.6, 1800 / Math.max(width, height)),
      });
      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);
      await page.render({ canvas, viewport }).promise;
      const jpg = await out.embedJpg(
        await (await encode(canvas, "image/jpeg", 0.68)).arrayBuffer(),
      );
      out.addPage([width, height]).drawImage(jpg, { width, height });
      page.cleanup();
    }
    return (await out.save()).length < size ? out : source;
  });
}
type Picture = {
  width: number;
  height: number;
  bitmap?: ImageBitmap;
  data?: Uint8Array;
  kind: number;
};
function pixels(img: Picture) {
  const { width: w, height: h, data, kind } = img;
  if (!w || !h || w * h > 32e6)
    throw Error("추출 가능한 이미지 크기를 초과했어요.");
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  if (img.bitmap) ctx.drawImage(img.bitmap, 0, 0);
  else if (data) {
    const frame = ctx.createImageData(w, h),
      out = frame.data;
    if (kind === pdf.ImageKind.RGBA_32BPP) out.set(data);
    else
      for (let i = 0; i < w * h; i++) {
        if (kind === pdf.ImageKind.RGB_24BPP) {
          out[4 * i] = data[3 * i];
          out[4 * i + 1] = data[3 * i + 1];
          out[4 * i + 2] = data[3 * i + 2];
        } else {
          const x = i % w,
            y = Math.floor(i / w);
          out[4 * i] =
            out[4 * i + 1] =
            out[4 * i + 2] =
              data[y * Math.ceil(w / 8) + (x >> 3)] & (128 >> (x % 8))
                ? 255
                : 0;
        }
        out[4 * i + 3] = 255;
      }
    ctx.putImageData(frame, 0, 0);
  } else throw Error("읽을 수 없는 이미지예요.");
  return encode(canvas, "image/png");
}
export async function extract(file: File, signal: AbortSignal) {
  const { default: Zip } = await import("jszip");
  const zip = new Zip();
  let count = 0,
    total = 0;
  return withPdf(
    new Uint8Array(await file.arrayBuffer()),
    signal,
    async (doc) => {
      for (let i = 1; i <= doc.numPages; i++) {
        signal.throwIfAborted();
        const page = await doc.getPage(i),
          ops = await page.getOperatorList();
        const seen = new Set<string>();
        for (const [j, op] of ops.fnArray.entries()) {
          if (
            op !== pdf.OPS.paintImageXObject &&
            op !== pdf.OPS.paintInlineImageXObject &&
            op !== pdf.OPS.paintImageXObjectRepeat
          )
            continue;
          signal.throwIfAborted();
          const ref = ops.argsArray[j][0];
          if (seen.has(ref)) continue;
          seen.add(ref);
          const img =
            typeof ref === "string"
              ? await new Promise<Picture>((resolve) =>
                  (ref.startsWith("g_") ? page.commonObjs : page.objs).get(
                    ref,
                    resolve,
                  ),
                )
              : ref;
          if (!img) continue;
          const blob = await pixels(img);
          total += blob.size;
          if (total > 100 * 1024 * 1024)
            throw Error("추출 용량이 100MB를 넘어요. 페이지를 나눠 주세요.");
          zip.file(i + "-" + ++count + ".png", blob);
        }
        page.cleanup();
      }
      if (!count) throw Error("추출할 삽입 이미지가 없어요.");
      return zip.generateAsync({ type: "blob" });
    },
  );
}
export async function pageImages(
  file: File,
  format: string,
  dpi: number,
  signal: AbortSignal,
  progress: (n: number, t: number) => void,
  name = "쪽별.zip",
) {
  const { default: Zip } = await import("jszip"),
    zip = new Zip();
  return withPdf(
    new Uint8Array(await file.arrayBuffer()),
    signal,
    async (doc) => {
      let total = 0;
      const canvas = document.createElement("canvas");
      for (let i = 1; i <= doc.numPages; i++) {
        signal.throwIfAborted();
        const page = await doc.getPage(i),
          viewport = page.getViewport({ scale: dpi / 72 });
        if (
          viewport.width * viewport.height > 16e6 ||
          Math.max(viewport.width, viewport.height) > 12000
        )
          throw Error("페이지가 너무 커요. 해상도를 낮춰 주세요.");
        canvas.width = Math.ceil(viewport.width);
        canvas.height = Math.ceil(viewport.height);
        await page.render({ canvas, viewport }).promise;
        const blob = await encode(canvas, "image/" + format);
        total += blob.size;
        if (total > 100 * 1024 * 1024)
          throw Error("100MB를 넘어요. 쪽 범위를 줄여 주세요.");
        zip.file(
          String(i).padStart(3, "0") + (format === "png" ? ".png" : ".jpg"),
          blob,
        );
        page.cleanup();
        progress(i, doc.numPages);
      }
      return new File(
        [await zip.generateAsync({ type: "blob" })],
        name,
        { type: "application/zip" },
      );
    },
  );
}
