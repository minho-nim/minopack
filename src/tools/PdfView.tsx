import { useState, useEffect, useRef } from "react";
import { ArrowLeft, ArrowRight, RotateCw, Trash2 } from "lucide-react";
import type { PDFDocumentProxy } from "pdfjs-dist";
import { pages } from "./pages.mjs";

type Edit = {
  range: string;
  select: (s: string) => void;
  angles: Record<number, number>;
  rotate: (a: Record<number, number>) => void;
};
function Paper({
  doc,
  index,
  angle,
}: {
  doc: PDFDocumentProxy;
  index: number;
  angle: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let active = true;
    let cancel = () => {};
    const frame = ref.current!;
    frame.replaceChildren();
    doc
      .getPage(index + 1)
      .then(async (page) => {
        if (!active) return;
        const rotation = (page.rotate + angle) % 360;
        const unit = page.getViewport({ scale: 1, rotation });
        const viewport = page.getViewport({
          scale: 1050 / Math.max(unit.width, unit.height),
          rotation,
        });
        const canvas = document.createElement("canvas");
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        const task = page.render({ canvas, viewport });
        cancel = () => task.cancel();
        await task.promise;
        if (active) frame.replaceChildren(canvas);
      })
      .catch(() => {
        if (active) frame.textContent = "이 페이지를 표시하지 못했어요.";
      });
    return () => {
      active = false;
      cancel();
    };
  }, [doc, index, angle]);
  return (
    <div
      className="mp-paper"
      role="img"
      aria-label={index + 1 + "쪽 미리보기"}
      ref={ref}
    />
  );
}
export function PdfView({ file, edit }: { file: File; edit?: Edit }) {
  const [doc, set] = useState<PDFDocumentProxy>();
  const [zoom, magnify] = useState(false);
  const drag = useRef<number | null>(null);
  const [hover, over] = useState<number>();
  const [pos, focus] = useState(0);
  const [error, warn] = useState(false);
  useEffect(() => {
    let active = true;
    let destroy = () => {};
    set(undefined);
    warn(false);
    focus(0);
    async function read() {
      const pdf = await import("pdfjs-dist/legacy/build/pdf.mjs");
      pdf.GlobalWorkerOptions.workerSrc = new URL(
        "pdfjs-dist/legacy/build/pdf.worker.min.mjs",
        import.meta.url,
      ).href;
      const data = await file.arrayBuffer();
      if (!active) return;
      const task = pdf.getDocument({
        data,
        useWorkerFetch: false,
        disableAutoFetch: true,
        enableXfa: false,
      });
      destroy = () => {
        void task.destroy();
      };
      const result = await task.promise;
      if (active) set(result);
    }
    read().catch(() => {
      if (active) warn(true);
    });
    return () => {
      active = false;
      destroy();
    };
  }, [file]);
  if (error) return <small>미리보기를 만들 수 없어요.</small>;
  if (!doc) return <small>페이지 불러오는 중…</small>;
  let order: number[];
  try {
    order = edit?.range.trim()
      ? pages(edit.range, doc.numPages)
      : Array.from({ length: doc.numPages }, (_, i) => i);
  } catch {
    return null;
  }
  const cursor = Math.min(pos, order.length - 1);
  const n = order[cursor];
  const start = Math.floor(cursor / 6) * 6;
  function move(delta: number, from = cursor) {
    const next = order.slice();
    next.splice(from + delta, 0, ...next.splice(from, 1));
    edit?.select(next.map((i) => i + 1).join(", "));
    focus(from + delta);
  }
  return (
    <div className="mp-pdf">
      <div className="mp-pages">
        <button
          disabled={!cursor}
          aria-label="이전 페이지"
          onClick={() => focus(cursor - 1)}
        >
          <ArrowLeft />
        </button>
        <span>
          {cursor + 1} / {order.length}쪽
        </span>
        <button
          disabled={cursor === order.length - 1}
          aria-label="다음 페이지"
          onClick={() => focus(cursor + 1)}
        >
          <ArrowRight />
        </button>
      </div>
      {edit ? (
        <>
          <small>쪽을 끌어 순서를 바꾸세요.</small>
          <div className="mp-thumbs">
            {order.slice(start, start + 6).map((page, i) => (
              <button
                key={page}
                aria-label={page + 1 + "쪽"}
                aria-pressed={page === n}
                data-position={start + i}
                data-target={hover === start + i}
                onPointerDown={(e) => {
                  if (!e.isPrimary) return;
                  e.currentTarget.setPointerCapture(e.pointerId);
                  drag.current = start + i;
                }}
                onPointerMove={(e) => {
                  if (drag.current == null) return;
                  const target = document
                    .elementFromPoint(e.clientX, e.clientY)
                    ?.closest("[data-position]");
                  over(
                    target
                      ? Number(target.getAttribute("data-position"))
                      : undefined,
                  );
                }}
                onPointerCancel={() => {
                  drag.current = null;
                  over(undefined);
                }}
                onPointerUp={(e) => {
                  const from = drag.current;
                  drag.current = null;
                  over(undefined);
                  const target = document
                    .elementFromPoint(e.clientX, e.clientY)
                    ?.closest("[data-position]");
                  if (from !== null && target) {
                    const to = Number(target.getAttribute("data-position"));
                    if (from !== to) move(to - from, from);
                    else focus(to);
                  }
                }}
                onClick={(e) => {
                  if (!e.detail) focus(start + i);
                }}
              >
                <Paper doc={doc} index={page} angle={edit.angles[page] || 0} />
                {page + 1}쪽
              </button>
            ))}
          </div>
          <div className="mp-actions">
            <button disabled={!cursor} onClick={() => move(-1)}>
              <ArrowLeft />
              앞으로
            </button>
            <button
              disabled={cursor === order.length - 1}
              onClick={() => move(1)}
            >
              <ArrowRight />
              뒤로
            </button>
            <button
              onClick={() =>
                edit.rotate({
                  ...edit.angles,
                  [n]: ((edit.angles[n] || 0) + 90) % 360,
                })
              }
            >
              <RotateCw />
              회전
            </button>
            <button
              disabled={order.length === 1}
              onClick={() =>
                edit.select(
                  order
                    .filter((i) => i !== n)
                    .map((i) => i + 1)
                    .join(", "),
                )
              }
            >
              <Trash2 />
              삭제
            </button>
          </div>
          <div className="mp-sequence">
            <button
              disabled={order.length < 2}
              onClick={() => {
                edit.select(
                  [...order]
                    .reverse()
                    .map((i) => i + 1)
                    .join(", "),
                );
                focus(order.length - 1 - cursor);
              }}
            >
              역순으로
            </button>
            {[1, 0].map((k) => (
              <button
                key={k}
                disabled={!order.some((i) => (i + 1) % 2 === k)}
                onClick={() => {
                  edit.select(
                    order
                      .map((i) => i + 1)
                      .filter((i) => i % 2 === k)
                      .join(", "),
                  );
                  focus(0);
                }}
              >
                {k ? "홀수 쪽" : "짝수 쪽"}
              </button>
            ))}
            <button
              className="mp-reset"
              onClick={() => {
                edit.select("");
                edit.rotate({});
                focus(0);
              }}
            >
              원래대로
            </button>
          </div>
        </>
      ) : (
        <>
          <button aria-pressed={zoom} onClick={() => magnify(!zoom)}>
            {zoom ? "화면에 맞추기" : "확대 보기"}
          </button>
          <div className="mp-zoom" data-zoom={zoom}>
            <Paper doc={doc} index={n} angle={0} />
          </div>
        </>
      )}
    </div>
  );
}
