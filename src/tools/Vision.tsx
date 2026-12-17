import { useEffect, useState } from "react";
import { UploadCloud, ArrowRight } from "lucide-react";
import { Workspace } from "./Workspace";
import { FileView } from "./Workbench";
import { useEdits } from "./history";
import { forget, type Send } from "./drafts";
import { maskFor, recognize, transparent } from "./visionEngine";
import { encode } from "./convert";

async function sample(ocr: boolean) {
  const canvas = document.createElement("canvas");
  canvas.width = 1000;
  canvas.height = 650;
  const c = canvas.getContext("2d")!;
  c.fillStyle = ocr ? "#fff" : "#ebd5b3";
  c.fillRect(0, 0, 1000, 650);
  if (ocr) {
    c.fillStyle = "#153845";
    c.font = "bold 66px sans-serif";
    c.fillText("MINOPACK   2026", 85, 145);
    c.font = "48px sans-serif";
    c.fillText("서울 한강 작업실", 85, 272);
    c.fillText("회의 시간   10:30", 85, 380);
    c.fillText("Seoul  Design  Studio", 85, 490);
  } else {
    // A clock with a hollow handle for checking transparency.
    c.lineCap = "round";
    c.strokeStyle = "#163e40";
    c.lineWidth = 30;
    c.beginPath();
    c.arc(500, 144, 73, 0, 2 * Math.PI);
    c.stroke();
    for (const side of [-1, 1]) {
      c.beginPath();
      c.moveTo(500 + side * 108, 496);
      c.lineTo(500 + side * 151, 565);
      c.stroke();
    }
    c.fillStyle = "#f9f8ed";
    c.beginPath();
    c.arc(500, 334, 215, 0, 2 * Math.PI);
    c.fill();
    c.stroke();
    c.translate(500, 334);
    c.lineWidth = 9;
    for (let i = 0; i < 12; i++) {
      c.rotate(Math.PI / 6);
      c.beginPath();
      c.moveTo(0, -181);
      c.lineTo(0, -162);
      c.stroke();
    }
    c.lineWidth = 22;
    c.beginPath();
    c.moveTo(-90, -64);
    c.lineTo(0, 0);
    c.lineTo(109, -92);
    c.stroke();
    c.strokeStyle = "#de582f";
    c.lineWidth = 8;
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(72, 137);
    c.stroke();
  }
  return new File(
    [await encode(canvas, "image/png")],
    ocr ? "회의 메모.png" : "탁상시계.png",
    { type: "image/png" },
  );
}
type Props = {
  mode: "ocr" | "cutout";
  initial?: File;
  continuing: boolean;
  send: Send;
};
export function Vision({ mode, initial, continuing, send }: Props) {
  const ocr = mode === "ocr";
  const [file, setFile] = useState(initial),
    [lang, language] = useState("kor+eng"),
    [demo, example] = useState(false);
  const [edge, adjust] = useState(0),
    [original, compare] = useState(false);
  const [mask, setMask] = useState<Float32Array>(),
    [png, setPng] = useState<File>();
  const [text, edit] = useState(""),
    [message, status] = useState(""),
    [error, fail] = useState(""),
    [attempt, retry] = useState(0);
  const [copied, notify] = useState("");
  useEffect(() => notify(""), [text]);
  const [warning, warn] = useState("");
  const edits = useEdits(
    { file, edge, lang, text, demo },
    (s) => {
      setFile(s.file);
      adjust(s.edge);
      language(s.lang);
      edit(s.text);
      example(s.demo);
    },
    !file,
    { mode, resume: continuing, active: !!file && !demo },
  );
  function open(next?: File, isDemo = false) {
    if (
      next &&
      (!/\.(png|jpe?g|webp|hei[cf])$/i.test(next.name) ||
        next.size > 50 * 1024 * 1024)
    ) {
      warn("50MB 이하의 JPG, PNG, WebP, HEIC 사진을 선택하세요.");
      return;
    }
    if (!next) forget(mode);
    warn("");
    fail("");
    status("");
    setFile(next);
    example(isDemo);
    edit("");
    setMask(undefined);
    setPng(undefined);
    adjust(0);
    compare(false);
  }
  useEffect(() => {
    if (!file) return;
    if (ocr && text) {
      status("");
      fail("");
      return;
    }
    const job = new AbortController();
    const signal = job.signal;
    status(ocr ? "문자 인식 준비 중…" : "배경 분석 중…");
    fail("");
    setMask(undefined);
    setPng(undefined);
    const timer = setTimeout(async () => {
      try {
        if (ocr) {
          const value = await recognize(file, lang, signal, status);
          if (!signal.aborted) {
            edit(value);
            if (!value)
              fail("글자를 찾지 못했어요. 글자가 크게 보이도록 잘라 보세요.");
          }
        } else {
          const result = await maskFor(file, signal);
          if (!signal.aborted) setMask(result);
        }
      } catch {
        if (!signal.aborted)
          fail(
            "사진이나 분석 도구를 열지 못했어요. 파일과 인터넷 연결을 확인하세요.",
          );
      } finally {
        if (!signal.aborted) status("");
      }
    }, 80);
    return () => {
      clearTimeout(timer);
      job.abort();
    };
  }, [file, lang, attempt, ocr]);
  useEffect(() => {
    setPng(undefined);
    if (!mask || !file) return;
    let active = true;
    const timer = setTimeout(
      () =>
        transparent(file, mask, edge)
          .then((out) => {
            if (active) setPng(out);
          })
          .catch(() => {
            if (active)
              fail("PNG를 만들 수 없어요. 더 작은 사진으로 시도하세요.");
          }),
      100,
    );
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [mask, file, edge]);
  const result = ocr
    ? text
      ? new File([text], "ocr.txt", { type: "text/plain;charset=utf-8" })
      : undefined
    : png;
  return (
    <Workspace
      edits={edits}
      active={!!file}
      fileTitle="사진 열기"
      settingsTitle={ocr ? "글자 인식" : "배경과 가장자리"}
      example={async () => open(await sample(ocr), true)}
      reset={() => open()}
      status={demo ? "예제 · " + file?.name : file?.name}
      input={
        <label
          className="mp-drop"
          data-full={!!file}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            const f = e.dataTransfer.files[0];
            if (f) open(f);
          }}
        >
          <input
            type="file"
            accept=".jpg,.jpeg,.png,.webp,.heic,.heif"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) open(f);
              e.target.value = "";
            }}
          />
          <UploadCloud />
          <strong>{file ? "사진 바꾸기" : "사진 선택"}</strong>
          <small>JPG · PNG · WebP · HEIC　최대 50MB</small>
        </label>
      }
      toolbar={
        <>
          {warning && <p role="alert">{warning}</p>}
          {file && !ocr && (
            <div className="mp-modes">
              <button aria-pressed={original} onClick={() => compare(true)}>
                원본
              </button>
              <button aria-pressed={!original} onClick={() => compare(false)}>
                배경 제거
              </button>
            </div>
          )}
        </>
      }
      preview={
        file ? (
          <div
            className={
              "mp-vision" + (!ocr && !original && png ? " transparent" : "")
            }
          >
            <FileView file={original || !png ? file : png} />
          </div>
        ) : null
      }
      output={
        <>
          {message && <p role="status">{message}</p>}
          {error && (
            <div className="mp-sequence">
              <p role="alert">{error}</p>
              <button onClick={() => retry(attempt + 1)}>다시 시도</button>
            </div>
          )}
          {ocr && file && !message && (
            <>
              <div className="mp-sequence">
                <label htmlFor="mp-transcript">추출한 글</label>
                <span role="status">{copied}</span>
                <button
                  disabled={!text}
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(text);
                      notify("복사했어요.");
                    } catch {
                      notify("글을 선택해 복사하세요.");
                    }
                  }}
                >
                  글 복사
                </button>
              </div>
              <textarea
                id="mp-transcript"
                value={text}
                onChange={(e) => edit(e.target.value)}
                spellCheck={false}
              />
            </>
          )}
          {result && (
            <div className="mp-result">
              <small className="mp-summary">
                {ocr ? text.length + "자" : "투명 배경"}
              </small>
              <FileView file={result} download hide />
              {ocr ? (
                <button
                  className="mp-next"
                  onClick={() => send("text", [], text)}
                >
                  텍스트 정리로 보내기 <ArrowRight />
                </button>
              ) : (
                <button
                  className="mp-next"
                  onClick={() => send("image", [result])}
                >
                  이미지 편집으로 보내기 <ArrowRight />
                </button>
              )}
            </div>
          )}
          {file && ocr && (
            <button className="mp-next" onClick={() => send("image", [file])}>
              원본 자르기 · 문서 보정 <ArrowRight />
            </button>
          )}
        </>
      }
    >
      {ocr ? (
        <>
          <label>
            인식 언어
            <select
              value={lang}
              onChange={(e) => {
                language(e.target.value);
                edit("");
              }}
            >
              <option value="kor+eng">한국어 + 영어</option>
              <option value="kor">한국어</option>
              <option value="eng">영어</option>
            </select>
          </label>
          <small>
            언어를 바꾸면 사진을 다시 읽어요. 숫자와 띄어쓰기는 저장 전에
            확인하세요.
          </small>
        </>
      ) : (
        <>
          <label>
            가장자리 조절　{edge}
            <input
              type="range"
              min="-35"
              max="35"
              value={edge}
              disabled={!mask}
              onChange={(e) => {
                adjust(+e.target.value);
                compare(false);
              }}
            />
          </label>
          <small>
            왼쪽은 더 남기고 오른쪽은 더 지워요. 긴 변은 최대 2,560px로
            저장해요.
          </small>
        </>
      )}
      <p className="mp-model">
        처음에는 분석 파일을 받아요.{" "}
        {ocr ? "한국어와 영어 기준 약 9MB" : "약 16MB"}이며 사진은 이 기기에서
        처리해요.
      </p>
    </Workspace>
  );
}
