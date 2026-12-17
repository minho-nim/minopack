export type Point = { x: number; y: number };
export type Box = { x: number; y: number; w: number; h: number };
export type Mark = {
  adjust?: {
    feather?: number;
    regions?: { points: Point[]; subtract: boolean }[];
    points: Point[];
    brightness: number;
    contrast: number;
    saturation: number;
  };
  layers?: import("./layers").Layer[];
  crop?: Box;
  mask?: Box;
  corners?: Point[];
  mono?: boolean;
  lighten?: boolean;
};
export const heic = (file: File) =>
  /\.hei[cf]$/i.test(file.name) || /^image\/hei[cf]/.test(file.type);
const cache = new WeakMap<File, Promise<Blob>>();
export function readable(file: File) {
  if (!heic(file)) return Promise.resolve<Blob>(file);
  let pending = cache.get(file);
  if (!pending) {
    pending = import("heic-to/csp")
      .then((m) => m.heicTo({ blob: file, type: "image/png" }))
      .catch(() => {
        cache.delete(file);
        throw Error("HEIC 첫 사진을 읽지 못했어요. JPG로 다시 선택해 주세요.");
      });
    cache.set(file, pending);
  }
  return pending;
}
export { frame, valid, detect, marked } from "./geometry";
