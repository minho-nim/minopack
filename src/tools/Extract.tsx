import { useState, useEffect } from "react";
export function Extract({ file }: { file: File }) {
  const [status, say] = useState("");
  const [job, start] = useState<AbortController>();
  useEffect(() => {
    say("");
    start(undefined);
  }, [file]);
  useEffect(() => () => job?.abort(), [job]);
  async function save() {
    const ctrl = new AbortController();
    start(ctrl);
    say("이미지 추출 중…");
    try {
      const blob = await (
        await import("./pdfExtras")
      ).extract(file, ctrl.signal);
      if (ctrl.signal.aborted) return;
      const a = document.createElement("a");
      a.download = "images.zip";
      a.href = URL.createObjectURL(blob);
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 30000);
      say("이미지 ZIP을 만들었어요.");
    } catch (e) {
      if (!ctrl.signal.aborted)
        say(
          e instanceof Error && /[가-힣]/.test(e.message)
            ? e.message
            : "이미지를 읽지 못했어요.",
        );
    } finally {
      if (!ctrl.signal.aborted) start(undefined);
    }
  }
  return (
    <>
      <button className="mp-action" disabled={!!job} onClick={save}>
        원본 PDF의 이미지 추출 · ZIP
      </button>
      <small role="status">{status}</small>
    </>
  );
}
