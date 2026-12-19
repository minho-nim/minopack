import { surface, type Surface } from "./surface";
import type { Point, Mark } from "./photo";
export const frame: Point[] = [
  { x: 0, y: 0 },
  { x: 1, y: 0 },
  { x: 1, y: 1 },
  { x: 0, y: 1 },
];
export function valid(points: Point[]) {
  return points.every((a, i) => {
    const b = points[(i + 1) % 4],
      c = points[(i + 2) % 4];
    return (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x) > 0.002;
  });
}
export function detect(image: HTMLImageElement | HTMLCanvasElement) {
  const w0 = "naturalWidth" in image ? image.naturalWidth : image.width;
  const h0 = "naturalHeight" in image ? image.naturalHeight : image.height;
  const c = surface();
  c.width = 240;
  c.height = Math.max(1, Math.min(360, Math.round((240 * h0) / w0)));
  const ctx = c.getContext("2d")!;
  ctx.drawImage(image, 0, 0, c.width, c.height);
  const pixels = ctx.getImageData(0, 0, c.width, c.height).data;
  const w = c.width,
    h = c.height;
  const light = new Uint8Array(w * h);
  let rim = 0,
    count = 0;
  for (let i = 0; i < light.length; i++) {
    const k = i * 4;
    light[i] =
      pixels[k + 3] > 190
        ? Math.min(pixels[k], pixels[k + 1], pixels[k + 2])
        : 0;
    if (i < w || i >= w * (h - 1) || i % w === 0 || i % w === w - 1) {
      rim += light[i];
      count++;
    }
  }
  // Ignore isolated highlights and infer a paper boundary from the largest bright component.
  const threshold = Math.min(215, Math.max(105, rim / count + 32));
  const queue = new Int32Array(light.length);
  let best = 0,
    corners = frame;
  for (let i = 0; i < light.length; i++) {
    if (light[i] < threshold) continue;
    let n = 1;
    queue[0] = i;
    light[i] = 0;
    const out = frame.slice(),
      score = frame.map(() => Infinity);
    for (let k = 0; k < n; k++) {
      const at = queue[k],
        x = at % w,
        y = Math.floor(at / w);
      for (const v of [
        x > 0 ? at - 1 : -1,
        x < w - 1 ? at + 1 : -1,
        at - w,
        at + w,
      ]) {
        if (v >= 0 && v < light.length && light[v] >= threshold) {
          queue[n++] = v;
          light[v] = 0;
        }
      }
      frame.forEach((p, j) => {
        const d = Math.abs(p.x - x / w) + Math.abs(p.y - y / h);
        if (d < score[j]) {
          score[j] = d;
          out[j] = { x: (x + p.x) / w, y: (y + p.y) / h };
        }
      });
    }
    if (n > best && n > w * h * 0.09 && valid(out)) {
      best = n;
      corners = out;
    }
  }
  return corners;
}
// Estimate local paper brightness on a coarse grid. Interpolation avoids visible tile seams.
function removeShade(a: Uint8ClampedArray, w: number, h: number) {
  const step = Math.max(12, Math.round(Math.min(w, h) / 18));
  const cols = Math.ceil(w / step),
    rows = Math.ceil(h / step);
  const levels = new Uint8Array(cols * rows);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4,
        k = Math.floor(y / step) * cols + Math.floor(x / step);
      levels[k] = Math.max(levels[k], (a[i] + 2 * a[i + 1] + a[i + 2]) / 4);
    }
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const u = Math.max(0, x / step - 0.5),
        v = Math.max(0, y / step - 0.5),
        l = Math.floor(u),
        t = Math.floor(v);
      const r = Math.min(cols - 1, l + 1),
        b = Math.min(rows - 1, t + 1);
      const line = (row: number) =>
        levels[row * cols + l] * (1 - u + l) + levels[row * cols + r] * (u - l);
      const gain = Math.min(
        1.85,
        249 / Math.max(1, line(t) * (1 - v + t) + line(b) * (v - t)),
      );
      const i = (y * w + x) * 4;
      for (let k = i; k < i + 3; k++) a[k] *= gain;
    }
}
// Map a unit rectangle onto the selected quadrilateral using a homography.
function straighten(
  c: Surface,
  points: Point[],
  mono: boolean,
  lighten: boolean,
) {
  if (!valid(points))
    throw Error("문서 모서리가 겹쳐요. 네 점을 다시 맞춰 주세요.");
  const w = c.width,
    h = c.height;
  const [a, b, d, e] = points.map((p) => ({
    x: p.x * (w - 1),
    y: p.y * (h - 1),
  }));
  const dist = (p: Point, q: Point) => Math.hypot(p.x - q.x, p.y - q.y);
  const W = Math.max(2, Math.round(Math.max(dist(a, b), dist(e, d))) + 1),
    H = Math.max(2, Math.round(Math.max(dist(a, e), dist(b, d))) + 1);
  const u = b.x - d.x,
    v = e.x - d.x,
    r = b.y - d.y,
    s = e.y - d.y,
    tx = a.x - b.x + d.x - e.x,
    ty = a.y - b.y + d.y - e.y;
  const det = u * s - v * r,
    g = (tx * s - v * ty) / det,
    k = (u * ty - r * tx) / det;
  const src = c.getContext("2d")!.getImageData(0, 0, w, h).data;
  c.width = W;
  c.height = H;
  const ctx = c.getContext("2d")!,
    dest = ctx.createImageData(W, H),
    o = dest.data;
  for (let j = 0; j < H; j++)
    for (let i = 0; i < W; i++) {
      const x = i / (W - 1),
        y = j / (H - 1),
        z = 1 + g * x + k * y;
      const sx = Math.round(
        (a.x + (b.x * (1 + g) - a.x) * x + (e.x * (1 + k) - a.x) * y) / z,
      );
      const sy = Math.round(
        (a.y + (b.y * (1 + g) - a.y) * x + (e.y * (1 + k) - a.y) * y) / z,
      );
      const f = (sy * w + sx) * 4,
        t = (j * W + i) * 4;
      if (mono)
        o[t] =
          o[t + 1] =
          o[t + 2] =
            (src[f] * 0.299 + src[f + 1] * 0.587 + src[f + 2] * 0.114 - 158) *
              1.18 +
            158;
      else {
        o[t] = src[f];
        o[t + 1] = src[f + 1];
        o[t + 2] = src[f + 2];
      }
      o[t + 3] = src[f + 3];
    }
  if (lighten) removeShade(o, W, H);
  ctx.putImageData(dest, 0, 0);
}
export function marked(bitmap: ImageBitmap, m: Mark) {
  const c = surface();
  const scale = m.corners
    ? Math.min(1, 2800 / Math.max(bitmap.width, bitmap.height))
    : 1;
  const w = (c.width = Math.max(1, Math.round(bitmap.width * scale))),
    h = (c.height = Math.max(1, Math.round(bitmap.height * scale)));
  if (w * h > 32e6) throw Error("영역 편집은 3,200만 화소까지 가능해요.");
  const ctx = c.getContext("2d")!;
  ctx.drawImage(bitmap, 0, 0, w, h);
  if (m.adjust) adjustRegion(ctx, w, h, m.adjust);
  if (m.mask) {
    const { x, y, w: dx, h: dy } = m.mask;
    const mini = surface();
    mini.width = Math.max(1, Math.min(18, Math.floor((w * dx) / 12)));
    mini.height = Math.max(1, Math.min(18, Math.floor((h * dy) / 12)));
    mini
      .getContext("2d")!
      .drawImage(
        c,
        x * w,
        y * h,
        dx * w,
        dy * h,
        0,
        0,
        mini.width,
        mini.height,
      );
    ctx.clearRect(x * w, y * h, dx * w, dy * h);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(mini, x * w, y * h, dx * w, dy * h);
  }
  if (m.corners) straighten(c, m.corners, !!m.mono, !!m.lighten);
  else if (m.crop) {
    const { x, y, w: dx, h: dy } = m.crop;
    const cut = surface();
    cut.width = Math.max(1, Math.round(dx * w));
    cut.height = Math.max(1, Math.round(dy * h));
    cut
      .getContext("2d")!
      .drawImage(c, x * w, y * h, dx * w, dy * h, 0, 0, cut.width, cut.height);
    return cut;
  }
  return c;
}

