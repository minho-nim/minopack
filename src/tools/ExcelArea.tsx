import type { Layout } from "./convert";
import { useRef, useEffect, useState } from "react";
import type { grid } from "./table";
import { bounds } from "./pages.mjs";
type Cell = { x: number; y: number };
export function ExcelArea({
  file,
  sheet,
  area,
  layout,
  configure,
  apply,
}: {
  file: File;
  sheet: string;
  area: string;
  layout: Layout;
  configure: (v: Layout) => void;
  apply: (range: string) => void;
}) {
  const [column, choose] = useState("");
  const [data, set] = useState<Awaited<ReturnType<typeof grid>>>();
  const [error, fail] = useState("");
  const drag = useRef<{ id: number; from: Cell } | null>(null);
  const moved = useRef(false);
  const [start, anchor] = useState<Cell>(),
    [end, finish] = useState<Cell>();
  useEffect(() => {
    anchor(undefined);
    finish(undefined);
  }, [area]);
  useEffect(() => {
    let live = true;
    import("./table")
      .then((m) => m.grid(file, sheet))
      .then((d) => {
        if (live) set(d);
      })
      .catch((e) => {
        if (live) fail(e.message);
      });
    return () => {
      live = false;
    };
  }, [file, sheet]);
  if (error) return <p role="alert">{error}</p>;
  if (!data) return <p role="status">시트 불러오는 중…</p>;
  const col = column || data.columns[0];
  const size = layout.widths?.[col] ?? data.widths[col];
  const breaks = layout.breaks ?? [];
  const last = end ?? start;
  const letter = (x: number) => String.fromCharCode(64 + x);
  const selection =
    start && last
      ? letter(Math.min(start.x, last.x)) +
        Math.min(start.y, last.y) +
        ":" +
        letter(Math.max(start.x, last.x)) +
        Math.max(start.y, last.y)
      : "";
  let rect:
    { left: number; right: number; top: number; bottom: number } | undefined;
  try {
    if (selection || area) rect = bounds(selection || area, 16384, 1048576);
  } catch {
    /* Let the user replace an invalid address. */
  }
  return (
    <div className="mp-grid">
      <p role="status">
        {start && !end
          ? "끝 셀을 선택하세요."
          : "첫 셀과 끝 셀을 누르거나 마우스로 드래그하세요."}
      </p>
      <div className="fine-tools">
        <select
          aria-label="인쇄 열"
          value={col}
          onChange={(e) => choose(e.target.value)}
        >
          {data.columns.map((c) => (
            <option key={c} value={c}>
              {c}열
            </option>
          ))}
        </select>
        <label>
          열 너비 {size}
          <input
            type="range"
            aria-label="열 너비"
            min={8}
            max={55}
            value={size}
            onChange={(e) =>
              configure({
                ...layout,
                widths: { ...layout.widths, [col]: +e.target.value },
              })
            }
          />
        </label>
        <button
          disabled={!breaks.length && !Object.keys(layout.widths ?? {}).length}
          onClick={() => configure({ ...layout, widths: {}, breaks: [] })}
        >
          너비·나눔 초기화
        </button>
      </div>
      <small>
        행 번호를 누르면 그 행부터 새 페이지가 시작돼요. 다시 누르면 해제돼요.
      </small>
      <div className="mp-cells">
        <table aria-label={sheet}>
          <thead>
            <tr>
              <th />
              {data.columns.map((c) => (
                <th key={c}>{c}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.rows.map(({ n, cells }) => (
              <tr key={n} className={breaks.includes(n) ? "page-break" : ""}>
                <th scope="row">
                  <button
                    aria-label={n + "행 앞 페이지 나누기"}
                    disabled={n === data.rows[0].n}
                    aria-pressed={breaks.includes(n)}
                    onClick={() =>
                      configure({
                        ...layout,
                        breaks: breaks.includes(n)
                          ? breaks.filter((i) => i !== n)
                          : [...breaks, n],
                      })
                    }
                  >
                    {n}
                  </button>
                </th>
                {cells.map((text, i) => {
                  const col = data.columns[i],
                    x = col.charCodeAt(0) - 64;
                  return (
                    <td key={col}>
                      <button
                        style={{
                          minWidth: Math.max(
                            55,
                            (layout.widths?.[col] ?? data.widths[col]) * 5,
                          ),
                          maxWidth: Math.max(
                            55,
                            (layout.widths?.[col] ?? data.widths[col]) * 5,
                          ),
                        }}
                        aria-label={col + n}
                        aria-description={text}
                        title={text}
                        aria-pressed={
                          !!rect &&
                          x >= rect.left &&
                          x <= rect.right &&
                          n >= rect.top &&
                          n <= rect.bottom
                        }
                        data-col={x}
                        data-row={n}
                        onPointerDown={(e) => {
                          moved.current = false;
                          if (e.pointerType === "touch" || e.button !== 0)
                            return;
                          drag.current = {
                            id: e.pointerId,
                            from: e.shiftKey && start ? start : { x, y: n },
                          };
                          e.currentTarget.setPointerCapture(e.pointerId);
                        }}
                        onPointerMove={(e) => {
                          const g = drag.current;
                          if (!g || g.id !== e.pointerId) return;
                          const cell = document
                            .elementFromPoint(e.clientX, e.clientY)
                            ?.closest<HTMLElement>("[data-col][data-row]");
                          if (!cell) return;
                          const to = {
                            x: Number(cell.dataset.col),
                            y: Number(cell.dataset.row),
                          };
                          if (!moved.current && to.x === x && to.y === n)
                            return;
                          moved.current = true;
                          anchor(g.from);
                          finish(to);
                        }}
                        onLostPointerCapture={() => {
                          drag.current = null;
                        }}
                        onKeyDown={(e) => {
                          if (e.key === "Escape") {
                            anchor(undefined);
                            finish(undefined);
                            return;
                          }
                          if (
                            ![
                              "ArrowLeft",
                              "ArrowRight",
                              "ArrowUp",
                              "ArrowDown",
                            ].includes(e.key)
                          )
                            return;
                          e.preventDefault();
                          const colIndex =
                            i +
                            Number(e.key === "ArrowRight") -
                            Number(e.key === "ArrowLeft");
                          const rowIndex =
                            data.rows.findIndex((row) => row.n === n) +
                            Number(e.key === "ArrowDown") -
                            Number(e.key === "ArrowUp");
                          const dest = data.columns[colIndex],
                            line = data.rows[rowIndex];
                          if (!dest || !line) return;
                          const point = {
                            x: dest.charCodeAt(0) - 64,
                            y: line.n,
                          };
                          if (e.shiftKey) {
                            anchor(start ?? { x, y: n });
                            finish(point);
                          } else {
                            anchor(point);
                            finish(undefined);
                          }
                          e.currentTarget
                            .closest("table")
                            ?.querySelector<HTMLButtonElement>(
                              `[data-col="${point.x}"][data-row="${point.y}"]`,
                            )
                            ?.focus();
                        }}
                        onClick={(e) => {
                          if (moved.current && e.detail) {
                            moved.current = false;
                            return;
                          }
                          if (e.shiftKey && start) {
                            finish({ x, y: n });
                            return;
                          }
                          if (!start || end) {
                            anchor({ x, y: n });
                            finish(undefined);
                          } else finish({ x, y: n });
                        }}
                      >
                        {text}
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {data.limited && (
        <small>
          첫 24열과 50행까지 표시해요. 다른 범위는 설정에서 입력하세요.
        </small>
      )}
      <div className="mp-sequence">
        <strong>{selection || area || "전체"}</strong>
        <button onClick={() => apply("")}>전체 시트</button>
        <button disabled={!selection} onClick={() => apply(selection)}>
          범위 적용
        </button>
      </div>
    </div>
  );
}
