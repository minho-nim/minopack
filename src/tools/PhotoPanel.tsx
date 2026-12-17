import { useEffect, useState, useRef, type PointerEvent } from "react";
import { readable, detect, frame, valid, type Mark, type Point } from "./photo";
function usePhoto(file: File) {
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
  return url;
}
export function Privacy({ file }: { file: File }) {
  const [note, say] = useState("");
  return (
    <details
      className="mp-extra"
      onToggle={async (e) => {
        if (!e.currentTarget.open) return;
        say("확인 중…");
        try {
          const m = await (
            await import("exifr")
          ).parse(file, {
            pick: [
              "Make",
              "Model",
              "DateTimeOriginal",
              "GPSLatitude",
              "GPSLongitude",
            ],
          });
          const fields = [
            m?.Make || m?.Model ? "기기" : null,
            m?.DateTimeOriginal ? "촬영 시간" : null,
            m?.GPSLatitude != null || m?.GPSLongitude != null ? "위치" : null,
          ].filter(Boolean);
          say(
            fields.length
              ? "원본에 포함된 정보 · " + fields.join(", ")
              : "확인된 기기·시간·위치 정보가 없어요.",
          );
        } catch {
          say("원본 정보를 확인할 수 없어요.");
        }
      }}
    >
      <summary>사진 정보 확인 · EXIF 제거</summary>
      <small>{note}</small>
      <p>
        변환 파일에는 원본 EXIF를 복사하지 않아요. 사진에 보이는 글자와 얼굴은
        그대로 남아요.
      </p>
    </details>
  );
}
export function PhotoPanel({
  file,
  after,
  mode,
  mark,
  update,
  done,
}: {
  file: File;
  after?: File;
  mode: string;
  mark: Mark;
  update: (m: Mark) => void;
  done: () => void;
}) {
  const src = usePhoto(file),
    result = usePhoto(after || file);
  const [split, slide] = useState(50),
    [draft, set] = useState(mark);
  const img = useRef<HTMLImageElement>(null),
    drag = useRef<{ p: Point; i: number } | null>(null);
  const scan = mode === "문서 스캔",
    mask = mode === "모자이크",
    compare = mode === "비교";
  const [handle, pick] = useState(0);
  const corners = draft.corners || frame,
    box = mask ? draft.mask : draft.crop;
  function point(e: PointerEvent) {
    const rect = e.currentTarget.getBoundingClientRect(),
      clip = (v: number) => Math.min(1, Math.max(0, v));
    return {
      x: clip((e.clientX - rect.left) / rect.width),
      y: clip((e.clientY - rect.top) / rect.height),
    };
  }
  function move(e: PointerEvent) {
    const link = drag.current;
    if (!link) return;
    const { p, i } = link,
      q = point(e);
    if (scan)
      set({
        ...draft,
        crop: undefined,
        corners: corners.map((a, j) => (j === i ? q : a)),
      });
    else
      set({
        ...draft,
        ...(mask ? {} : { corners: undefined }),
        [mask ? "mask" : "crop"]: {
          x: Math.min(p.x, q.x),
          y: Math.min(p.y, q.y),
          w: Math.abs(q.x - p.x),
          h: Math.abs(q.y - p.y),
        },
      });
  }
  if (!src) return <small>사진을 준비하고 있어요.</small>;
  if (compare)
    return (
      <div className="mp-wipe">
        <div>
          <img src={src} alt="원본" />
          {after && result && (
            <img
              src={result}
              alt="결과"
              style={{ clipPath: "inset(0 0 0 " + split + "%)" }}
            />
          )}
          <i style={{ left: split + "%" }} />
          <input
            type="range"
            aria-label="원본과 결과 경계"
            value={split}
            onChange={(e) => slide(+e.target.value)}
          />
        </div>
        <small>왼쪽 원본 · 오른쪽 결과　{split}%</small>
      </div>
    );
  const ok = scan ? valid(corners) : box && box.w > 0.008 && box.h > 0.008;
  return (
    <div className="mp-region">
      <small>
        {scan
          ? "밝은 문서를 찾거나 네 모서리를 끌어 맞추세요. 스캔은 직접 자르기를 대체해요."
          : "원본에서 편집할 곳을 드래그하세요. 현재 사진에만 적용돼요."}
      </small>
      <div className="mp-sheet">
        <img ref={img} src={src} draggable={false} alt="편집할 원본" />
        <svg
          tabIndex={0}
          role="group"
          aria-label="영역 편집. 방향키로 이동, Shift와 방향키로 크기 조절, 문서는 숫자 1부터 4로 모서리 선택"
          onKeyDown={(e) => {
            if (scan && /^[1-4]$/.test(e.key)) {
              pick(+e.key - 1);
              return;
            }
            if (
              !["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(
                e.key,
              )
            )
              return;
            e.preventDefault();
            const dx =
                e.key === "ArrowLeft"
                  ? -0.01
                  : e.key === "ArrowRight"
                    ? 0.01
                    : 0,
              dy =
                e.key === "ArrowUp" ? -0.01 : e.key === "ArrowDown" ? 0.01 : 0;
            const clamp = (x: number, max = 1) => Math.min(max, Math.max(0, x));
            if (scan)
              set({
                ...draft,
                crop: undefined,
                corners: corners.map((p, i) =>
                  i === handle ? { x: clamp(p.x + dx), y: clamp(p.y + dy) } : p,
                ),
              });
            else {
              const { x, y, w, h } = box || {
                x: 0.25,
                y: 0.25,
                w: 0.5,
                h: 0.5,
              };
              const region = e.shiftKey
                ? {
                    x,
                    y,
                    w: Math.max(0.01, clamp(w + dx, 1 - x)),
                    h: Math.max(0.01, clamp(h + dy, 1 - y)),
                  }
                : { x: clamp(x + dx, 1 - w), y: clamp(y + dy, 1 - h), w, h };
              set({
                ...draft,
                ...(mask ? {} : { corners: undefined }),
                [mask ? "mask" : "crop"]: region,
              });
            }
          }}
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          onPointerDown={(e) => {
            if (drag.current) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            const p = point(e);
            const ds = corners.map((q) => Math.hypot(q.x - p.x, q.y - p.y));
            drag.current = { p, i: ds.indexOf(Math.min(...ds)) };
          }}
          onPointerMove={move}
          onPointerUp={(e) => {
            move(e);
            drag.current = null;
          }}
          onPointerCancel={() => (drag.current = null)}
        >
          {scan ? (
            <polygon
              points={corners.map((p) => p.x * 100 + "," + p.y * 100).join(" ")}
            />
          ) : (
            box && (
              <rect
                x={box.x * 100}
                y={box.y * 100}
                width={box.w * 100}
                height={box.h * 100}
              />
            )
          )}
        </svg>
        {scan &&
          corners.map((p, i) => (
            <i
              key={i}
              data-selected={handle === i}
              style={{ left: p.x * 100 + "%", top: p.y * 100 + "%" }}
            />
          ))}
      </div>
      {scan && (
        <>
          <button
            onClick={() =>
              img.current &&
              set({ ...draft, crop: undefined, corners: detect(img.current) })
            }
          >
            문서 자동 찾기
          </button>
          <label>
            <input
              type="checkbox"
              checked={!!draft.mono}
              onChange={(e) => set({ ...draft, mono: e.target.checked })}
            />{" "}
            흑백 보정
          </label>
        </>
      )}
      {scan && !ok && <small>점이 겹치지 않도록 모서리를 조정하세요.</small>}
      {mask && (
        <small>
          민감한 정보는 모자이크만으로 완전히 가려지지 않을 수 있어요.
        </small>
      )}
      <div>
        <button
          onClick={() => {
            update({
              ...mark,
              [scan ? "corners" : mask ? "mask" : "crop"]: undefined,
            });
            done();
          }}
        >
          이 영역 지우기
        </button>
        <button
          disabled={!ok}
          onClick={() => {
            update(scan ? { ...draft, corners, crop: undefined } : draft);
            done();
          }}
        >
          적용
        </button>
      </div>
    </div>
  );
}