// Intersect each pixel row at its centre with the freehand polygon.
export function adjustRegion(
  ctx: import("./surface").Context,
  w: number,
  h: number,
  a: NonNullable<Mark["adjust"]>,
) {
  const { points, brightness, contrast, saturation } = a;
  if (points.length < 3 || !(brightness || contrast || saturation)) return;
  const frame = ctx.getImageData(0, 0, w, h),
    d = frame.data;
  const gain = 1 + contrast / 100,
    offset = 128 * (1 - gain) + brightness * 2.55,
    sat = 1 + saturation / 100;
  const radius = Math.round(((a.feather ?? 0) * Math.min(w, h)) / 100);
  const mask = radius || a.regions?.length ? new Uint8Array(w * h) : undefined;
  const cuts: number[] = [];
  for (const { points, subtract } of [
    { points: a.points, subtract: false },
    ...(a.regions ?? []),
  ]) {
    for (let y = 0; y < h; y++) {
      const row = (y + 0.5) / h;
      cuts.length = 0;
      let p = points[points.length - 1];
      for (const q of points) {
        if (p.y > row !== q.y > row)
          cuts.push(
            Math.ceil(
              (p.x + ((row - p.y) * (q.x - p.x)) / (q.y - p.y)) * w - 0.5,
            ),
          );
        p = q;
      }
      cuts.sort((a, b) => a - b);
      for (let j = 1; j < cuts.length; j += 2) {
        const start = y * w + cuts[j - 1],
          end = y * w + cuts[j];
        if (mask) mask.fill(subtract ? 0 : 255, start, end);
        else for (let k = start; k < end; k++) apply(k, 1);
      }
    }
  }
  function apply(pixel: number, weight: number) {
    const k = pixel * 4;
    const lum = 0.2126 * d[k] + 0.7152 * d[k + 1] + 0.0722 * d[k + 2];
    for (let c = k; c < k + 3; c++) {
      const target = Math.max(
        0,
        Math.min(255, (lum + (d[c] - lum) * sat) * gain + offset),
      );
      d[c] += (target - d[c]) * weight;
    }
  }
  if (mask) {
    // Two separable box passes approximate a soft edge without browser-specific filters.
    const line = new Uint8Array(Math.max(w, h));
    function blur(
      data: Uint8Array,
      length: number,
      lines: number,
      stride: number,
      step: number,
    ) {
      for (let j = 0; j < lines; j++) {
        const base = j * step;
        for (let i = 0; i < length; i++) line[i] = data[base + i * stride];
        let sum = line[0] * radius;
        for (let i = 0; i <= radius; i++) sum += line[i];
        for (let i = 0; i < length; i++) {
          data[base + i * stride] = Math.round(sum / (2 * radius + 1));
          sum +=
            line[Math.min(length - 1, i + radius + 1)] -
            line[Math.max(0, i - radius)];
        }
      }
    }
    for (let pass = 0; radius && pass < 2; pass++) {
      blur(mask, w, h, 1, w);
      blur(mask, h, w, w, 1);
    }
    for (let i = 0; i < mask.length; i++) if (mask[i]) apply(i, mask[i] / 255);
  }
  ctx.putImageData(frame, 0, 0);
}
