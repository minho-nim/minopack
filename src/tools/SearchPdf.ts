import { scaled, reader } from "./visionEngine";
import { detect, frame, marked } from "./geometry";

// Reordering pages or adding one photo should not repeat OCR on every page.
export type ScanCache = Map<File, { key: string; bytes: Uint8Array }>;
export async function searchable(
  files: File[],
  lang: string,
  auto: boolean,
  lighten: boolean,
  signal: AbortSignal,
  say: (m: string) => void,
  cache: ScanCache,
  rotations: Map<File, number>,
) {
  signal.throwIfAborted();
  const { PDFDocument } = await import("pdf-lib");
  const pdf = await PDFDocument.create();
  const keyFor = (file: File) =>
    JSON.stringify([lang, auto, lighten, rotations.get(file) || 0]);
  let used = 0;
  for (const [file, item] of cache) {
    if (!files.includes(file) || item.key !== keyFor(file)) cache.delete(file);
    else used += item.bytes.byteLength;
  }
  let worker: Awaited<ReturnType<typeof reader>> | undefined;
  const stop = () => {
    void worker?.terminate();
    worker = undefined;
  };
  signal.addEventListener("abort", stop, { once: true });
  let label = "";
  try {
    for (const [i, file] of files.entries()) {
      signal.throwIfAborted();
      label = i + 1 + " / " + files.length + "쪽 ";
      let bytes = cache.get(file)?.bytes;
      if (!bytes) {
        say(label + "준비 중…");
        let c = await scaled(file, 2400);
        const angle = rotations.get(file) || 0;
        if (angle) {
          const rotated = document.createElement("canvas");
          rotated.width = angle % 180 ? c.height : c.width;
          rotated.height = angle % 180 ? c.width : c.height;
          const ctx = rotated.getContext("2d")!;
          ctx.translate(rotated.width / 2, rotated.height / 2);
          ctx.rotate((angle * Math.PI) / 180);
          ctx.drawImage(c, -c.width / 2, -c.height / 2);
          c = rotated;
        }
        signal.throwIfAborted();
        if (auto || lighten) {
          const bitmap = await createImageBitmap(c);
          try {
            c = marked(bitmap, {
              corners: auto ? detect(c) : frame,
              lighten,
            }) as HTMLCanvasElement;
          } finally {
            bitmap.close();
          }
        }
        const ctx = c.getContext("2d")!;
        ctx.globalCompositeOperation = "destination-over";
        ctx.fillStyle = "white";
        ctx.fillRect(0, 0, c.width, c.height);
        signal.throwIfAborted();
        say(label + "글자 읽는 중…");
        worker ??= await reader(lang, signal, (m) => {
          if (!signal.aborted) say(label + m);
        });
        signal.throwIfAborted();
        const { data } = await worker.recognize(
          c,
          { pdfTitle: "MINOPACK", pdfTextOnly: false },
          { pdf: true, text: true },
        );
        signal.throwIfAborted();
        if (!data.pdf) throw Error("검색용 PDF를 만들지 못했어요.");
        bytes = new Uint8Array(data.pdf);
      }
      say(label + "PDF에 추가 중…");
      const part = await PDFDocument.load(bytes);
      signal.throwIfAborted();
      const [page] = await pdf.copyPages(part, [0]);
      pdf.addPage(page);
      signal.throwIfAborted();
      if (!cache.has(file) && used + bytes.byteLength <= 32 * 1024 * 1024) {
        cache.set(file, { key: keyFor(file), bytes });
        used += bytes.byteLength;
      }
    }
    signal.throwIfAborted();
    say("PDF 저장 준비 중…");
    return new File([new Uint8Array(await pdf.save())], "문서 스캔.pdf", {
      type: "application/pdf",
    });
  } finally {
    signal.removeEventListener("abort", stop);
    stop();
  }
}
