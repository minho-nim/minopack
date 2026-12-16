import { useEffect, useState, useMemo, type CSSProperties } from "react";
import { LockKeyhole, ChevronLeft } from "lucide-react";
import { type AppInfo, apps } from "../data";
import { RiverMark } from "../HomeIdentity";
import { ToolIcon } from "./ToolIcon";
import { Workspace } from "./Workspace";
import { Workbench, FileView } from "./Workbench";
import { encode } from "./convert";
import { cleanText } from "./pages.mjs";
import "./tools.css";

function TextTool() {
  const [input, edit] = useState(""),
    [spaces, trim] = useState(true),
    [unique, dedupe] = useState(false),
    [notice, say] = useState("");
  const [find, search] = useState(""),
    [replacement, replace] = useState(""),
    [skipBlank, skip] = useState(false);
  const output = cleanText(input, spaces, unique, {
    find,
    replacement,
    skipBlank,
  });
  const txt = useMemo(
    () =>
      new File([output], "minopack.txt", { type: "text/plain;charset=utf-8" }),
    [output],
  );
  return (
    <Workspace
      active={!!input}
      example={() => {
        edit("한강   작업실\n미노팩\n\n미노팩");
        dedupe(true);
        skip(true);
        say("");
      }}
      reset={() => {
        edit("");
        search("");
        replace("");
        say("");
      }}
      status="정리 결과"
      input={
        <textarea
          aria-label="원문"
          spellCheck={false}
          placeholder="정리할 텍스트를 붙여넣으세요"
          value={input}
          onChange={(e) => {
            edit(e.target.value);
            say("");
          }}
        />
      }
      preview={
        input ? (
          <>
            {" "}
            <textarea
              aria-label="정리 결과"
              spellCheck={false}
              readOnly
              value={output}
              placeholder="정리한 글이 여기에 보여요"
            />
            <p role="status">
              {[...output].length}자 · 공백 제외{" "}
              {[...output.replace(/\s/g, "")].length}자　{notice}
            </p>
          </>
        ) : null
      }
    >
      <div onChange={() => say("")}>
        {" "}
        <div className="mp-options">
          <label>
            찾을 말
            <input
              type="text"
              spellCheck={false}
              value={find}
              onChange={(e) => search(e.target.value)}
              placeholder="단어나 기호"
            />
          </label>
          <label>
            바꿀 말
            <input
              type="text"
              spellCheck={false}
              value={replacement}
              onChange={(e) => replace(e.target.value)}
              placeholder="비우면 삭제"
            />
          </label>
        </div>
        {find && <small>일치하는 부분 {input.split(find).length - 1}곳</small>}
        <div className="mp-flags">
          <label>
            <input
              type="checkbox"
              checked={skipBlank}
              onChange={(e) => skip(e.target.checked)}
            />{" "}
            빈 줄 제거
          </label>
          <label>
            <input
              type="checkbox"
              checked={spaces}
              onChange={(e) => trim(e.target.checked)}
            />{" "}
            공백 정리
          </label>
          <label>
            <input
              type="checkbox"
              checked={unique}
              onChange={(e) => dedupe(e.target.checked)}
            />{" "}
            중복 줄 제거
          </label>
        </div>
      </div>{" "}
      <button
        className="mp-cta"
        disabled={!output}
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(output);
            say("복사했어요.");
          } catch {
            say("결과를 직접 선택해 복사해 주세요.");
          }
        }}
      >
        결과 복사
      </button>
      {output && (
        <div className="mp-result">
          <FileView file={txt} download hide />
        </div>
      )}
    </Workspace>
  );
}

