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
        <a href={url} download={file.name}>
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
  const [notice, say] = useState("");
  useEffect(() => say(""), [text]);
  return (
    <div className="mp-result">
      <div className="mp-export">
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
          <FileView file={file} download />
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
