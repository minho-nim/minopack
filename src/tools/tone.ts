import type { Context } from "./surface";
export const neutral = { brightness: 0, contrast: 0, saturation: 0, warmth: 0 };
export type Tone = typeof neutral;
export function cleanTone(input?: Partial<Tone>): Tone {
  const values = { ...neutral };
  for (const k of Object.keys(values) as (keyof Tone)[]) {
    const n = input?.[k];
    if (typeof n === "number" && Number.isInteger(n) && Math.abs(n) <= 100)
      values[k] = n;
  }
  return values;
}
// Small strips bound extra memory on large phone photos. Never change alpha.
export function grade(ctx: Context, tone: Tone) {
  if (Object.values(tone).every((n) => n === 0)) return;
  const { width, height } = ctx.canvas;
  const scale = 1 + tone.contrast / 100,
    offset = 128 * (1 - scale) + tone.brightness * 1.28;
  const sat = 1 + tone.saturation / 100,
    heat = tone.warmth * 0.45;
  for (let y = 0; y < height; y += 128) {
    const strip = ctx.getImageData(0, y, width, Math.min(128, height - y)),
      d = strip.data;
    for (let i = 0; i < d.length; i += 4) {
      const r = d[i] + heat,
        g = d[i + 1],
        b = d[i + 2] - heat;
      const l = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      d[i] = (l + (r - l) * sat) * scale + offset;
      d[i + 1] = (l + (g - l) * sat) * scale + offset;
      d[i + 2] = (l + (b - l) * sat) * scale + offset;
    }
    ctx.putImageData(strip, 0, y);
  }
}
