import { pdfModes } from "../data";
import { SaveItem } from "./Archive";
import { useState, useRef, useEffect, createContext, useContext } from "react";
import {
  History,
  FolderOpen,
  HardDrive,
  ArrowLeft,
  X,
  Download,
  Check,
  MoreHorizontal,
  RotateCcw,
} from "lucide-react";
import { checkpoint, copies, drafts, useDesk, toggleRecovery } from "./drafts";
import { toolsByMode } from "./ToolIcon";
import type { HistoryControls } from "./history";
import { size } from "./ResultBar";

// 다른 도구에서 열어 둔 작업으로 돌아가는 길. 예전에는 제목 아래 탭 줄로
// 보였지만, 지금은 ⋯ 메뉴 안의 "열어 둔 작업"으로 모았어요.
export const workSwitch = createContext<{
  mode: string;
  open: (key: string) => void;
} | null>(null);
function useOtherWork() {
  useDesk();
  const work = useContext(workSwitch);
  if (!work) return { others: [] as string[], open: () => {} };
  const { mode, open } = work;
  const others = [...drafts.keys()]
    .reverse()
    .filter(
      (k) =>
        k !== mode &&
        toolsByMode.has(k) &&
        !(pdfModes.includes(mode) && pdfModes.includes(k)),
    );
  return { others, open };
}

