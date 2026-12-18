import "./polish.css";
import { Extra } from "./Extra";
import { shortcut } from "./shortcuts";
import { useDesk, drafts, examples, type Send } from "./drafts";
import { workSwitch } from "./Desk";
import { Vision } from "./Vision";
import type { Parcel } from "./Intake";
import { Scanner } from "./Scanner";
import { useDefaults, useRemember, useToolTheme } from "./preferences";
import { Moon, Sun, Monitor } from "lucide-react";
import { useEdits } from "./history";
import {
  useEffect,
  useState,
  useRef,
  useMemo,
  type CSSProperties,
} from "react";
import { LockKeyhole, ChevronLeft, Minus, Square, Copy, X } from "lucide-react";
import { type AppInfo, apps, catalogTool, pdfModes } from "../data";
import { RiverMark } from "../HomeIdentity";
import { ToolIcon } from "./ToolIcon";
import { ToolHome, ToolPin } from "./ToolHome";
import { Workspace, PanelSwitch } from "./Workspace";
import { ResultBar, FileView, NextStep, size as fileSize } from "./ResultBar";
import { Workbench } from "./Workbench";
import { encode } from "./convert";
import { cleanText } from "./pages.mjs";
import "./tools.css";
import "./editor.css";
import "./otherEditors.css";
import "./toolSystem.css";
import "./desk.css";
import "./bench.css";
import "./window.css";
import { useWindowMotion } from "./windowMotion";
import { WindowList, openWindow, closeWindow, lastRoute } from "./WindowList";
const collator = new Intl.Collator("ko", { numeric: true });

function TextTool({
  value,
  send,
  continuing,
}: {
  value: string;
  send: Send;
  continuing: boolean;
}) {
  const intake = useRef(0);
  const [fileError, showError] = useState("");
  async function loadText(files: File[]) {
    const id = ++intake.current;
    const f = files[0];
    if (
      files.length !== 1 ||
      !f.name.toLowerCase().endsWith(".txt") ||
      f.size > 1048576
    ) {
      showError("1MB 이하의 TXT 파일 한 개를 선택하세요.");
      return;
    }
    try {
      const content = await f.text();
      if (id !== intake.current) return;
      if (!content) {
        showError("빈 텍스트 파일이에요.");
        return;
      }
      if (input && !confirm("입력한 글을 파일 내용으로 바꿀까요?")) return;
      showError("");
      say("");
      edit(content);
    } catch {
      showError("파일을 읽지 못했어요.");
    }
  }
  const prefs = useDefaults("text");
  const [sort, order] = useState("");
  const [input, edit] = useState(value),
    [spaces, trim] = useState(prefs.spaces !== false),
    [unique, dedupe] = useState(!!prefs.unique),
    [notice, say] = useState("");
  const [find, search] = useState(""),
    [replacement, replace] = useState(""),
    [skipBlank, skip] = useState(!!prefs.skipBlank);
  useRemember("text", { spaces, unique, skipBlank });
  const edits = useEdits(
    { sort, input, find, replacement, spaces, unique, skipBlank },
    (s) => {
      order(s.sort);
      edit(s.input);
      search(s.find);
      replace(s.replacement);
      trim(s.spaces);
      dedupe(s.unique);
      skip(s.skipBlank);
      say("");
    },
    !input && !find && !replacement,
    { mode: "text", resume: continuing, active: !!input },
  );
  const cleaned: string = cleanText(input, spaces, unique, {
    find,
    replacement,
    skipBlank,
  });
  const output = useMemo(
    () =>
      sort
        ? cleaned
            .split("\n")
            .sort((a, b) =>
              sort === "asc" ? collator.compare(a, b) : collator.compare(b, a),
            )
            .join("\n")
        : cleaned,
    [cleaned, sort],
  );
  const txt = useMemo(
    () =>
      new File([output], "정리한 글.txt", { type: "text/plain;charset=utf-8" }),
    [output],
  );
  return (
    <Workspace
      receive={loadText}
      fill={edit}
      edits={edits}
      sources={input ? [new File([input], "원문.txt")] : []}
      results={output ? [txt] : []}
      active={!!input}
      example={() => {
        edit("한강   작업실\n미노팩\n\n미노팩");

        say("");
      }}
      reset={() => {
        order("");
        edit("");
        search("");
        replace("");
        say("");
      }}
      settingsTitle="텍스트 편집"
      output={
        output && (
          <ResultBar
            file={txt}
            text={output}
            summary={[...output].length + "자 · " + fileSize(txt.size)}
          >
            <NextStep
              disabled={!output || input === output}
              onClick={() => {
                edit(output);
                search("");
                replace("");
                order("");
                say("정리 결과를 원문에 적용했어요.");
              }}
            >
              결과로 계속 편집
            </NextStep>
            <NextStep
              disabled={!output.trim()}
              onClick={() => send("qr", [], output)}
            >
              QR로 만들기
            </NextStep>
          </ResultBar>
        )
      }
      status="정리 결과"
      input={
        <div onChange={() => say("")}>
          {fileError && <p role="alert">{fileError}</p>}
          <label className="mp-open-text">
            TXT 열기
            <input
              type="file"
              accept=".txt"
              onChange={(e) => {
                if (e.target.files?.length)
                  void loadText(Array.from(e.target.files));
                e.target.value = "";
              }}
            />
          </label>
          <textarea
            aria-label="원문"
            spellCheck={false}
            placeholder="정리할 텍스트를 붙여넣으세요"
            value={input}
            onChange={(e) => {
              intake.current++;
              showError("");
              edit(e.target.value);
              say("");
            }}
          />{" "}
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
        </div>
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
              원문 {[...input].length}자 → {[...output].length}자 · 공백 제외{" "}
              {[...output.replace(/\s/g, "")].length}자　{notice}
            </p>
          </>
        ) : null
      }
    >
      <div onChange={() => say("")}>
        {" "}
        <details className="mp-extra">
          <summary>찾아 바꾸기</summary>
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
          {find && (
            <small>일치하는 부분 {input.split(find).length - 1}곳</small>
          )}
        </details>
      </div>{" "}
      <label>
        줄 정렬
        <select
          value={sort}
          onChange={(e) => {
            order(e.target.value);
            say("");
          }}
        >
          <option value="">입력 순서</option>
          <option value="asc">가나다순</option>
          <option value="desc">가나다 역순</option>
        </select>
      </label>
    </Workspace>
  );
}

