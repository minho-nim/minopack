import { readable } from "./photo";
import { useEffect, useRef, useState } from "react";
import { Camera, Image } from "lucide-react";
async function scan(source: CanvasImageSource, w: number, h: number) {
  const canvas = document.createElement("canvas");
  const scale = Math.min(1, 1600 / Math.max(w, h));
  canvas.width = Math.max(1, w * scale);
  canvas.height = Math.max(1, h * scale);
  const ctx = canvas.getContext("2d")!;
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
  const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const { default: decode } = await import("jsqr");
  return decode(pixels.data, canvas.width, canvas.height)?.data;
}
export function Scanner({
  initial,
  read,
}: {
  initial?: File;
  read: (text: string) => void;
}) {
  const [camera, start] = useState(false),
    [notice, say] = useState("");
  const video = useRef<HTMLVideoElement>(null);
  const count = useRef(0);
  async function photo(file: File) {
    const id = ++count.current;
    start(false);
    say("사진 읽는 중…");
    try {
      const bitmap = await createImageBitmap(await readable(file));
      const text = await scan(bitmap, bitmap.width, bitmap.height).finally(() =>
        bitmap.close(),
      );
      if (id !== count.current) return;
      if (text) read(text);
      say(
        text
          ? "인식한 내용을 아래에서 확인하세요."
          : "QR 코드를 찾지 못했어요.",
      );
    } catch {
      if (id === count.current) say("사진을 읽을 수 없어요.");
    }
  }
  useEffect(() => {
    if (initial) photo(initial);
    return () => {
      count.current++;
    };
  }, []);
  useEffect(() => {
    if (!camera) return;
    let active = true,
      stream: MediaStream | undefined,
      timer: number;
    const close = () => {
      stream?.getTracks().forEach((track) => track.stop());
    };
    async function run() {
      stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" } },
        audio: false,
      });
      if (!active) {
        close();
        return;
      }
      const v = video.current!;
      v.srcObject = stream;
      await v.play();
      while (active) {
        const text = await scan(v, v.videoWidth, v.videoHeight);
        if (!active) return;
        if (text) {
          read(text);
          say("QR 코드를 읽었어요.");
          start(false);
          return;
        }
        await new Promise((resolve) => {
          timer = window.setTimeout(resolve, 350);
        });
      }
    }
    const hide = () => {
      if (document.hidden) start(false);
    };
    document.addEventListener("visibilitychange", hide);
    run().catch(() => {
      if (active) {
        say("카메라를 켤 수 없어요. 사진을 선택해 주세요.");
        start(false);
      }
    });
    return () => {
      active = false;
      close();
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", hide);
    };
  }, [camera]);
  return (
    <>
      <div className="mp-scanner">
        <label>
          <Image />
          사진에서 읽기
          <input
            type="file"
            accept="image/*"
            onChange={(e) => {
              if (e.target.files?.[0]) photo(e.target.files[0]);
              e.target.value = "";
            }}
          />
        </label>
        <button
          onClick={() => {
            count.current++;
            say("");
            start(!camera);
          }}
        >
          <Camera />
          {camera ? "카메라 끄기" : "카메라"}
        </button>
      </div>
      {camera && (
        <video muted playsInline ref={video} style={{ width: "100%" }} />
      )}
      {notice && <small role="status">{notice}</small>}
    </>
  );
}
