import { PdfPen, inheritSignatures } from "./PdfPen";
import { paintNotes, type Notes } from "./pdfInk";
import { useState, useEffect, useRef } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Plus,
  Minus,
  RotateCw,
  Trash2,
} from "lucide-react";
import type { PDFDocumentProxy } from "pdfjs-dist";
import { pages } from "./pages.mjs";

function beforeMiddle(e: React.DragEvent, rect: DOMRect) {
  return window.matchMedia("(max-width:760px)").matches
    ? e.clientX < rect.left + rect.width / 2
    : e.clientY < rect.top + rect.height / 2;
}

type Edit = {
  writing: boolean;
  replace: (
    file: File,
    range: string,
    clones?: { from: number; to: number }[],
  ) => void;
  notes: Notes;
  annotate: (v: Notes) => void;
  range: string;
  select: (s: string) => void;
  angles: Record<number, number>;
  rotate: (a: Record<number, number>) => void;
};
function Paper({
  thumbnail = false,
  doc,
  index,
  angle,
  notes,
}: {
  thumbnail?: boolean;
  notes?: Notes[number];
  doc: PDFDocumentProxy;
  index: number;
  angle: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(
    !thumbnail || typeof IntersectionObserver === "undefined",
  );
  useEffect(() => {
    if (!thumbnail || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      ([entry]) => setNear(entry.isIntersecting),
      { rootMargin: "320px" },
    );
    observer.observe(ref.current!);
    return () => observer.disconnect();
  }, [thumbnail]);
  useEffect(() => {
    let active = true;
    let cancel = () => {};
    const frame = ref.current!;
    // Keep the CSS-sized slot in the rail while releasing distant canvases.
    if (thumbnail) frame.replaceChildren(document.createElement("canvas"));
    else frame.replaceChildren();
    if (!near) return;
    doc
      .getPage(index + 1)
      .then(async (page) => {
        if (!active) return;
        const rotation = (page.rotate + angle) % 360;
        const unit = page.getViewport({ scale: 1, rotation });
        const viewport = page.getViewport({
          scale: (thumbnail ? 320 : 1050) / Math.max(unit.width, unit.height),
          rotation,
        });
        const canvas = document.createElement("canvas");
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        const task = page.render({ canvas, viewport });
        cancel = () => task.cancel();
        await task.promise;
        if (active && notes?.length) {
          const overlay = document.createElement("canvas");
          overlay.width = canvas.width;
          overlay.height = canvas.height;
          paintNotes(overlay, notes, rotation);
          canvas.getContext("2d")!.drawImage(overlay, 0, 0);
        }
        if (active) {
          canvas.style.setProperty(
            "--ratio",
            String(canvas.width / canvas.height),
          );
          frame.replaceChildren(canvas);
        }
      })
      .catch(() => {
        if (active) frame.textContent = "이 페이지를 표시하지 못했어요.";
      });
    return () => {
      active = false;
      cancel();
    };
  }, [doc, index, angle, notes, thumbnail, near]);
  return (
    <div
      className="mp-paper"
      role="img"
      aria-label={index + 1 + "쪽 미리보기"}
      ref={ref}
    />
  );
}
export function PdfView({
  file,
  edit,
  print,
}: {
  file: File;
  edit?: Edit;
  print?: { area: string; margin: number; repeat: boolean };
}) {
  const [scale, setScale] = useState(100);
  const rail = useRef<HTMLDivElement>(null);
  const [direction, setDirection] = useState("");
  const [doc, set] = useState<PDFDocumentProxy>();
  const [columns, resizeGrid] = useState(3);
  const [many, setMany] = useState(false);
  const [marked, mark] = useState<number[]>([]);
  const anchor = useRef(0);
  useEffect(() => {
    mark([]);
    setMany(false);
    anchor.current = 0;
  }, [file, edit?.range]);
  const [zoom, magnify] = useState(false);
  const drag = useRef<number | null>(null);
  const [hover, over] = useState<number>();
  const after = useRef(0);
  const input = useRef<HTMLInputElement>(null);
  const tail = useRef<HTMLInputElement>(null);
  const [adding, working] = useState(false),
    [issue, fail] = useState("");
  const [pos, focus] = useState(0);
  const [error, warn] = useState(false);
  useEffect(() => {
    let active = true;
    let destroy = () => {};
    set(undefined);
    setDirection("");
    setScale(100);
    warn(false);
    focus(after.current);
    after.current = 0;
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
      if (active) {
        set(result);
        if (print) {
          const view = (await result.getPage(1)).getViewport({ scale: 1 });
          if (active) setDirection(view.width > view.height ? "가로" : "세로");
        }
      }
    }
    read().catch(() => {
      if (active) warn(true);
    });
    return () => {
      active = false;
      destroy();
    };
  }, [file]);
  useEffect(() => {
    rail.current?.parentElement?.querySelector(".pdf-page")?.scrollTo(0, 0);
    const list = rail.current;
    const current = list?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!list || !current) return;
    const box = list.getBoundingClientRect(),
      page = current.getBoundingClientRect();
    if (page.left < box.left) list.scrollLeft += page.left - box.left;
    else if (page.right > box.right) list.scrollLeft += page.right - box.right;
    if (page.top < box.top) list.scrollTop += page.top - box.top;
    else if (page.bottom > box.bottom)
      list.scrollTop += page.bottom - box.bottom;
  }, [pos, doc, columns, edit?.range, edit?.writing]);
  if (error)
    return (
      <small role="alert">
        미리보기를 만들 수 없어요. 암호와 파일 형식을 확인해 주세요.
      </small>
    );
  if (!doc) return <small role="status">페이지 불러오는 중…</small>;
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
  const groupSize = columns * 2;
  const start = Math.floor(cursor / groupSize) * groupSize;
  const chosen = many ? marked : [n];
  function choose(
    i: number,
    e: { ctrlKey: boolean; metaKey: boolean; shiftKey: boolean },
  ) {
    if (e.shiftKey) {
      const from = many ? anchor.current : cursor;
      mark(order.slice(Math.min(from, i), Math.max(from, i) + 1));
      setMany(true);
    } else if (many || e.ctrlKey || e.metaKey) {
      const prev = many ? marked : [n];
      const page = order[i];
      mark(
        prev.includes(page) ? prev.filter((p) => p !== page) : [...prev, page],
      );
      setMany(true);
      anchor.current = i;
    } else anchor.current = i;
    focus(i);
  }
  async function insert(other?: File, at = cursor + 1, duplicate = false) {
    if (!edit || adding) return;
    working(true);
    fail("");
    try {
      if (file.size + (other?.size || 0) > 50 * 1024 * 1024) throw Error();
      const { PDFDocument } = await import("pdf-lib");
      const base = await PDFDocument.load(await file.arrayBuffer());
      const count = base.getPageCount();
      if (count >= 500) throw Error();
      const selected = order.filter((id) => chosen.includes(id));
      if (duplicate) {
        if (!selected.length || count + selected.length > 500) throw Error();
        for (const copy of await base.copyPages(base, selected))
          base.addPage(copy);
        at = order.indexOf(selected[selected.length - 1]) + 1;
      } else if (other) {
        const source = await PDFDocument.load(await other.arrayBuffer());
        if (source.getPageCount() + count > 500) throw Error();
        for (const p of await base.copyPages(source, source.getPageIndices()))
          base.addPage(p);
      } else {
        const p = base.getPage(n);
        const flip = (p.getRotation().angle + (edit.angles[n] || 0)) % 180;
        base.addPage(
          flip ? [p.getHeight(), p.getWidth()] : [p.getWidth(), p.getHeight()],
        );
      }
      const next = order.slice();
      next.splice(at, 0, ...base.getPageIndices().slice(count));
      const result = new File([new Uint8Array(await base.save())], file.name, {
        type: "application/pdf",
      });
      if (!input.current) return;
      after.current = at;
      inheritSignatures(file, result);
      edit.replace(
        result,
        next.map((i) => i + 1).join(", "),
        duplicate
          ? selected.map((from, i) => ({ from, to: count + i }))
          : undefined,
      );
    } catch {
      fail(
        "삽입할 수 없어요. 암호가 없는 PDF로 합계 50MB, 500쪽 이내인지 확인하세요.",
      );
    } finally {
      working(false);
    }
  }
  function move(delta: number, from = cursor) {
    const next = order.slice();
    next.splice(from + delta, 0, ...next.splice(from, 1));
    edit?.select(next.map((i) => i + 1).join(", "));
    focus(from + delta);
  }
  return (
    <div className="mp-pdf">
      {print && (
        <div className="print-detail" role="status">
          <strong>{print.area || "전체 시트"}</strong>
          <span>
            A4 {direction} · 여백 {print.margin}mm · {order.length}쪽
            {print.repeat ? " · 첫 행 반복" : ""}
          </span>
        </div>
      )}
      <div className="mp-pages">
        <button
          disabled={!cursor}
          aria-label="이전 페이지"
          onClick={() => focus(cursor - 1)}
        >
          <ArrowLeft />
        </button>
        <span aria-live="polite">
          {edit && !edit.writing ? (
            <input
              key={cursor}
              type="number"
              min={1}
              max={order.length}
              aria-label="이동할 쪽"
              defaultValue={cursor + 1}
              onFocus={(e) => e.target.select()}
              onKeyDown={(e) => {
                if (e.key === "Enter") e.currentTarget.blur();
                if (e.key === "Escape") {
                  e.currentTarget.value = String(cursor + 1);
                  e.currentTarget.blur();
                }
              }}
              onBlur={(e) => {
                const v = e.currentTarget.valueAsNumber;
                if (Number.isInteger(v) && v >= 1 && v <= order.length)
                  focus(v - 1);
                else e.currentTarget.value = String(cursor + 1);
              }}
            />
          ) : (
            cursor + 1
          )}{" "}
          / {order.length}쪽
        </span>
        <button
          disabled={cursor === order.length - 1}
          aria-label="다음 페이지"
          onClick={() => focus(cursor + 1)}
        >
          <ArrowRight />
        </button>
      </div>
      {edit?.writing ? (
        <PdfPen
          file={file}
          key={n}
          doc={doc}
          index={n}
          angle={edit.angles[n] || 0}
          notes={edit.notes[n] || []}
          update={(items) => edit.annotate({ ...edit.notes, [n]: items })}
        />
      ) : edit ? (
        <>
          {(adding || issue) && (
            <div className="fine-tools pdf-insert">
              {adding && <small role="status">삽입 중…</small>}
              {issue && <small role="alert">{issue}</small>}
            </div>
          )}
          <div className="page-tools">
            <button
              aria-pressed={many}
              onClick={() => {
                setMany(!many);
                mark([]);
                anchor.current = cursor;
              }}
            >
              {many ? "선택 끝내기" : "여러 쪽 선택"}
            </button>
            {many ? (
              <>
                <small role="status">{marked.length}쪽 선택</small>
                <button
                  onClick={() =>
                    mark(marked.length === order.length ? [] : order)
                  }
                >
                  {marked.length === order.length ? "선택 해제" : "전체 선택"}
                </button>
              </>
            ) : null}
          </div>
          {many && (
            <div className="fine-tools bulk-actions">
              <button
                disabled={adding || !chosen.length}
                onClick={() => insert(undefined, cursor + 1, true)}
              >
                선택 복제
              </button>
              <button
                onClick={() => mark(order.filter((i) => !chosen.includes(i)))}
              >
                선택 반전
              </button>
              <button
                disabled={!chosen.length || chosen.length === order.length}
                onClick={() => {
                  edit.select(
                    order
                      .filter((i) => chosen.includes(i))
                      .map((i) => i + 1)
                      .join(", "),
                  );
                  focus(0);
                }}
              >
                선택만 남기기
              </button>
              <button
                disabled={chosen.length < 2}
                onClick={() => {
                  const group = order
                    .filter((i) => chosen.includes(i))
                    .reverse();
                  let idx = 0;
                  edit.select(
                    order
                      .map((i) => (chosen.includes(i) ? group[idx++] : i) + 1)
                      .join(", "),
                  );
                }}
              >
                선택 순서 뒤집기
              </button>
            </div>
          )}
          {hover !== undefined &&
            drag.current !== null &&
            hover !== drag.current && (
              <small role="status">
                {order[hover] + 1}쪽 {hover > drag.current ? "뒤" : "앞"}에 삽입
              </small>
            )}
          <div className="pdf-worktable">
            <div
              ref={rail}
              role="group"
              aria-label="페이지 축소판"
              className="mp-thumbs"
              data-cols={columns}
              style={{
                gridTemplateColumns: "repeat(" + columns + ",minmax(0,1fr))",
              }}
            >
              {order.slice(start, start + groupSize).map((page, i) => (
                <button
                  key={page}
                  aria-label={page + 1 + "쪽"}
                  aria-pressed={chosen.includes(page)}
                  data-batch={many}
                  aria-current={cursor === start + i ? "page" : undefined}
                  onKeyDown={(e) => {
                    if (
                      ![
                        "ArrowUp",
                        "ArrowDown",
                        "ArrowLeft",
                        "ArrowRight",
                        "Home",
                        "End",
                      ].includes(e.key)
                    )
                      return;
                    e.preventDefault();
                    const target =
                      e.key === "Home"
                        ? 0
                        : e.key === "End"
                          ? order.length - 1
                          : start +
                            i +
                            (["ArrowUp", "ArrowLeft"].includes(e.key) ? -1 : 1);
                    if (target < 0 || target >= order.length) return;
                    choose(target, e);
                    requestAnimationFrame(() =>
                      rail.current
                        ?.querySelector<HTMLButtonElement>(
                          '[data-position="' + target + '"]',
                        )
                        ?.focus({ preventScroll: true }),
                    );
                  }}
                  data-position={start + i}
                  onDragOver={(e) => {
                    if (!e.dataTransfer.types.includes("Files")) return;
                    e.preventDefault();
                    const rect = e.currentTarget.getBoundingClientRect();
                    e.currentTarget.dataset.insert = beforeMiddle(e, rect)
                      ? "before"
                      : "after";
                  }}
                  onDragLeave={(e) => {
                    if (
                      !e.currentTarget.contains(e.relatedTarget as Node | null)
                    )
                      delete e.currentTarget.dataset.insert;
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    delete e.currentTarget.dataset.insert;
                    const items = e.dataTransfer.files;
                    if (items.length !== 1 || !/\.pdf$/i.test(items[0].name)) {
                      fail("PDF 파일 하나를 놓아 주세요.");
                      return;
                    }
                    const rect = e.currentTarget.getBoundingClientRect();
                    void insert(
                      items[0],
                      start + i + Number(!beforeMiddle(e, rect)),
                    );
                  }}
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
                      if (from !== to) {
                        if (!many) move(to - from, from);
                        else if (
                          chosen.includes(order[from]) &&
                          !chosen.includes(order[to])
                        ) {
                          const group = order.filter((n) => chosen.includes(n));
                          const rest = order.filter((n) => !chosen.includes(n));
                          const dest =
                            rest.indexOf(order[to]) + (to > from ? 1 : 0);
                          rest.splice(dest, 0, ...group);
                          edit.select(rest.map((i) => i + 1).join(", "));
                          focus(dest);
                        }
                      } else choose(to, e);
                    }
                  }}
                  onClick={(e) => {
                    if (!e.detail) choose(start + i, e);
                  }}
                >
                  <Paper
                    thumbnail
                    doc={doc}
                    index={page}
                    angle={edit.angles[page] || 0}
                    notes={edit.notes[page]}
                  />
                  {page + 1}쪽
                </button>
              ))}
              {!many && start + groupSize >= order.length && (
                <button
                  type="button"
                  className="pdf-add-tile"
                  disabled={adding}
                  onClick={() => tail.current?.click()}
                >
                  <Plus size={18} aria-hidden="true" />
                  PDF 추가
                  <input
                    hidden
                    aria-label="끝에 붙일 PDF"
                    ref={tail}
                    type="file"
                    accept=".pdf"
                    onClick={(e) => e.stopPropagation()}
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void insert(f, order.length);
                      e.target.value = "";
                    }}
                  />
                </button>
              )}
            </div>
            <div className="pdf-reader">
              <div role="group" aria-label="문서 배율" className="pdf-scale">
                <button
                  aria-label="문서 축소"
                  disabled={scale <= 50}
                  onClick={() => setScale(scale - 25)}
                >
                  <Minus />
                </button>
                <button
                  aria-label="문서 배율 초기화"
                  onClick={() => setScale(100)}
                >
                  {scale}%
                </button>
                <button
                  aria-label="문서 확대"
                  disabled={scale >= 250}
                  onClick={() => setScale(scale + 25)}
                >
                  <Plus />
                </button>
              </div>
              <div
                className="pdf-page"
                tabIndex={0}
                aria-label="선택한 페이지"
                title="두 번 누르면 확대하거나 원래 크기로 돌아가요"
                onDoubleClick={() => setScale(scale === 100 ? 175 : 100)}
                role="region"
                onKeyDown={(e) => {
                  if (e.key !== "PageDown" && e.key !== "PageUp") return;
                  e.preventDefault();
                  focus(
                    Math.max(
                      0,
                      Math.min(
                        order.length - 1,
                        cursor + (e.key === "PageDown" ? 1 : -1),
                      ),
                    ),
                  );
                }}
              >
                <div style={{ "--zoom": scale / 100 } as React.CSSProperties}>
                  <Paper
                    doc={doc}
                    index={n}
                    angle={edit.angles[n] || 0}
                    notes={edit.notes[n]}
                  />
                </div>
              </div>
            </div>
          </div>
          <div className="mp-actions">
            {many && (
              <output className="selected-pages">{chosen.length}쪽 선택</output>
            )}
            {!many && (
              <>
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
              </>
            )}
            <button
              disabled={!chosen.length}
              onClick={() => {
                const angles = { ...edit.angles };
                for (const page of chosen)
                  angles[page] = ((angles[page] || 0) + 90) % 360;
                edit.rotate(angles);
              }}
            >
              <RotateCw />
              {many ? "선택 회전" : "회전"}
            </button>
            <button
              disabled={!chosen.length || chosen.length >= order.length}
              onClick={() => {
                const keep = order.filter((i) => !chosen.includes(i));
                edit.select(keep.map((i) => i + 1).join(", "));
                focus(Math.min(cursor, keep.length - 1));
              }}
            >
              <Trash2 />
              {many ? "선택 삭제" : "삭제"}
            </button>
          </div>
          {!many && (
            <details className="pdf-more">
              <summary>더보기 · 쪽 넣기 · 순서 바꾸기</summary>
              <div className="fine-tools pdf-insert">
                <small>현재 쪽 뒤에</small>
                <button
                  disabled={adding || !chosen.length}
                  onClick={() => insert(undefined, cursor + 1, true)}
                >
                  쪽 복제
                </button>
                <button disabled={adding} onClick={() => insert()}>
                  빈 쪽 삽입
                </button>
                <button
                  disabled={adding}
                  onClick={() => input.current?.click()}
                >
                  PDF 삽입
                </button>
                <input
                  hidden
                  aria-label="삽입할 PDF"
                  ref={input}
                  type="file"
                  accept=".pdf"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void insert(f);
                    e.target.value = "";
                  }}
                />
              </div>
              <div className="page-tools">
                <small>끌어서 정렬 · PDF 놓아 삽입</small>
                <label>
                  축소판
                  <select
                    aria-label="축소판 크기"
                    value={columns}
                    onChange={(e) => resizeGrid(+e.target.value)}
                  >
                    <option value={4}>작게</option>
                    <option value={3}>기본</option>
                    <option value={2}>크게</option>
                  </select>
                </label>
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
            </details>
          )}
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
