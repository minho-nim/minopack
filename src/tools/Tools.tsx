import { useEffect, useState, type CSSProperties } from "react";
import { LockKeyhole, ChevronLeft } from "lucide-react";
import { type AppInfo, apps } from "../data";
import { RiverMark } from "../HomeIdentity";
import { ToolIcon } from "./ToolIcon";
import { Workbench, FileView } from "./Workbench";
import { encode } from "./convert";
import { cleanText } from "./pages.mjs";
import "./tools.css";

function TextTool() {
  const [input, edit] = useState(""),
    [spaces, trim] = useState(true),
    [unique, dedupe] = useState(false),
    [notice, say] = useState("");
  const output = cleanText(input, spaces, unique);
  return (
    <div onChange={() => say("")}>
      <textarea
        aria-label="원문"
        spellCheck={false}
        placeholder="정리할 텍스트를 붙여넣으세요"
        value={input}
        onChange={(e) => edit(e.target.value)}
      />
      <div className="mp-options">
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
    </div>
  );
}

function QR({ send }: { send: (mode: string, files: File[]) => void }) {
  const [text, edit] = useState(""),
    [output, save] = useState<File>(),
    [error, warn] = useState("");
  useEffect(() => {
    let current = true;
    save(undefined);
    warn("");
    if (!text.trim()) return;
    const id = setTimeout(async () => {
      try {
        const canvas = document.createElement("canvas");
        await (
          await import("qrcode")
        ).toCanvas(canvas, text, { width: 1024, margin: 4 });
        const blob = await encode(canvas, "image/png");
        if (current) save(new File([blob], "QR.png", { type: blob.type }));
      } catch {
        if (current) warn("내용을 줄여 주세요.");
      }
    }, 200);
    return () => {
      current = false;
      clearTimeout(id);
    };
  }, [text]);
  return (
    <>
      <textarea
        aria-label="QR 코드 내용"
        spellCheck={false}
        placeholder="링크나 문장을 입력하세요"
        value={text}
        onChange={(e) => edit(e.target.value)}
      />
      {error && <p role="alert">{error}</p>}
      {output && (
        <div className="mp-result">
          <FileView file={output} download />
          <button className="mp-cta" onClick={() => send("photos", [output])}>
            PDF로 만들기 →
          </button>
        </div>
      )}
    </>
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
      data-wide={mode !== "text" && mode !== "qr"}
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
            <small>간편 도구</small>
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
          .filter((a) => a.id.startsWith("tool-") && a !== app)
          .map((a) => (
            <a key={a.id} href={a.url}>
              {a.name}
            </a>
          ))}
      </nav>
    </div>
  );
}