export function Recovery() {
  const { busy, on, problem, writing } = useDesk();
  return (
    <div className="desk-storage">
      <p>
        열어 둔 모든 도구의 원본 파일과 입력 내용, 적용한 설정과 보관한 작업본을
        이 기기에 저장해요. 같은 브라우저를 쓰는 사람이 볼 수 있어요.
      </p>
      <p>
        도구마다 마지막 작업 하나를 복구해요. 변경 기록은 이 탭에서만 유지돼요.
        끄면 저장한 복구본을 지우고 현재 탭의 작업은 유지해요.
      </p>
      <button
        className="desk-primary"
        disabled={busy}
        onClick={() => {
          if (
            !on ||
            window.confirm(
              "이 기기의 복구본을 모두 삭제하고 자동 복구를 끌까요?",
            )
          )
            void toggleRecovery();
        }}
      >
        {on ? "자동 복구 끄고 삭제" : "자동 복구 켜기"}
      </button>
      <p role="status">
        {problem ||
          (busy
            ? "설정 변경 중…"
            : on
              ? writing
                ? "저장 중…"
                : "자동 복구 켜짐"
              : "자동 복구 꺼짐")}
      </p>
    </div>
  );
}
function download(file: File) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(file);
  link.download = file.name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 30000);
}
function FileShelf({
  edits,
  sources,
  results,
  close,
  locked,
}: {
  edits: HistoryControls;
  sources: File[];
  results: File[];
  close: () => void;
  locked: boolean;
}) {
  const { mode } = edits;
  const copy = copies.get(mode);
  const [busy, setBusy] = useState(false),
    [note, say] = useState("");
  const entries = [
    ...sources.map((file) => ({ file, group: "원본" })),
    ...results.map((file) => ({ file, group: "결과" })),
  ];
  const [skip, omit] = useState<number[]>([]);
  const selected = entries.filter((_, i) => !skip.includes(i));
  async function archive() {
    setBusy(true);
    say("");
    try {
      const { default: Zip } = await import("jszip");
      const zip = new Zip();
      selected.forEach(({ file, group }, i) =>
        zip.file(
          group + "/" + (i + 1) + "-" + file.name.replace(/[\\/]/g, "_"),
          file,
        ),
      );
      const blob = await zip.generateAsync({ type: "blob" });
      download(
        new File([blob], "작업 파일.zip", { type: "application/zip" }),
      );
    } catch {
      say("압축을 마치지 못했어요. 파일을 나눠서 저장하세요.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <SaveItem
        mode={mode}
        disabled={locked || !edits.active || !drafts.has(mode)}
        file={
          results.find(
            (f) => f.type.startsWith("image/") || f.type === "application/pdf",
          ) ?? sources[0]
        }
      />
      <div className="desk-copy">
        <strong>작업본</strong>
        <button
          disabled={locked || !edits.active || !drafts.has(mode)}
          onClick={() => {
            if (copy && !window.confirm("기존 작업본을 현재 상태로 바꿀까요?"))
              return;
            checkpoint(mode);
            say("작업본을 보관했어요.");
          }}
        >
          {copy ? "다시 보관" : "현재 상태 보관"}
        </button>
        {copy && (
          <button
            disabled={locked}
            onClick={() => {
              edits.loadCopy(copy);
              close();
            }}
          >
            작업본 복원
          </button>
        )}
      </div>
      <small>
        {!edits.active
          ? "내 파일을 열거나 내용을 입력하면 작업본을 보관할 수 있어요."
          : "이 작업본은 다시 보관하면 교체돼요. 비우기를 눌러도 이름을 붙여 보관함에 추가한 작업은 남아요."}
      </small>
      {entries.map(({ file, group }, i) => (
        <div className="desk-entry" key={i}>
          <label>
            <input
              type="checkbox"
              checked={!skip.includes(i)}
              onChange={(e) =>
                omit(
                  e.target.checked ? skip.filter((n) => n !== i) : [...skip, i],
                )
              }
            />
            <span>
              {file.name}
              <small>
                {group} · {size(file.size)}
              </small>
            </span>
          </label>
          <button
            aria-label={file.name + " 다운로드"}
            onClick={() => download(file)}
          >
            <Download />
          </button>
        </div>
      ))}
      {entries.length > 0 && (
        <button
          className="desk-primary"
          disabled={!selected.length || busy}
          onClick={archive}
        >
          {busy ? "압축 중…" : "선택한 " + selected.length + "개 ZIP 저장"}
        </button>
      )}
      <p role="status">{note}</p>
    </>
  );
}

export function DeskActions({
  edits,
  locked,
  sources = [],
  results = [],
  onClear,
}: {
  edits: HistoryControls;
  locked: boolean;
  sources?: File[];
  results?: File[];
  onClear?: () => void;
}) {
  const { on, problem, writing } = useDesk();
  const { others, open } = useOtherWork();
  const dialog = useRef<HTMLDialogElement>(null);
  const menu = useRef<HTMLDetailsElement>(null);
  const [tab, show] = useState("");
  useEffect(() => {
    if (tab) dialog.current?.showModal();
  }, [tab]);
  useEffect(() => {
    // 메뉴 밖을 누르면 닫아요.
    function away(e: PointerEvent) {
      if (menu.current?.open && !menu.current.contains(e.target as Node))
        menu.current.open = false;
    }
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, []);
  const close = () => dialog.current?.close();
  const items = [
    ["변경 기록", History],
    ["파일", FolderOpen],
    ["자동 복구", HardDrive],
  ] as const;
  return (
    <>
      <details
        className="desk-more"
        ref={menu}
        onKeyDown={(e) => {
          if (e.key === "Escape" && menu.current?.open) {
            menu.current.open = false;
            menu.current.querySelector("summary")?.focus();
          }
        }}
      >
        <summary aria-label="작업 메뉴" title="변경 기록 · 파일 · 비우기">
          <MoreHorizontal aria-hidden="true" />
          {others.length > 0 && <span className="desk-badge">{others.length}</span>}
        </summary>
        <div className="desk-menu">
          <div className="desk-actions">
            {items.map(([name, Icon]) => (
              <button
                key={name}
                data-desk={name}
                aria-haspopup="dialog"
                onClick={() => {
                  if (menu.current) menu.current.open = false;
                  show(name);
                }}
              >
                <Icon />
                {name}
                {name === "자동 복구" && (
                  <small>
                    {problem ? "오류" : on ? (writing ? "저장 중" : "켬") : "끔"}
                  </small>
                )}
              </button>
            ))}
          </div>
          {onClear && (
            <div className="desk-actions desk-clear">
              <button
                disabled={locked}
                onClick={() => {
                  if (menu.current) menu.current.open = false;
                  onClear();
                }}
              >
                <RotateCcw />
                작업 비우기
              </button>
            </div>
          )}
          {others.length > 0 && (
            <nav className="desk-tabs" aria-label="열어 둔 작업">
              <small>열어 둔 작업</small>
              {others.map((k) => (
                <button
                  key={k}
                  onClick={() => {
                    if (menu.current) menu.current.open = false;
                    open(k);
                  }}
                >
                  <ArrowLeft />
                  {toolsByMode.get(k)?.name}
                </button>
              ))}
            </nav>
          )}
        </div>
      </details>
      <dialog
        ref={dialog}
        aria-label={tab}
        className="desk-dialog"
        onClose={() => show("")}
      >
        <div className="desk-heading">
          <strong>{tab}</strong>
          <button onClick={close} aria-label="패널 닫기">
            <X />
          </button>
        </div>
        {tab === "자동 복구" ? (
          <Recovery />
        ) : tab === "파일" ? (
          <FileShelf
            edits={edits}
            locked={locked}
            sources={sources}
            results={results}
            close={close}
          />
        ) : (
          tab && (
            <>
              <p>
                {locked
                  ? "편집을 적용하거나 취소한 뒤 이동할 수 있어요."
                  : "최근 13단계까지 돌아갈 수 있어요. 이전 단계에서 편집하면 이후 기록이 사라져요."}
              </p>
              {!edits.frames.length && (
                <p>작업을 시작하면 기록이 여기에 표시돼요.</p>
              )}
              {edits.frames.map((f, i) => (
                <button
                  key={i}
                  className="desk-step"
                  aria-current={i === edits.at ? "step" : undefined}
                  disabled={locked}
                  onClick={() => {
                    edits.go(i);
                    close();
                  }}
                >
                  {i + 1}. {f.label}
                  {i === edits.at && <Check />}
                </button>
              ))}
            </>
          )
        )}
      </dialog>
    </>
  );
}
