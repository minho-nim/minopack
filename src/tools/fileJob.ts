// Each job owns its worker, so cancellation also stops CPU-bound work.
export async function fileJob<T>(
  worker: Worker,
  input: unknown,
  signal: AbortSignal,
  progress?: (message: string) => void,
  transfer: Transferable[] = [],
) {
  let cancel = () => {};
  try {
    signal.throwIfAborted();
    return await new Promise<T>((resolve, reject) => {
      cancel = () => reject(signal.reason);
      signal.addEventListener("abort", cancel, { once: true });
      worker.onmessage = ({ data }) => {
        if (data.progress) progress?.(data.progress);
        else if (data.error) reject(Error(data.error));
        else resolve(data.result);
      };
      worker.onerror = worker.onmessageerror = () =>
        reject(Error("파일을 처리할 수 없어요."));
      worker.postMessage(input, transfer);
    });
  } finally {
    signal.removeEventListener("abort", cancel);
    worker.terminate();
  }
}
