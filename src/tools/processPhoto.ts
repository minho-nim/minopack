import { raster, type Job } from "./raster";
import { readable } from "./photo";
type Request = Omit<Job, "source" | "name">;
export function processPhoto(
  file: File,
  options: Request & { preview: true },
  signal?: AbortSignal,
): Promise<ImageBitmap>;
export function processPhoto(
  file: File,
  options: Request,
  signal?: AbortSignal,
): Promise<Blob>;
export async function processPhoto(
  file: File,
  options: Request,
  signal?: AbortSignal,
) {
  const job = { ...options, name: file.name, source: await readable(file) };
  signal?.throwIfAborted();
  if (
    typeof Worker === "undefined" ||
    typeof OffscreenCanvas === "undefined" ||
    !OffscreenCanvas.prototype.convertToBlob
  )
    return raster(job, signal);
  let worker: Worker;
  try {
    worker = new Worker(new URL("./raster.worker.ts", import.meta.url), {
      type: "module",
    });
  } catch {
    return raster(job, signal);
  }
  return new Promise<Blob | ImageBitmap>((resolve, reject) => {
    function stop() {
      worker.terminate();
      signal?.removeEventListener("abort", abort);
    }
    function abort() {
      stop();
      reject(signal?.reason);
    }
    signal?.addEventListener("abort", abort, { once: true });
    worker.onmessage = ({ data }) => {
      stop();
      if (data.error) reject(Error(data.error));
      else resolve(data.result);
    };
    worker.onerror = (e) => {
      e.preventDefault();
      stop();
      resolve(raster(job, signal));
    };
    try {
      worker.postMessage(job);
    } catch (err) {
      stop();
      reject(err);
    }
  });
}

// Keep only display-sized copies of overlay photos while editing.
export async function previewAsset(file: File, limit = 1280) {
  const raw = await createImageBitmap(file);
  const pixels = raw.width * raw.height;
  if (pixels > 16000000) {
    raw.close();
    throw Error("추가 사진은 1,600만 화소 이하로 선택하세요.");
  }
  const ratio = limit / Math.max(raw.width, raw.height);
  if (ratio >= 1) return { img: raw, pixels };
  try {
    const img = await createImageBitmap(raw, {
      resizeWidth: Math.max(1, Math.round(raw.width * ratio)),
      resizeHeight: Math.max(1, Math.round(raw.height * ratio)),
    });
    return { img, pixels };
  } finally {
    raw.close();
  }
}
