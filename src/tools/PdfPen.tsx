import { useState, useEffect, useRef } from "react";
import type { PDFDocumentProxy } from "pdfjs-dist";
import { paintNotes, type Note } from "./pdfInk";
import { point } from "./ink";
import { PenLine, Highlighter, Type, StickyNote } from "lucide-react";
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
  doc,
  index,
  angle,
  notes,
  update,
}: {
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
  const drag = useRef<{ id: number; line: Note } | null>(null);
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
    };
  }, [doc, index, angle]);
  useEffect(() => {
    if (sheet.current && page)
      sheet.current.getContext("2d")!.drawImage(page.canvas, 0, 0);
  }, [page]);
  useEffect(() => {
    if (overlay.current && page)
      paintNotes(overlay.current, notes, page.rotation);
  }, [page, notes]);
  return (
    <div className="pdf-pen">
      <div className="fine-tools">
        {modes.map(([name, Icon]) => (
          <button
            key={name}
            aria-pressed={!pan && name === kind}
            onClick={() => {
              toggle(false);
              choose(name);
            }}
          >
            <Icon size={16} />
            {name}
          </button>
        ))}
      </div>
      {typing && (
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
              style={{ pointerEvents: pan ? "none" : "auto" }}
              onPointerDown={(e) => {
                if (e.button !== 0 || drag.current) return;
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
                paintNotes(e.currentTarget, [...notes, line], page.rotation);
              }}
              onPointerMove={(e) => {
                const g = drag.current;
                if (!g || g.id !== e.pointerId) return;
                if (typing) g.line.points = [point(e)];
                else g.line.points.push(point(e));
                paintNotes(e.currentTarget, [...notes, g.line], page.rotation);
              }}
              onPointerUp={(e) => {
                const g = drag.current;
                if (!g || g.id !== e.pointerId) return;
                drag.current = null;
                update([...notes, g.line]);
              }}
              onLostPointerCapture={(e) => {
                if (drag.current?.id === e.pointerId) {
                  drag.current = null;
                  paintNotes(e.currentTarget, notes, page.rotation);
                }
              }}
            />
          </div>
        </div>
      )}
      <div className="fine-tools">
        <button
          disabled={!notes.length}
          onClick={() => update(notes.slice(0, -1))}
        >
          마지막 필기 삭제
        </button>
        <button disabled={!notes.length} onClick={() => update([])}>
          이 쪽 필기 지우기
        </button>
      </div>
      <small>
        필기는 PDF에 이미지로 저장돼요. 손으로 쓴 서명에는 인증 기능이 없어요.
      </small>
    </div>
  );
}
