import type { Effects } from "./effects";
import {
  examples,
  drafts,
  forget,
  remember,
  timelines,
  type Frame,
} from "./drafts";
import { useLayoutEffect, useRef, useState } from "react";
export type HistoryControls = {
  mode: string;
  active: boolean;
  undo: () => void;
  redo: () => void;
  canUndo: boolean;
  canRedo: boolean;
  frames: Frame[];
  at: number;
  go: (i: number) => void;
  loadCopy: (data: object) => void;
};
const labels: Record<string, string> = {
  files: "파일 구성",
  prefix: "일괄 파일 이름",
  palette: "팔레트",
  join: "이어붙이기 설정",
  file: "파일 변경",
  marks: "영역 편집",
  dpi: "해상도",
  pageFormat: "출력 형식",
  asPdf: "PDF 묶기",
  effects: "사진 편집",
  compress: "압축",
  numbered: "쪽 번호",
  range: "페이지 선택",
  ranges: "페이지 범위",
  turns: "사진 회전",
  angles: "페이지 회전",
  layout: "인쇄 설정",
  format: "저장 형식",
  targetKB: "목표 용량",
  quality: "품질",
  width: "가로 크기",
  separate: "분리 저장",
  input: "원문 편집",
  text: "내용 편집",
  find: "찾기",
  replacement: "바꾸기",
  sort: "줄 정렬",
  spaces: "공백 정리",
  unique: "중복 제거",
  skipBlank: "빈 줄 제거",
  pixels: "이미지 크기",
  ink: "코드 색상",
  level: "오류 복원",
  edge: "가장자리",
  soft: "경계 부드럽게",
  detail: "머리카락·잔털 보정",
  lines: "브러시 수정",
  bg: "배경색",
  area: "인식 영역",
  notes: "PDF 필기",
  lang: "인식 언어",
};
function action(field: string, current: object, before: object) {
  if (field === "effects" && "effects" in current && "effects" in before) {
    const next = current.effects as Effects,
      old = before.effects as Effects;
    if (next.turn !== old.turn) return "사진 회전 · " + next.turn + "°";
    if (next.crop !== old.crop) return "비율 자르기";
    if (next.mosaic !== old.mosaic) return "모자이크";
    if (next.stamp !== old.stamp) return "워터마크";
    if (next.tone !== old.tone) return "색 보정";
  }
  if (
    field === "marks" &&
    "marks" in current &&
    current.marks instanceof Map &&
    "marks" in before &&
    before.marks instanceof Map
  ) {
    for (const [file, mark] of current.marks) {
      const prev = before.marks.get(file);
      if (prev?.layers !== mark.layers) return "레이어 편집";
      if (prev?.crop !== mark.crop) return "자르기";
      if (prev?.mask !== mark.mask) return "모자이크";
      if (prev?.corners !== mark.corners) return "문서 스캔";
    }
  }
  return labels[field] || "설정 변경";
}
export function useEdits<T extends object>(
  current: T,
  restore: (s: T) => void,
  empty: boolean,
  session: { mode: string; resume: boolean; active: boolean },
): HistoryControls {
  const { mode, resume, active } = session;
  const initialized = useRef(false),
    previous = useRef(current),
    wasEmpty = useRef(empty),
    pending = useRef(false);
  const track = useRef<{ frames: Frame[]; at: number }>({ frames: [], at: -1 });
  const loadingCopy = useRef(false);
  const last = useRef({ field: "", time: 0 });
  const [, refresh] = useState(0);
  useLayoutEffect(() => {
    const first = !initialized.current;
    initialized.current = true;
    const sample = examples.get(mode);
    if (first && resume && sample && !drafts.has(mode)) {
      track.current = { frames: sample.frames, at: sample.at };
      pending.current = true;
      restore(sample.data as T);
      return;
    }
    if (first && resume && drafts.has(mode)) {
      const data = drafts.get(mode)!;
      track.current = timelines.get(mode) ?? {
        frames: [{ data, label: "복구한 작업" }],
        at: 0,
      };
      pending.current = true;
      restore(data as T);
      return;
    }
    const before = previous.current,
      started = wasEmpty.current;
    previous.current = current;
    wasEmpty.current = empty;
    const changes = Object.keys(current).filter(
      (k) => current[k as keyof T] !== before[k as keyof T],
    );
    const t = track.current;
    if (pending.current) {
      pending.current = false;
      last.current.field = "";
    } else if (!first && !changes.length) {
      loadingCopy.current = false;
      return;
    } else if (empty) {
      t.frames = [];
      t.at = -1;
      last.current.field = "";
      if (!started) forget(mode);
    } else if (first || started || t.at < 0) {
      t.frames = [{ data: current, label: "작업 시작" }];
      t.at = 0;
    } else {
      const field = changes[0],
        now = performance.now();
      const group =
        changes.length === 1 &&
        [
          "input",
          "text",
          "find",
          "replacement",
          "range",
          "quality",
          "width",
          "edge",
          "soft",
        ].includes(field) &&
        last.current.field === field &&
        now - last.current.time < 550;
      const label = loadingCopy.current
        ? "작업본 복원"
        : action(field, current, before);
      t.frames = t.frames.slice(0, t.at + (group ? 0 : 1));
      t.frames.push({ data: current, label });
      if (t.frames.length > 13) t.frames.shift();
      t.at = t.frames.length - 1;
      last.current = { field, time: now };
    }
    loadingCopy.current = false;
    if (!empty && "demo" in current && current.demo)
      examples.set(mode, { data: current, frames: t.frames, at: t.at });
    if (active && !empty) remember(mode, current, t.frames, t.at);
    refresh((n) => n + 1);
  });
  function go(i: number) {
    const t = track.current;
    if (!t.frames[i] || i === t.at) return;
    pending.current = true;
    t.at = i;
    restore(t.frames[i].data as T);
    refresh((n) => n + 1);
  }
  const { frames, at } = track.current;
  return {
    mode,
    active,
    frames,
    at,
    go,
    canUndo: at > 0,
    canRedo: at >= 0 && at < frames.length - 1,
    undo: () => go(track.current.at - 1),
    redo: () => go(track.current.at + 1),
    loadCopy(data) {
      last.current.field = "";
      loadingCopy.current = true;
      restore(data as T);
      refresh((n) => n + 1);
    },
  };
}
