import { encode } from "./convert";
export type JoinOptions = {
  direction: "down" | "across";
  gap: number;
  color: string;
};
export async function joinImages(
  files: File[],
  options: JoinOptions,
  signal: AbortSignal,
) {
  const down = options.direction === "down";
  const sizes = [];
  for (const file of files) {
    signal.throwIfAborted();
    const img = await createImageBitmap(file);
    sizes.push({ width: img.width, height: img.height });
    img.close();
  }
  const cross = Math.min(...sizes.map((s) => (down ? s.width : s.height)));
  const lengths = sizes.map((s) =>
    Math.max(
      1,
      Math.round(
        down ? (cross * s.height) / s.width : (cross * s.width) / s.height,
      ),
    ),
  );
  const total =
    lengths.reduce((a, b) => a + b, 0) + options.gap * (files.length - 1);
  if (cross * total > 32e6 || Math.max(cross, total) > 16000)
    throw Error(
      "이어 붙인 사진이 너무 커요. 사진 수나 가로 크기를 줄여 주세요.",
    );
  const canvas = document.createElement("canvas");
  canvas.width = down ? cross : total;
  canvas.height = down ? total : cross;
  const g = canvas.getContext("2d")!;
  g.fillStyle = options.color;
  g.fillRect(0, 0, canvas.width, canvas.height);
  let offset = 0;
  for (const [i, file] of files.entries()) {
    signal.throwIfAborted();
    const img = await createImageBitmap(file);
    const len = lengths[i];
    g.drawImage(
      img,
      down ? 0 : offset,
      down ? offset : 0,
      down ? cross : len,
      down ? len : cross,
    );
    img.close();
    offset += len + options.gap;
  }
  return new File([await encode(canvas, "image/png")], "이어붙인 사진.png", {
    type: "image/png",
  });
}
