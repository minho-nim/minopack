import type { Mark } from "./photo";
import { marked } from "./geometry";
import { paint, type Effects } from "./effects";
import { surface, type Surface } from "./surface";
import { composite } from "./layers";
export type Job = {
  source: Blob;
  name: string;
  type: string;
  width: number;
  quality: number;
  limit: number;
  effects: Effects;
  mark?: Mark;
  preview?: boolean;
};
export async function raster(job: Job, signal?: AbortSignal) {
  const { source, name, type, width, quality, limit, effects, mark, preview } =
    job;
  const bitmap = await createImageBitmap(source);
  const canvas = surface(),
    images = new Map<File, ImageBitmap>();
  let area: Surface | undefined;
  try {
    signal?.throwIfAborted();
    if (mark?.adjust || mark?.mask || mark?.crop || mark?.corners)
      area = marked(bitmap, mark);
    const input = area ?? bitmap;
    const ratio =
      effects.turn % 180
        ? input.width / input.height
        : input.height / input.width;
    const cap = Math.max(1, Math.floor(1280 / Math.max(1, ratio)));
    const stack = mark?.layers;
    paint(
      input,
      canvas,
      effects,
      preview ? Math.min(cap, width || cap) : width,
      !stack?.length && type === "image/jpeg",
    );
    bitmap.close();
    if (area) area.width = 1;
    if (stack?.length) {
      for (const { file, visible } of stack) {
        if (file && visible && !images.has(file))
          images.set(file, await createImageBitmap(file));
      }
      composite(canvas, stack, images, type === "image/jpeg");
    }
    if (preview) return await createImageBitmap(canvas);
    async function encode(q: number) {
      signal?.throwIfAborted();
      const blob =
        "convertToBlob" in canvas
          ? await canvas.convertToBlob({ type, quality: q })
          : await new Promise<Blob | null>((resolve) =>
              canvas.toBlob(resolve, type, q),
            );
      if (blob?.type !== type)
        throw Error("이 브라우저에서 저장할 수 없는 형식이에요.");
      return blob;
    }
    const original = await encode(quality);
    if (!limit || original.size <= limit) return original;
    let low = 1,
      high = Math.round(quality * 100) - 1,
      best: Blob | undefined;
    while (low <= high) {
      const mid = Math.floor((low + high) / 2);
      const candidate = await encode(mid / 100);
      if (candidate.size <= limit) {
        best = candidate;
        low = mid + 1;
      } else high = mid - 1;
    }
    if (!best)
      throw Error(
        name +
          "의 목표 용량을 맞출 수 없어요. 가로 크기를 줄이거나 목표 용량을 늘려 주세요.",
      );
    return best;
  } finally {
    bitmap.close();
    canvas.width = 1;
    for (const img of images.values()) img.close();
  }
}
