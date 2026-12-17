import { useState, useEffect, useRef } from "react";
import { type Effects } from "./effects";
import { processPhoto, previewAsset } from "./processPhoto";
import { composite } from "./layers";
import { type Mark } from "./photo";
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
  const [base, store] = useState<ImageBitmap>();
  const [failed, fail] = useState(false);
  const preview = useRef<HTMLCanvasElement>(null);
  const images = useRef(new Map<File, ImageBitmap>());
  const [scratch] = useState(() => document.createElement("canvas"));
  useEffect(() => {
    const controller = new AbortController();
    let bitmap: ImageBitmap | undefined;
    const files = new Map<File, ImageBitmap>();
    store(undefined);
    fail(false);
    async function prepare() {
      const img = await processPhoto(
        file,
        {
          effects: { ...effects, tone: neutral },
          width,
          mark: { ...mark, layers: undefined },
          type: opaque && !mark?.layers ? "image/jpeg" : "image/png",
          limit: 0,
          quality: 1,
          preview: true,
        },
        controller.signal,
      );
      if (controller.signal.aborted) {
        img.close();
        return;
      }
      bitmap = img;
      for (const { file: f, visible } of mark?.layers ?? []) {
        if (!visible || !f || files.has(f)) continue;
        const { img: extra } = await previewAsset(f);
        if (controller.signal.aborted) {
          extra.close();
          return;
        }
        files.set(f, extra);
      }
      images.current = files;
      store(img);
    }
    prepare().catch(() => {
      if (!controller.signal.aborted) fail(true);
    });
    return () => {
      controller.abort();
      bitmap?.close();
      files.forEach((i) => i.close());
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
      if (mark?.layers?.length)
        composite(canvas, mark.layers, images.current, opaque, scratch);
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
