import { useRef, useEffect, useMemo, useState } from "react";
import { named } from "./names";
import { UploadCloud } from "lucide-react";
import { Workspace } from "./Workspace";
import { ResultBar, FileView, NextStep, size } from "./ResultBar";
import { useEdits } from "./history";
import { forget, type Send } from "./drafts";
import { maskFor, createReaderSession } from "./visionEngine";
import { Cutout } from "./Retouch";
import { ReadArea } from "./ReadArea";
import type { Retouch } from "./ink";
import type { Box } from "./photo";
import "./precision.css";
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
  const [soft, soften] = useState(0),
    [detail, refine] = useState(false);
  const [edge, adjust] = useState(0),
    [original, compare] = useState(false);
  const [mask, setMask] = useState<Float32Array>(),
    [png, setPng] = useState<File>();
  const [text, edit] = useState(""),
    [message, status] = useState(""),
    [error, fail] = useState(""),
    [attempt, retry] = useState(0);
  const job = useRef<AbortController | null>(null);
  const session = useMemo(
    () => createReaderSession(lang, status),
    [file, lang, mode],
  );
  useEffect(() => session.close, [session]);
  const [warning, warn] = useState("");
  const [lines, change] = useState<Retouch[]>([]),
    [bg, background] = useState("");
  const [area, region] = useState<Box>();
  const edits = useEdits(
    { file, edge, soft, detail, lang, area, text, demo, lines, bg },
    (s) => {
      setFile(s.file);
      adjust(s.edge);
      soften(s.soft ?? 0);
      refine(s.detail ?? false);
      region(s.area);
      change(s.lines ?? []);
      background(s.bg ?? "");
      compare(false);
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
    soften(0);
    refine(false);
    change([]);
    background("");
    region(undefined);
    compare(false);
  }
  useEffect(() => {
    if (!file) return;
    if (ocr && text) {
      status("");
      fail("");
      return;
    }
    const controller = new AbortController();
    const signal = controller.signal;
    job.current = controller;
    status(ocr ? "문자 인식 준비 중…" : "배경 분석 중…");
    fail("");
    setMask(undefined);
    setPng(undefined);
    const timer = setTimeout(async () => {
      try {
        if (ocr) {
          const value = await session.recognize(file, signal, area);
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
      controller.abort();
    };
  }, [file, session, attempt, ocr, area]);
  const result = useMemo(
    () =>
      ocr
        ? text
          ? new File([text], named(file?.name ?? "", "글자", ".txt"), {
              type: "text/plain;charset=utf-8",
            })
          : undefined
        : png && file
          ? new File([png], named(file.name, "배경제거", ".png"), {
              type: "image/png",
            })
          : png,
    [ocr, text, png, file],
  );
  return (
    <Workspace
      receive={(items) =>
        items.length === 1 ? open(items[0]) : warn("사진 한 장만 선택하세요.")
      }
      sources={file ? [file] : []}
      results={result ? [result] : []}
      edits={edits}
      active={!!file}
      fileTitle="사진 열기"
      settingsLater
      phoneSheet
      settingsTitle={ocr ? "글자 인식" : "배경과 가장자리"}
      example={async () => open(await sample(ocr), true)}
      reset={() => open()}
      status={demo ? "예제 · " + file?.name : file?.name}
      input={
        <label className="mp-drop" data-full={!!file}>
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
          {message && (
            <div className="mp-job">
              <span role="status">{message}</span>
              <button
                onClick={() => {
                  job.current?.abort();
                  status("");
                  fail("작업을 취소했어요.");
                }}
              >
                취소
              </button>
            </div>
          )}
          {error && (
            <div className="mp-sequence">
              <p role="alert">{error}</p>
              <button onClick={() => retry(attempt + 1)}>다시 시도</button>
            </div>
          )}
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
          {file && !ocr && mask && (
            <div className="cutout-bg" role="group" aria-label="배경">
              <strong>배경</strong>
          <div className="color-row">
            {[
              ["투명", ""],
              ["흰색", "#ffffff"],
              ["검정", "#172630"],
              ["하늘색", "#bcdff5"],
            ].map(([name, value]) => (
              <button
                key={name}
                disabled={!mask}
                aria-label={name + " 배경"}
                title={name}
                aria-pressed={bg === value}
                onClick={() => {
                  background(value);
                  compare(false);
                }}
              >
                <span
                  className="checker"
                  style={value ? { background: value } : {}}
                />
              </button>
            ))}
            <input
              aria-label="직접 고른 배경색"
              disabled={!mask}
              type="color"
              value={bg || "#ffffff"}
              onChange={(e) => {
                background(e.target.value);
                compare(false);
              }}
            />
          </div>
            </div>
          )}
        </>
      }
      preview={
        file ? (
          ocr ? (
            <ReadArea
              key={file.name + file.lastModified}
              file={file}
              area={area}
              busy={!!message}
              text={text}
              edit={edit}
              read={(box) => {
                region(box);
                edit("");
                retry((v) => v + 1);
              }}
            />
          ) : mask ? (
            <Cutout
              file={file}
              mask={mask}
              edge={edge}
              soft={soft}
              detail={detail}
              lines={lines}
              change={change}
              bg={bg}
              original={original}
              output={setPng}
              fail={fail}
            />
          ) : (
            <div className="mp-vision">
              <FileView file={file} />
            </div>
          )
        ) : null
      }
      output={
        <>
          {result && (
            <ResultBar
              file={result}
              text={ocr ? text : undefined}
              summary={
                (ocr
                  ? [...text].length + "자"
                  : bg
                    ? "단색 배경"
                    : "투명 배경") +
                " · " +
                size(result.size)
              }
            >
              {ocr ? (
                <NextStep onClick={() => send("text", [], text)}>
                  텍스트 정리로 보내기
                </NextStep>
              ) : (
                <NextStep onClick={() => send("image", [result])}>
                  이미지 편집으로 보내기
                </NextStep>
              )}
              {file && ocr && (
                <NextStep onClick={() => send("scan", [file])}>
                  검색 가능한 PDF 만들기
                </NextStep>
              )}
            </ResultBar>
          )}
          {file && ocr && !result && !message && (
            <NextStep onClick={() => send("image", [file])}>
              원본 자르기 · 문서 보정
            </NextStep>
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
            <input
              type="checkbox"
              checked={detail}
              disabled={!mask}
              onChange={(e) => {
                refine(e.target.checked);
                compare(false);
              }}
            />{" "}
            머리카락·잔털 보정
          </label>
          <label>
            경계 부드럽게　{soft}px
            <input
              type="range"
              min={0}
              max={8}
              value={soft}
              disabled={!mask}
              onChange={(e) => {
                soften(+e.target.value);
                compare(false);
              }}
            />
          </label>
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
