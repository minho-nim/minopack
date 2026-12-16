export function pages(input, total) {
  const set = new Set();
  for (const part of input.split(",")) {
    const m = part.trim().match(/^(\d+)(?:\s*-\s*(\d+))?$/);
    const start = Number(m?.[1]),
      end = Number(m?.[2] ?? start);
    if (!start || end < start || end > total)
      throw Error("1~" + total + "쪽 안에서 골라 주세요. 예) 1, 3-5");
    for (let i = start; i <= end; i++) set.add(i - 1);
  }
  return [...set];
}
export function cleanText(
  input,
  spaces,
  unique,
  { find = "", replacement = "", skipBlank = false } = {},
) {
  if (find) input = input.split(find).join(replacement);
  const lines = input
    .split(/\r?\n/)
    .filter((line) => !skipBlank || line.trim())
    .map((line) => (spaces ? line.trim().replace(/[ \t]+/g, " ") : line));
  return (unique ? [...new Set(lines)] : lines).join("\n");
}

export function bounds(area, columns, rows) {
  const m = area
    .trim()
    .toUpperCase()
    .match(/^\$?([A-Z]{1,3})\$?([1-9]\d*)\s*:\s*\$?([A-Z]{1,3})\$?([1-9]\d*)$/);
  const col = (s) => [...s].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0);
  if (area.trim() && !m) throw Error("인쇄 영역은 A1:F30처럼 입력해 주세요.");
  const [left, top, right, bottom] = m
    ? [col(m[1]), +m[2], col(m[3]), +m[4]]
    : [1, 1, columns, rows];
  if (
    left > right ||
    top > bottom ||
    left > columns ||
    top > rows ||
    right > 16384 ||
    bottom > 1048576
  )
    throw Error("영역이 표를 벗어났거나 시작과 끝이 바뀌었어요.");
  if (right - left >= 24 || bottom - top >= 1500)
    throw Error("인쇄 영역을 24열, 1,500행 이하로 줄여 주세요.");
  return { left, top, right, bottom };
}
