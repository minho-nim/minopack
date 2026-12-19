import JSZip from "jszip";
let previous = "";
function progress(message: string) {
  if (message === previous) return;
  previous = message;
  self.postMessage({ progress: message });
}
self.onmessage = async ({ data: { files, extract } }) => {
  try {
    const result = extract ? await unzip(files[0]) : [await zipFiles(files)];
    self.postMessage({ result });
  } catch (e) {
    self.postMessage({
      error: e instanceof Error ? e.message : "압축 파일을 확인하세요.",
    });
  }
};
async function zipFiles(files: File[]) {
  const zip = new JSZip();
  const used = new Set<string>();
  for (const f of files) {
    const stem = f.name.replace(/[\\/]/g, "_").replace(/^\.+$/, "file");
    let name = stem,
      i = 1;
    while (used.has(name)) name = ++i + "-" + stem;
    used.add(name);
    const packed =
      /\.(jpe?g|png|webp|heic|gif|mp[34]|mov|zip|xlsx|docx|pptx)$/i.test(name);
    zip.file(name, f, packed ? { compression: "STORE" } : {});
  }
  return new File(
    [
      await zip.generateAsync(
        { type: "blob", compression: "DEFLATE" },
        ({ percent }) => progress("압축 중 · " + Math.floor(percent) + "%"),
      ),
    ],
    "묶음.zip",
    { type: "application/zip" },
  );
}
async function unzip(file: File) {
  const zip = await JSZip.loadAsync(file);
  const entries = Object.values(zip.files).filter((f) => !f.dir);
  if (!entries.length || entries.length > 200)
    throw Error("ZIP은 파일이 1~200개인 경우에 열 수 있어요.");
  let bytes = 0;
  const results: File[] = [];
  for (const entry of entries) {
    progress("압축 푸는 중 · " + (results.length + 1) + " / " + entries.length);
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
          if (bytes > 100 * 1024 * 1024) {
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
