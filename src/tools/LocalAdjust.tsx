import { useState, useEffect, useRef, type PointerEvent } from "react";
import type { Mark } from "./photo";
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
  const [drawing, draw] = useState(false);
  const ref = useRef<HTMLCanvasElement>(null);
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
    const c = ref.current;
    if (!photo || !c) return;
    const { width: w, height: h } = photo;
    c.width = w;
    c.height = h;
    const ctx = c.getContext("2d")!;
    ctx.drawImage(photo, 0, 0);
    if (!drawing) adjustRegion(ctx, w, h, a);
    ctx.beginPath();
    for (const p of a.points) ctx.lineTo(w * p.x, h * p.y);
    ctx.closePath();
    ctx.strokeStyle = "#143647";
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.setLineDash([10, 8]);
    ctx.strokeStyle = "white";
    ctx.lineWidth = 2;
    ctx.stroke();
  }, [a, photo, drawing]);
  function add(e: PointerEvent<HTMLCanvasElement>, start = false) {
    const c = e.currentTarget;
    if (!e.isPrimary || e.button > 0) return;
    if (start) {
      c.setPointerCapture(e.pointerId);
      draw(true);
    }
    if (!c.hasPointerCapture(e.pointerId)) return;
    const b = c.getBoundingClientRect(),
      clamp = (v: number) => Math.min(1, Math.max(0, v));
    const p = {
      x: clamp((e.clientX - b.left) / b.width),
      y: clamp((e.clientY - b.top) / b.height),
    };
    set((old) => ({
      ...old,
      points: start
        ? [p]
        : [
            ...(old.points.length >= 2048
              ? old.points.filter((_, i) => i % 2 === 0)
              : old.points),
            p,
          ],
    }));
  }
  const valid = a.points.length >= 3;
  return (
    <div className="local-adjust">
      <small>
        {error
          ? "사진을 열지 못했어요."
          : valid
            ? "다시 그리면 기존 선택이 바뀌어요."
            : "원본에서 보정할 부분을 손가락이나 마우스로 둘러 그리세요."}
      </small>
      <canvas
        ref={ref}
        onPointerDown={(e) => add(e, true)}
        onPointerMove={(e) => add(e)}
        onLostPointerCapture={() => draw(false)}
      />
      {(["brightness", "contrast", "saturation"] as const).map((key, i) => (
        <label key={key}>
          {["밝기", "대비", "채도"][i]}
          <input
            type="range"
            disabled={!valid}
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
          disabled={!valid}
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
