import { cleanTone, type Tone } from "./tone";
import { useState } from "react";
import { original, type Effects } from "./effects";
export type Recipe = {
  tone?: Tone;
  turn?: number;
  mosaic?: string;
  asPdf?: boolean;
  numbered?: boolean;
  format: string;
  width: string;
  quality: number;
  targetKB: number;
  crop: string;
};
const key = "minopack:tools:recipes:1";
const defaults: Recipe[] = [
  { format: "jpeg", width: "", quality: 82, targetKB: 500, crop: "full" },
  { format: "jpeg", width: "413", quality: 92, targetKB: 0, crop: "id" },
  { format: "webp", width: "1280", quality: 80, targetKB: 0, crop: "full" },
];
export function Presets({
  current,
  apply,
}: {
  current: Recipe;
  apply: (r: Recipe) => void;
}) {
  const [slots, update] = useState<(Recipe | null)[]>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(key) || "[]");
      return [0, 1, 2].map((i) => {
        const r = saved[i];
        return r &&
          ["jpeg", "png", "webp"].includes(r.format) &&
          ["full", "wide", "id", "square"].includes(r.crop) &&
          /^\d{0,5}$/.test(r.width) &&
          +r.width <= 16000 &&
          [0, 100, 300, 500, 1000, 2000].includes(r.targetKB) &&
          Number.isInteger(r.quality) &&
          r.quality >= 10 &&
          r.quality <= 100
          ? {
              width: r.width,
              tone: cleanTone(r.tone),
              format: r.format,
              quality: r.quality,
              crop: r.crop,
              targetKB: r.targetKB,
              turn: [0, 90, 180, 270].includes(r.turn) ? r.turn : 0,
              mosaic: ["off", "top", "middle", "bottom", "all"].includes(
                r.mosaic,
              )
                ? r.mosaic
                : "off",
              asPdf: r.asPdf === true,
              numbered: r.numbered === true,
            }
          : null;
      });
    } catch {
      return [null, null, null];
    }
  });
  const [note, say] = useState("");
  function write(i: number, r: Recipe | null) {
    const next = slots.slice();
    next[i] = r;
    try {
      localStorage.setItem(key, JSON.stringify(next));
      update(next);
      say(r ? "설정을 저장했어요." : "설정을 지웠어요.");
    } catch {
      say("이 기기에 저장할 수 없어요.");
    }
  }
  return (
    <details className="mp-extra">
      <summary>프리셋</summary>
      <div className="mp-presets">
        {["제출용 500KB", "증명사진 7:9", "웹용 1280px"].map((label, i) => (
          <button key={i} onClick={() => apply(defaults[i])}>
            {label}
          </button>
        ))}
      </div>
      <small>
        색 보정과 출력 설정, 비율, 회전, 구역 모자이크, PDF 단계를 기억해요.
        직접 그린 영역과 문구는 제외해요.
      </small>
      {slots.map((slot, i) => (
        <div className="mp-slot" key={i}>
          {slot ? (
            <>
              <button onClick={() => apply(slot)}>
                내 설정 {i + 1} · {slot.format.toUpperCase()}{" "}
                {slot.width || "원본"}
                {slot.asPdf ? " → PDF" : ""}
              </button>
              <button onClick={() => write(i, null)}>삭제</button>
            </>
          ) : (
            <button onClick={() => write(i, current)}>
              현재 설정 저장 · {i + 1}
            </button>
          )}
        </div>
      ))}
      <small role="status">{note}</small>
    </details>
  );
}
export function Editor({
  dedicated,
  value,
  set,
}: {
  dedicated?: boolean;
  value: Effects;
  set: (e: Effects) => void;
}) {
  return (
    <details className="mp-extra">
      <summary>
        {dedicated ? "비율 · 모자이크" : "워터마크 · 비율 · 모자이크"}
      </summary>
      <small>
        모든 사진에 한 번에 적용해요. 한 장씩 손볼 때는 사진 아래 편집 버튼을
        쓰세요.
      </small>
      {!dedicated && <Watermark value={value} set={set} />}
      <label>
        비율에 맞춰 가운데 자르기
        <select
          value={value.crop}
          onChange={(e) => set({ ...value, crop: e.target.value })}
        >
          <option value="full">원본 비율</option>
          <option value="square">정사각형</option>
          <option value="id">증명사진 7:9</option>
          <option value="wide">가로 16:9</option>
        </select>
      </label>
      <label>
        모자이크 영역
        <select
          value={value.mosaic}
          onChange={(e) => set({ ...value, mosaic: e.target.value })}
        >
          {["off", "top", "middle", "bottom", "all"].map((v, i) => (
            <option value={v} key={v}>
              {["없음", "위쪽 ⅓", "가운데 ⅓", "아래쪽 ⅓", "전체"][i]}
            </option>
          ))}
        </select>
      </label>
      <button onClick={() => set(original)}>편집 초기화</button>
    </details>
  );
}

export function Watermark({
  value,
  set,
}: {
  value: Effects;
  set: (e: Effects) => void;
}) {
  return (
    <div className="batch-options">
      <label>
        워터마크
        <input
          type="text"
          maxLength={60}
          placeholder="사진에 넣을 문구"
          value={value.stamp}
          spellCheck={false}
          onChange={(e) => set({ ...value, stamp: e.target.value })}
        />
      </label>
      <label>
        문구 위치
        <select
          value={value.stampPlace ?? "br"}
          onChange={(e) => set({ ...value, stampPlace: e.target.value })}
        >
          {["tl", "tr", "center", "bl", "br"].map((v, i) => (
            <option key={v} value={v}>
              {
                ["왼쪽 위", "오른쪽 위", "가운데", "왼쪽 아래", "오른쪽 아래"][
                  i
                ]
              }
            </option>
          ))}
        </select>
      </label>
      <label>
        문구 색
        <input
          type="color"
          value={value.stampColor ?? "#ffffff"}
          onChange={(e) => set({ ...value, stampColor: e.target.value })}
        />
      </label>
      <label>
        문구 크기 {value.stampSize ?? 5.3}%
        <input
          type="range"
          min="1"
          max="20"
          step=".1"
          value={value.stampSize ?? 5.3}
          onChange={(e) => set({ ...value, stampSize: +e.target.value })}
        />
      </label>
      <label>
        문구 불투명도 {value.stampOpacity ?? 90}%
        <input
          type="range"
          min="1"
          max="100"
          value={value.stampOpacity ?? 90}
          onChange={(e) => set({ ...value, stampOpacity: +e.target.value })}
        />
      </label>
    </div>
  );
}
