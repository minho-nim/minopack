import { useRef, useState } from "react";
import { Archive, Trash2, X } from "lucide-react";
import { projectFile, type Project } from "./project";

type Item = { id: string; name: string; date: number; size: number };
async function transaction<T>(
  write: boolean,
  run: (meta: IDBObjectStore, files: IDBObjectStore) => IDBRequest<T>,
) {
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open("minopack-layer-library", 1);
    req.onupgradeneeded = () => {
      req.result.createObjectStore("meta");
      req.result.createObjectStore("files");
    };
    req.onerror = () => reject(req.error);
    req.onsuccess = () => resolve(req.result);
  });
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction(
        ["meta", "files"],
        write ? "readwrite" : "readonly",
      );
      tx.onabort = () => reject(tx.error);
      try {
        const request = run(tx.objectStore("meta"), tx.objectStore("files"));
        tx.oncomplete = () => resolve(request.result);
      } catch (error) {
        tx.abort();
        reject(error);
      }
    });
  } finally {
    db.close();
  }
}
export function Shelf({
  project,
  restore,
}: {
  project?: Project;
  restore?: (file: File) => void;
}) {
  const modal = useRef<HTMLDialogElement>(null);
  const [items, list] = useState<Item[]>([]),
    [busy, wait] = useState(false),
    [error, warn] = useState(""),
    [saved, report] = useState("");
  async function task(fn: () => Promise<void>) {
    wait(true);
    warn("");
    try {
      await fn();
    } catch {
      warn(
        "보관함을 사용할 수 없어요. 브라우저의 저장 권한과 남은 공간을 확인하세요.",
      );
    } finally {
      wait(false);
    }
  }
  async function refresh() {
    const rows: Item[] = await transaction(false, (m) => m.getAll());
    list(rows.sort((a, b) => b.date - a.date));
  }
  return (
    <>
      <button
        className={project ? "" : "mp-action"}
        title={project ? "이 브라우저 안에 보관해요" : undefined}
        onClick={() => {
          report("");
          modal.current?.showModal();
          void task(refresh);
        }}
      >
        <Archive />
        {project ? "보관함에 넣기" : "보관함에서 열기"}
      </button>
      <dialog
        ref={modal}
        className="ly-shelf"
        aria-label="프로젝트 보관함"
        onCancel={(e) => {
          if (busy) e.preventDefault();
        }}
      >
        <div className="mp-bar">
          <h2>프로젝트 보관함</h2>
          <button
            aria-label="보관함 닫기"
            disabled={busy}
            onClick={() => modal.current?.close()}
          >
            <X />
          </button>
        </div>
        <p>
          이 브라우저에만 원본과 가린 부분까지 저장해요. 사이트 데이터를 지우면
          사라지니 중요한 작업은 .mino 파일로도 저장하세요.
        </p>
        {project && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const name = String(
                new FormData(e.currentTarget).get("name"),
              ).trim();
              if (!name) {
                warn("프로젝트 이름을 입력하세요.");
                return;
              }
              void task(async () => {
                const file = projectFile(project),
                  id = crypto.randomUUID();
                await transaction(true, (m, f) => {
                  m.add({ id, name, date: Date.now(), size: file.size }, id);
                  return f.add(file, id);
                });
                report(name + " 보관 완료");
                await refresh();
              });
            }}
          >
            <input
              aria-label="프로젝트 이름"
              name="name"
              maxLength={64}
              required
              defaultValue={project.file.name
                .replace(/\.[^.]+$/, "")
                .slice(0, 64)}
            />
            <button type="submit" disabled={busy}>
              새로 보관
            </button>
          </form>
        )}
        <div role="status">{busy ? "불러오는 중…" : saved}</div>
        {error && <p role="alert">{error}</p>}
        {!items.length && !busy && !error && (
          <p>
            아직 보관한 프로젝트가 없어요. 레이어 편집에서 ‘보관함에 넣기’를
            선택하세요.
          </p>
        )}
        {items.map((row) => (
          <div key={row.id} className="ly-item">
            <div>
              <strong>{row.name}</strong>
              <small>
                {new Date(row.date).toLocaleString("ko-KR")} ·{" "}
                {(row.size / 1048576).toFixed(2)} MB
              </small>
            </div>
            {restore && (
              <button
                disabled={busy}
                onClick={() =>
                  void task(async () => {
                    const file = await transaction(false, (_, f) =>
                      f.get(row.id),
                    );
                    if (!file) throw Error();
                    modal.current?.close();
                    restore(file);
                  })
                }
              >
                열기
              </button>
            )}
            <button
              aria-label={row.name + " 삭제"}
              disabled={busy}
              onClick={() => {
                if (confirm(row.name + " 프로젝트를 이 기기에서 삭제할까요?"))
                  void task(async () => {
                    await transaction(true, (m, f) => {
                      m.delete(row.id);
                      return f.delete(row.id);
                    });
                    report("삭제했어요.");
                    await refresh();
                  });
              }}
            >
              <Trash2 />
            </button>
          </div>
        ))}
      </dialog>
    </>
  );
}
