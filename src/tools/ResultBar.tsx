import { useContext } from "react";
import { createPortal } from "react-dom";
import { exportSlot } from "./workflow";
import { useState, useEffect, type ReactNode } from "react";
import { Download, ArrowRight, Copy, Share2, X } from "lucide-react";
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
  const filename = useFilename(file);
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

function useFilename(file: File) {
  const { name } = useContext(exportSlot);
  const ext = file.name.slice(file.name.lastIndexOf("."));
  const stem = name
    .trim()
    .replace(/[. ]+$/g, "")
    .replace(/[\\/:*?"<>|]/g, "_");
  return stem
    ? stem.toLowerCase().endsWith(ext.toLowerCase())
      ? stem
      : stem + ext
    : file.name;
}
// 폰에서는 사진첩 저장·메신저 보내기가 다운로드보다 자주 쓰여요.
// 파일 공유를 지원하는 기기에서만 보여요.
function ShareFile({ file }: { file: File }) {
  const filename = useFilename(file);
  const [shared, setShared] = useState<File>();
  useEffect(() => {
    let live = true;
    setShared(undefined);
    readable(file)
      .then((blob) => {
        const f = new File([blob], filename, { type: blob.type || file.type });
        if (live && navigator.canShare?.({ files: [f] })) setShared(f);
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [file, filename]);
  if (!shared) return null;
  return (
    <button
      type="button"
      className="mp-share"
      aria-label="공유"
      title="공유"
      onClick={() => {
        navigator.share({ files: [shared] }).catch(() => {});
      }}
    >
      <Share2 aria-hidden="true" />
      <span>공유</span>
    </button>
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
    <div className="mp-output" role="group" aria-label="내보내기">
      <div className="save-head">
        <strong>내보내기</strong>
        <button
          className="save-close"
          aria-label="내보내기 닫기"
          onClick={(e) =>
            e.currentTarget.closest<HTMLElement>(".mp-output")?.hidePopover()
          }
        >
          <X size={19} />
        </button>
      </div>
      {slot &&
        createPortal(
          <div className="mp-result">
            <div className="mp-downloads">
              <ShareFile file={file} />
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
      <button
        className="save-confirm"
        onClick={(e) => {
          const link = slot?.querySelector<HTMLAnchorElement>("a[download]");
          if (!link) return;
          link.click();
          e.currentTarget.closest<HTMLElement>(".mp-output")?.hidePopover();
        }}
      >
        <Download size={17} />
        {file.name.split(".").pop()?.toUpperCase()} 저장
      </button>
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
