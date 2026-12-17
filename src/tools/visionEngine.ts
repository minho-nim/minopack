import { readable } from "./photo";
import { encode } from "./convert";

const base = new URL(import.meta.env.BASE_URL + "engines/", location.origin)
  .href;
export async function scaled(file: File, limit: number) {
  const img = await createImageBitmap(await readable(file));
  try {
    const canvas = document.createElement("canvas");
    const ratio = Math.min(1, limit / Math.max(img.width, img.height));
    canvas.width = Math.max(1, Math.round(img.width * ratio));
    canvas.height = Math.max(1, Math.round(img.height * ratio));
    canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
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
) {
  const source = await scaled(file, 2800);
  const ctx = source.getContext("2d")!;
  ctx.globalCompositeOperation = "destination-over";
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, source.width, source.height);
  const { createWorker, OEM } = await import("tesseract.js");
  signal.throwIfAborted();
  const root = base + "runtime/";
  const worker = await createWorker(lang, OEM.LSTM_ONLY, {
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

export async function transparent(
  file: File,
  mask: Float32Array,
  edge: number,
) {
  const image = await scaled(file, 2560);
  const small = document.createElement("canvas");
  small.width = small.height = 320;
  const brush = small.getContext("2d")!;
  const alpha = brush.createImageData(320, 320);
  for (let i = 0; i < mask.length; i++)
    alpha.data[4 * i + 3] = 255 * ((mask[i] - 0.5) * 1.2 + 0.5 - edge / 100);
  brush.putImageData(alpha, 0, 0);
  const ctx = image.getContext("2d")!;
  ctx.globalCompositeOperation = "destination-in";
  ctx.drawImage(small, 0, 0, image.width, image.height);
  return new File([await encode(image, "image/png")], "cutout.png", {
    type: "image/png",
  });
}
