import { Workbook, type Cell } from "exceljs";
import type { PDFDocument } from "pdf-lib";
import { bounds } from "./pages.mjs";
import { addPage, encode, type Layout } from "./convert";

const books = new WeakMap<File, ReturnType<typeof load>>();
function read(file: File) {
  let pending = books.get(file);
  if (!pending) {
    pending = load(file);
    books.set(file, pending);
    pending.catch(() => books.delete(file));
  }
  return pending;
}
async function load(file: File) {
  const book = new Workbook();
  await book.xlsx.load(await file.arrayBuffer());
  // ExcelJS getRow/getCell allocate missing cells, so preserve source bounds.
  return book.worksheets
    .filter((s) => s.state === "visible")
    .map((sheet) => ({
      sheet,
      name: sheet.name,
      rows: sheet.rowCount,
      columns: sheet.columnCount,
    }));
}
export async function sheets(file: File) {
  return (await read(file)).map((s) => s.name);
}
function value(c: Cell) {
  const v = c.value;
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  if (typeof v === "object" && v && "formula" in v && v.result == null)
    return "";
  const num =
    typeof v === "number"
      ? v
      : v && typeof v === "object" && "result" in v
        ? v.result
        : null;
  if (typeof num === "number" && c.numFmt) {
    const fmt = c.numFmt.split(";")[0];
    const digits = Math.min(15, fmt.match(/\.(0+)/)?.[1].length ?? 0);
    if (/^[#,0.]+%?$/.test(fmt))
      return num.toLocaleString("ko-KR", {
        style: fmt.endsWith("%") ? "percent" : "decimal",
        minimumFractionDigits: digits,
        maximumFractionDigits: digits,
        useGrouping: fmt.includes(","),
      });
  }
  return c.text.replace(/\s+/g, " ");
}
export async function table(
  doc: PDFDocument,
  file: File,
  layout: Layout,
  signal: AbortSignal,
  progress: (n: number, total: number) => void,
) {
  const name = layout.sheet;
  const source = (await read(file)).find((s) => s.name === name);
  if (!source?.sheet.actualRowCount) throw Error("비어 있는 시트예요.");
  const { sheet } = source;
  const { left, top, right, bottom } = bounds(
    layout.area,
    source.columns,
    source.rows,
  );
  signal.throwIfAborted();
  const cols = Array.from({ length: right - left + 1 }, (_, i) =>
    sheet.getColumn(i + left),
  ).filter((c) => !c.hidden);
  if (!cols.length) throw Error("보이는 열이 없어요.");
  const widths = cols.map(
    (c) =>
      layout.widths?.[c.letter] ?? Math.min(45, Math.max(10, c.width || 14)),
  );
  const sum = widths.reduce((a, b) => a + b, 0);
  const wide =
    layout.direction === "auto" ? sum > 95 : layout.direction === "landscape";
  const inset = (layout.margin * 72) / 25.4;
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1200, Math.round(sum * 11));
  canvas.height = Math.round(
    (canvas.width * (wide ? 595 - 2 * inset : 842 - 2 * inset)) /
      (wide ? 842 - 2 * inset : 595 - 2 * inset),
  );
  const g = canvas.getContext("2d")!;
  let y = 0;
  function start() {
    g.fillStyle = "#fff";
    g.fillRect(0, 0, canvas.width, canvas.height);
    g.fillStyle = "#25465a";
    g.font = "bold 24px sans-serif";
    g.fillText(name, 4, 32);
    y = 54;
  }
  let header: ImageData | undefined;
  start();
  for (let i = top; i <= bottom; i++) {
    if ((i - top) % 32 === 0) {
      progress(i - top, bottom - top + 1);
      await new Promise((resolve) => setTimeout(resolve, 0));
      signal.throwIfAborted();
    }
    const row = sheet.getRow(i);
    if (row.hidden) continue;
    let x = 0;
    const cells = cols.map((col, j) => {
      const c = row.getCell(col.number);
      const width = (canvas.width * widths[j]) / sum;
      const font =
        (c.font?.italic ? "italic " : "") +
        (c.font?.bold ? "bold " : "") +
        "19px sans-serif";
      g.font = font;
      const lines = [""];
      const text = c.isMerged && c.master !== c ? "" : value(c);
      if (g.measureText(text).width <= width - 16) lines[0] = text;
      else
        for (const ch of text) {
          if (g.measureText(lines[lines.length - 1] + ch).width > width - 16)
            lines.push("");
          lines[lines.length - 1] += ch;
        }
      return { c, width, font, lines };
    });
    const h = Math.max(36, ...cells.map((c) => c.lines.length * 25 + 12));
    if (h > canvas.height - 54 - (header?.height ?? 0))
      throw Error("한 페이지보다 긴 셀이 있어요. 내용을 나눠 주세요.");
    if (y + h > canvas.height || (y > 54 && layout.breaks?.includes(i))) {
      await addPage(doc, await encode(canvas), wide, inset);
      start();
      if (header) {
        g.putImageData(header, 0, y);
        y += header.height;
      }
    }
    for (const { c, width, font, lines } of cells) {
      const fill = c.fill;
      const rgb = fill?.type === "pattern" && fill.fgColor?.argb;
      g.fillStyle = rgb ? "#" + rgb.slice(-6) : "#fff";
      g.fillRect(x, y, width, h);
      g.strokeStyle = "#c3cdd6";
      g.strokeRect(x, y, width, h);
      g.fillStyle = c.font?.color?.argb
        ? "#" + c.font.color.argb.slice(-6)
        : "#182631";
      g.font = font;
      const align =
        c.alignment?.horizontal ??
        (typeof c.value === "number" ? "right" : "left");
      g.textAlign =
        align === "center" ? "center" : align === "right" ? "right" : "left";
      const offset =
        g.textAlign === "center"
          ? width / 2
          : g.textAlign === "right"
            ? width - 8
            : 8;
      lines.forEach((line, k) => g.fillText(line, x + offset, y + 25 + k * 25));
      g.textAlign = "left";
      x += width;
    }
    if (layout.repeat && !header)
      header = g.getImageData(0, y, canvas.width, h);
    y += h;
  }
  progress(bottom - top + 1, bottom - top + 1);
  if (y === 54) throw Error("보이는 행이 없어요.");
  await addPage(doc, await encode(canvas), wide, inset);
}

// Keep the interactive sheet small. The address field supports the entire sheet.
export async function grid(file: File, name: string) {
  const source = (await read(file)).find((s) => s.name === name);
  if (!source?.sheet.actualRowCount) throw Error("비어 있는 시트예요.");
  const { sheet } = source;
  const columns = Array.from({ length: Math.min(source.columns, 24) }, (_, i) =>
    sheet.getColumn(i + 1),
  ).filter((c) => !c.hidden);
  const rows = Array.from({ length: Math.min(source.rows, 50) }, (_, i) =>
    sheet.getRow(i + 1),
  ).filter((r) => !r.hidden);
  if (!columns.length || !rows.length)
    throw Error("보이는 셀이 없어요. 설정에서 인쇄 영역을 입력해 주세요.");
  return {
    widths: Object.fromEntries(
      columns.map((c) => [
        c.letter,
        Math.round(Math.min(45, Math.max(10, c.width || 14))),
      ]),
    ),
    columns: columns.map((c) => c.letter),
    rows: rows.map((row) => ({
      n: row.number,
      cells: columns.map((c) => value(row.getCell(c.number)).slice(0, 150)),
    })),
    limited: source.rows > 50 || source.columns > 24,
  };
}
