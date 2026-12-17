// Serve scripts, weights and language packs from the app's own origin.
import { copyFile, mkdir } from "node:fs/promises";
const dir = "public/engines/runtime/";
await mkdir(dir, { recursive: true });
for (const file of [
  "tesseract.js/dist/worker.min.js",
  "tesseract.js-core/tesseract-core-lstm.wasm.js",
  ...["kor", "eng"].map(
    (lang) =>
      "@tesseract.js-data/" +
      lang +
      "/4.0.0_best_int/" +
      lang +
      ".traineddata.gz",
  ),
  "onnxruntime-web/dist/ort-wasm-simd-threaded.wasm",
  "onnxruntime-web/dist/ort-wasm-simd-threaded.mjs",
]) {
  await copyFile("node_modules/" + file, dir + file.split("/").pop());
}
