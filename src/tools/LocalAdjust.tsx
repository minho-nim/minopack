import { useState, useEffect, useRef, type PointerEvent } from "react";
import type { Mark, Point } from "./photo";
import { scaled } from "./visionEngine";
import { adjustRegion } from "./geometry";
import { EditActions } from "./Workspace";
type Adjustment = NonNullable<Mark["adjust"]>;
export function LocalAdjust({
  file,
  initial,
  finish,
}: {
  file: File;
  initial?: Adjustment;
  finish: (v: Adjustment | null | undefined) => void;
}) {
  const [a, set] = useState<Adjustment>(
    initial ?? {
      feather: 1,
      points: [],
      brightness: 0,
      contrast: 0,
      saturation: 0,
    },
  );
  const [photo, load] = useState<HTMLCanvasElement>(),
    [error, fail] = useState(false);
  const [mode, select] = useState("새 선택");
  const [original, compare] = useState(false);
  const [line, trace] = useState<Point[]>([]);
  const drawing = !!line.length;
  const valid = a.points.length >= 3;
  const regions = a.regions ?? [];
  function complete() {
    if (line.length >= 3) {
      set(
        mode === "새 선택"
          ? { ...a, points: line, regions: [] }
          : {
              ...a,
              regions: [
                ...regions,
                { points: line, subtract: mode === "제외" },
              ],
            },
      );
    }
    trace([]);
  }
  const ref = useRef<HTMLCanvasElement>(null);
  const buffer = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    let live = true;
    scaled(file, 1100).then(
      (c) => {
        if (live) load(c);
      },
      () => fail(true),
    );
    return () => {
      live = false;
    };
  }, [file]);
  useEffect(() => {
    if (!photo) return;
    const layer = (buffer.current ??= document.createElement("canvas"));
    layer.width = photo.width;
    layer.height = photo.height;
    const ctx = layer.getContext("2d")!;
    ctx.drawImage(photo, 0, 0);
    adjustRegion(ctx, photo.width, photo.height, a);
  }, [a, photo]);
  useEffect(() => {
    const c = ref.current;
    if (!photo || !c || !buffer.current) return;
    const { width: w, height: h } = photo;
    if (c.width !== w || c.height !== h) {
      c.width = w;
      c.height = h;
    }
    const ctx = c.getContext("2d")!;
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(original ? photo : buffer.current, 0, 0);
    if (original) return;
    for (const { points, subtract } of [
      { points: a.points, subtract: false },
      ...(a.regions ?? []),
      { points: line, subtract: mode === "제외" },
    ]) {
      ctx.beginPath();
      for (const p of points) ctx.lineTo(w * p.x, h * p.y);
      ctx.closePath();
      ctx.setLineDash([]);
      ctx.strokeStyle = subtract ? "#b32122" : "#143647";
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.setLineDash([10, 8]);
      ctx.strokeStyle = "white";
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }, [a, photo, original, line, mode]);
  function add(e: PointerEvent<HTMLCanvasElement>, start = false) {
    const c = e.currentTarget;
    if (
      !e.isPrimary ||
      e.button > 0 ||
      original ||
      !photo ||
      (mode !== "새 선택" && regions.length >= 20)
    )
      return;
    if (start) {
      c.setPointerCapture(e.pointerId);
    }
    if (!c.hasPointerCapture(e.pointerId)) return;
    const b = c.getBoundingClientRect(),
      clamp = (v: number) => Math.min(1, Math.max(0, v));
    const p = {
      x: clamp((e.clientX - b.left) / b.width),
      y: clamp((e.clientY - b.top) / b.height),
    };
    trace((old) =>
      start
        ? [p]
        : [
            ...(old.length >= 2048 ? old.filter((_, i) => i % 2 === 0) : old),
            p,
          ],
    );
  }
  return (
    <div className="local-adjust">
      <div className="region-tools">
        {["새 선택", "추가", "제외"].map((m) => (
          <button
            key={m}
            disabled={
              original || (m !== "새 선택" && (!valid || regions.length >= 20))
            }
            aria-pressed={m === mode}
            onClick={() => select(m)}
          >
            {m}
          </button>
        ))}
        <button
          disabled={!valid}
          aria-pressed={original}
          onClick={() => compare(!original)}
        >
          {original ? "보정 보기" : "원본 보기"}
        </button>
      </div>
      <small>
        {error
          ? "사진을 열지 못했어요."
          : original
            ? "원본을 보고 있어요."
            : regions.length >= 20 && mode !== "새 선택"
              ? "영역은 20개까지 추가하거나 제외할 수 있어요."
              : valid
                ? mode === "새 선택"
                  ? "다시 그리면 기존 선택이 바뀌어요."
                  : mode === "추가"
                    ? "더 보정할 부분을 둘러 그리세요."
                    : "보정에서 뺄 부분을 둘러 그리세요."
                : "원본에서 보정할 부분을 손가락이나 마우스로 둘러 그리세요."}
      </small>
      <canvas
        ref={ref}
        onPointerDown={(e) => add(e, true)}
        onPointerMove={(e) => add(e)}
        onPointerUp={(e) => {
          if (e.isPrimary) complete();
        }}
        onPointerCancel={() => trace([])}
        onLostPointerCapture={() => trace([])}
      />
      {valid && (
        <button
          className="region-back"
          disabled={original}
          onClick={() => {
            if (regions.length) set({ ...a, regions: regions.slice(0, -1) });
            else {
              set({ ...a, points: [] });
              select("새 선택");
            }
          }}
        >
          마지막 선택 취소
        </button>
      )}
      {(["brightness", "contrast", "saturation"] as const).map((key, i) => (
        <label key={key}>
          {["밝기", "대비", "채도"][i]}
          <input
            type="range"
            disabled={!valid || original}
            min={-100}
            max={100}
            value={a[key]}
            onChange={(e) => set({ ...a, [key]: +e.target.value })}
          />
          <output>{a[key]}</output>
        </label>
      ))}
      <label>
        경계
        <input
          aria-label="경계 부드럽게"
          type="range"
          min={0}
          max={10}
          step={0.5}
          disabled={!valid || original}
          value={a.feather ?? 0}
          onChange={(e) => set({ ...a, feather: +e.target.value })}
        />
        <output>{a.feather ?? 0}%</output>
      </label>
      <EditActions>
        <div className="mp-confirm">
          <button onClick={() => finish(null)}>취소</button>
          {initial && (
            <button onClick={() => finish(undefined)}>보정 제거</button>
          )}
          <button disabled={!valid || drawing} onClick={() => finish(a)}>
            적용
          </button>
        </div>
      </EditActions>
    </div>
  );
}
