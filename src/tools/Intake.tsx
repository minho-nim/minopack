import { createPortal } from "react-dom";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, Files, FileInput, X } from "lucide-react";
import "./intake.css";

export type Parcel = { mode: string; files: File[]; text: string };
type Input = { files: File[]; text: string; error?: string };
const supported = ["image/png", "image/jpeg", "image/webp"];
function choices({ files, text }: Input) {
  if (text)
    return [
      ["text", "텍스트 정리"],
      ["qr", "QR 코드 만들기"],
    ];
  if (files.length === 1)
    for (const [ext, label] of [
      ["csv", "CSV 편집기"],
      ["json", "JSON 편집기"],
      ["zip", "ZIP 압축·해제"],
    ])
      if (files[0].name.toLowerCase().endsWith("." + ext))
        return [[ext, label]];
  const images = files.filter(
    (f) =>
      supported.includes(f.type) || /\.(jpe?g|png|webp|hei[cf])$/i.test(f.name),
  );
  const pdfs = files.filter((f) => /\.pdf$/i.test(f.name));
  if (files.length === 1 && /\.xlsx$/i.test(files[0].name))
    return [["xlsx-to-pdf", "Excel → PDF"]];
  if (images.length === files.length && files.length)
    return [
      ["image", "이미지 편집·압축"],
      ["photos", "압축 후 PDF로 묶기"],
      ["scan", "여러 장 스캔"],
      ...(files.length === 1
        ? [
            ["cutout", "배경 제거"],
            ["ocr", "글자 추출 · OCR"],
            ["qr", "QR 코드 읽기"],
          ]
        : []),
    ];
  if (pdfs.length === files.length && files.length)
    return files.length === 1
      ? [
          ["split", "PDF 편집·압축"],
          ["merge", "다른 PDF와 합치기"],
        ]
      : [["merge", "PDF 합치기"]];
  if (
    images.length &&
    pdfs.length &&
    images.length + pdfs.length === files.length
  )
    return [["photos", "사진 압축 → PDF 변환 → 병합"]];
  return files.length ? [["zip", "ZIP 압축·해제"]] : [];
}