function QR({
  send,
  initial,
  continuing,
}: {
  continuing: boolean;
  initial?: Parcel;
  send: Send;
}) {
  const prefs = useDefaults("qr");
  const [pixels, size] = useState(Number(prefs.pixels ?? 1024)),
    [level, correct] = useState<"L" | "M" | "Q" | "H">(
      (prefs.level ?? "M") as "L" | "M" | "Q" | "H",
    );
  const [ink, color] = useState("#000000");
  const [vector, setVector] = useState<File>();
  const [text, edit] = useState(initial?.text ?? ""),
    [output, save] = useState<File>(),
    [error, warn] = useState("");
  const edits = useEdits(
    { text, pixels, level, ink },
    (s) => {
      color(s.ink);
      edit(s.text);
      size(s.pixels);
      correct(s.level);
    },
    !text,
    { mode: "qr", resume: continuing, active: !!text },
  );
  useRemember("qr", { pixels, level });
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
          color: { dark: ink, light: "#ffffff" },
          errorCorrectionLevel: level,
        };
        await qr.toCanvas(canvas, text, options);
        const blob = await encode(canvas, "image/png");
        const svg = await qr.toString(text, { ...options, type: "svg" });
        if (current) {
          save(new File([blob], "QR 코드.png", { type: blob.type }));
          setVector(new File([svg], "QR 코드.svg", { type: "image/svg+xml" }));
        }
      } catch {
        if (current) warn("내용을 줄여 주세요.");
      }
    }, 200);
    return () => {
      current = false;
      clearTimeout(id);
    };
  }, [text, pixels, level, ink]);
  return (
    <Workspace
      fill={edit}
      edits={edits}
      sources={text ? [new File([text], "내용.txt")] : []}
      results={output && vector ? [output, vector] : []}
      active={!!text}
      example={() => edit(new URL(import.meta.env.BASE_URL, location.origin).href)}
      reset={() => {
        save(undefined);
        setVector(undefined);
        color("#000000");
        edit("");
      }}
      settingsTitle="QR 설정"
      output={
        <>
          {" "}
          {error && <p role="alert">{error}</p>}
          {output && (
            <ResultBar
              file={output}
              alternate={vector}
              summary={fileSize(output.size)}
            >
              <NextStep onClick={() => send("photos", [output])}>
                PDF로 만들기
              </NextStep>
              <NextStep onClick={() => send("text", [], text)}>
                내용을 텍스트로 정리
              </NextStep>
            </ResultBar>
          )}
        </>
      }
      toolbar={
        <div className="mp-inks" role="group" aria-label="QR 색상">
          <strong>코드 색상</strong>
          {[
            ["검정", "#000000"],
            ["남색", "#173654"],
            ["청록", "#125658"],
            ["자주", "#653553"],
          ].map(([name, hex]) => (
            <button
              key={hex}
              aria-label={name}
              title={name}
              aria-pressed={ink === hex}
              onClick={() => color(hex)}
            >
              <span style={{ background: hex }}>{ink === hex ? "✓" : ""}</span>
            </button>
          ))}
        </div>
      }
      status={"QR 코드 · " + pixels + " px"}
      input={
        <>
          <Scanner initial={initial?.files[0]} read={edit} />
          <textarea
            aria-label="QR 코드 내용"
            spellCheck={false}
            placeholder="링크나 문장을 입력하세요"
            value={text}
            onChange={(e) => edit(e.target.value)}
          />
        </>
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
      </div>
      <details className="mp-extra">
        <summary>QR 복원 설정</summary>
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
      </details>
      <small>화면용은 PNG, 크게 인쇄할 때는 SVG를 추천해요.</small>
    </Workspace>
  );
}
export default function Tools({
  route,
  minimize,
  app,
  parcel,
  consumed,
  getKit,
  pin,
}: {
  route: string;
  minimize: () => void;
  getKit: () => { recent: string[]; pinned: string[] };
  pin: (id: string, active: boolean) => string[];
  app?: AppInfo;
  parcel?: Parcel;
  consumed: () => void;
}) {
  const { theme, dark, chooseTheme } = useToolTheme();
  const [transfer, carry] = useState<
    Parcel & { resume?: boolean; transparent: boolean }
  >();
  const { ready } = useDesk();
  const quick = shortcut(route);
  const [full, maximize] = useState(false);
  const frame = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const node = frame.current;
    if (!node) return;
    node.scrollTop = 0;
    node.focus({ preventScroll: true });
  }, [route, ready]);
  const { bar, fold, resize, center } = useWindowMotion(
    frame,
    route,
    full,
    maximize,
    minimize,
    ready,
  );
  const entry = app && catalogTool(app);
  const mode = app?.symbol;
  const incoming =
    mode === parcel?.mode
      ? parcel
      : mode === transfer?.mode
        ? transfer
        : undefined;
  useEffect(() => {
    if (mode) openWindow(mode, route);
  }, [mode, route]);
  const continuing =
    !!(transfer?.resume && transfer.mode === mode) ||
    !!(mode && !incoming && (examples.has(mode) || drafts.has(mode)));
  useEffect(() => {
    if (ready && parcel && parcel.mode === mode) consumed();
  }, [parcel, mode, ready]);
  function send(mode: string, files: File[], text = "", resume = false) {
    if (
      !resume &&
      (files.length || text) &&
      drafts.has(mode) &&
      !confirm("이 도구의 기존 작업을 전달한 내용으로 바꿀까요?")
    )
      return;
    carry({ mode, files, text, resume, transparent: app?.symbol === "cutout" });
    location.hash = resume ? lastRoute(mode) : "#/tools/" + mode;
  }
  useEffect(() => {
    carry(undefined);
  }, [mode]);
  useEffect(() => {
    const old = document.title;
    window.scrollTo(0, 0);
    document.title = (entry?.name ?? "간편 도구") + " · 미노팩";
    return () => {
      document.title = old;
    };
  }, [app]);
  const controls = (
    <div className="window-controls">
      <WindowList
        mode={mode}
        resume={(key) => send(key, [], "", true)}
        center={() => {
          center();
          maximize(false);
        }}
      />
      <button aria-label="최소화" title="최소화" onClick={fold}>
        <Minus />
      </button>
      <button
        aria-label={full ? "이전 크기로" : "최대화"}
        title={full ? "이전 크기로" : "최대화"}
        onClick={() => maximize(!full)}
      >
        {full ? <Copy /> : <Square />}
      </button>
      <a
        href="#/kit"
        onClick={() => {
          if (mode) closeWindow(mode, route);
        }}
        aria-label="창 닫기"
        title="창 닫기"
      >
        <X />
      </a>
    </div>
  );
  if (!ready)
    return (
      <p className="tool-loading" role="status">
        기기의 작업을 확인하고 있어요…
      </p>
    );
  return (
    <div
      ref={frame}
      role="region"
      aria-label={quick?.title ?? entry?.name ?? "간편 도구"}
      tabIndex={-1}
      className="mp-tools tool-window"
      data-wide="true"
      data-fullscreen={full}
      data-mode={mode || "home"}
      data-dark={dark}
      style={{ "--app-color": entry?.color ?? "#19667b" } as CSSProperties}
    >
      {!app && (
        <header className="window-home" {...bar}>
          <a href="#/kit">
            <RiverMark />
            미노팩
          </a>
          <label className="mp-theme" title="도구 화면 테마">
            {theme === "system" ? <Monitor /> : dark ? <Moon /> : <Sun />}
            <select
              aria-label="도구 화면 테마"
              value={theme}
              onChange={(e) => chooseTheme(e.target.value)}
            >
              <option value="system">기기 설정</option>
              <option value="light">라이트</option>
              <option value="dark">다크</option>
            </select>
          </label>
          {controls}
        </header>
      )}
      <div className="win-grip" aria-hidden="true" {...resize} />
      <section aria-label="간편 도구">
        {!app || !mode ? (
          <ToolHome
            dark={dark}
            getKit={getKit}
            pin={pin}
            resume={(key, route) => {
              send(key, [], "", true);
              if (route && shortcut(route)?.mode === key) location.hash = route;
            }}
          />
        ) : (
          <>
            <div className="mp-title" {...bar}>
              <a
                href="#/tools"
                className="window-back"
                aria-label="도구 홈"
                title="도구 홈"
              >
                <ChevronLeft />
              </a>
              <span className="app-icon">
                <ToolIcon name={quick?.path ?? entry!.symbol!} />
              </span>
              <h1>{quick?.title ?? entry!.name}</h1>
              {entry && apps.includes(entry) && (
                <ToolPin key={entry.id} app={entry} getKit={getKit} pin={pin} />
              )}
              <PanelSwitch key={mode} />
              {controls}
            </div>
            <p>{quick?.hint ?? app.description}</p>
            {!quick && pdfModes.includes(mode) && (
              <div className="pdf-modes" role="group" aria-label="PDF 작업">
                {pdfModes.map((key, i) => (
                  <button
                    key={key}
                    aria-pressed={mode === key}
                    onClick={() => {
                      if (mode !== key) send(key, [], "", drafts.has(key));
                    }}
                  >
                    {["쪽 편집", "PDF 합치기", "사진을 PDF로"][i]}
                  </button>
                ))}
              </div>
            )}
            <workSwitch.Provider
              value={{ mode, open: (key) => send(key, [], "", true) }}
            >
              {["scan", "zip", "csv", "json"].includes(mode) ? (
                <Extra
                  key={mode}
                  mode={mode}
                  initial={incoming}
                  continuing={continuing}
                  send={send}
                />
              ) : mode === "text" ? (
                <TextTool
                  send={send}
                  continuing={continuing}
                  value={incoming?.text ?? ""}
                />
              ) : mode === "qr" ? (
                <QR continuing={continuing} send={send} initial={incoming} />
              ) : mode === "cutout" || mode === "ocr" ? (
                <Vision
                  key={mode}
                  mode={mode}
                  initial={incoming?.files[0]}
                  continuing={continuing}
                  send={send}
                />
              ) : (
                <Workbench
                  route={route}
                  key={quick?.path ?? mode}
                  mode={mode}
                  continuing={continuing}
                  transparent={!!transfer?.transparent}
                  initial={incoming?.files ?? []}
                  send={send}
                />
              )}
            </workSwitch.Provider>
          </>
        )}
        <footer>
          <LockKeyhole /> 입력한 내용과 파일은 이 기기에서만 처리해요.
        </footer>
      </section>
    </div>
  );
}
