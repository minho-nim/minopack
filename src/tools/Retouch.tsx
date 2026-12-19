import { useState, useRef, useEffect } from "react";
import { appendSamples, point, stroke, type Retouch } from "./ink";
import { scaled } from "./visionEngine";
import { encode } from "./convert";
import { Eraser, Brush, Hand } from "lucide-react";

function matte(
  img: HTMLCanvasElement,
  mask: Float32Array,
  edge: number,
  soft: number,
  detail: boolean,
) {
  const small = document.createElement("canvas");
  small.width = small.height = 320;
  const brush = small.getContext("2d")!,
    alpha = brush.createImageData(320, 320);
  for (let i = 0; i < mask.length; i++)
    alpha.data[4 * i + 3] = 255 * ((mask[i] - 0.5) * 1.2 + 0.5 - edge / 100);
  brush.putImageData(alpha, 0, 0);
  const full = document.createElement("canvas");
  full.width = img.width;
  full.height = img.height;
  full.getContext("2d")!.drawImage(small, 0, 0, img.width, img.height);
  const w = full.width,
    h = full.height;
  if (detail) {
    // Fit partial coverage to local foreground and background colors at uncertain edges.
    const ctx = full.getContext("2d")!,
      result = ctx.getImageData(0, 0, w, h);
    const src = img.getContext("2d")!.getImageData(0, 0, w, h).data;
    const a = result.data.slice();
    const r = Math.max(3, Math.round(Math.max(w, h) / 110));
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const i = 4 * (y * w + x);
        if (a[i + 3] < 2 || a[i + 3] > 253) continue;
        let lo = i,
          hi = i;
        for (let dy = -r; dy <= r; dy += r)
          for (let dx = -r; dx <= r; dx += r) {
            if (x + dx < 0 || x + dx >= w || y + dy < 0 || y + dy >= h)
              continue;
            const j = i + 4 * (dy * w + dx);
            if (a[j + 3] < a[lo + 3]) lo = j;
            if (a[j + 3] > a[hi + 3]) hi = j;
          }
        if (a[hi + 3] - a[lo + 3] < 155) continue;
        let dot = 0,
          norm = 0;
        for (let c = 0; c < 3; c++) {
          const d = src[hi + c] - src[lo + c];
          dot += d * (src[i + c] - src[lo + c]);
          norm += d * d;
        }
        if (norm > 1200)
          result.data[i + 3] =
            a[i + 3] * 0.4 + 153 * Math.min(1, Math.max(0, dot / norm));
      }
    ctx.putImageData(result, 0, 0);
  }
  if (!soft) return full;
  const blurred = document.createElement("canvas");
  blurred.width = w;
  blurred.height = h;
  const ctx = blurred.getContext("2d")!;
  ctx.filter = "blur(" + soft + "px)";
  ctx.drawImage(full, 0, 0);
  return blurred;
}
export function Cutout({
  file,
  mask,
  edge,
  soft,
  detail,
  lines,
  change,
  bg,
  original,
  output,
  fail,
}: {
  file: File;
  mask: Float32Array;
  edge: number;
  soft: number;
  detail: boolean;
  lines: Retouch[];
  change: (v: Retouch[]) => void;
  bg: string;
  original: boolean;
  output: (v?: File) => void;
  fail: (msg: string) => void;
}) {
  const [image, set] = useState<HTMLCanvasElement>();
  const [tool, select] = useState<"이동" | "지우기" | "복원">("이동");
  const [size, resize] = useState(6),
    [zoom, scale] = useState(1);
  const ring = useRef<HTMLSpanElement>(null);
  function track(e: React.PointerEvent<HTMLCanvasElement>) {
    const el = ring.current;
    if (!el) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const width = (Math.min(rect.width, rect.height) * size) / 100;
    el.style.width = width + "px";
    el.style.transform =
      "translate(" +
      (e.clientX - rect.left - width / 2) +
      "px," +
      (e.clientY - rect.top - width / 2) +
      "px)";
    el.hidden = false;
  }
  const viewport = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null),
    layer = useRef<HTMLCanvasElement | null>(null);
  const gesture = useRef<{
    id: number;
    line: Retouch;
    x: number;
    y: number;
  } | null>(null);
  useEffect(() => {
    let live = true;
    scaled(file, 2560)
      .then((i) => {
        if (live) set(i);
      })
      .catch(() => {
        if (live) fail("사진을 열지 못했어요.");
      });
    return () => {
      live = false;
    };
  }, [file]);
  const pendingPaint = useRef(0);
  useEffect(() => () => cancelAnimationFrame(pendingPaint.current), []);
  function schedulePaint() {
    if (!pendingPaint.current)
      pendingPaint.current = requestAnimationFrame(paint);
  }
  function paint() {
    cancelAnimationFrame(pendingPaint.current);
    pendingPaint.current = 0;
    const c = canvas.current,
      m = layer.current;
    if (!image || !m || !c) return;
    const ctx = c.getContext("2d")!,
      w = c.width,
      h = c.height;
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(image, 0, 0);
    ctx.globalCompositeOperation = "destination-in";
    ctx.drawImage(m, 0, 0);
    if (bg) {
      ctx.globalCompositeOperation = "destination-over";
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);
    }
    ctx.globalCompositeOperation = "source-over";
  }
  function apply(line: Retouch) {
    const m = layer.current!;
    const ctx = m.getContext("2d")!;
    ctx.globalCompositeOperation = line.restore
      ? "source-over"
      : "destination-out";
    stroke(ctx, line, m.width, m.height);
  }
  const baseline = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    baseline.current = image ? matte(image, mask, edge, soft, detail) : null;
  }, [image, mask, edge, soft, detail]);
  const [reset, refresh] = useState(0);
  useEffect(() => {
    output(undefined);
    const c = canvas.current;
    if (!image || !c) return;
    gesture.current = null;
    c.width = image.width;
    c.height = image.height;
    const m = layer.current ?? document.createElement("canvas");
    m.width = c.width;
    m.height = c.height;
    m.getContext("2d")!.drawImage(baseline.current!, 0, 0);
    layer.current = m;
    lines.forEach(apply);
    paint();
    let live = true;
    const timer = setTimeout(async () => {
      try {
        const blob = await encode(c, "image/png");
        if (live) output(new File([blob], "cutout.png", { type: "image/png" }));
      } catch {
        if (live) fail("PNG를 만들지 못했어요.");
      }
    }, 80);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [image, mask, edge, soft, detail, lines, bg, reset]);
  const mode = original ? "이동" : tool;
  useEffect(() => {
    if (zoom === 1) viewport.current?.scrollTo(0, 0);
  }, [zoom]);
  return (
    <div className="retouch">
      <div className="fine-tools">
        {(
          [
            ["이동", Hand],
            ["지우기", Eraser],
            ["복원", Brush],
          ] as const
        ).map(([k, Icon]) => (
          <button
            key={k}
            aria-pressed={mode === k}
            disabled={original && k !== "이동"}
            onClick={() => select(k)}
          >
            <Icon size={16} />
            {k}
          </button>
        ))}
        <select
          aria-label="작업 배율"
          value={zoom}
          onChange={(e) => scale(+e.target.value)}
        >
          {[1, 1.5, 2, 3, 4, 6].map((z) => (
            <option key={z} value={z}>
              {z * 100}%
            </option>
          ))}
        </select>
      </div>
      {mode !== "이동" && (
        <label className="brush-size">
          브러시
          <input
            aria-label="브러시 크기"
            type="range"
            min="1"
            max="30"
            value={size}
            onChange={(e) => resize(+e.target.value)}
          />
          {size}%
        </label>
      )}
      <div className="fine-scroll checker" ref={viewport}>
        <div style={{ width: zoom * 100 + "%", position: "relative" }}>
          <canvas
            ref={canvas}
            aria-label="배경 편집"
            style={{
              width: "100%",
              display: "block",
              touchAction: mode === "이동" ? "auto" : "none",
              cursor: mode === "이동" ? "grab" : "crosshair",
              opacity: original ? 0 : 1,
            }}
            onPointerDown={(e) => {
              track(e);
              if (!image || gesture.current || e.button !== 0 || !layer.current)
                return;
              if (mode === "이동" && e.pointerType === "touch") return;
              e.currentTarget.setPointerCapture(e.pointerId);
              const box = e.currentTarget.parentElement!.parentElement!;
              const line = {
                points: [point(e)],
                restore: mode === "복원",
                width: size / 100,
              };
              gesture.current = {
                id: e.pointerId,
                line,
                x: e.clientX + box.scrollLeft,
                y: e.clientY + box.scrollTop,
              };
              if (mode !== "이동") {
                apply(line);
                paint();
              }
            }}
            onPointerLeave={() => {
              if (ring.current) ring.current.hidden = true;
            }}
            onPointerMove={(e) => {
              track(e);
              const g = gesture.current;
              if (!g || e.pointerId !== g.id) return;
              const box = e.currentTarget.parentElement!.parentElement!;
              if (mode === "이동") {
                box.scrollTo(g.x - e.clientX, g.y - e.clientY);
                return;
              }
              const start = appendSamples(g.line, e);
              if (start === g.line.points.length) return;
              apply({ ...g.line, points: g.line.points.slice(start - 1) });
              schedulePaint();
            }}
            onPointerUp={(e) => {
              if (ring.current && e.pointerType !== "mouse")
                ring.current.hidden = true;
              const g = gesture.current;
              if (!g || e.pointerId !== g.id) return;
              gesture.current = null;
              if (mode !== "이동") {
                appendSamples(g.line, e);
                change([...lines, g.line]);
              }
            }}
            onLostPointerCapture={(e) => {
              if (gesture.current?.id === e.pointerId) {
                gesture.current = null;
                refresh(reset + 1);
              }
            }}
          />
          {mode !== "이동" && (
            <span
              hidden
              aria-hidden="true"
              className="brush-footprint"
              ref={ring}
            />
          )}
          {original && image && (
            <canvas
              aria-label="원본 사진"
              style={{
                position: "absolute",
                inset: 0,
                width: "100%",
                pointerEvents: "none",
              }}
              ref={(el) => {
                if (el) {
                  el.width = image.width;
                  el.height = image.height;
                  el.getContext("2d")!.drawImage(image, 0, 0);
                }
              }}
            />
          )}
        </div>
      </div>
      {lines.length > 0 && (
        <button className="fine-reset" onClick={() => change([])}>
          브러시 초기화
        </button>
      )}
    </div>
  );
}
