import { useContext } from "react";
import { createPortal } from "react-dom";
import { exportSlot } from "./workflow";
import { useState, useEffect, type ReactNode } from "react";
import { Download, ArrowRight, Copy } from "lucide-react";
import { readable } from "./photo";
export function size(n: number) {
  return n >= 1048576
    ? (n / 1048576).toFixed(2) + " MB"
    : Math.ceil(n / 1024) + " KB";
}
export function FileView({
  file,
  download = false,
}: {
  file: File;
  download?: boolean;
}) {
  const { name } = useContext(exportSlot);
  const ext = file.name.slice(file.name.lastIndexOf("."));
  const stem = name
    .trim()
    .replace(/[. ]+$/g, "")
    .replace(/[\\/:*?"<>|]/g, "_");
  const filename = stem
    ? stem.toLowerCase().endsWith(ext.toLowerCase())
      ? stem
      : stem + ext
    : file.name;
  const [url, set] = useState("");
  useEffect(() => {
    let live = true,
      u = "";
    set("");
    readable(file)
      .then((blob) => {
        if (live) set((u = URL.createObjectURL(blob)));
      })
      .catch(() => {});
    return () => {
      live = false;
      if (u) URL.revokeObjectURL(u);
    };
  }, [file]);
  return (
    <>
      {!download && url && file.type.startsWith("image/") && (
        <img src={url} alt={file.name} />
      )}
      {url && download && (
        <a href={url} download={filename} title={filename}>
          <Download aria-hidden="true" />{" "}
          {file.name.split(".").pop()?.toUpperCase()} 다운로드
        </a>
      )}
    </>
  );
}

export function ResultBar({
  file,
  alternate,
  summary,
  children,
  text,
}: {
  file: File;
  alternate?: File;
  summary: ReactNode;
  children: ReactNode;
  text?: string;
}) {
  const { slot, name, rename } = useContext(exportSlot);
  const [notice, say] = useState("");
  useEffect(() => say(""), [text]);
  return (
    <div className="mp-output">
      {slot &&
        createPortal(
          <div className="mp-result">
            <div className="mp-downloads">
              <FileView file={file} download />
            </div>
          </div>,
          slot,
        )}
      <div className="mp-export">
        <label className="mp-filename">
          <span>저장 이름</span>
          <input
            type="text"
            aria-label="저장 파일 이름"
            placeholder={file.name.replace(/\.[^.]+$/, "")}
            maxLength={80}
            value={name}
            onChange={(e) => rename(e.target.value)}
          />
          <span>{file.name.slice(file.name.lastIndexOf("."))}</span>
        </label>
        <small className="mp-summary">{summary}</small>
        <div className="mp-downloads">
          {text !== undefined && (
            <button
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(text);
                  say("복사했어요.");
                } catch {
                  say("글을 선택해 복사하세요.");
                }
              }}
            >
              <Copy aria-hidden="true" />
              복사
            </button>
          )}
          {alternate && <FileView file={alternate} download />}
        </div>
      </div>
      {notice && <small role="status">{notice}</small>}
      <div className="mp-follow" role="group" aria-label="이어서 작업">
        {children}
      </div>
    </div>
  );
}
export function NextStep({
  children,
  onClick,
  disabled = false,
}: {
  children: ReactNode;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <button className="mp-next" disabled={disabled} onClick={onClick}>
      {children}
      <ArrowRight aria-hidden="true" />
    </button>
  );
}