export function Intake({ start }: { start: (data: Parcel) => void }) {
  const [data, set] = useState<Input>();
  const [staged, stage] = useState<Input>();
  const [over, drag] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  const epoch = useRef(0);
  async function receive(files: File[], text = "", desk = false) {
    const id = ++epoch.current;
    const input: Input = { files, text: files.length ? "" : text };
    if (
      files.length > 30 ||
      files.reduce((sum, f) => sum + f.size, 0) > 50 * 1024 * 1024
    )
      input.error = "파일 30개, 합계 50MB까지 선택해 주세요.";
    else if (files.length === 1 && /\.txt$/i.test(files[0].name)) {
      if (files[0].size > 1024 * 1024)
        input.error = "텍스트 파일은 1MB까지 열 수 있어요.";
      else
        try {
          input.text = await files[0].text();
        } catch {
          input.error = "문서를 읽을 수 없어요.";
        }
    }
    if (epoch.current !== id) return;
    if (!choices(input).length && !input.error)
      input.error =
        "JPG, PNG, WebP, HEIC, PDF, XLSX 또는 TXT 파일을 선택해 주세요.";
    if (desk && !input.error) stage(input);
    else set(input);
  }
  useEffect(() => {
    const blocked = () =>
      document.querySelector("dialog[open]") ||
      document.querySelector(".topbar[data-window] ~ .mp-tools .mp-work");
    function paste(e: ClipboardEvent) {
      if (
        blocked() ||
        e.defaultPrevented ||
        (e.target as Element)?.closest?.("input,textarea,[contenteditable]")
      )
        return;
      const d = e.clipboardData;
      if (!d) return;
      const text = d.getData("text/plain");
      if (text || d.files.length) {
        e.preventDefault();
        receive(Array.from(d.files), text);
      }
    }
    function move(e: DragEvent) {
      if (!e.dataTransfer?.types.includes("Files") || blocked()) return;
      e.preventDefault();
      drag(true);
    }
    function leave(e: DragEvent) {
      if (!e.relatedTarget) drag(false);
    }
    function drop(e: DragEvent) {
      drag(false);
      if (!e.dataTransfer?.files.length || blocked()) return;
      e.preventDefault();
      receive(Array.from(e.dataTransfer.files));
    }
    const pick = () => picker.current?.click();
    window.addEventListener("paste", paste);
    window.addEventListener("dragover", move);
    window.addEventListener("drop", drop);
    window.addEventListener("dragleave", leave);
    window.addEventListener("mino-pick", pick);
    return () => {
      epoch.current++;
      window.removeEventListener("paste", paste);
      window.removeEventListener("dragover", move);
      window.removeEventListener("drop", drop);
      window.removeEventListener("dragleave", leave);
      window.removeEventListener("mino-pick", pick);
    };
  }, []);
  useEffect(() => {
    if (data) dialog.current?.showModal();
  }, [data]);
  const moved = useRef(false);
  const pointer = useRef<{ x: number; y: number } | undefined>(undefined);
  const [offset, shift] = useState({ x: 0, y: 0 });
  function open() {
    set(staged);
    stage(undefined);
  }
  return (
    <>
      <input
        hidden
        ref={picker}
        type="file"
        multiple
        accept=".png,.jpg,.jpeg,.webp,.heic,.heif,.txt,.pdf,.xlsx,.json,.csv,.zip"
        onChange={(e) => {
          receive(
            Array.from(e.target.files ?? []),
            "",
            document.body.classList.contains("at-desk"),
          );
          e.target.value = "";
        }}
      />
      {over && (
        <div className="mp-hover">
          <Files />
          여기에 놓으면 도구를 추천해요
        </div>
      )}
      {staged &&
        createPortal(
          <div className="mp-stage">
            <button
              style={{
                transform: "translate(" + offset.x + "px," + offset.y + "px)",
              }}
              onPointerDown={(e) => {
                moved.current = false;
                e.currentTarget.setPointerCapture(e.pointerId);
                pointer.current = { x: e.clientX, y: e.clientY };
              }}
              onPointerMove={(e) => {
                const p = pointer.current;
                if (p) shift({ x: e.clientX - p.x, y: e.clientY - p.y });
              }}
              onPointerCancel={() => {
                pointer.current = undefined;
                shift({ x: 0, y: 0 });
              }}
              onPointerUp={(e) => {
                const p = pointer.current;
                if (!p) return;
                moved.current =
                  Math.hypot(e.clientX - p.x, e.clientY - p.y) > 8;
                const screen = document
                  .querySelector(".desk-screen")
                  ?.getBoundingClientRect();
                pointer.current = undefined;
                shift({ x: 0, y: 0 });
                if (
                  screen &&
                  e.clientX >= screen.left &&
                  e.clientX <= screen.right &&
                  e.clientY >= screen.top &&
                  e.clientY <= screen.bottom
                )
                  open();
              }}
              onClick={(e) => {
                if (!e.detail || !moved.current) open();
              }}
            >
              <Files />
              파일 {staged.files.length}개 · 모니터로 끌거나 눌러 열기
            </button>
            <button aria-label="파일 치우기" onClick={() => stage(undefined)}>
              <X />
            </button>
          </div>,
          document.body,
        )}

      <dialog ref={dialog} className="mp-intake" onClose={() => set(undefined)}>
        {data && (
          <>
            <div>
              <FileInput />
              <strong>작업할 도구 선택</strong>
              <button aria-label="닫기" onClick={() => dialog.current?.close()}>
                <X />
              </button>
            </div>
            <p>
              {data.error ||
                (data.files.length
                  ? data.files[0].name +
                    (data.files.length > 1
                      ? " 외 " + (data.files.length - 1) + "개"
                      : "")
                  : "붙여넣은 텍스트")}
            </p>
            {!data.error &&
              choices(data).map(([mode, label]) => (
                <button
                  key={mode}
                  onClick={async () => {
                    const {drafts} = await import("./drafts");
                    if (drafts.has(mode) && !confirm("기존 작업을 새 내용으로 바꿀까요?")) return;
                    dialog.current?.close();
                    start({ mode, files: data.files, text: data.text });
                  }}
                >
                  {label}
                  <ArrowRight />
                </button>
              ))}
            <small>이 기기에서만 처리해요.</small>
          </>
        )}
      </dialog>
    </>
  );
}
