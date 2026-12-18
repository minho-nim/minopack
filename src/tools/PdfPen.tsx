import { useState, useLayoutEffect, useEffect, useRef } from "react";
import type { PDFDocumentProxy } from "pdfjs-dist";
import { orient, paintNotes, type Note } from "./pdfInk";
import { appendSamples, point } from "./ink";
import { PenLine, Highlighter, Type, StickyNote } from "lucide-react";
// A signature stays in memory only for the lifetime of this file.
type Signature = { name: string; lines: Note[] };
const signatures = new WeakMap<File, Signature[]>();
export function inheritSignatures(file: File, next: File) {
  const bank = signatures.get(file);
  if (bank) signatures.set(next, bank);
}
function transformNotes(items: Note[], scale: number, dx = 0, dy = 0) {
  let left = 1,
    right = 0,
    top = 1,
    bottom = 0;
  for (const n of items)
    for (const p of n.points) {
      left = Math.min(left, p.x);
      right = Math.max(right, p.x);
      top = Math.min(top, p.y);
      bottom = Math.max(bottom, p.y);
    }
  const x = (left + right) / 2,
    y = (top + bottom) / 2;
  const k = Math.min(scale, 1 / (right - left), 1 / (bottom - top));
  const clamp = (v: number, r: number) => Math.min(1 - r, Math.max(r, v));
  const cx = clamp(x + dx, ((right - left) * k) / 2),
    cy = clamp(y + dy, ((bottom - top) * k) / 2);
  return items.map((n) => ({
    ...n,
    width: Math.min(0.18, Math.max(0.0005, n.width * k)),
    points: n.points.map((p) => ({
      x: cx + (p.x - x) * k,
      y: cy + (p.y - y) * k,
    })),
  }));
}
const modes = [
  ["서명", PenLine],
  ["형광펜", Highlighter],
  ["텍스트", Type],
  ["메모", StickyNote],
] as const;
const defaults = {
  서명: { size: 4, color: "#183d66" },
  형광펜: { size: 32, color: "#ffd000" },
  텍스트: { size: 30, color: "#112d48" },
  메모: { size: 28, color: "#263143" },
};
export function PdfPen({
  file,
  doc,
  index,
  angle,
  notes,
  update,
}: {
  file: File;
  doc: PDFDocumentProxy;
  index: number;
  angle: number;
  notes: Note[];
  update: (v: Note[]) => void;
}) {
  const [kind, choose] = useState<Note["kind"]>("서명");
  const [styles, style] = useState(defaults);
  const [text, edit] = useState("");
  const [pan, toggle] = useState(false);
  const [zoom, scale] = useState(1);
  const [page, show] = useState<{
    canvas: HTMLCanvasElement;
    rotation: number;
  }>();
  const [error, fail] = useState(false);
  const panStart = useRef<{ x: number; y: number } | null>(null);
  const sheet = useRef<HTMLCanvasElement>(null),
    overlay = useRef<HTMLCanvasElement>(null);
  const draft = useRef<HTMLCanvasElement>(null);
  const drag = useRef<{ id: number; line: Note } | null>(null);
  const [direct, selectDirect] = useState(false);
  const [placing, place] = useState(false);
  const [chosen, pick] = useState(-1);
  useEffect(() => {
    pick(-1);
  }, [file, index]);
  const [bank, setBank] = useState(() => signatures.get(file) ?? []);
  const [slot, setSlot] = useState(0);
  useEffect(() => {
    setBank(signatures.get(file) ?? []);
    setSlot(0);
    place(false);
  }, [file]);
  const saved = bank[slot]?.lines;
  function saveBank(items: Signature[], index = 0) {
    signatures.set(file, items);
    setBank(items);
    setSlot(index);
    place(false);
  }
  const moving = useRef<{
    id: number;
    x: number;
    y: number;
    items: Note[];
    active: number;
  } | null>(null);
  const selected = notes[chosen];
  const rotation = page?.rotation ?? 0;

  function indexes(active: number) {
    const group = notes[active]?.stamp;
    return notes.flatMap((n, i) =>
      i === active || (group && group === n.stamp) ? [i] : [],
    );
  }
  const members = indexes(chosen);
  function hit(c: HTMLCanvasElement, p: { x: number; y: number }) {
    const tmp = document.createElement("canvas");
    tmp.width = 480;
    tmp.height = Math.round((480 * c.height) / c.width);
    const ctx = tmp.getContext("2d", { willReadFrequently: true })!;
    const r = Math.ceil((8 * tmp.width) / c.getBoundingClientRect().width);
    for (let i = notes.length - 1; i >= 0; i--) {
      paintNotes(tmp, [notes[i]], rotation);
      const data = ctx.getImageData(
        p.x * tmp.width - r,
        p.y * tmp.height - r,
        2 * r + 1,
        2 * r + 1,
      ).data;
      for (let j = 3; j < data.length; j += 4) if (data[j] > 10) return i;
    }
    return -1;
  }
  function changeSelection(scale: number, dx = 0, dy = 0, active = chosen) {
    const members = indexes(active);
    const result = transformNotes(
      members.map((i) => orient(notes[i], rotation)),
      scale,
      dx,
      dy,
    );
    const next = notes.slice();
    members.forEach((i, j) => (next[i] = result[j]));
    return next;
  }
  const { color, size } = styles[kind];
  const typing = kind === "텍스트" || kind === "메모";
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    let active = true,
      cancel = () => {};
    show(undefined);
    fail(false);
    doc
      .getPage(index + 1)
      .then(async (p) => {
        if (!active) return;
        const rotation = (p.rotate + angle) % 360;
        const view = p.getViewport({ scale: 1, rotation });
        const viewport = p.getViewport({
          scale: 1600 / Math.max(view.width, view.height),
          rotation,
        });
        const canvas = document.createElement("canvas");
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        const task = p.render({ canvas, viewport });
        cancel = () => task.cancel();
        await task.promise;
        if (active) show({ canvas, rotation });
      })
      .catch(() => {
        if (active) fail(true);
      });
    return () => {
      active = false;
      cancel();
      drag.current = null;
      moving.current = null;
    };
  }, [doc, index, angle]);
  useEffect(() => {
    if (sheet.current && page)
      sheet.current.getContext("2d")!.drawImage(page.canvas, 0, 0);
  }, [page]);
  function clearDraft() {
    const c = draft.current;
    if (c) c.getContext("2d")!.clearRect(0, 0, c.width, c.height);
  }
  useLayoutEffect(() => {
    clearDraft();
    if (overlay.current && page)
      paintNotes(overlay.current, notes, page.rotation);
  }, [page, notes]);
  return (
    <div className="pdf-pen">
      <div className="fine-tools">
        {modes.map(([name, Icon]) => (
          <button
            key={name}
            aria-pressed={
              !placing && !direct && !selected && !pan && name === kind
            }
            onClick={() => {
              toggle(false);
              pick(-1);
              choose(name);
              selectDirect(false);
              place(false);
            }}
          >
            <Icon size={16} />
            {name}
          </button>
        ))}
      </div>
      <div className="fine-tools">
        <button
          disabled={!notes.length && !direct}
          aria-pressed={direct}
          onClick={() => {
            toggle(false);
            selectDirect(!direct);
            place(false);
            pick(-1);
          }}
        >
          직접 선택
        </button>
        <select
          disabled={!notes.length}
          aria-label="필기 선택"
          value={selected ? chosen : -1}
          onChange={(e) => {
            selectDirect(false);
            place(false);
            pick(+e.target.value);
            toggle(false);
          }}
        >
          <option value={-1}>새 필기</option>
          {notes.map((n, i) => (
            <option key={i} value={i}>
              {i + 1}. {n.kind} {n.text.slice(0, 10)}
            </option>
          ))}
        </select>
        {selected && (
          <>
            {(selected.kind === "텍스트" || selected.kind === "메모") && (
              <input
                aria-label="선택한 필기 내용"
                maxLength={120}
                value={selected.text}
                onChange={(e) =>
                  update(
                    notes.map((a, i) =>
                      i === chosen ? { ...a, text: e.target.value } : a,
                    ),
                  )
                }
              />
            )}
            <input
              type="color"
              aria-label="선택한 필기 색상"
              value={selected.color}
              onChange={(e) =>
                update(
                  notes.map((a, i) =>
                    members.includes(i) ? { ...a, color: e.target.value } : a,
                  ),
                )
              }
            />
            <button
              aria-label="필기 축소"
              onClick={() => update(changeSelection(1 / 1.15))}
            >
              −
            </button>
            <button
              aria-label="필기 확대"
              onClick={() => update(changeSelection(1.15))}
            >
              ＋
            </button>
            <button
              onClick={() => {
                update(notes.filter((_, i) => !members.includes(i)));
                pick(-1);
              }}
            >
              선택 삭제
            </button>
          </>
        )}
      </div>
      {placing ? (
        <small>서명을 넣을 위치를 누르세요.</small>
      ) : direct ? (
        <small>필기를 누른 채 끌어 위치를 바꾸세요.</small>
      ) : (
        selected && (
          <small>페이지 위를 드래그하면 선택한 필기가 이동해요.</small>
        )
      )}
      {!placing && !direct && !selected && typing && (
        <input
          ref={input}
          aria-label="넣을 내용"
          maxLength={100}
          placeholder="내용을 입력하고 페이지를 누르세요"
          value={text}
          onChange={(e) => edit(e.target.value)}
        />
      )}
      <div className="fine-tools">
        {!selected && (
          <>
            <input
              type="color"
              aria-label="필기 색"
              value={color}
              onChange={(e) =>
                style({ ...styles, [kind]: { size, color: e.target.value } })
              }
            />
            <label>
              {typing ? "글자 크기" : "굵기"}
              <input
                type="range"
                aria-label="필기 크기"
                min={typing ? 12 : 1}
                max={typing ? 75 : 60}
                value={size}
                onChange={(e) =>
                  style({ ...styles, [kind]: { color, size: +e.target.value } })
                }
              />
            </label>
          </>
        )}
        <button aria-pressed={pan} onClick={() => toggle(!pan)}>
          화면 이동
        </button>
        <select
          aria-label="필기 배율"
          value={zoom}
          onChange={(e) => scale(+e.target.value)}
        >
          {[1, 1.5, 2, 3].map((v) => (
            <option key={v} value={v}>
              {100 * v}%
            </option>
          ))}
        </select>
      </div>
      {error ? (
        <p role="alert">이 쪽을 표시할 수 없어요.</p>
      ) : !page ? (
        <p>불러오는 중…</p>
      ) : (
        <div className="fine-scroll">
          <div
            className="pen-paper"
            style={{
              width: zoom * 100 + "%",
              maxWidth: `calc(${52 * zoom}dvh * ${page.canvas.width / page.canvas.height})`,
            }}
          >
            <canvas
              ref={sheet}
              style={{ cursor: pan ? "grab" : undefined }}
              onPointerDown={(e) => {
                if (!pan || e.pointerType === "touch" || e.button !== 0) return;
                const box = e.currentTarget.closest(".fine-scroll")!;
                panStart.current = {
                  x: e.clientX + box.scrollLeft,
                  y: e.clientY + box.scrollTop,
                };
                e.currentTarget.setPointerCapture(e.pointerId);
              }}
              onPointerMove={(e) => {
                const start = panStart.current;
                if (start && e.currentTarget.hasPointerCapture(e.pointerId))
                  e.currentTarget
                    .closest(".fine-scroll")!
                    .scrollTo(start.x - e.clientX, start.y - e.clientY);
              }}
              onLostPointerCapture={() => {
                panStart.current = null;
              }}
              width={page.canvas.width}
              height={page.canvas.height}
            />
            <canvas
              ref={overlay}
              width={page.canvas.width}
              height={page.canvas.height}
              aria-label="PDF 필기"
              onContextMenu={(e) => e.preventDefault()}
              style={{ pointerEvents: pan ? "none" : "auto" }}
              onPointerDown={(e) => {
                if (e.button !== 0 || drag.current || moving.current) return;
                if (placing && saved) {
                  const p = point(e),
                    stamp = crypto.randomUUID();
                  const group = saved.map((n) => ({
                    ...orient(n, rotation),
                    stamp,
                  }));
                  let l = 1,
                    r = 0,
                    t = 1,
                    b = 0;
                  for (const n of group)
                    for (const v of n.points) {
                      l = Math.min(l, v.x);
                      r = Math.max(r, v.x);
                      t = Math.min(t, v.y);
                      b = Math.max(b, v.y);
                    }
                  update([
                    ...notes,
                    ...transformNotes(
                      group,
                      1,
                      p.x - (l + r) / 2,
                      p.y - (t + b) / 2,
                    ),
                  ]);
                  pick(notes.length);
                  place(false);
                  return;
                }
                if (direct || selected) {
                  const active = direct
                    ? hit(e.currentTarget, point(e))
                    : chosen;
                  pick(active);
                  if (active < 0) return;
                  e.currentTarget.setPointerCapture(e.pointerId);
                  moving.current = {
                    id: e.pointerId,
                    ...point(e),
                    items: notes,
                    active,
                  };
                  return;
                }
                if (typing && !text.trim()) {
                  input.current?.focus();
                  return;
                }
                e.currentTarget.setPointerCapture(e.pointerId);
                const line = {
                  kind,
                  color,
                  width: size / 1000,
                  angle: page.rotation,
                  text: typing ? text.trim() : "",
                  points: [point(e)],
                };
                drag.current = { id: e.pointerId, line };
                paintNotes(draft.current!, [line], page.rotation);
              }}
              onPointerMove={(e) => {
                if (moving.current?.id === e.pointerId) {
                  const p = point(e),
                    m = moving.current;
                  m.items = changeSelection(1, p.x - m.x, p.y - m.y, m.active);
                  paintNotes(e.currentTarget, m.items, rotation);
                  return;
                }
                const g = drag.current;
                if (!g || g.id !== e.pointerId) return;
                if (typing) g.line.points = [point(e)];
                else appendSamples(g.line, e);
                paintNotes(draft.current!, [g.line], page.rotation);
              }}
              onPointerUp={(e) => {
                if (moving.current?.id === e.pointerId) {
                  update(moving.current.items);
                  moving.current = null;
                  return;
                }
                const g = drag.current;
                if (!g || g.id !== e.pointerId) return;
                drag.current = null;
                if (!typing) appendSamples(g.line, e);
                update([...notes, g.line]);
              }}
              onLostPointerCapture={(e) => {
                if (moving.current?.id === e.pointerId) {
                  moving.current = null;
                  paintNotes(e.currentTarget, notes, rotation);
                }
                if (drag.current?.id === e.pointerId) {
                  drag.current = null;
                  clearDraft();
                }
              }}
            />
            <div
              aria-hidden="true"
              style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
            >
              <canvas
                ref={draft}
                width={page.canvas.width}
                height={page.canvas.height}
              />
            </div>
          </div>
        </div>
      )}
      <div className="fine-tools">
        {notes.some((n) => n.kind === "서명") && (
          <button
            onClick={() => {
              const items = notes.filter(
                (n, i) =>
                  n.kind === "서명" &&
                  (selected?.kind !== "서명" || members.includes(i)),
              );
              let id = 1;
              while (bank.some((s) => s.name === "서명 " + id)) id++;
              saveBank(
                [...bank, { name: "서명 " + id, lines: items }],
                bank.length,
              );
            }}
          >
            {selected?.kind === "서명" ? "선택 서명 보관" : "이 쪽 서명 보관"}
          </button>
        )}
        {saved && (
          <>
            <select
              aria-label="보관한 서명"
              value={slot}
              onChange={(e) => {
                place(false);
                setSlot(+e.target.value);
              }}
            >
              {bank.map((s, i) => (
                <option key={i} value={i}>
                  {s.name || "서명 " + (i + 1)}
                </option>
              ))}
            </select>
            <input
              aria-label="서명 이름"
              maxLength={24}
              value={bank[slot].name}
              onChange={(e) =>
                saveBank(
                  bank.map((s, i) =>
                    i === slot ? { ...s, name: e.target.value } : s,
                  ),
                  slot,
                )
              }
            />
            <button
              disabled={!page}
              onClick={() => {
                selectDirect(false);
                place(false);
                const stamp = crypto.randomUUID();
                update([
                  ...notes,
                  ...saved.map((n) => ({ ...orient(n, rotation), stamp })),
                ]);
                pick(notes.length);
                toggle(false);
              }}
            >
              서명 붙여넣기
            </button>
            <button
              aria-pressed={placing}
              onClick={() => {
                place(!placing);
                selectDirect(false);
                pick(-1);
                toggle(false);
              }}
            >
              위치 지정
            </button>
            <button
              onClick={() => {
                place(false);
                saveBank(bank.filter((_, i) => i !== slot));
              }}
            >
              보관 해제
            </button>
          </>
        )}
      </div>
      {saved && <small>이 파일에서만 서명을 다시 쓸 수 있어요.</small>}
      <div className="fine-tools">
        <button
          disabled={!notes.length}
          onClick={() => update(notes.slice(0, -1))}
        >
          마지막 필기 삭제
        </button>
        <button
          disabled={!notes.length}
          onClick={() => {
            pick(-1);
            update([]);
          }}
        >
          이 쪽 필기 지우기
        </button>
      </div>
      <small>
        종이에 마우스나 손가락, 펜으로 직접 쓰세요. 손으로 쓴 서명에는 인증
        기능이 없어요.
      </small>
    </div>
  );
}
