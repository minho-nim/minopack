import { useEffect, useState } from "react";
import type { grid } from "./table";
import { bounds } from "./pages.mjs";
type Cell = { x: number; y: number };
export function ExcelArea({
  file,
  sheet,
  area,
  apply,
}: {
  file: File;
  sheet: string;
  area: string;
  apply: (range: string) => void;
}) {
  const [data, set] = useState<Awaited<ReturnType<typeof grid>>>();
  const [error, fail] = useState("");
  const [start, anchor] = useState<Cell>(),
    [end, finish] = useState<Cell>();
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
          : "첫 셀과 끝 셀을 차례로 선택하세요."}
      </p>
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
              <tr key={n}>
                <th scope="row">{n}</th>
                {cells.map((text, i) => {
                  const col = data.columns[i],
                    x = col.charCodeAt(0) - 64;
                  return (
                    <td key={col}>
                      <button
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
                        onClick={() => {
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
