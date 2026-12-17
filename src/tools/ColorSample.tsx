import { useRef, useState, useEffect } from "react";
import { readable } from "./photo";
import { point } from "./ink";
export function ColorSample({
  file,
  add,
}: {
  file: File;
  add: (color: string) => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [color, pick] = useState(""),
    [message, say] = useState("");
  const [pos, move] = useState({ x: 0, y: 0 });
  function sample(x: number, y: number) {
    const c = canvas.current!;
    x = Math.max(0, Math.min(c.width - 1, x));
    y = Math.max(0, Math.min(c.height - 1, y));
    move({ x, y });
    const data = c.getContext("2d")!.getImageData(x, y, 1, 1).data;
    pick(
      "#" +
        Array.from(data.slice(0, data[3] === 255 ? 3 : 4), (n) =>
          n.toString(16).padStart(2, "0"),
        )
          .join("")
          .toUpperCase(),
    );
    say("");
  }
  useEffect(() => {
    let alive = true;
    pick("");
    say("");
    canvas.current!.width = 1;
    readable(file)
      .then((f) => createImageBitmap(f))
      .then((img) => {
        try {
          if (!alive) return;
          if (img.width * img.height > 32e6) throw Error();
          const c = canvas.current!;
          c.width = img.width;
          c.height = img.height;
          c.getContext("2d", { willReadFrequently: true })!.drawImage(
            img,
            0,
            0,
          );
          sample(Math.floor(c.width / 2), Math.floor(c.height / 2));
        } finally {
          img.close();
        }
      })
      .catch(() => {
        if (alive) say("사진을 열지 못했어요. 크기와 형식을 확인하세요.");
      });
    return () => {
      alive = false;
    };
  }, [file]);
  return (
    <div className="color-sample">
      <div className="sample-image">
        <canvas
          ref={canvas}
          tabIndex={0}
          aria-label="색상 선택, 방향키로 한 픽셀씩 이동"
          onPointerDown={(e) => {
            if (!color) return;
            const p = point(e);
            sample(
              Math.floor(p.x * e.currentTarget.width),
              Math.floor(p.y * e.currentTarget.height),
            );
          }}
          onKeyDown={(e) => {
            if (!color || !e.key.startsWith("Arrow")) return;
            e.preventDefault();
            sample(
              pos.x +
                Number(e.key === "ArrowRight") -
                Number(e.key === "ArrowLeft"),
              pos.y +
                Number(e.key === "ArrowDown") -
                Number(e.key === "ArrowUp"),
            );
          }}
        />
        {color && canvas.current && (
          <i
            style={{
              left: ((pos.x + 0.5) / canvas.current.width) * 100 + "%",
              top: ((pos.y + 0.5) / canvas.current.height) * 100 + "%",
            }}
          />
        )}
      </div>
      {color && (
        <div className="fine-tools">
          <span
            style={{
              background: color,
              width: 34,
              height: 34,
              borderRadius: 6,
              border: "1px solid var(--line)",
            }}
          />
          <code>{color}</code>
          <button onClick={() => add(color)}>팔레트에 추가</button>
          <button
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(color);
                say("복사했어요.");
              } catch {
                say("색상 코드를 선택해 복사하세요.");
              }
            }}
          >
            코드 복사
          </button>
        </div>
      )}
      {color && (
        <small>
          RGB{" "}
          {color
            .slice(1, 7)
            .match(/../g)
            ?.map((c) => parseInt(c, 16))
            .join(", ")}{" "}
          · {pos.x + 1}, {pos.y + 1}px
        </small>
      )}
      <small role="status">
        {message ||
          "원본에서 원하는 곳을 누르세요. 방향키로 한 픽셀씩 이동해요."}
      </small>
    </div>
  );
}
