import { EditActions, Properties } from "./Workspace";
import { looks, mixTone, readLooks, writeLooks, type Look } from "./filters";
import { Trash2, Columns2 } from "lucide-react";
import "./filters.css";
import { useMemo, useState, useEffect, useRef } from "react";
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
  const [strength, intensity] = useState(100);
  const result = useMemo(() => mixTone(tone, strength), [tone, strength]);
  const [compare, toggle] = useState<"before" | "after" | "split">("after");
  const [position, slide] = useState(50);
  const [custom, list] = useState(readLooks);
  const [name, rename] = useState("");
  const [notice, say] = useState("");
  function choose(item: Look) {
    set(item.tone);
    intensity(item.strength);
    toggle("after");
    say("");
  }
  useEffect(() => {
    choose({ ...looks[0], tone: effects.tone });
  }, [effects.tone]);
  function persist(next: Look[], note: string) {
    try {
      writeLooks(next);
      list(next);
      say(note);
      rename("");
    } catch {
      say("이 브라우저에 저장할 수 없어요. 저장 권한을 확인하세요.");
    }
  }
  function save() {
    const title = name.trim();
    if (!title) return say("이름을 입력하세요.");
    if ([...looks, ...custom].some((v) => v.name === title))
      return say("이미 있는 이름이에요. 다른 이름을 입력하세요.");
    if (custom.length >= 12)
      return say("12개까지 저장할 수 있어요. 기존 필터를 삭제해 주세요.");
    persist(
      [{ name: title, tone, strength }, ...custom],
      title + " 필터를 저장했어요.",
    );
  }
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
  function render(
    img: ImageBitmap,
    values: Tone,
    w = img.width,
    h = img.height,
    canvas = document.createElement("canvas"),
  ) {
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);
    grade(ctx, values);
    if (mark?.layers?.length)
      composite(canvas, mark.layers, images.current, opaque, scratch);
    return canvas;
  }
  const [tiles, show] = useState<string[]>([]);
  useEffect(() => {
    if (!base) return;
    const ratio = 192 / Math.max(base.width, base.height);
    const w = Math.max(1, Math.round(base.width * ratio)),
      h = Math.max(1, Math.round(base.height * ratio));
    show(looks.map((v) => render(base, v.tone, w, h).toDataURL()));
  }, [base]);
  const pair = useRef<
    | { before: HTMLCanvasElement; after: HTMLCanvasElement; tone?: Tone }
    | undefined
  >(undefined);
  useEffect(() => {
    if (!base) return;
    const before = render(base, neutral);
    pair.current = { before, after: document.createElement("canvas") };
    return () => {
      pair.current = undefined;
    };
  }, [base]);
  useEffect(() => {
    if (!base) return;
    const frame = requestAnimationFrame(() => {
      const canvas = preview.current,
        frames = pair.current;
      if (!canvas || !frames) return;
      const w = base.width,
        h = base.height;
      if (frames.tone !== result) {
        render(base, result, w, h, frames.after);
        frames.tone = result;
      }
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      const ctx = canvas.getContext("2d")!;
      ctx.clearRect(0, 0, w, h);
      const cut =
        compare === "split"
          ? Math.round((w * position) / 100)
          : compare === "before"
            ? w
            : 0;
      if (cut) ctx.drawImage(frames.before, 0, 0, cut, h, 0, 0, cut, h);
      if (cut < w)
        ctx.drawImage(frames.after, cut, 0, w - cut, h, cut, 0, w - cut, h);
    });
    return () => cancelAnimationFrame(frame);
  }, [base, result, compare, position]);
  const active =
    custom.find((v) => v.tone === tone && v.strength === strength) ||
    looks.find((v) => sliders.every(([k]) => v.tone[k] === tone[k]));
  return (
    <div className="mp-tone">
      {failed ? (
        <p role="alert">사진을 열 수 없어요. 취소 후 다시 시도해 주세요.</p>
      ) : base ? (
        <div className="filter-frame">
          <canvas
            ref={preview}
            aria-label={
              compare === "before"
                ? "보정 전 사진"
                : compare === "split"
                  ? "왼쪽 보정 전, 오른쪽 보정 후"
                  : "색 보정 미리보기"
            }
          />
          {compare === "split" && (
            <>
              <span style={{ left: position + "%" }} />
              <b>전</b>
              <b>후</b>
              <input
                type="range"
                min={0}
                max={100}
                aria-label="비교 경계"
                value={position}
                onChange={(e) => slide(+e.target.value)}
              />
            </>
          )}
        </div>
      ) : (
        <p role="status">사진 준비 중…</p>
      )}
      <div className="mp-tone-row filter-options">
        <button
          aria-pressed={compare === "before"}
          onClick={() => toggle(compare === "before" ? "after" : "before")}
        >
          {compare === "before" ? "보정 후 보기" : "보정 전 보기"}
        </button>
        <button
          aria-pressed={compare === "split"}
          onClick={() => toggle(compare === "split" ? "after" : "split")}
        >
          <Columns2 size={16} />
          분할 비교
        </button>
        <button onClick={() => choose(looks[0])}>보정 초기화</button>
      </div>
      <div className="filter-strip">
        {looks.map((item, i) => (
          <button
            key={item.name}
            aria-pressed={active === item}
            onClick={() => choose(item)}
          >
            {base && tiles[i] && <img src={tiles[i]} alt="" />}
            {item.name}
          </button>
        ))}
      </div>
      <div className="mp-sliders filter-level">
        <label>
          강도
          <input
            type="range"
            aria-label="필터 강도"
            min={0}
            max={100}
            value={strength}
            onChange={(e) => {
              intensity(+e.target.value);
              if (compare === "before") toggle("after");
            }}
          />
          <span>{strength}%</span>
        </label>
      </div>
      <Properties>
        <div className="filter-adjust">
          <strong>세부 조정</strong>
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
                    if (compare === "before") toggle("after");
                  }}
                />
                <span>
                  {tone[key] > 0 ? "+" : ""}
                  {tone[key]}
                </span>
              </label>
            ))}
          </div>
          <strong>내 필터</strong>
          <div className="filter-save">
            <input
              type="text"
              aria-label="필터 이름"
              placeholder="필터 이름"
              maxLength={24}
              value={name}
              onChange={(e) => rename(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  save();
                }
              }}
            />
            <button onClick={save}>저장</button>
          </div>
          <small role="status">
            {notice || "이 브라우저에 보정값과 강도만 저장해요."}
          </small>
          {custom.map((item) => (
            <div className="filter-saved" key={item.name}>
              <button
                aria-pressed={active === item}
                onClick={() => choose(item)}
              >
                {item.name} <span>{item.strength}%</span>
              </button>
              <button
                aria-label={item.name + " 필터 삭제"}
                onClick={() => {
                  if (confirm(item.name + " 필터를 삭제할까요?"))
                    persist(
                      custom.filter((v) => v !== item),
                      "삭제했어요.",
                    );
                }}
              >
                <Trash2 size={16} />
              </button>
            </div>
          ))}
        </div>
      </Properties>
      <EditActions>
        <div className="mp-tone-row">
          <button onClick={() => finish()}>취소</button>
          <button disabled={!base} onClick={() => finish(result)}>
            {count > 1 ? count + "장에 적용" : "적용"}
          </button>
        </div>
      </EditActions>
    </div>
  );
}
