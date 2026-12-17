export type Surface = HTMLCanvasElement | OffscreenCanvas;
export type Context =
  CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
export function surface(): Surface {
  return typeof document === "undefined"
    ? new OffscreenCanvas(1, 1)
    : document.createElement("canvas");
}
