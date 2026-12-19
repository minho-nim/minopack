import { cleanText } from "./pages.mjs";
const collator = new Intl.Collator("ko", { numeric: true });
export type TextOptions = {
  input: string;
  spaces: boolean;
  unique: boolean;
  skipBlank: boolean;
  find: string;
  replacement: string;
  sort: string;
};
function length(text: string) {
  let n = 0;
  for (const _ of text) n++;
  return n;
}
export function processText(options: TextOptions) {
  const { input, spaces, unique, sort, find, replacement } = options;
  let matches = 0;
  if (find) {
    let at = 0;
    while ((at = input.indexOf(find, at)) !== -1) {
      matches++;
      at += find.length;
    }
  }
  if (
    replacement.length > find.length &&
    input.length + matches * (replacement.length - find.length) > 8_000_000
  )
    throw Error("바꾼 결과가 너무 길어요. 바꿀 말을 줄여 주세요.");
  const cleaned: string = cleanText(input, spaces, unique, options);
  const output = sort
    ? cleaned
        .split("\n")
        .sort((a, b) =>
          sort === "asc" ? collator.compare(a, b) : collator.compare(b, a),
        )
        .join("\n")
    : cleaned;
  return {
    output,
    matches,
    before: length(input),
    after: length(output),
    compact: length(output.replace(/\s/g, "")),
  };
}
