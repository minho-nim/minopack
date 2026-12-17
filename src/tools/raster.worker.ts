import { raster, type Job } from "./raster";
self.onmessage = async ({ data }: { data: Job }) => {
  try {
    const result = await raster(data);
    self.postMessage(
      { result },
      { transfer: result instanceof ImageBitmap ? [result] : [] },
    );
  } catch (e) {
    self.postMessage({
      error: e instanceof Error ? e.message : "사진을 처리할 수 없어요.",
    });
  }
};
