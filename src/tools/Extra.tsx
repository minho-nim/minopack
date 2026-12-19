import { useState, useEffect, useMemo, useRef } from "react";
import {
  ArrowUp,
  ArrowDown,
  Camera,
  Trash2,
  UploadCloud,
  Plus,
  FileArchive,
  RotateCw,
  ArchiveRestore,
  FilePlus2,
} from "lucide-react";
import { Workspace } from "./Workspace";
import { ResultBar, FileView, NextStep, size } from "./ResultBar";
import { useEdits } from "./history";
import type { Parcel } from "./Intake";
import type { Send } from "./drafts";
import { fileJob } from "./fileJob";
import { csv, formatJSON, parseTable } from "./dataFormats";
import { encode } from "./convert";
import { PdfView } from "./PdfView";

const blank = {
  files: [] as File[],
  text: "",
  sep: ",",
  spaces: 2,
  lang: "kor+eng",
  rotations: new Map<File, number>(),
  auto: false,
  lighten: false,
  extract: false,
  demo: false,
};
type State = typeof blank;
function safeMessage(e: unknown) {
  return e instanceof Error && /[가-힣]/.test(e.message)
    ? e.message
    : "파일을 열 수 없어요. 형식과 암호 설정을 확인하세요.";
}
async function examplePages() {
  const c = document.createElement("canvas");
  c.width = 900;
  c.height = 580;
  const ctx = c.getContext("2d")!;
  const files = [];
  for (const title of ["MINOPACK 2026", "SEOUL STUDIO"]) {
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, 900, 580);
    ctx.fillStyle = "#153650";
    ctx.font = "bold 60px sans-serif";
    ctx.fillText(title, 64, 134);
    ctx.fillStyle = "#28716a";
    ctx.fillRect(64, 174, 750, 4);
    ctx.font = "40px sans-serif";
    ctx.fillText("Seoul   /   Han River", 64, 268);
    files.push(
      new File([await encode(c, "image/png")], title + ".png", {
        type: "image/png",
      }),
    );
  }
  return files;
}
export function Extra({
  mode,
  initial,
  continuing,
  send,
}: {
  mode: string;
  initial?: Parcel;
  continuing: boolean;
  send: Send;
}) {
  const table = mode === "csv",
    json = mode === "json",
    scan = mode === "scan",
    zip = mode === "zip",
    plain = table || json;
  const [s, set] = useState<State>(blank);
  const { files, text, sep, spaces, lang, auto, lighten, extract, demo } = s;
  const [result, save] = useState<File[]>([]),
    [error, warn] = useState(""),
    [busy, report] = useState(""),
    [attempt, retry] = useState(0),
    [page, turn] = useState(0);
  const turns = useMemo(
    () => s.rotations ?? new Map<File, number>(),
    [s.rotations],
  );
  const scanCache = useRef<import("./SearchPdf").ScanCache>(new Map());
  const job = useRef<AbortController | null>(null);
  const [raw, showRaw] = useState(false);
  const ticket = useRef(0);
  const active = !!(files.length || text);
  const patch = (p: Partial<State>) => set((old) => ({ ...old, ...p }));
  const edits = useEdits(s, set, !active, {
    mode,
    resume: continuing,
    active: active && !demo,
  });
  function reset() {
    ticket.current++;
    showRaw(false);
    set(blank);
    warn("");
    turn(0);
  }
  async function load(items: File[], example = false, unpack?: boolean) {
    const id = ++ticket.current;
    warn("");
    if (!items.length) return;
    try {
      if (plain) {
        if (items.length !== 1 || items[0].size > 2 * 1024 * 1024)
          throw Error("2MB 이하의 텍스트 파일 하나를 선택하세요.");
        const source = await items[0].text();
        if (id !== ticket.current) return;
        const first = source.split(/\r?\n/)[0];
        showRaw(false);
        set({
          ...blank,
          files: items,
          text: source,
          sep: first.includes("\t")
            ? "\t"
            : first.includes(";") && !first.includes(",")
              ? ";"
              : ",",
          demo: example,
        });
      } else {
        const unpacking =
          zip &&
          (unpack ?? (items.length === 1 && /\.zip$/i.test(items[0].name)));
        const next =
          example || demo || unpacking || extract
            ? items
            : [...files, ...items];
        if (
          next.length > 30 ||
          next.reduce((a, f) => a + f.size, 0) > 50 * 1024 * 1024
        )
          throw Error("파일 30개, 합계 50MB까지 선택하세요.");
        if (
          scan &&
          next.some((f) => !/\.(png|jpe?g|webp|hei[cf])$/i.test(f.name))
        )
          throw Error("JPG, PNG, WebP 또는 HEIC 사진을 선택하세요.");
        patch({
          files: next,
          extract: unpacking,
          demo: example,
          rotations: new Map(
            [...turns].filter(([file]) => next.includes(file)),
          ),
        });
      }
      turn(0);
    } catch (e) {
      if (id === ticket.current) warn(safeMessage(e));
    }
  }
  useEffect(() => {
    if (initial?.files.length) void load(initial.files);
    else if (initial?.text) patch({ text: initial.text });
  }, []);
  async function example() {
    if (scan) return load(await examplePages(), true);
    if (zip)
      return load(
        [
          new File(["MINOPACK"], "작업 메모.txt"),
          new File(["이름,수량\n연필,3"], "목록.csv"),
        ],
        true,
      );
    showRaw(false);
    set({
      ...blank,
      text: json
        ? '{\n  "name": "Minopack",\n  "location": "서울",\n  "tools": ["PDF", "OCR", "CSV"]\n}'
        : "항목,수량,금액\n조명,2,84000\n의자,1,112000\n선반,1,68000",
      demo: true,
    });
  }
  const parsed = useMemo(() => {
    try {
      if (!plain || !text) return {};
      if (text.length > 2e6) throw Error("내용을 200만 자 이내로 줄여 주세요.");
      if (json) JSON.parse(text);
      const rows = table ? parseTable(text, sep) : undefined;
      return {
        rows,
        file: new File(
          [table ? "\uFEFF" : "", text],
          table ? "표.csv" : "데이터.json",
          { type: table ? "text/csv" : "application/json" },
        ),
      };
    } catch (e) {
      return {
        problem: json
          ? "JSON 문법을 확인하세요. " + (e as Error).message
          : safeMessage(e),
      };
    }
  }, [text, sep, plain, json, table]);
  const [jobError, fail] = useState("");
  useEffect(() => {
    if (plain) return;
    const controller = new AbortController(),
      signal = controller.signal;
    job.current = controller;
    save([]);
    fail("");
    report("");
    if (!files.length) {
      scanCache.current.clear();
      return;
    }
    const progress = (v: string) => {
      if (!signal.aborted) report(v);
    };
    progress(
      scan ? "글자 인식 준비 중…" : extract ? "압축 푸는 중…" : "압축 중…",
    );
    const timer = setTimeout(
      async () => {
        try {
          const out = scan
            ? [
                await (
                  await import("./SearchPdf")
                ).searchable(
                  files,
                  lang,
                  auto,
                  lighten,
                  signal,
                  progress,
                  scanCache.current,
                  turns,
                ),
              ]
            : await fileJob<File[]>(
                new Worker(new URL("./archive.worker.ts", import.meta.url), {
                  type: "module",
                }),
                { files, extract },
                signal,
                progress,
              );
          if (!signal.aborted) save(out);
        } catch (e) {
          if (!signal.aborted) fail(safeMessage(e));
        } finally {
          progress("");
        }
      },
      scan ? 140 : 40,
    );
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [files, turns, auto, lang, lighten, extract, plain, scan, attempt]);
  const outputs = plain ? (parsed.file ? [parsed.file] : []) : result;
  const out = outputs[0];
  const rows = parsed.rows;
  const cols = rows ? Math.max(...rows.map((r) => r.length)) : 0;
  const start = rows
    ? Math.min(page, Math.floor((rows.length - 1) / 50)) * 50
    : 0;
  function updateRows(next: string[][], delim = sep) {
    showRaw(false);
    patch({ text: csv(next, delim), sep: delim, demo: false });
  }
  function move(i: number, d: number) {
    const next = files.slice();
    next.splice(i + d, 0, ...next.splice(i, 1));
    patch({ files: next });
  }
  function format(n: number) {
    try {
      patch({ text: formatJSON(text, n), spaces: n, demo: false });
      warn("");
    } catch (e) {
      warn(safeMessage(e));
    }
  }
  const field = (
    <textarea
      spellCheck={false}
      className="data-field"
      aria-label={json ? "JSON 원문" : "CSV 원문"}
      placeholder={
        json
          ? "JSON을 입력하거나 붙여넣으세요"
          : "쉼표로 구분한 표를 붙여넣으세요"
      }
      value={text}
      onChange={(e) => {
        showRaw(true);
        patch({ text: e.target.value, demo: false });
        warn("");
        turn(0);
      }}
    />
  );
  const controls = table ? (
    <>
      <label>
        구분 기호
        <select
          value={sep}
          onChange={(e) => {
            const d = e.target.value;
            rows && cols > 1 ? updateRows(rows, d) : patch({ sep: d });
          }}
        >
          <option value=",">쉼표</option>
          <option value=";">세미콜론</option>
          <option value={"\t"}>탭</option>
        </select>
      </label>
      <div className="fine-tools">
        <button
          disabled={(rows?.length ?? 0) * cols >= 20000}
          onClick={() => {
            const next = [...(rows ?? []), Array(Math.max(1, cols)).fill("")];
            updateRows(next);
            turn(Math.floor((next.length - 1) / 50));
          }}
        >
          <Plus />행 추가
        </button>
        <button
          disabled={!rows || cols >= 100}
          onClick={() => rows && updateRows(rows.map((r) => [...r, ""]))}
        >
          <Plus />열 추가
        </button>
      </div>
    </>
  ) : json ? (
    <>
      <div className="fine-tools">
        {[2, 4, 0].map((n) => (
          <button
            key={n}
            disabled={!parsed.file}
            aria-pressed={spaces === n}
            onClick={() => format(n)}
          >
            {n ? n + "칸 들여쓰기" : "한 줄로"}
          </button>
        ))}
      </div>
      <small role="status">
        {parsed.file
          ? "올바른 JSON · " + size(parsed.file.size)
          : "내용을 입력하면 문법을 확인해요."}
      </small>
    </>
  ) : scan ? (
    <>
      <label>
        인식 언어
        <select value={lang} onChange={(e) => patch({ lang: e.target.value })}>
          <option value="kor+eng">한국어 + 영어</option>
          <option value="kor">한국어</option>
          <option value="eng">영어</option>
        </select>
      </label>
      <label>
        <input
          type="checkbox"
          checked={auto}
          onChange={(e) => patch({ auto: e.target.checked })}
        />{" "}
        문서 경계 자동 찾기
      </label>
      <label>
        <input
          type="checkbox"
          checked={lighten}
          onChange={(e) => patch({ lighten: e.target.checked })}
        />{" "}
        그림자 완화
      </label>
      <small>모든 쪽에 적용해요. 글자 인식 결과는 원본과 다를 수 있어요.</small>
      <label className="camera-btn">
        <Camera size={18} aria-hidden="true" /> 카메라로 한 장 추가
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp,image/heic,image/heif"
          capture="environment"
          onChange={(e) => {
            void load([...(e.target.files ?? [])]);
            e.target.value = "";
          }}
        />
      </label>
    </>
  ) : (
    <>
      <small>
        파일 30개 또는 ZIP 하나를 선택하세요. 해제는 200개, 합계 100MB까지
        지원해요.
      </small>
      {files.length === 1 && /\.zip$/i.test(files[0].name) && (
        <button onClick={() => patch({ extract: !extract })}>
          {extract ? "ZIP 자체를 다시 압축" : "압축 풀기"}
        </button>
      )}
    </>
  );
  const grid = rows && (
    <div className="data-grid">
      <table>
        <thead>
          <tr>
            <th />
            {Array.from({ length: cols }, (_, i) => (
              <th key={i}>
                <button
                  aria-label={i + 1 + "열 삭제"}
                  disabled={cols === 1}
                  onClick={() =>
                    updateRows(rows.map((r) => r.filter((_, j) => i !== j)))
                  }
                >
                  {i + 1}열 ×
                </button>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.slice(start, start + 50).map((r, j) => (
            <tr key={start + j}>
              <th>
                <button
                  aria-label={start + j + 1 + "행 삭제"}
                  onClick={() =>
                    updateRows(rows.filter((_, i) => i !== start + j))
                  }
                >
                  {start + j + 1} ×
                </button>
              </th>
              {Array.from({ length: cols }, (_, i) => (
                <td key={i}>
                  <textarea
                    rows={1}
                    aria-label={start + j + 1 + "행 " + (i + 1) + "열"}
                    value={r[i] ?? ""}
                    onChange={(e) => {
                      const next = rows.slice(),
                        line = r.slice();
                      while (line.length <= i) line.push("");
                      line[i] = e.target.value;
                      next[start + j] = line;
                      updateRows(next);
                    }}
                  />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {rows.length > 50 && (
        <div className="fine-tools">
          <button disabled={!start} onClick={() => turn(start / 50 - 1)}>
            이전
          </button>
          {start + 1}–{Math.min(rows.length, start + 50)} / {rows.length}
          <button
            disabled={start + 50 >= rows.length}
            onClick={() => turn(start / 50 + 1)}
          >
            다음
          </button>
        </div>
      )}
    </div>
  );
  const listing = (
    <div className="extra-files">
      {(extract ? outputs : files).map((f, i) => (
        <div key={i}>
          {scan ? (
            <div
              className="scan-thumb"
              style={{ transform: "rotate(" + (turns.get(f) || 0) + "deg)" }}
            >
              <FileView file={f} />
            </div>
          ) : (
            <FileArchive size={18} />
          )}
          <span>
            {i + 1}. {f.name}
            <small>{size(f.size)}</small>
          </span>
          {extract ? (
            <FileView file={f} download />
          ) : (
            <>
              {scan && (
                <button
                  aria-label={i + 1 + "번 사진 회전"}
                  title="오른쪽으로 90도 회전"
                  onClick={() =>
                    patch({
                      rotations: new Map(turns).set(
                        f,
                        ((turns.get(f) || 0) + 90) % 360,
                      ),
                    })
                  }
                >
                  <RotateCw />
                </button>
              )}
              <button
                aria-label={i + 1 + "번 위로"}
                disabled={!i}
                onClick={() => move(i, -1)}
              >
                <ArrowUp />
              </button>
              <button
                aria-label={i + 1 + "번 아래로"}
                disabled={i === files.length - 1}
                onClick={() => move(i, 1)}
              >
                <ArrowDown />
              </button>
              <button
                aria-label={i + 1 + "번 제거"}
                onClick={() =>
                  files.length === 1
                    ? reset()
                    : patch({ files: files.filter((_, j) => j !== i) })
                }
              >
                <Trash2 />
              </button>
            </>
          )}
        </div>
      ))}
    </div>
  );
  return (
    <Workspace
      edits={edits}
      receive={load}
      fill={plain ? (value) => patch({ text: value, demo: false }) : undefined}
      active={active}
      example={example}
      reset={reset}
      sources={files}
      results={outputs}
      fileTitle="파일 열기"
      settingsLater={mode === "zip" || scan}
      settingsTitle={
        scan
          ? "스캔 설정"
          : table
            ? "표 편집"
            : json
              ? "문법과 서식"
              : "압축 설정"
      }
      input={
        <label className="mp-drop" data-full={active}>
          <input
            type="file"
            accept={
              scan
                ? ".jpg,.jpeg,.png,.webp,.heic,.heif"
                : json
                  ? ".json,.txt"
                  : table
                    ? ".csv,.tsv,.txt"
                    : undefined
            }
            multiple={!plain}
            onChange={(e) => {
              void load([...(e.target.files ?? [])]);
              e.target.value = "";
            }}
          />
          <UploadCloud />
          <strong>
            {active
              ? plain || extract
                ? "파일 바꾸기"
                : "파일 추가"
              : "파일 선택"}
          </strong>
          <small>{plain ? "UTF-8 · 최대 2MB" : "30개 · 최대 50MB"}</small>
        </label>
      }
      status={
        table && rows
          ? rows.length + "행 · " + cols + "열"
          : json
            ? "JSON"
            : scan
              ? "스캔 · " + files.length + "쪽"
              : extract
                ? "압축 해제 · " + outputs.length + "개"
                : "압축할 파일 · " +
                  files.length +
                  "개 · " +
                  size(files.reduce((n, f) => n + f.size, 0))
      }
      toolbar={
        <>
          {zip && (
            <div className="mp-modes" role="group" aria-label="ZIP 작업">
              <button
                aria-pressed={!extract}
                onClick={(e) => {
                  e.currentTarget
                    .closest(".mp-work")
                    ?.querySelector<HTMLInputElement>(".mp-drop input")
                    ?.click();
                }}
              >
                <FilePlus2 />
                파일 압축
              </button>
              <button
                aria-pressed={extract}
                onClick={() => {
                  if (
                    files.length === 1 &&
                    /\.zip$/i.test(files[0].name) &&
                    !extract
                  ) {
                    patch({ extract: true });
                    return;
                  }
                  const picker = document.createElement("input");
                  picker.type = "file";
                  picker.accept = ".zip";
                  picker.onchange = () => {
                    if (picker.files?.[0])
                      void load([picker.files[0]], false, true);
                  };
                  picker.click();
                }}
              >
                <ArchiveRestore />
                ZIP 열기
              </button>
            </div>
          )}
          {(error || jobError || parsed.problem) && (
            <p role="alert">
              {error || jobError || parsed.problem}{" "}
              {jobError && (
                <button onClick={() => retry(attempt + 1)}>다시 시도</button>
              )}
            </p>
          )}
          {busy && (
            <div className="mp-job">
              <span role="status">{busy}</span>
              <button
                onClick={() => {
                  job.current?.abort();
                  report("");
                  fail("작업을 취소했어요.");
                }}
              >
                취소
              </button>
            </div>
          )}
        </>
      }
      preview={
        plain ? (
          <>
            {table && rows && (
              <div className="fine-tools">
                <button aria-pressed={!raw} onClick={() => showRaw(false)}>
                  표 보기
                </button>
                <button aria-pressed={raw} onClick={() => showRaw(true)}>
                  원문 편집
                </button>
              </div>
            )}
            {raw ? field : grid || field}
          </>
        ) : active ? (
          scan && out ? (
            <div className="scan-layout">
              <PdfView file={out} />
              <div>
                <strong>쪽 순서와 회전</strong>
                {listing}
              </div>
            </div>
          ) : (
            listing
          )
        ) : null
      }
      list={null}
      output={
        out && !extract ? (
          <ResultBar
            file={out}
            summary={size(out.size)}
            text={plain ? text : undefined}
          >
            {scan ? (
              <NextStep onClick={() => send("split", [out])}>
                PDF 쪽 편집
              </NextStep>
            ) : plain ? (
              <NextStep onClick={() => send("zip", [out])}>
                ZIP으로 보내기
              </NextStep>
            ) : (
              <NextStep onClick={() => void load([out], demo, true)}>
                압축 풀기
              </NextStep>
            )}
          </ResultBar>
        ) : null
      }
    >
      {controls}
    </Workspace>
  );
}
