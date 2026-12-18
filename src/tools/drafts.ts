import { useSyncExternalStore } from "react";
export type Send = (mode: string, files: File[], text?: string) => void;
export const archives = new Map<string, SavedItem>();
export const drafts = new Map<string, object>();
export const paused = new Map<string, File[]>();
export const recovered = new Set<string>();
export const copies = new Map<string, object>();
export type Frame = { data: object; label: string };
// Example edits must never enter the opt-in recovery database.
export const examples = new Map<
  string,
  { data: object; frames: Frame[]; at: number }
>();
export const timelines = new Map<string, { frames: Frame[]; at: number }>();
const listeners = new Set<() => void>();
let revision = 0;
function notify() {
  revision++;
  listeners.forEach((fn) => fn());
}
function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}
const key = "minopack:workspace:restore:v1";
function enabled() {
  try {
    return localStorage.getItem(key) === "on";
  } catch {
    return false;
  }
}
let on = enabled(),
  ready = !on,
  problem = "",
  writing = 0,
  busy = false;
export function useDesk() {
  useSyncExternalStore(subscribe, () => revision);
  return { on, ready, problem, writing, busy };
}
let database: Promise<IDBDatabase> | undefined;
function db() {
  return (database ??= new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open("minopack-workspace-v1", 1);
    req.onupgradeneeded = () => req.result.createObjectStore("drafts");
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  }));
}
type RecordData = {
  updated?: number;
  mode: string;
  current: object;
  copy?: object;
};
async function transaction(action: (s: IDBObjectStore) => void) {
  const database = await db();
  return new Promise<void>((resolve, reject) => {
    const tx = database.transaction("drafts", "readwrite");
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(tx.error);
    try {
      action(tx.objectStore("drafts"));
    } catch (e) {
      tx.abort();
      reject(e);
    }
  });
}
async function load() {
  try {
    await transaction((s) => {
      const req = s.getAll();
      req.onsuccess = () => {
        if (!enabled()) return;
        for (const { mode, current, copy } of (req.result as RecordData[]).sort(
          (a, b) => (a.updated ?? 0) - (b.updated ?? 0),
        )) {
          if (mode.startsWith("@")) {
            archives.set(mode.slice(1), current as SavedItem);
            continue;
          }
          drafts.set(mode, current);
          if (copy) copies.set(mode, copy);
          recovered.add(mode);
        }
      };
    });
  } catch {
    problem = "저장된 작업을 열지 못했어요. 브라우저 저장 권한을 확인하세요.";
  } finally {
    ready = true;
    notify();
  }
}
if (on) void load();
function write(mode: string) {
  if (!on || !enabled()) return;
  const current = mode.startsWith("@")
      ? archives.get(mode.slice(1))
      : drafts.get(mode),
    copy = copies.get(mode);
  writing++;
  notify();
  void transaction((s) => {
    if (!enabled()) return;
    if (current) s.put({ mode, current, copy, updated: Date.now() }, mode);
    else s.delete(mode);
  })
    .catch(() => {
      problem =
        "저장 공간이 부족하거나 저장이 차단됐어요. 결과를 다운로드하세요.";
    })
    .finally(() => {
      writing--;
      notify();
    });
}
export async function toggleRecovery() {
  if (busy) return;
  busy = true;
  notify();
  try {
    if (on) {
      await transaction((s) => {
        s.clear();
      });
      localStorage.removeItem(key);
      on = false;
    } else {
      localStorage.setItem(key, "pending");
      await transaction((s) => {
        s.clear();
        for (const [id, current] of archives)
          s.put({ mode: "@" + id, current }, "@" + id);
        let updated = Date.now() - drafts.size;
        for (const [mode, current] of drafts)
          s.put(
            { mode, current, copy: copies.get(mode), updated: updated++ },
            mode,
          );
      });
      try {
        localStorage.setItem(key, "on");
      } catch (error) {
        await transaction((s) => {
          s.clear();
        });
        throw error;
      }
      on = true;
    }
    problem = "";
  } catch {
    problem =
      "복구 설정을 바꾸지 못했어요. 기기 저장 공간과 권한을 확인하세요.";
  } finally {
    busy = false;
    notify();
  }
}
window.addEventListener("storage", (e) => {
  if ((e.key === key || e.key === null) && on && !enabled()) {
    on = false;
    notify();
  }
});
export function remember(
  mode: string,
  current: object,
  frames: Frame[],
  at: number,
) {
  const added = !drafts.has(mode);
  const restored = recovered.has(mode);
  examples.delete(mode);
  drafts.delete(mode);
  drafts.set(mode, current);
  timelines.set(mode, { frames, at });
  recovered.delete(mode);
  if (!restored || frames.length !== 1 || frames[0].label !== "복구한 작업")
    write(mode);
  if (added) notify();
}
export function checkpoint(mode: string) {
  const value = drafts.get(mode);
  if (value) copies.set(mode, value);
  write(mode);
  notify();
}
export function forget(mode: string) {
  examples.delete(mode);
  drafts.delete(mode);
  paused.delete(mode);
  timelines.delete(mode);
  copies.delete(mode);
  recovered.delete(mode);
  write(mode);
  notify();
}

// Named snapshots share the existing opt-in recovery database, not the active tool timeline.
export type SavedItem = {
  id: string;
  title: string;
  mode: string;
  data: object;
  cover?: File;
  route?: string;
};
export function saveItem(item: SavedItem) {
  archives.set(item.id, item);
  write("@" + item.id);
  notify();
}
export function removeItem(id: string) {
  archives.delete(id);
  write("@" + id);
  notify();
}
export function archiveCurrent(mode: string, title: string, cover?: File) {
  const data = drafts.get(mode);
  if (!data) return false;
  saveItem({
    id: crypto.randomUUID(),
    title,
    mode,
    cover,
    data,
    route: location.hash,
  });
  return true;
}
export function openItem(item: SavedItem) {
  const prev = drafts.get(item.mode);
  if (
    prev &&
    prev !== item.data &&
    !confirm("같은 도구의 현재 작업을 이 보관본으로 바꿀까요?")
  )
    return false;
  copies.delete(item.mode);
  paused.delete(item.mode);
  remember(
    item.mode,
    item.data,
    [{ label: "보관본 열기", data: item.data }],
    0,
  );
  return true;
}
