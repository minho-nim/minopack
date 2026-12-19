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
