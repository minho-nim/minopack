import { useRef, useState } from "react";
import type { Box, Point } from "./photo";
import { point } from "./ink";
import { FileView } from "./ResultBar";
export function ReadArea({
  file,
  area,
  read,
  text,
  edit,
  busy,
}: {
  file: File;
  area?: Box;
  read: (v?: Box) => void;
  text: string;
  edit: (s: string) => void;
  busy: boolean;
}) {
  const [selecting, select] = useState(false);
  const [draft, set] = useState<Box>();
  const drag = useRef<{ id: number; from: Point } | null>(null);
  const box = selecting ? draft : area;
  return (
    <>
      <div className="fine-tools">
        {selecting ? (
          <>
            <button onClick={() => select(false)}>취소</button>
            <button
              className="ink-primary"
              disabled={!draft}
              onClick={() => {
                read(draft);
                select(false);
              }}
            >
              선택 영역 읽기
            </button>
          </>
        ) : (
          <>
            <button
              disabled={busy}
              onClick={() => {
                set(area);
                select(true);
              }}
            >
              영역 선택
            </button>
            {area && (
              <button disabled={busy} onClick={() => read()}>
                전체 다시 읽기
              </button>
            )}
          </>
        )}
      </div>
      <div className="scan-pair">
        <div className="read-photo">
          <div className="read-frame" data-selecting={selecting}>
            <FileView file={file} />
            {box && (
              <div
                className="read-box"
                style={{
                  left: box.x * 100 + "%",
                  top: box.y * 100 + "%",
                  width: box.w * 100 + "%",
                  height: box.h * 100 + "%",
                }}
              />
            )}
            {selecting && (
              <div
                className="read-target"
                aria-label="읽을 영역"
                role="img"
                onPointerDown={(e) => {
                  if (drag.current || e.button !== 0) return;
                  e.currentTarget.setPointerCapture(e.pointerId);
                  drag.current = { id: e.pointerId, from: point(e) };
                  set(undefined);
                }}
                onPointerMove={(e) => {
                  if (drag.current?.id !== e.pointerId) return;
                  const a = drag.current.from,
                    b = point(e),
                    w = Math.abs(a.x - b.x),
                    h = Math.abs(a.y - b.y);
                  set(
                    w > 0.01 && h > 0.01
                      ? { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w, h }
                      : undefined,
                  );
                }}
                onLostPointerCapture={() => {
                  drag.current = null;
                }}
              />
            )}
          </div>
          {selecting && <small>읽을 부분을 대각선으로 드래그하세요.</small>}
        </div>
        <label>
          추출한 글
          <textarea
            id="mp-transcript"
            aria-label="추출한 글"
            value={text}
            disabled={busy}
            onChange={(e) => edit(e.target.value)}
            spellCheck={false}
            placeholder={
              busy ? "글자를 읽고 있어요…" : "인식 결과를 직접 고칠 수 있어요."
            }
          />
        </label>
      </div>
    </>
  );
}
