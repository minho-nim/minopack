import { useState, useEffect, useRef } from "react";
import { paint, type Effects } from "./effects";
import { marked, readable, type Mark } from "./photo";
import { grade, neutral, type Tone } from "./tone";

const sliders = [
  ["brightness", "밝기"],
  ["contrast", "대비"],
  ["saturation", "채도"],
  ["warmth", "색온도"],
] as const;
export function TonePanel({
  file,
  mark,
  effects,
  width,
  opaque,
  count,
  finish,
}: {
  file: File;
  mark?: Mark;
  effects: Effects;
  width: number;
  opaque: boolean;
  count: number;
  finish: (tone?: Tone) => void;
}) {
  const [tone, set] = useState(effects.tone);
  useEffect(() => {
    set(effects.tone);
    toggle(false);
  }, [effects.tone]);
  const [compare, toggle] = useState(false);
  const [base, store] = useState<HTMLCanvasElement>();
  const [failed, fail] = useState(false);
  const preview = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let live = true;
    store(undefined);
    fail(false);
    async function prepare() {
      const image = await createImageBitmap(await readable(file));
      try {
        if (!live) return;
        const input = mark ? marked(image, mark) : image;
        const canvas = document.createElement("canvas");
        const portrait =
          effects.turn % 180
            ? input.width / input.height
            : input.height / input.width;
        const limit = Math.max(1, Math.floor(1200 / Math.max(1, portrait)));
        paint(
          input,
          canvas,
          { ...effects, tone: neutral },
          Math.min(width || limit, limit),
          opaque,
        );
        store(canvas);
      } finally {
        image.close();
      }
    }
    prepare().catch(() => {
      if (live) fail(true);
    });
    return () => {
      live = false;
    };
  }, [file, mark, effects, width, opaque]);
  useEffect(() => {
    if (!base) return;
    const frame = requestAnimationFrame(() => {
      const canvas = preview.current;
      if (!canvas) return;
      canvas.width = base.width;
      canvas.height = base.height;
      const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
      ctx.drawImage(base, 0, 0);
      if (!compare) grade(ctx, tone);
    });
    return () => cancelAnimationFrame(frame);
  }, [base, tone, compare]);
  return (
    <div className="mp-tone">
      {failed ? (
        <p role="alert">사진을 열 수 없어요. 취소 후 다시 시도해 주세요.</p>
      ) : base ? (
        <canvas
          ref={preview}
          aria-label={compare ? "보정 전 사진" : "색 보정 미리보기"}
        />
      ) : (
        <p role="status">사진 준비 중…</p>
      )}
      <div className="mp-tone-row">
        <button aria-pressed={compare} onClick={() => toggle(!compare)}>
          {compare ? "보정 후 보기" : "보정 전 보기"}
        </button>
        <button
          onClick={() => {
            set(neutral);
            toggle(false);
          }}
        >
          보정 초기화
        </button>
      </div>
      <div className="mp-sliders">
        {sliders.map(([key, label]) => (
          <label key={key}>
            {label}
            <input
              type="range"
              aria-label={label}
              min={-100}
              max={100}
              value={tone[key]}
              onChange={(e) => {
                set({ ...tone, [key]: +e.target.value });
                toggle(false);
              }}
            />
            <span>
              {tone[key] > 0 ? "+" : ""}
              {tone[key]}
            </span>
          </label>
        ))}
      </div>
      <div className="mp-tone-row">
        <button onClick={() => finish()}>취소</button>
        <button disabled={!base} onClick={() => finish(tone)}>
          {count > 1 ? count + "장에 적용" : "적용"}
        </button>
      </div>
    </div>
  );
}
