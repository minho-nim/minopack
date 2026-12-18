import { type Mark, readable, valid } from "./photo";
import type { Layer, Stroke } from "./layers";
import type { Effects } from "./effects";
import { fonts } from "./transforms";
export type Project = {
  file: File;
  mark: Mark;
  effects: Effects;
  width: number;
  format: string;
  quality: number;
  targetKB: number;
};
const maxJSON = 16 * 1024 * 1024;
function check(value: unknown): asserts value {
  if (!value) throw Error("지원하지 않거나 손상된 프로젝트예요.");
}
function range(v: number, min: number, max: number) {
  return Number.isFinite(v) && v >= min && v <= max;
}
function color(v: string) {
  return typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v);
}
function validate({
  mark,
  effects,
  width,
  format,
  quality,
  targetKB,
}: Omit<Project, "file">) {
  check(
    Number.isInteger(width) &&
      range(width, 0, 16000) &&
      ["png", "jpeg", "webp"].includes(format) &&
      range(quality, 10, 100) &&
      [0, 100, 300, 500, 1000, 2000].includes(targetKB),
  );
  check(
    ["full", "id", "square", "wide"].includes(effects.crop) &&
      [0, 90, 180, 270].includes(effects.turn) &&
      ["off", "top", "bottom", "middle", "all"].includes(effects.mosaic) &&
      typeof effects.stamp === "string" &&
      effects.stamp.length <= 60 &&
      color(effects.stampColor ?? "#ffffff") &&
      range(effects.stampSize ?? 5, 1, 20) &&
      range(effects.stampOpacity ?? 90, 1, 100) &&
      ["tl", "tr", "center", "bl", "br"].includes(effects.stampPlace ?? "br"),
  );
  const t = effects.tone;
  check(
    [t.brightness, t.contrast, t.saturation, t.warmth].every((v) =>
      range(v, -100, 100),
    ),
  );
  if (mark.adjust) {
    const { points, brightness, contrast, saturation } = mark.adjust;
    const regions = mark.adjust.regions ?? [];
    check(
      Array.isArray(regions) &&
        regions.length <= 20 &&
        regions.every(
          (r) =>
            typeof r.subtract === "boolean" &&
            Array.isArray(r.points) &&
            r.points.length >= 3 &&
            r.points.length <= 2048 &&
            r.points.every(
              (p: import("./photo").Point) =>
                range(p.x, 0, 1) && range(p.y, 0, 1),
            ),
        ),
    );
    check(
      range(mark.adjust.feather ?? 0, 0, 10) &&
        Array.isArray(points) &&
        points.length >= 3 &&
        points.length <= 2048 &&
        points.every((p) => range(p.x, 0, 1) && range(p.y, 0, 1)) &&
        [brightness, contrast, saturation].every((n) => range(n, -100, 100)),
    );
  }
  for (const r of [mark.crop, mark.mask])
    if (r)
      check(
        range(r.x, 0, 1) &&
          range(r.y, 0, 1) &&
          range(r.w, 0.00001, 1) &&
          range(r.h, 0.00001, 1) &&
          r.x + r.w <= 1.001 &&
          r.y + r.h <= 1.001,
      );
  if (mark.corners)
    check(
      mark.corners.length === 4 &&
        mark.corners.every((p) => range(p.x, 0, 1) && range(p.y, 0, 1)) &&
        valid(mark.corners),
    );
  check(Array.isArray(mark.layers) && range(mark.layers.length, 1, 16));
  function stroke(s: Stroke) {
    check(
      (s.restore === undefined || typeof s.restore === "boolean") &&
        color(s.color) &&
        range(s.width, 0.001, 300) &&
        Array.isArray(s.points) &&
        s.points.every(
          (p) => range(p.x, -1000, 1000) && range(p.y, -1000, 1000),
        ),
    );
  }
  for (const [i, l] of mark.layers.entries()) {
    check(
      i
        ? ["text", "photo", "rect", "ellipse", "brush"].includes(l.kind)
        : l.kind === "base" && !l.group,
    );
    check(
      range(l.x, -100, 100) &&
        range(l.y, -100, 100) &&
        range(l.angle ?? 0, -180, 180) &&
        range(l.stretchX ?? 100, 10, 300) &&
        range(l.stretchY ?? 100, 10, 300) &&
        range(l.rounding ?? 0, 0, 100) &&
        range(l.border ?? 0, 0, 20) &&
        color(l.borderColor ?? "#183848") &&
        range(l.scale, 10, 300) &&
        [
          "source-over",
          "multiply",
          "screen",
          "overlay",
          "darken",
          "lighten",
        ].includes(l.blend ?? "source-over") &&
        range(l.alpha, 0, 100),
    );
    check(
      typeof l.locked === "boolean" &&
        typeof l.visible === "boolean" &&
        color(l.color) &&
        typeof l.text === "string" &&
        l.text.length <= 120,
    );
    check(
      fonts.includes(l.font ?? "sans-serif") &&
        ["left", "center", "right"].includes(l.align ?? "center") &&
        Number.isSafeInteger(l.group ?? 0),
    );
    check(Array.isArray(l.lines) && Array.isArray(l.mask));
    l.lines.forEach(stroke);
    l.mask.forEach(stroke);
  }
}
export function projectFile({ file, ...project }: Project) {
  validate(project);
  const files = [file];
  const layers = project.mark.layers!.map(({ file, ...rest }) => {
    if (!file) return rest;
    if (!files.includes(file)) files.push(file);
    return { ...rest, asset: files.indexOf(file) };
  });
  const bytes = new TextEncoder().encode(
    JSON.stringify({
      ...project,
      mark: { ...project.mark, layers },
      files: files.map((f) => ({ name: f.name, size: f.size, type: f.type })),
    }),
  );
  if (bytes.length > maxJSON)
    throw Error("프로젝트가 너무 커요. 브러시 획을 줄여 주세요.");
  const head = new DataView(new ArrayBuffer(4));
  head.setUint32(0, bytes.length);
  return new File(
    ["MINO01", head, bytes, ...files],
    file.name.replace(/\.[^.]+$/, "") + ".mino",
  );
}
export function saveProject(project: Project) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(projectFile(project));
  link.download = project.file.name.replace(/\.[^.]+$/, "") + ".mino";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 30000);
}
export async function openProject(input: File): Promise<Project> {
  const h = await input.slice(0, 10).arrayBuffer();
  check(
    h.byteLength === 10 && new TextDecoder().decode(h.slice(0, 6)) === "MINO01",
  );
  const n = new DataView(h).getUint32(6);
  check(n <= maxJSON);
  let offset = 10 + n;
  const data = JSON.parse(await input.slice(10, offset).text());
  validate(data);
  check(Array.isArray(data.files) && range(data.files.length, 1, 16));
  const files: File[] = [];
  const pixels: number[] = [];
  let sum = 0;
  for (const info of data.files) {
    check(
      typeof info.name === "string" &&
        /^[^/\\]+\.(png|jpe?g|webp|hei[cf])$/i.test(info.name) &&
        Number.isInteger(info.size) &&
        range(info.size, 1, (files.length ? 15 : 50) * 1024 * 1024),
    );
    const file = new File(
      [input.slice(offset, offset + info.size)],
      info.name,
      {
        type:
          "image/" +
          info.name.split(".").pop().toLowerCase().replace(/^jpg$/, "jpeg"),
      },
    );
    offset += info.size;
    check(offset <= input.size);
    const bitmap = await createImageBitmap(await readable(file));
    const count = bitmap.width * bitmap.height;
    bitmap.close();
    if (files.length) {
      sum += count;
      check(count <= 16e6 && sum <= 24e6);
    }
    files.push(file);
    pixels.push(count);
  }
  check(offset === input.size);
  const layers = data.mark.layers.map(
    ({ asset, file, pixels: unused, ...l }: Layer & { asset?: number }) => {
      if (l.kind !== "photo") return l;
      check(
        asset !== undefined &&
          Number.isInteger(asset) &&
          asset > 0 &&
          files[asset],
      );
      return { ...l, file: files[asset], pixels: pixels[asset] };
    },
  );
  const { width, format, quality, targetKB, effects } = data;
  return {
    file: files[0],
    mark: { ...data.mark, layers },
    effects,
    width,
    format,
    quality,
    targetKB,
  };
}