function QR({ send }: { send: (mode: string, files: File[]) => void }) {
  const [pixels, size] = useState(1024),
    [level, correct] = useState<"L" | "M" | "Q" | "H">("M");
  const [vector, setVector] = useState<File>();
  const [text, edit] = useState(""),
    [output, save] = useState<File>(),
    [error, warn] = useState("");
  useEffect(() => {
    let current = true;
    save(undefined);
    setVector(undefined);
    warn("");
    if (!text.trim()) return;
    const id = setTimeout(async () => {
      try {
        const canvas = document.createElement("canvas");
        const qr = await import("qrcode");
        const options = {
          width: pixels,
          margin: 4,
          errorCorrectionLevel: level,
        };
        await qr.toCanvas(canvas, text, options);
        const blob = await encode(canvas, "image/png");
        const svg = await qr.toString(text, { ...options, type: "svg" });
        if (current) {
          save(new File([blob], "QR.png", { type: blob.type }));
          setVector(new File([svg], "QR.svg", { type: "image/svg+xml" }));
        }
      } catch {
        if (current) warn("내용을 줄여 주세요.");
      }
    }, 200);
    return () => {
      current = false;
      clearTimeout(id);
    };
  }, [text, pixels, level]);
  return (
    <Workspace
      active={!!text}
      example={() => edit("https://minho-nim.github.io/minopack/")}
      reset={() => {
        save(undefined);
        setVector(undefined);
        edit("");
      }}
      status={"QR 코드 · " + pixels + " px"}
      input={
        <textarea
          aria-label="QR 코드 내용"
          spellCheck={false}
          placeholder="링크나 문장을 입력하세요"
          value={text}
          onChange={(e) => edit(e.target.value)}
        />
      }
      preview={
        output ? (
          <div className="mp-code">
            <FileView file={output} />
          </div>
        ) : null
      }
    >
      <div className="mp-options">
        <label>
          이미지 크기
          <select value={pixels} onChange={(e) => size(+e.target.value)}>
            {[512, 1024, 2048].map((n) => (
              <option key={n} value={n}>
                {n} px
              </option>
            ))}
          </select>
        </label>
        <label>
          오류 복원 수준
          <select
            value={level}
            onChange={(e) => correct(e.target.value as typeof level)}
          >
            <option value="L">낮음 · L</option>
            <option value="M">기본 · M</option>
            <option value="Q">높음 · Q</option>
            <option value="H">최대 · H</option>
          </select>
        </label>
      </div>
      <small>화면용은 PNG, 크게 인쇄할 때는 SVG를 추천해요.</small>
      {error && <p role="alert">{error}</p>}
      {output && (
        <div className="mp-result">
          <div className="mp-savepair">
            <FileView file={output} download hide />
            {vector && <FileView file={vector} download hide />}
          </div>
          <button className="mp-cta" onClick={() => send("photos", [output])}>
            PDF로 만들기 →
          </button>
        </div>
      )}
    </Workspace>
  );
}
export default function Tools({ app }: { app: AppInfo }) {
  const [transfer, carry] = useState<{ mode: string; files: File[] }>();
  const mode = app.symbol!;
  function send(mode: string, files: File[]) {
    carry({ mode, files });
    location.hash = "#/tools/" + mode;
  }
  useEffect(() => {
    carry(undefined);
  }, [mode]);
  useEffect(() => {
    const old = document.title;
    document.title = app.name + " · 미노팩";
    return () => {
      document.title = old;
    };
  }, [app]);
  return (
    <div
      className="mp-tools"
      data-wide="true"
      style={{ "--app-color": app.color } as CSSProperties}
    >
      <header>
        <a href="#/kit">
          <RiverMark />
          미노팩
        </a>
        <a href="#/apps">
          <ChevronLeft />
          전체 앱
        </a>
      </header>
      <section aria-label="간편 도구">
        <div className="mp-title">
          <span className="app-icon">
            <ToolIcon name={app.symbol!} />
          </span>
          <div>
            <small>미노팩　/　간편 도구</small>
            <h1>{app.name}</h1>
          </div>
        </div>
        <p>{app.description}</p>
        {mode === "text" ? (
          <TextTool />
        ) : mode === "qr" ? (
          <QR send={send} />
        ) : (
          <Workbench
            key={mode}
            mode={mode}
            initial={transfer?.mode === mode ? transfer.files : []}
            send={send}
          />
        )}
        <footer>
          <LockKeyhole /> 입력한 내용과 파일은 이 기기에서만 처리해요.
        </footer>
      </section>
      <nav aria-label="다른 간편 도구">
        {apps
          .filter((a) => a.id.startsWith("tool-"))
          .map((a) => (
            <a
              key={a.id}
              href={a.url}
              aria-current={a === app ? "page" : undefined}
            >
              {a.name}
            </a>
          ))}
      </nav>
    </div>
  );
}
