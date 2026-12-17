import type JSZip from "jszip";
export function parseTable(text: string, sep: string) {
  const rows: string[][] = [];
  let field = "",
    row: string[] = [],
    quoted = false,
    closed = false,
    n = 0;
  function cell() {
    if (++n > 20000 || row.length >= 100)
      throw Error("셀 20,000개, 열 100개까지 편집할 수 있어요.");
    row.push(field);
    field = "";
    closed = false;
  }
  function line() {
    cell();
    rows.push(row);
    row = [];
  }
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch !== '"') field += ch;
      else if (text[i + 1] === '"') {
        field += '"';
        i++;
      } else {
        quoted = false;
        closed = true;
      }
    } else if (ch === sep) cell();
    else if (ch === "\r" || ch === "\n") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      line();
    } else if (ch === '"' && !field && !closed) quoted = true;
    else if (closed || ch === '"')
      throw Error(rows.length + 1 + "행의 따옴표를 확인하세요.");
    else field += ch;
  }
  if (quoted) throw Error("닫히지 않은 따옴표가 있어요.");
  if (row.length || field || closed || !rows.length) line();
  return rows;
}
export function csv(rows: string[][], sep: string) {
  return rows
    .map((r) =>
      r
        .map((v) =>
          !v || v.includes(sep) || /["\r\n]/.test(v)
            ? '"' + v.replaceAll('"', '""') + '"'
            : v,
        )
        .join(sep),
    )
    .join("\r\n");
}
// Keep numeric tokens, key order and escape sequences unchanged, even for 64-bit IDs.
export function formatJSON(text: string, spaces: number) {
  JSON.parse(text);
  let level = 0,
    out = "",
    quoted = false;
  const nl = () => (spaces ? "\n" + " ".repeat(level * spaces) : "");
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      out += c;
      if (c === "\\") out += text[++i];
      else if (c === '"') quoted = false;
      continue;
    }
    if (/\s/.test(c)) continue;
    if (c === '"') quoted = true;
    if (c === "[" || c === "{") {
      if (++level > 128) throw Error("중첩 깊이는 128단계까지 지원해요.");
      out += c + nl();
    } else if (c === "]" || c === "}") {
      level--;
      out += nl() + c;
    } else if (c === ",") out += c + nl();
    else out += c === ":" && spaces ? ": " : c;
    if (out.length > 4e6)
      throw Error("정리한 결과가 너무 커요. 들여쓰기를 줄이세요.");
  }
  return out;
}
export async function zipFiles(files: File[]) {
  const { default: Zip } = await import("jszip");
  const zip = new Zip();
  const used = new Set<string>();
  for (const f of files) {
    const stem = f.name.replace(/[\\/]/g, "_").replace(/^\.+$/, "file");
    let name = stem,
      i = 1;
    while (used.has(name)) name = ++i + "-" + stem;
    used.add(name);
    zip.file(name, f);
  }
  return new File(
    [await zip.generateAsync({ type: "blob", compression: "DEFLATE" })],
    "묶음.zip",
    { type: "application/zip" },
  );
}
export async function unzip(file: File, signal: AbortSignal) {
  const { default: Zip } = await import("jszip");
  const zip = await Zip.loadAsync(file);
  const entries = Object.values(zip.files).filter((f) => !f.dir);
  if (!entries.length || entries.length > 200)
    throw Error("ZIP은 파일이 1~200개인 경우에 열 수 있어요.");
  let bytes = 0;
  const results: File[] = [];
  for (const entry of entries) {
    signal.throwIfAborted();
    const chunks: BlobPart[] = [];
    await new Promise<void>((resolve, reject) => {
      const stream = (
        entry as JSZip.JSZipObject & {
          internalStream(
            type: "uint8array",
          ): JSZip.JSZipStreamHelper<Uint8Array>;
        }
      ).internalStream("uint8array");
      stream
        .on("data", (chunk) => {
          bytes += chunk.length;
          if (bytes > 100 * 1024 * 1024 || signal.aborted) {
            stream.pause();
            reject(Error("압축을 푼 크기는 합계 100MB까지 지원해요."));
            return;
          }
          chunks.push(new Uint8Array(chunk));
        })
        .on("error", reject)
        .on("end", () => resolve())
        .resume();
    });
    const name = entry.name.replace(/[\\/]/g, "_");
    results.push(new File(chunks, name, { type: "application/octet-stream" }));
  }
  return results;
}
