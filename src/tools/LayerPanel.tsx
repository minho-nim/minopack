import { useEffect, useRef, useState, type PointerEvent } from "react";
import {
  ArrowDown,
  ArrowUp,
  Brush,
  Circle,
  Eye,
  EyeOff,
  ImagePlus,
  Lock,
  LockOpen,
  Move,
  Redo2,
  Square,
  Trash2,
  Type,
  Undo2,
  Eraser,
} from "lucide-react";
import type { Mark, Point } from "./photo";
import type { Effects } from "./effects";
import { Properties } from "./Workspace";
import { processPhoto, previewAsset } from "./processPhoto";
import {
  layer,
  labels,
  composite,
  type Layer,
  type Kind,
  type Stroke,
} from "./layers";
import "./layers.css";

const tools = [
  ["text", Type],
  ["rect", Square],
  ["ellipse", Circle],
  ["brush", Brush],
] as const;
type Snapshot = { stack: Layer[]; index: number };
type Gesture = { id: number; start: Point; initial: Layer; path?: Stroke };
export function LayerPanel({
  file,
  mark,
  effects,
  width,
  opaque,
  finish,
}: {
  file: File;
  mark?: Mark;
  effects: Effects;
  width: number;
  opaque: boolean;
  finish: (stack?: Layer[]) => void;
}) {
  const initial = mark?.layers ?? [layer("base")];
  const [state, set] = useState<Snapshot>({
    stack: initial,
    index: initial.length - 1,
  });
  const { stack, index } = state,
    selected = stack[index];
  const [mode, select] = useState<"move" | "ink" | "mask">("move");
  const [weight, resize] = useState(4),
    [color, tint] = useState("#ffbf53");
  const [base, store] = useState<ImageBitmap>(),
    [message, warn] = useState(""),
    [loading, wait] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null),
    assets = useRef(new Map<File, ImageBitmap>());
  const [scratch] = useState(() => document.createElement("canvas"));
  const past = useRef<Snapshot[]>([]),
    future = useRef<Snapshot[]>([]);
  const drag = useRef<Gesture | undefined>(undefined),
    picker = useRef<HTMLInputElement>(null);
  const last = useRef({ field: "", time: 0 });
  const locked = selected.locked || !selected.visible;
  useEffect(() => {
    const controller = new AbortController();
    const signal = controller.signal;
    let bitmap: ImageBitmap | undefined;
    store(undefined);
    processPhoto(
      file,
      {
        effects,
        width,
        mark: { ...mark, layers: undefined },
        type: "image/png",
        limit: 0,
        quality: 1,
        preview: true,
      },
      signal,
    )
      .then((next) => {
        if (signal.aborted) next.close();
        else {
          bitmap = next;
          store(next);
        }
      })
      .catch(() => {
        if (!signal.aborted)
          warn("사진을 열지 못했어요. 취소 후 다시 열어 주세요.");
      });
    return () => {
      controller.abort();
      bitmap?.close();
    };
  }, [file, effects, width, mark]);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    const images = assets.current;
    return () => {
      alive.current = false;
      images.forEach((img) => img.close());
      images.clear();
      scratch.width = 1;
    };
  }, [scratch]);
  useEffect(() => {
    let live = true;
    for (const [file, image] of assets.current) {
      if (!stack.some((l) => l.file === file)) {
        image.close();
        assets.current.delete(file);
      }
    }
    const missing = stack.flatMap((l) =>
      l.file && !assets.current.has(l.file) ? [l.file] : [],
    );
    if (missing.length) {
      wait(true);
      (async () => {
        for (const f of missing) {
          const { img, pixels } = await previewAsset(f);
          if (!live) {
            img.close();
            return;
          }
          assets.current.set(f, img);
        }
        if (live) wait(false);
      })().catch(() => {
        if (live)
          warn("추가한 사진을 읽을 수 없어요. 해당 레이어를 삭제해 주세요.");
      });
    } else wait(false);
    return () => {
      live = false;
    };
  }, [stack]);
  function render(layers: Layer[]) {
    const target = canvas.current;
    if (!target || !base) return;
    if (target.width !== base.width || target.height !== base.height) {
      target.width = base.width;
      target.height = base.height;
    }
    const ctx = target.getContext("2d")!;
    ctx.clearRect(0, 0, target.width, target.height);
    ctx.drawImage(base, 0, 0);
    composite(target, layers, assets.current, opaque, scratch);
  }
  const frame = useRef(0);
  function schedule(layers: Layer[]) {
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => render(layers));
  }
  useEffect(() => {
    schedule(stack);
    return () => cancelAnimationFrame(frame.current);
  }, [stack, base, loading, opaque]);
  function commit(next: Layer[], i = index, field = "") {
    const now = performance.now();
    if (
      !field ||
      field !== last.current.field ||
      now - last.current.time > 500
    ) {
      past.current.push(state);
      if (past.current.length > 30) past.current.shift();
    }
    last.current = { field, time: now };
    future.current = [];
    set({ stack: next, index: i });
  }
  function step(from: Snapshot[], to: Snapshot[]) {
    const next = from.pop();
    if (!next) return;
    to.push(state);
    set(next);
    select("move");
    last.current.field = "";
  }
  function replace(l: Layer) {
    return stack.map((item, i) => (i === index ? l : item));
  }
  function patch(change: Partial<Layer>, field = "") {
    commit(
      replace({ ...selected, ...change }),
      index,
      field ? index + field : "",
    );
  }
  function add(kind: Kind, photo?: File, pixels?: number) {
    const item = {
      ...layer(kind, kind === "text" ? "#ffffff" : color),
      file: photo,
      pixels,
    };
    commit([...stack, item], stack.length);
    select(kind === "brush" ? "ink" : "move");
    warn("");
  }
  function reorder(dir: number) {
    const next = stack.slice();
    next.splice(index, 1);
    next.splice(index + dir, 0, selected);
    commit(next, index + dir);
  }
  async function importImage(f: File) {
    if (!/^image\/(png|jpeg|webp)$/.test(f.type) || f.size > 15 * 1024 * 1024)
      return warn("15MB 이하 JPG, PNG, WebP 파일을 선택하세요.");
    wait(true);
    try {
      const { img, pixels } = await previewAsset(f);
      if (!alive.current) {
        img.close();
        return;
      }
      if (pixels + stack.reduce((n, l) => n + (l.pixels ?? 0), 0) > 24000000) {
        img.close();
        return warn("추가 사진은 합계 2,400만 화소까지 가능해요.");
      }
      assets.current.set(f, img);
      add("photo", f, pixels);
    } catch {
      warn("사진을 읽을 수 없어요. 1,600만 화소 이하 사진을 선택하세요.");
    } finally {
      wait(false);
    }
  }
  function pos(e: PointerEvent<HTMLCanvasElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: (e.clientX - rect.left) / rect.width,
      y: (e.clientY - rect.top) / rect.height,
    };
  }
  function local(p: Point) {
    return {
      x: 0.5 + ((p.x - 0.5 - selected.x) * 100) / selected.scale,
      y: 0.5 + ((p.y - 0.5 - selected.y) * 100) / selected.scale,
    };
  }
  const canDraw =
    !locked && !!base && !loading && (index !== 0 || mode === "mask");
  function start(e: PointerEvent<HTMLCanvasElement>) {
    if (!canDraw || drag.current || e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const p = pos(e);
    drag.current = {
      id: e.pointerId,
      start: p,
      initial: selected,
      path:
        mode === "move"
          ? undefined
          : {
              points: [local(p)],
              color: selected.color,
              width: (weight * 100) / selected.scale,
            },
    };
  }
  function move(e: PointerEvent<HTMLCanvasElement>, done = false) {
    const g = drag.current;
    if (!g || g.id !== e.pointerId) return;
    const p = pos(e);
    let l = g.initial;
    if (g.path) {
      g.path.points.push(local(p));
      const key = mode === "mask" ? "mask" : "lines";
      l = { ...l, [key]: [...l[key], g.path] };
    } else {
      const clamp = (v: number) => Math.max(-0.5, Math.min(0.5, v));
      l = {
        ...l,
        x: clamp(l.x + p.x - g.start.x),
        y: clamp(l.y + p.y - g.start.y),
      };
    }
    if (done) {
      drag.current = undefined;
      commit(replace(l));
    } else schedule(replace(l));
  }
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.isComposing
      )
        return;
      const shortcut = e.ctrlKey || e.metaKey;
      if (shortcut && ["z", "y"].includes(e.key.toLowerCase())) {
        e.preventDefault();
        if (e.shiftKey || e.key.toLowerCase() === "y")
          step(future.current, past.current);
        else step(past.current, future.current);
      }
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });
  const full = stack.length >= 16 || loading;
  return (
    <div className="ly">
      <div className="ly-tools">
        <button
          aria-label="사진 추가"
          disabled={full}
          onClick={() => picker.current?.click()}
        >
          <ImagePlus />
          사진
        </button>
        <input
          type="file"
          hidden
          ref={picker}
          accept="image/png,image/jpeg,image/webp"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void importImage(f);
            e.target.value = "";
          }}
        />
        {tools.map(([kind, Icon]) => (
          <button key={kind} disabled={full} onClick={() => add(kind)}>
            <Icon />
            {labels[kind]}
          </button>
        ))}
      </div>
      <div className="ly-canvas">
        {!base && <small>미리보기 준비 중…</small>}
        <canvas
          ref={canvas}
          aria-label="레이어 미리보기"
          hidden={!base}
          style={{
            touchAction: canDraw ? "none" : "auto",
            cursor: !canDraw
              ? "default"
              : mode === "move"
                ? "move"
                : "crosshair",
          }}
          onPointerDown={start}
          onPointerMove={(e) => move(e)}
          onPointerUp={(e) => move(e, true)}
          onLostPointerCapture={() => {
            if (drag.current) {
              drag.current = undefined;
              schedule(stack);
            }
          }}
        />
      </div>
      {stack.length >= 16 && (
        <small>레이어는 원본을 포함해 16개까지 만들 수 있어요.</small>
      )}
      {message && <p role="alert">{message}</p>}
      <div className="ly-modes">
        <button
          disabled={locked || index === 0}
          aria-pressed={mode === "move" && index > 0}
          onClick={() => select("move")}
        >
          <Move />
          이동
        </button>
        {selected.kind === "brush" && (
          <button
            disabled={locked}
            aria-pressed={mode === "ink"}
            onClick={() => select("ink")}
          >
            <Brush />
            그리기
          </button>
        )}
        <button
          disabled={locked}
          aria-pressed={mode === "mask"}
          onClick={() => select("mask")}
        >
          <Eraser />
          마스크
        </button>
        <button
          aria-label="레이어 실행 취소"
          disabled={!past.current.length}
          onClick={() => step(past.current, future.current)}
        >
          <Undo2 />
        </button>
        <button
          aria-label="레이어 다시 실행"
          disabled={!future.current.length}
          onClick={() => step(future.current, past.current)}
        >
          <Redo2 />
        </button>
      </div>
      <small>
        {locked
          ? "잠금을 풀고 레이어를 표시하면 편집할 수 있어요."
          : mode === "mask"
            ? "문지른 부분을 숨겨요. 투명하게 저장하려면 PNG를 선택하세요."
            : mode === "ink"
              ? "사진 위에 손가락이나 마우스로 그리세요."
              : index
                ? "사진 위에서 끌어 위치를 옮기세요."
                : "위에서 레이어를 추가하거나 원본에 마스크를 그리세요."}
      </small>
      <Properties>
        <div className="ly ly-inspector">
          <div className="ly-properties">
            {selected.kind === "text" && (
              <input
                aria-label="텍스트 내용"
                type="text"
                value={selected.text}
                maxLength={120}
                disabled={locked}
                onChange={(e) => patch({ text: e.target.value }, "text")}
              />
            )}
            {!["photo", "base"].includes(selected.kind) && mode !== "mask" && (
              <input
                type="color"
                aria-label="레이어 색"
                value={selected.color}
                disabled={locked}
                onChange={(e) => {
                  tint(e.target.value);
                  patch({ color: e.target.value }, "color");
                }}
              />
            )}
            {mode !== "move" ? (
              <label>
                굵기
                <input
                  aria-label="굵기"
                  type="range"
                  min={1}
                  max={25}
                  value={weight}
                  onChange={(e) => resize(+e.target.value)}
                />
                {weight}
              </label>
            ) : (
              index > 0 && (
                <label>
                  크기
                  <input
                    aria-label="레이어 크기"
                    type="range"
                    disabled={locked}
                    min={10}
                    max={300}
                    value={selected.scale}
                    onChange={(e) => patch({ scale: +e.target.value }, "scale")}
                  />
                  {selected.scale}%
                </label>
              )
            )}
            <label>
              불투명도
              <input
                aria-label="불투명도"
                type="range"
                disabled={locked}
                min={0}
                max={100}
                value={selected.alpha}
                onChange={(e) => patch({ alpha: +e.target.value }, "alpha")}
              />
              {selected.alpha}%
            </label>
            {!!selected.mask.length && (
              <button disabled={locked} onClick={() => patch({ mask: [] })}>
                마스크 지우기
              </button>
            )}
          </div>
          <div className="ly-list">
            <div className="ly-heading">
              <strong>레이어 · {stack.length}</strong>
              <button
                aria-label="레이어 위로"
                disabled={
                  !index || selected.locked || index === stack.length - 1
                }
                onClick={() => reorder(1)}
              >
                <ArrowUp />
              </button>
              <button
                aria-label="레이어 아래로"
                disabled={index <= 1 || selected.locked}
                onClick={() => reorder(-1)}
              >
                <ArrowDown />
              </button>
              <button
                aria-label="레이어 삭제"
                disabled={!index || selected.locked}
                onClick={() => {
                  commit(
                    stack.filter((_, i) => i !== index),
                    index - 1,
                  );
                  select("move");
                  warn("");
                }}
              >
                <Trash2 />
              </button>
            </div>
            {stack
              .map((l, i) => {
                const name =
                  l.kind === "text"
                    ? l.text || "빈 텍스트"
                    : l.file?.name || labels[l.kind];
                return (
                  <div key={i} className="ly-row" data-selected={index === i}>
                    <button
                      aria-label={name + (l.visible ? " 숨기기" : " 표시")}
                      onClick={() =>
                        commit(
                          stack.map((v, j) =>
                            j === i ? { ...l, visible: !l.visible } : v,
                          ),
                        )
                      }
                    >
                      {l.visible ? <Eye /> : <EyeOff />}
                    </button>
                    <button
                      className="ly-name"
                      aria-pressed={index === i}
                      onClick={() => {
                        set({ ...state, index: i });
                        select(l.kind === "brush" ? "ink" : "move");
                      }}
                    >
                      <span>{name}</span>
                      <small>
                        {l.mask.length ? "마스크 · " : ""}
                        {l.alpha}%
                      </small>
                    </button>
                    <button
                      aria-label={name + (l.locked ? " 잠금 해제" : " 잠금")}
                      onClick={() =>
                        commit(
                          stack.map((v, j) =>
                            j === i ? { ...l, locked: !l.locked } : v,
                          ),
                        )
                      }
                    >
                      {l.locked ? <Lock /> : <LockOpen />}
                    </button>
                  </div>
                );
              })
              .reverse()}
          </div>
        </div>
      </Properties>
      <div className="mp-tone-row">
        <button onClick={() => finish()}>취소</button>
        <button disabled={!base || loading} onClick={() => finish(stack)}>
          적용
        </button>
      </div>
    </div>
  );
}
