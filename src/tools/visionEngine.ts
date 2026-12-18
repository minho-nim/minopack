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

// Hold one idle worker only while the same file and language stay open.
export function createReaderSession(
  lang: string,
  progress: (msg: string) => void,
) {
  let idle: Awaited<ReturnType<typeof reader>> | undefined;
  let timer: number | undefined;
  let current: AbortSignal | undefined;
  function report(message: string) {
    if (current && !current.aborted) progress(message);
  }
  function close() {
    window.clearTimeout(timer);
    void idle?.terminate();
    idle = undefined;
  }
  async function recognize(file: File, signal: AbortSignal, area?: Box) {
    const source = await scaled(file, 2800, area);
    signal.throwIfAborted();
    const ctx = source.getContext("2d")!;
    ctx.globalCompositeOperation = "destination-over";
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, source.width, source.height);
    window.clearTimeout(timer);
    current = signal;
    const worker = idle ?? (await reader(lang, signal, report));
    idle = undefined;
    let stopped = false;
    const stop = () => {
      if (!stopped) void worker.terminate();
      stopped = true;
    };
    try {
      signal.throwIfAborted();
      signal.addEventListener("abort", stop, { once: true });
      const { data } = await worker.recognize(source);
      signal.throwIfAborted();
      idle = worker;
      timer = window.setTimeout(close, 30000);
      return data.text.trim();
    } catch (error) {
      stop();
      throw error;
    } finally {
      signal.removeEventListener("abort", stop);
    }
  }
  return { recognize, close };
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
  let cancel: () => void = () => {};
  try {
    return await new Promise<Float32Array>((resolve, reject) => {
      cancel = () => reject(signal.reason);
      signal.addEventListener("abort", cancel, { once: true });
      worker.onmessage = ({ data }) =>
        data.mask ? resolve(data.mask) : reject(Error(data.error));
      worker.onerror = reject;
      worker.postMessage({ pixels, base }, [pixels.buffer]);
    });
  } finally {
    signal.removeEventListener("abort", cancel);
    worker.terminate();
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
      if (m.status === "recognizing text")
        progress("글자 읽는 중 " + Math.round(m.progress * 100) + "%");
    },
    errorHandler: () => {},
  });
}
