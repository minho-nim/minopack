import { scaled, reader } from "./visionEngine";
import { detect, marked } from "./geometry";
import { readable } from "./photo";
export async function searchable(
  files: File[],
  lang: string,
  auto: boolean,
  lighten: boolean,
  signal: AbortSignal,
  say: (m: string) => void,
) {
  const { PDFDocument } = await import("pdf-lib");
  const pdf = await PDFDocument.create();
  const worker = await reader(lang, signal, () => {});
  const stop = () => void worker.terminate();
  try {
    signal.throwIfAborted();
    signal.addEventListener("abort", stop, { once: true });
    for (const [i, file] of files.entries()) {
      signal.throwIfAborted();
      say(i + 1 + " / " + files.length + "쪽 글자 읽는 중…");
      let c = await scaled(file, 2400);
      if (auto || lighten) {
        const url = URL.createObjectURL(await readable(file));
        try {
          const img = new Image();
          img.src = url;
          await img.decode();
          const { frame } = await import("./geometry");
          const bitmap = await createImageBitmap(c);
          try {
            c = marked(bitmap, {
              corners: auto ? detect(img) : frame,
              lighten,
            }) as HTMLCanvasElement;
          } finally {
            bitmap.close();
          }
        } finally {
          URL.revokeObjectURL(url);
        }
      }
      const ctx = c.getContext("2d")!;
      ctx.globalCompositeOperation = "destination-over";
      ctx.fillStyle = "white";
      ctx.fillRect(0, 0, c.width, c.height);
      signal.throwIfAborted();
      const { data } = await worker.recognize(
        c,
        { pdfTitle: "MINOPACK", pdfTextOnly: false },
        { pdf: true, text: true },
      );
      if (!data.pdf) throw Error("검색용 PDF를 만들지 못했어요.");
      const part = await PDFDocument.load(new Uint8Array(data.pdf));
      const [page] = await pdf.copyPages(part, [0]);
      pdf.addPage(page);
    }
    return new File([new Uint8Array(await pdf.save())], "문서 스캔.pdf", {
      type: "application/pdf",
    });
  } finally {
    signal.removeEventListener("abort", stop);
    stop();
  }
}
