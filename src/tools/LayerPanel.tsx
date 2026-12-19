import { Shelf } from "./Shelf";
import { useCanvasView } from "./useCanvasView";
import {
  layerBounds,
  toLocal,
  linked,
  handles,
  transform,
  fonts,
  type Handle,
} from "./transforms";
import { saveProject } from "./project";
import { Copy, GripVertical, Group, Ungroup, FolderDown } from "lucide-react";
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
import { EditActions, Properties } from "./Workspace";
import { processPhoto, previewAsset } from "./processPhoto";
import {
  layer,
  labels,
  composite,
  pickLayer,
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
type Gesture = {
  handle?: Handle["kind"];
  id: number;
  start: Point;
  initial: Layer;
  target: number;
  path?: Stroke;
};
export function LayerPanel({
  file,
  mark,
  effects,
  width,
  opaque,
  output,
  finish,
}: {
  file: File;
  mark?: Mark;
  effects: Effects;
  width: number;
  opaque: boolean;
  output: { quality: number; format: string; targetKB: number };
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
  const [restoreMask, setRestoreMask] = useState(false);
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
  const [snap, snapTo] = useState(true);
  const [checked, check] = useState<number[]>([]);
  const guide = useRef<(number | null)[]>([null, null]),
    handlesRef = useRef<Handle[]>([]);
  const [drop, setDrop] = useState(-1);
  const linkedLock = stack.some((l) => linked(l, selected) && l.locked);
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
    if (mode === "move")
      for (const i of checked)
        if (i !== index && layers[i]?.visible)
          handles(target, layers[i], assets.current, []);
    handlesRef.current =
      mode === "move" && index > 0 && !locked
        ? handles(target, layers[index], assets.current, guide.current)
        : [];
  }
  const frame = useRef(0);
  function schedule(layers: Layer[]) {
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => render(layers));
  }
  useEffect(() => {
    schedule(stack);
    const observer = new ResizeObserver(() => schedule(stack));
    if (canvas.current) observer.observe(canvas.current);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame.current);
    };
  }, [stack, base, loading, opaque, index, mode, checked]);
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
    check([]);
    set({ stack: next, index: i });
  }
  function step(from: Snapshot[], to: Snapshot[]) {
    const next = from.pop();
    if (!next) return;
    to.push(state);
    check([]);
    set(next);
    select("move");
    last.current.field = "";
  }
  function transformSelection(target: number, l: Layer) {
    const next = transform(
      stack,
      target,
      l,
      base?.width ?? 1,
      base?.height ?? 1,
    );
    if (
      target !== index ||
      !checked.length ||
      stack[target].group ||
      l.scale !== selected.scale ||
      l.angle !== selected.angle
    )
      return next;
    return next.map((v, i) =>
      i !== target &&
      i > 0 &&
      checked.includes(i) &&
      v.visible &&
      !v.locked &&
      !v.group
        ? { ...v, x: v.x + l.x - selected.x, y: v.y + l.y - selected.y }
        : v,
    );
  }
  function replace(l: Layer) {
    if (
      l.angle !== selected.angle ||
      l.scale !== selected.scale ||
      l.x !== selected.x ||
      l.y !== selected.y
    )
      return transformSelection(index, l);
    return stack.map((item, i) => (i === index ? l : item));
  }
  function patch(change: Partial<Layer>, field = "") {
    commit(
      replace({ ...selected, ...change }),
      index,
      field ? index + field : "",
    );
    if (change.x !== undefined || change.y !== undefined) check(checked);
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
    return toLocal(p, selected, base!.width, base!.height);
  }
  const canDraw =
    !locked &&
    !!base &&
    !loading &&
    (index !== 0 || mode === "mask") &&
    !(linkedLock && mode === "move");
  function moveRow(from: number, to: number) {
    if (!from || !to || from === to || stack[from].locked) return;
    const next = stack.slice();
    next.splice(to, 0, ...next.splice(from, 1));
    commit(next, to);
    select("move");
  }
  function rowAt(x: number, y: number) {
    return Number(
      document.elementFromPoint(x, y)?.closest<HTMLElement>(".ly-row")?.dataset
        .index ?? -1,
    );
  }
  function group() {
    const members = [...new Set([index, ...checked])].filter((i) => i > 0);
    const id = selected.group
      ? undefined
      : Math.max(0, ...stack.map((l) => l.group ?? 0)) + 1;
    commit(
      stack.map((l, i) =>
        (selected.group ? linked(l, selected) : members.includes(i))
          ? { ...l, group: id }
          : l,
      ),
    );
    select("move");
  }
  const touchSelection = useRef(0);
  const viewport = useCanvasView(() => {
    if (mode === "move") set({ stack, index: touchSelection.current });

    drag.current = undefined;
    guide.current = [null, null];
    schedule(stack);
  });
  const textBox = useRef<HTMLTextAreaElement>(null);
  function start(e: PointerEvent<HTMLCanvasElement>) {
    if (viewport.down(e)) return;
    if (e.pointerType === "touch") touchSelection.current = index;
    if (
      !base ||
      loading ||
      drag.current ||
      e.button !== 0 ||
      (!canDraw && mode !== "move")
    )
      return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const p = pos(e);
    const rect = e.currentTarget.getBoundingClientRect();
    const hit =
      canDraw && mode === "move"
        ? handlesRef.current.find(
            (h) =>
              Math.hypot((p.x - h.x) * rect.width, (p.y - h.y) * rect.height) <
              (e.pointerType === "touch" ? 15 : 10),
          )
        : undefined;
    const target =
      mode === "move" && !hit
        ? pickLayer(
            e.currentTarget,
            stack,
            assets.current,
            p,
            e.pointerType === "touch",
            e.altKey ? index : 0,
          )
        : index;
    if (
      mode === "move" &&
      e.shiftKey &&
      index &&
      target &&
      target !== index &&
      !selected.group &&
      !stack[target].group &&
      !locked
    ) {
      check(
        checked.includes(target)
          ? checked.filter((i) => i !== target)
          : [...checked, target],
      );
      return;
    }
    if (target !== index) {
      set({ stack, index: target });
      check(
        checked.includes(target) && index > 0
          ? [...checked.filter((i) => i !== target), index]
          : [],
      );
      last.current.field = "";
    }
    if (
      mode === "move" &&
      (!target || stack.some((l) => l.locked && linked(l, stack[target])))
    )
      return;
    drag.current = {
      target,
      handle: hit?.kind,
      id: e.pointerId,
      start: p,
      initial: stack[target],
      path:
        mode === "move"
          ? undefined
          : {
              restore: mode === "mask" && restoreMask,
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
    if (!g.path && Math.hypot(p.x - g.start.x, p.y - g.start.y) < 0.002) {
      if (done) {
        guide.current = [null, null];
        drag.current = undefined;
      }
      schedule(stack);
      return;
    }
    let l = g.initial;
    if (g.path) {
      const samples = e.nativeEvent.getCoalescedEvents?.() ?? [];
      const rect = e.currentTarget.getBoundingClientRect();
      for (const pt of [...samples, e.nativeEvent]) {
        const next = local({
          x: (pt.clientX - rect.left) / rect.width,
          y: (pt.clientY - rect.top) / rect.height,
        });
        const last = g.path.points.at(-1);
        if (last?.x !== next.x || last.y !== next.y) g.path.points.push(next);
      }
      const key = mode === "mask" ? "mask" : "lines";
      l = { ...l, [key]: [...l[key], g.path] };
    } else if (g.handle) {
      const rect = e.currentTarget.getBoundingClientRect();
      const relative = (pt: Point) => [
        (pt.x - 0.5 - l.x) * rect.width,
        (pt.y - 0.5 - l.y) * rect.height,
      ];
      const [x, y] = relative(p),
        [u, v] = relative(g.start);
      if (g.handle === "stretchX" || g.handle === "stretchY") {
        const a = ((l.angle ?? 0) * Math.PI) / 180;
        const axis = (x: number, y: number) =>
          g.handle === "stretchX"
            ? x * Math.cos(a) + y * Math.sin(a)
            : y * Math.cos(a) - x * Math.sin(a);
        l = {
          ...l,
          [g.handle]: Math.max(
            10,
            Math.min(
              300,
              Math.round(
                ((l[g.handle] ?? 100) * Math.abs(axis(x, y))) /
                  Math.max(1, Math.abs(axis(u, v))),
              ),
            ),
          ),
        };
      } else if (g.handle === "rotate") {
        let angle =
          (((l.angle ?? 0) +
            Math.round(
              ((Math.atan2(y, x) - Math.atan2(v, u)) * 180) / Math.PI,
            ) +
            540) %
            360) -
          180;
        if (e.shiftKey) angle = Math.round(angle / 15) * 15;
        else if (snap && !e.altKey && Math.abs(angle - Math.round(angle / 45) * 45) < 4)
          angle = Math.round(angle / 45) * 45;
        l = { ...l, angle };
      } else
        l = {
          ...l,
          scale: Math.max(
            10,
            Math.min(
              300,
              Math.round(
                (l.scale * Math.hypot(x, y)) / Math.max(1, Math.hypot(u, v)),
              ),
            ),
          ),
        };
    } else {
      const rect = e.currentTarget.getBoundingClientRect();
      const align = (n: number, px: number, j: number) => {
        const anchors = (layer: Layer) => {
          if (layer.kind === "brush") return [0];
          const canvas = e.currentTarget;
          const ctx = canvas.getContext("2d")!;
          ctx.save();
          const bounds = layerBounds(
            ctx,
            canvas.width,
            canvas.height,
            layer,
            assets.current,
          );
          ctx.restore();
          if (!bounds) return [0];
          const a = ((layer.angle ?? 0) * Math.PI) / 180;
          const w = (bounds.bw * rect.width) / canvas.width / 2,
            h = (bounds.bh * rect.height) / canvas.height / 2;
          const x = w * Math.abs(j ? Math.sin(a) : Math.cos(a)),
            y = h * Math.abs(j ? Math.cos(a) : Math.sin(a));
          const d =
            ((layer.kind === "ellipse" ? Math.hypot(x, y) : x + y) *
              layer.scale) /
            100 /
            px;
          return [0, -d, d];
        };
        const candidates = [
          0,
          -0.5,
          0.5,
          ...stack.flatMap((v, i) =>
            !i ||
            !v.visible ||
            i === g.target ||
            linked(v, g.initial) ||
            checked.includes(i) ||
            v.kind === "brush"
              ? []
              : anchors(v).map((d) => (j ? v.y : v.x) + d),
          ),
        ];
        let best = 7,
          pos = n;
        guide.current[j] = null;
        if (snap && !e.altKey)
          for (const offset of anchors(g.initial))
            for (const dest of candidates) {
              const delta = Math.abs(n + offset - dest) * px;
              if (delta < best && Math.abs(dest - offset) <= 0.5) {
                best = delta;
                pos = dest - offset;
                guide.current[j] = dest;
              }
            }
        return Math.max(-0.5, Math.min(0.5, pos));
      };
      const dx = p.x - g.start.x, dy = p.y - g.start.y;
      const vertical = Math.abs(dy * rect.height) > Math.abs(dx * rect.width);
      guide.current = [null, null];
      l = {
        ...l,
        x: e.shiftKey && vertical ? l.x : align(l.x + dx, rect.width, 0),
        y: e.shiftKey && !vertical ? l.y : align(l.y + dy, rect.height, 1),
      };
    }
    const next = g.path ? replace(l) : transformSelection(g.target, l);
    if (done) {
      guide.current = [null, null];
      drag.current = undefined;
      commit(next, g.target);
      if (g.target === index && !g.handle && !g.path) check(checked);
    } else schedule(next);
  }
  const project = {
    file,
    mark: { ...mark, layers: stack },
    effects,
    width,
    ...output,
  };
  const save = useRef<HTMLButtonElement>(null),
    copy = useRef<HTMLButtonElement>(null),
    remove = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (e.key === "Escape" && drag.current) {
        e.preventDefault();
        const id = drag.current.id;
        drag.current = undefined;
        guide.current = [null, null];
        if (canvas.current?.hasPointerCapture(id)) canvas.current.releasePointerCapture(id);
        schedule(stack);
        return;
      }
      if (
        e.defaultPrevented ||
        e.altKey ||
        drag.current ||
        document.querySelector(".ly-shelf[open]") ||
        e.target instanceof HTMLSelectElement ||
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.isComposing
      )
        return;
      const shortcut = e.ctrlKey || e.metaKey;
      if (shortcut && (e.code === "KeyS" || e.code === "KeyD")) {
        e.preventDefault();
        if (!e.repeat) (e.code === "KeyS" ? save : copy).current?.click();
        return;
      }
      if (!shortcut) {
        if (e.key === "Delete") {
          e.preventDefault();
          if (!e.repeat) remove.current?.click();
        }
        if (e.code === "Digit0") viewport.reset();
        if (e.code === "KeyF" && !e.repeat) {
          e.preventDefault();
          const screen = canvas.current?.closest("dialog");
          if (screen) screen.close();
          else
            canvas.current
              ?.closest(".mp-preview")
              ?.querySelector<HTMLButtonElement>(".mp-bar button")
              ?.click();
        }
        if (
          index &&
          !locked &&
          !linkedLock &&
          base &&
          ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.key)
        ) {
          e.preventDefault();
          const step = e.shiftKey ? 10 : 1;
          const shift = (n: number, delta: number) =>
            Math.max(-0.5, Math.min(0.5, n + delta * step));
          patch(
            {
              x: shift(
                selected.x,
                (Number(e.key === "ArrowRight") -
                  Number(e.key === "ArrowLeft")) /
                  base.width,
              ),
              y: shift(
                selected.y,
                (Number(e.key === "ArrowDown") - Number(e.key === "ArrowUp")) /
                  base.height,
              ),
            },
            "nudge",
          );
        }
      }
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
            touchAction: "none",
            transform: viewport.transform,
            cursor:
              mode === "move" && stack.length > 1
                ? "pointer"
                : !canDraw
                  ? "default"
                  : mode === "move"
                    ? "move"
                    : "crosshair",
          }}
          onDoubleClick={() => {
            if (mode === "move" && selected.kind === "text" && !locked) {
              textBox.current?.focus();
              textBox.current?.select();
            }
          }}
          onPointerDown={start}
          onPointerMove={(e) => {
            if (!viewport.move(e)) move(e);
          }}
          onPointerUp={(e) => {
            viewport.end(e);
            move(e, true);
          }}
          onPointerCancel={viewport.end}
          onLostPointerCapture={(e) => {
            viewport.end(e);
            if (drag.current?.id === e.pointerId) {
              guide.current = [null, null];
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
          aria-pressed={mode === "mask" && !restoreMask}
          onClick={() => {select("mask");setRestoreMask(false)}}
        >
          <Eraser />
          마스크
        </button>
        {mode === "mask" && (
          <button disabled={locked} aria-pressed={restoreMask}
            onClick={() => setRestoreMask(!restoreMask)}>부분 복원</button>
        )}
        {viewport.percent !== 100 && (
          <button aria-label="화면 배율 초기화" onClick={viewport.reset}>
            {viewport.percent}%
          </button>
        )}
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
            ? restoreMask ? "브러시로 문질러 숨긴 부분을 복원하세요." : "문지른 부분을 숨겨요. 투명하게 저장하려면 PNG를 선택하세요."
            : mode === "ink"
              ? "사진 위에 손가락이나 마우스로 그리세요."
              : index
                ? linkedLock
                  ? "묶은 레이어의 잠금을 먼저 풀어 주세요."
                  : "대상을 끌어 옮기고 모서리로 크기, 주황색 손잡이로 각도를 조절하세요."
                : "사진 위 대상을 눌러 선택하세요. 글자는 두 번 눌러 수정해요."}
      </small>
      <Properties>
        <div className="ly ly-inspector">
          <div className="ly-properties">
            {index > 0 && (
              <label>
                혼합
                <select
                  aria-label="혼합"
                  disabled={locked}
                  value={selected.blend ?? "source-over"}
                  onChange={(e) =>
                    patch({ blend: e.target.value as Layer["blend"] })
                  }
                >
                  {Object.entries({
                    "source-over": "표준",
                    multiply: "곱하기",
                    screen: "스크린",
                    overlay: "오버레이",
                    darken: "어둡게",
                    lighten: "밝게",
                  }).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {selected.kind === "text" && (
              <>
                <textarea
                  ref={textBox}
                  rows={2}
                  aria-label="텍스트 내용"
                  value={selected.text}
                  maxLength={120}
                  disabled={locked}
                  onChange={(e) => patch({ text: e.target.value }, "text")}
                />
                <div className="ly-type">
                  <select
                    aria-label="글꼴"
                    value={selected.font ?? "sans-serif"}
                    disabled={locked}
                    onChange={(e) =>
                      patch({ font: e.target.value as Layer["font"] })
                    }
                  >
                    {fonts.map((f, i) => (
                      <option key={f} value={f}>
                        {["고딕", "명조", "고정폭"][i]}
                      </option>
                    ))}
                  </select>
                  <select
                    aria-label="텍스트 정렬"
                    value={selected.align ?? "center"}
                    disabled={locked}
                    onChange={(e) =>
                      patch({ align: e.target.value as Layer["align"] })
                    }
                  >
                    <option value="left">왼쪽</option>
                    <option value="center">가운데</option>
                    <option value="right">오른쪽</option>
                  </select>
                  {(["bold", "outline", "shadow"] as const).map((k, i) => {
                    const active = selected[k] ?? k === "bold";
                    return (
                      <button
                        key={k}
                        disabled={locked}
                        aria-pressed={active}
                        onClick={() => patch({ [k]: !active })}
                      >
                        {["굵게", "외곽선", "그림자"][i]}
                      </button>
                    );
                  })}
                </div>
              </>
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
                    disabled={locked || linkedLock}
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
            {index > 0 && mode === "move" && (
              <>
                {selected.kind !== "brush" && (
                  <details className="shape-edit">
                    <summary>
                      자유 변형
                      {["rect", "ellipse"].includes(selected.kind)
                        ? " · 도형 스타일"
                        : ""}
                    </summary>
                    {(["stretchX", "stretchY"] as const).map((k) => (
                      <label key={k}>
                        {k === "stretchX" ? "너비" : "높이"}
                        <input
                          aria-label={
                            k === "stretchX" ? "레이어 너비" : "레이어 높이"
                          }
                          disabled={locked || linkedLock}
                          type="range"
                          min="10"
                          max="300"
                          value={selected[k] ?? 100}
                          onChange={(e) => patch({ [k]: +e.target.value }, k)}
                        />
                        {selected[k] ?? 100}%
                      </label>
                    ))}
                    {["rect", "ellipse"].includes(selected.kind) && (
                      <>
                        {selected.kind === "rect" && (
                          <label>
                            모서리
                            <input
                              type="range"
                              disabled={locked}
                              value={selected.rounding ?? 0}
                              onChange={(e) =>
                                patch({ rounding: +e.target.value }, "rounding")
                              }
                            />
                          </label>
                        )}
                        <label>
                          선 두께
                          <input
                            type="range"
                            min="0"
                            max="20"
                            disabled={locked}
                            value={selected.border ?? 0}
                            onChange={(e) =>
                              patch({ border: +e.target.value }, "border")
                            }
                          />
                        </label>
                        <label>
                          선 색
                          <input
                            type="color"
                            disabled={locked}
                            value={selected.borderColor ?? "#183848"}
                            onChange={(e) =>
                              patch(
                                { borderColor: e.target.value },
                                "borderColor",
                              )
                            }
                          />
                        </label>
                        <label>
                          <input
                            type="checkbox"
                            disabled={locked}
                            checked={!!selected.hollow}
                            onChange={(e) =>
                              patch({ hollow: e.target.checked })
                            }
                          />
                          채우기 없음
                        </label>
                      </>
                    )}
                    <button
                      disabled={locked || linkedLock}
                      onClick={() => patch({ stretchX: 100, stretchY: 100 })}
                    >
                      비율 복원
                    </button>
                  </details>
                )}
                <label>
                  회전
                  <input
                    type="range"
                    aria-label="레이어 회전"
                    min="-180"
                    max="180"
                    value={Math.round(selected.angle ?? 0)}
                    disabled={locked || linkedLock}
                    onChange={(e) => patch({ angle: +e.target.value }, "angle")}
                  />
                  {Math.round(selected.angle ?? 0)}°
                </label>
                <button aria-pressed={snap} onClick={() => snapTo(!snap)}>
                  자동 맞춤 {snap ? "켬" : "끔"}
                </button>
              </>
            )}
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
                ref={copy}
                aria-label="레이어 복제"
                title="복제"
                disabled={full || !index || selected.locked}
                onClick={() => {
                  const next = stack.slice();
                  next.splice(index + 1, 0, {
                    ...selected,
                    group: undefined,
                    x: selected.x + 0.035,
                    y: selected.y + 0.035,
                  });
                  commit(next, index + 1);
                  select("move");
                }}
              >
                <Copy />
              </button>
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
                ref={remove}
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
            {stack.length > 2 && (
              <div className="ly-group">
                <small>
                  {selected.group
                    ? "그룹 " + selected.group + " · 함께 이동·회전"
                    : "Shift+클릭 또는 체크로 함께 이동"}
                </small>
                <button
                  disabled={
                    !index ||
                    selected.locked ||
                    (!selected.group && !checked.some((i) => i !== index))
                  }
                  onClick={group}
                >
                  {selected.group ? (
                    <>
                      <Ungroup />
                      풀기
                    </>
                  ) : (
                    <>
                      <Group />
                      묶기
                    </>
                  )}
                </button>
              </div>
            )}
            {stack
              .map((l, i) => {
                const name =
                  l.kind === "text"
                    ? l.text || "빈 텍스트"
                    : l.file?.name || labels[l.kind];
                return (
                  <div
                    key={i}
                    className="ly-row"
                    data-index={i}
                    data-drop={drop === i}
                    data-selected={index === i}
                    data-linked={linked(selected, l)}
                  >
                    {i > 0 && (
                      <>
                        <button
                          aria-label={name + " 순서 끌기"}
                          className="ly-grab"
                          disabled={l.locked}
                          onPointerDown={(e) =>
                            e.currentTarget.setPointerCapture(e.pointerId)
                          }
                          onPointerMove={(e) => {
                            if (e.currentTarget.hasPointerCapture(e.pointerId))
                              setDrop(rowAt(e.clientX, e.clientY));
                          }}
                          onPointerUp={(e) => {
                            const target = rowAt(e.clientX, e.clientY);
                            if (target > 0 && i !== target) moveRow(i, target);
                            setDrop(-1);
                          }}
                          onPointerCancel={() => setDrop(-1)}
                        >
                          <GripVertical />
                        </button>
                        {stack.length > 2 && (
                          <input
                            type="checkbox"
                            aria-label={name + " 그룹 선택"}
                            disabled={
                              !!l.group ||
                              l.locked ||
                              !l.visible ||
                              !!selected.group
                            }
                            checked={
                              checked.includes(i) ||
                              linked(l, selected) ||
                              (index === i && checked.length > 0)
                            }
                            onChange={(e) => {
                              if (!e.target.checked && i === index) {
                                check([]);
                                return;
                              }
                              check(
                                e.target.checked
                                  ? [...checked, i]
                                  : checked.filter((n) => n !== i),
                              );
                              if (e.target.checked && !index) {
                                set({ ...state, index: i });
                                select("move");
                              }
                            }}
                          />
                        )}
                      </>
                    )}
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
      <div className="ly-access">
        <Shelf project={project} />
        <details>
          <summary>조작법 · 단축키</summary>
          <p>
            두 손가락을 벌려 최대 5배까지 확대하고, 함께 움직여 화면을 옮겨요.
            배율을 누르면 원래 크기로 돌아가요.
          </p>
          <p>
            Ctrl 또는 ⌘와 함께 S 파일 저장 · D 복제 · Z 실행 취소 · Shift+Z 다시
            실행
          </p>
          <p>
            Alt+클릭으로 아래 레이어 선택 · Shift+드래그로 가로·세로 이동 또는 15° 회전 · Alt로 맞춤 해제 · Esc로 드래그 취소 · 방향키 이동 · Shift로 10배 이동 · Delete 삭제 · F 전체 화면 · 0 배율
            초기화
          </p>
        </details>
      </div>
      <small className="ly-warning">
        .mino에는 원본과 가린 부분도 들어가요. 공유할 때는 적용 후 이미지로
        저장하세요.
      </small>
      <EditActions>
        <div className="mp-tone-row">
          <button onClick={() => finish()}>취소</button>
          <button
            ref={save}
            title="파일로 내려받아 다른 기기에서도 열 수 있어요"
            disabled={!base || loading}
            onClick={() => {
              try {
                saveProject(project);
                warn("");
              } catch {
                warn(
                  "프로젝트를 저장하지 못했어요. 크기와 편집 내용을 확인하세요.",
                );
              }
            }}
          >
            <FolderDown /> .mino 파일로 저장
          </button>
          <button disabled={!base || loading} onClick={() => finish(stack)}>
            적용
          </button>
        </div>
      </EditActions>
    </div>
  );
}
