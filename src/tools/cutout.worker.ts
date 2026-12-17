import { env, InferenceSession, Tensor } from "onnxruntime-web/wasm";

self.onmessage = async ({ data: { pixels, base } }) => {
  try {
    env.wasm.numThreads = 1;
    env.wasm.wasmPaths = base + "runtime/";
    const session = await InferenceSession.create(base + "u2netp.onnx", {
      executionProviders: ["wasm"],
    });
    const n = 320 * 320,
      input = new Float32Array(3 * n);
    const mean = [0.485, 0.456, 0.406],
      std = [0.229, 0.224, 0.225];
    for (let c = 0; c < 3; c++)
      for (let i = 0; i < n; i++)
        input[c * n + i] = (pixels[i * 4 + c] / 255 - mean[c]) / std[c];
    const output = await session.run({
      [session.inputNames[0]]: new Tensor("float32", input, [1, 3, 320, 320]),
    });
    self.postMessage({ mask: output[session.outputNames[0]].data });
  } catch (error) {
    self.postMessage({ error: String(error) });
  }
};
