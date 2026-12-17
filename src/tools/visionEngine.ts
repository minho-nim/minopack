import { readable } from "./photo";
import type { Box } from "./photo";

const base = new URL(import.meta.env.BASE_URL + "engines/", location.origin)
  .href;
export async function scaled(file: File, limit: number, area?: Box) {
  const img = await createImageBitmap(await readable(file));
  try {
    const canvas = document.createElement("canvas");
    const w = img.width * (area?.w ?? 1),
      h = img.height * (area?.h ?? 1);
    const ratio = Math.min(1, limit / Math.max(w, h));
    canvas.width = Math.max(1, Math.round(w * ratio));
    canvas.height = Math.max(1, Math.round(h * ratio));
    canvas
      .getContext("2d")!
      .drawImage(
        img,
        (area?.x ?? 0) * img.width,
        (area?.y ?? 0) * img.height,
        w,
        h,
        0,
        0,
        canvas.width,
        canvas.height,
      );
    return canvas;
  } finally {
    img.close();
  }
}

export async function recognize(
  file: File,
  lang: string,
  signal: AbortSignal,
  progress: (msg: string) => void,
  area?: Box,
) {
  const source = await scaled(file, 2800, area);
  const ctx = source.getContext("2d")!;
  ctx.globalCompositeOperation = "destination-over";
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, source.width, source.height);
  const worker = await reader(lang, signal, progress);
  const stop = () => void worker.terminate();
  try {
    signal.throwIfAborted();
    signal.addEventListener("abort", stop, { once: true });
    const { data } = await worker.recognize(source);
    return data.text.trim();
  } finally {
    signal.removeEventListener("abort", stop);
    stop();
  }
}

export async function maskFor(file: File, signal: AbortSignal) {
  const image = await scaled(file, 1024);
  signal.throwIfAborted();
  const mini = document.createElement("canvas");
  mini.width = mini.height = 320;
  const ctx = mini.getContext("2d")!;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, 320, 320);
  ctx.drawImage(image, 0, 0, 320, 320);
  const pixels = ctx.getImageData(0, 0, 320, 320).data;
  const worker = new Worker(new URL("./cutout.worker.ts", import.meta.url), {
    type: "module",
  });
  const stop = () => worker.terminate();
  signal.addEventListener("abort", stop, { once: true });
  try {
    return await new Promise<Float32Array>((resolve, reject) => {
      worker.onmessage = ({ data }) =>
        data.mask ? resolve(data.mask) : reject(Error(data.error));
      worker.onerror = reject;
      worker.postMessage({ pixels, base }, [pixels.buffer]);
    });
  } finally {
    signal.removeEventListener("abort", stop);
    stop();
  }
}

export async function reader(
  lang: string,
  signal: AbortSignal,
  progress: (m: string) => void,
) {
  const { createWorker, OEM } = await import("tesseract.js");
  signal.throwIfAborted();
  const root = base + "runtime/";
  return createWorker(lang, OEM.LSTM_ONLY, {
    workerPath: root + "worker.min.js",
    workerBlobURL: false,
    corePath: root + "tesseract-core-lstm.wasm.js",
    langPath: root.slice(0, -1),
    cacheMethod: "none",
    logger: (m) => {
      if (!signal.aborted && m.status === "recognizing text")
        progress("글자 읽는 중 " + Math.round(m.progress * 100) + "%");
    },
    errorHandler: () => {},
  });
}
