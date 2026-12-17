import { useState, useEffect } from "react";
import {
  Copy,
  Pencil,
  Trash2,
  ChevronRight,
  Check,
  FolderOpen,
} from "lucide-react";
import {
  archives,
  saveItem,
  openItem,
  removeItem,
  archiveCurrent,
  useDesk,
  type SavedItem,
} from "./drafts";
import { ToolIcon, toolsByMode } from "./ToolIcon";
import { scaled } from "./visionEngine";
function Thumbnail({ item }: { item: SavedItem }) {
  const [url, set] = useState("");
  useEffect(() => {
    let live = true;
    const file = item.cover;
    if (!file) return;
    async function render(f: File) {
      if (f.type.startsWith("image/"))
        return (await scaled(f, 144)).toDataURL();
      if (f.type !== "application/pdf") return "";
      const pdf = await import("pdfjs-dist/legacy/build/pdf.mjs");
      pdf.GlobalWorkerOptions.workerSrc = new URL(
        "pdfjs-dist/legacy/build/pdf.worker.min.mjs",
        import.meta.url,
      ).href;
      const doc = await pdf.getDocument({
        data: await f.arrayBuffer(),
        disableAutoFetch: true,
        useWorkerFetch: false,
      }).promise;
      try {
        const p = await doc.getPage(1),
          view = p.getViewport({ scale: 1 }),
          viewport = p.getViewport({
            scale: 144 / Math.max(view.width, view.height),
          });
        const canvas = document.createElement("canvas");
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        await p.render({ canvas, viewport }).promise;
        return canvas.toDataURL();
      } finally {
        await doc.destroy();
      }
    }
    void render(file)
      .then((src) => {
        if (live) set(src);
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [item.cover]);
  return url ? <img src={url} alt="" /> : <ToolIcon name={item.mode} />;
}
export function Cabinet({
  resume,
}: {
  resume: (mode: string, route?: string) => void;
}) {
  const { on, problem } = useDesk();
  const [editing, set] = useState(""),
    [title, rename] = useState(""),
    [msg, say] = useState("");
  if (!archives.size) return null;
  return (
    <div role="region" className="mp-cabinet" aria-label="작업 보관함">
      <h2>
        <FolderOpen size={18} /> 작업 보관함 <small>{archives.size}</small>
      </h2>
      <small role="status">
        {problem ||
          msg ||
          (on
            ? "이 기기에 저장 중인 보관본이에요."
            : "이 탭에서만 유지돼요. 새로고침하면 사라져요.")}
      </small>
      <div className="saved-list">
        {Array.from(archives.values())
          .reverse()
          .map((item) => (
            <div key={item.id} className="saved-item">
              {item.id === editing ? (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!title.trim()) return;
                    saveItem({ ...item, title: title.trim() });
                    set("");
                    say("이름을 변경했어요.");
                  }}
                >
                  <input
                    autoFocus
                    aria-label="작업 이름"
                    maxLength={60}
                    value={title}
                    onChange={(e) => rename(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Escape") set("");
                    }}
                  />
                  <button aria-label="이름 적용">
                    <Check size={16} />
                  </button>
                  <button type="button" onClick={() => set("")}>
                    취소
                  </button>
                </form>
              ) : (
                <>
                  <button
                    className="saved-open"
                    aria-label={item.title + " 이어하기"}
                    onClick={() => {
                      if (!openItem(item)) return;
                      resume(item.mode, item.route);
                    }}
                  >
                    <Thumbnail item={item} />
                    <span>
                      {item.title}
                      <small>{toolsByMode.get(item.mode)?.name}</small>
                    </span>
                    <ChevronRight size={15} />
                  </button>
                  <button
                    aria-label={item.title + " 이름 변경"}
                    onClick={() => {
                      set(item.id);
                      rename(item.title);
                    }}
                  >
                    <Pencil size={16} />
                  </button>
                  <button
                    aria-label={item.title + " 복제"}
                    onClick={() => {
                      saveItem({
                        ...item,
                        id: crypto.randomUUID(),
                        title: item.title + " 복사본",
                      });
                      say("복사본을 만들었어요.");
                    }}
                  >
                    <Copy size={16} />
                  </button>
                  <button
                    aria-label={item.title + " 삭제"}
                    onClick={() => {
                      if (confirm(item.title + " 보관본을 삭제할까요?")) {
                        removeItem(item.id);
                        say("보관본을 삭제했어요.");
                      }
                    }}
                  >
                    <Trash2 size={16} />
                  </button>
                </>
              )}
            </div>
          ))}
      </div>
    </div>
  );
}
export function SaveItem({
  mode,
  file,
  disabled,
}: {
  mode: string;
  file?: File;
  disabled: boolean;
}) {
  const [name, set] = useState(""),
    [msg, say] = useState("");
  const { on, problem } = useDesk();
  return (
    <div className="save-entry">
      <input
        aria-label="보관할 작업 이름"
        maxLength={60}
        placeholder={file?.name || "작업 이름"}
        value={name}
        onChange={(e) => set(e.target.value)}
      />
      <button
        disabled={disabled}
        onClick={() => {
          if (
            archiveCurrent(
              mode,
              name.trim() ||
                file?.name ||
                toolsByMode.get(mode)?.name ||
                "작업",
              file,
            )
          ) {
            say(
              on
                ? "도구 홈 보관함에 추가했어요."
                : "도구 홈 보관함에 추가했어요. 이 탭을 닫거나 새로고침하면 사라져요.",
            );
            set("");
          }
        }}
      >
        보관함에 추가
      </button>
      <small role="status">{problem || msg}</small>
    </div>
  );
}
