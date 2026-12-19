import { heic } from "./photo";
import { ColorSample } from "./ColorSample";
import type { JoinOptions } from "./Join";
import { shortcut } from "./shortcuts";
import type { Notes } from "./pdfInk";
import { Shelf } from "./Shelf";
import { openProject } from "./project";
import { paused, forget } from "./drafts";
import { ExcelArea } from "./ExcelArea";
import { LayerPanel } from "./LayerPanel";
import { Layers, PenLine, PanelsTopLeft, Eye, Table2, FlipHorizontal } from "lucide-react";
import { TonePanel } from "./TonePanel";
import { neutral } from "./tone";
import { Sun, GripVertical } from "lucide-react";
import { PhotoPanel, Privacy } from "./PhotoPanel";
import { ResultBar, FileView, NextStep, size } from "./ResultBar";
import { type Mark } from "./photo";
import { useMemo, useRef } from "react";
import { original } from "./effects";
import { Presets, Editor, Watermark } from "./Presets";
import { Extract } from "./Extract";
import { useDefaults, useRemember } from "./preferences";
import { useEdits } from "./history";
import { useEffect, useState, type ReactNode } from "react";
import {
  Crop,
  Grid2X2,
  ScanLine,
  RotateCw,
  ImageOff,
  ArrowUp,
  ArrowDown,
  X,
  UploadCloud,
} from "lucide-react";
import { prepare, type Layout } from "./convert";
import { Workspace } from "./Workspace";
import { Lasso } from "lucide-react";
import { LocalAdjust } from "./LocalAdjust";
import { PdfView } from "./PdfView";

type Props = {
  route: string;
  mode: string;
  initial: File[];
  continuing: boolean;
  transparent: boolean;
  send: (mode: string, files: File[]) => void;
};
// Only file references in this tab. Never serialize or expose names in the URL.

export function Workbench({
  route,
  mode,
  initial,
  send,
  continuing,
  transparent,
}: Props) {
  const quick = shortcut(route)?.path;
  const outputType = quick === "pdf-images" ? "png" : "";
  const [resume, offer] = useState(() =>
    initial.length || continuing ? undefined : paused.get(mode),
  );
  const [asPdf, bundle] = useState(false);
  const pic = mode === "image",
    excel = mode === "xlsx-to-pdf",
    split = mode === "split",
    merge = mode === "merge",
    multi = !excel && !split;
  const accept = excel
    ? ".xlsx"
    : merge || split
      ? ".pdf"
      : pic
        ? ".jpg,.jpeg,.png,.webp,.heic,.heif"
        : ".jpg,.jpeg,.png,.webp,.heic,.heif,.pdf";
  const [effects, setEffects] = useState(original),
    [compress, setCompress] = useState(false),
    [numbered, setNumbered] = useState(false);
  const [marks, mark] = useState(new Map<File, Mark>()),
    [dpi, resolution] = useState(150),
    [pageFormat, exportAs] = useState(outputType as string);
  const job = useRef<AbortController | null>(null);
  const [attempt, retry] = useState(0),
    [progress, report] = useState([0, 0]);
  const prefs = useDefaults(quick ?? mode);
  const [demo, isDemo] = useState(false);
  const [files, set] = useState(initial),
    [message, warn] = useState("");
  useEffect(() => {
    if (files.length && !demo) paused.set(mode, files);
  }, [mode, files, demo]);
  const pdfStart = split && !quick && (!files.length || demo);
  const [layout, configure] = useState<Layout>({
    sheet: "",
    area: "",
    direction: String(prefs.direction ?? "auto"),
    margin: Number(prefs.margin ?? 10),
    repeat: !!prefs.repeat,
  });
  const [sheets, options] = useState<string[]>([]);
  const [range, select] = useState(""),
    [angles, rotate] = useState<Record<number, number>>({});
  const [targetKB, setTarget] = useState(Number(prefs.targetKB ?? 0));
  const [separate, setSeparate] = useState(!!prefs.separate);
  const [turns, setTurns] = useState(new Map<File, number>());
  const [writing, write] = useState(false),
    [notes, annotate] = useState<Notes>({});
  const [peek, setPeek] = useState(false);
  const [editPanel, showEditor] = useState(split);
  const [targetRow, targetFile] = useState<number>();
  const [ranges, setRanges] = useState<string[]>([]);
  const [format, choose] = useState(
      quick === "stitch"
        ? "png"
        : quick === "heic-jpg" ||
            (pic && !quick && initial.length > 0 && initial.every(heic))
          ? "jpeg"
          : transparent
            ? "png"
            : String(prefs.format ?? "jpeg"),
    ),
    [quality, tune] = useState(Number(prefs.quality ?? 82)),
    [width, resize] = useState("");
  const joining = quick === "stitch",
    colors = quick === "colors";
  const [join, arrange] = useState<JoinOptions>({
    direction: "down",
    gap: 0,
    color: "#ffffff",
  });
  const [palette, setPalette] = useState<string[]>([]);
  const paletteFile = useMemo(
    () =>
      new File([palette.join("\n")], "색상 팔레트.txt", { type: "text/plain" }),
    [palette],
  );
  const cache = useRef<import("./convert").BatchCache>(new WeakMap());
  const [prefix, renameBatch] = useState("");
  const [result, save] = useState<Awaited<ReturnType<typeof prepare>>>();
  const [error, fail] = useState(""),
    [busy, wait] = useState(false),
    [index, focus] = useState(0);
  useRemember(quick ?? mode, {
    format,
    quality,
    targetKB,
    separate,
    margin: layout.margin,
    direction: layout.direction,
    repeat: layout.repeat,
  });
  const edits = useEdits(
    {
      files,
      prefix,
      join,
      palette,
      marks,
      dpi,
      pageFormat,
      asPdf,
      effects,
      compress,
      numbered,
      demo,
      range,
      ranges,
      turns,
      angles,
      notes,
      layout,
      format,
      targetKB,
      quality,
      width,
      separate,
    },
    (s) => {
      set(s.files);
      setPalette(s.palette ?? []);
      if (s.join) arrange(s.join);
      renameBatch(s.prefix ?? "");
      bundle(!joining && !colors && s.asPdf);
      mark(s.marks);
      resolution(s.dpi);
      exportAs(s.pageFormat);
      setEffects(s.effects);
      setCompress(s.compress);
      setNumbered(s.numbered);
      isDemo(s.demo);
      select(s.range);
      setRanges(s.ranges);
      rotate(s.angles);
      annotate(s.notes ?? {});
      setTurns(s.turns);
      configure(s.layout);
      choose(joining ? "png" : s.format);
      setTarget(s.targetKB);
      tune(s.quality);
      resize(s.width);
      setSeparate(s.separate);
      focus(0);
      warn("");
      save(undefined);
    },
    files.length === 0 || !!(excel && !layout.sheet),
    { mode, resume: continuing, active: !!files.length && !demo },
  );
  const target = format === "png" ? 0 : targetKB;
  const validWidth =
    !width || (+width > 0 && +width <= 16000 && Number.isInteger(+width));
  const ready =
    !colors &&
    files.length >= (merge ? 2 : 1) &&
    (!excel || !!layout.sheet) &&
    validWidth;
  useEffect(() => {
    if (!excel || !files.length) return;
    let active = true;
    import("./table")
      .then((m) => m.sheets(files[0]))
      .then((names) => {
        if (!active) return;
        if (!names.length) throw Error();
        options(names);
        configure((o) =>
          names.includes(o.sheet) ? o : { ...o, sheet: names[0] },
        );
      })
      .catch(() => {
        if (active) warn("표시할 시트가 없거나 읽을 수 없는 엑셀 파일이에요.");
      });
    return () => {
      active = false;
    };
  }, [files, excel]);
  const lastInput = useRef<File[]>([]);
  useEffect(() => {
    save(undefined);
    fail("");
    wait(Boolean(ready));
    if (!ready) return;
    const abort = new AbortController();
    job.current = abort;
    report([0, files.length]);
    // Start new files immediately. Debounce repeated slider and pen edits.
    const delay =
      lastInput.current !== files ? 0 : mode === "split" ? 140 : 220;
    lastInput.current = files;
    const timer = setTimeout(async () => {
      if (abort.signal.aborted) return;
      try {
        const out = await prepare(
          mode,
          files,
          {
            target,
            prefix,
            join: joining ? join : undefined,
            cache: cache.current,
            marks,
            dpi,
            pageFormat,
            asPdf,
            effects,
            compress,
            numbered,
            separate,
            ranges,
            format,
            width: Number(width),
            quality,
            layout,
            range,
            turns,
            angles,
            notes,
          },
          abort.signal,
          (n, t) => {
            if (!abort.signal.aborted) report([n, t]);
          },
        );
        if (!abort.signal.aborted) save(out);
      } catch (e) {
        if (!abort.signal.aborted)
          fail(
            e instanceof Error && /[가-힣]/.test(e.message)
              ? e.message
              : "파일을 읽지 못했어요. 형식이나 암호 설정을 확인해 주세요.",
          );
      } finally {
        if (!abort.signal.aborted) wait(false);
      }
    }, delay);
    return () => {
      abort.abort();
      clearTimeout(timer);
    };
  }, [
    ready,
    prefix,
    join,
    joining,
    asPdf,
    marks,
    attempt,
    dpi,
    pageFormat,
    effects,
    compress,
    numbered,
    files,
    mode,
    target,
    separate,
    ranges,
    format,
    width,
    quality,
    layout,
    range,
    turns,
    angles,
    notes,
  ]);
  function change(next: File[]) {
    save(undefined);
    changeView("결과");
    if (!next.length) {
      forget(mode);
      setPalette([]);
      renameBatch("");
      cache.current = new WeakMap();
      offer(undefined);
      bundle(false);
      exportAs(outputType);
      isDemo(false);
      setEffects(original);
      setCompress(false);
      setNumbered(false);
    }
    if (mode === "photos")
      setTurns((old) => new Map([...old].filter(([f]) => next.includes(f))));
    if (split || excel) showEditor(split);
    mark((old) => new Map([...old].filter(([f]) => next.includes(f))));
    set(next);
    warn("");
    focus(Math.max(0, next.indexOf(files[index])));
    if (split) {
      select("");
      rotate({});
      annotate({});
      write(false);
    }
    if (excel) {
      options([]);
      configure((o) => ({ ...o, sheet: "", area: "", widths: {}, breaks: [] }));
    }
  }
  const projectPick = useRef<HTMLInputElement>(null);
  const [opening, setOpening] = useState(false);
  async function restoreProject(input: File) {
    if (
      opening ||
      (!demo &&
        files.length &&
        !confirm("현재 사진 목록을 프로젝트로 교체할까요?"))
    )
      return;
    setOpening(true);
    try {
      const p = await openProject(input);
      change([p.file]);
      isDemo(false);
      offer(undefined);
      mark(new Map([[p.file, p.mark]]));
      setEffects(p.effects);
      choose(joining ? "png" : p.format);
      tune(p.quality);
      resize(p.width ? String(p.width) : "");
      setTarget(p.targetKB);
      bundle(false);
      changeView("레이어");
    } catch {
      warn(
        "프로젝트를 열 수 없어요. 미노팩에서 저장한 .mino 파일을 확인하세요.",
      );
    } finally {
      setOpening(false);
    }
  }
  function load(items: File[]) {
    if (pic && !colors && items.some((f) => /\.mino$/i.test(f.name))) {
      if (items.length !== 1)
        return warn("프로젝트는 한 번에 하나만 열 수 있어요.");
      void restoreProject(items[0]);
      return;
    }
    if (!items.length || opening) return;
    if (
      pdfStart &&
      (items.length > 1 || !items[0].name.toLowerCase().endsWith(".pdf"))
    ) {
      if (
        items.length > 30 ||
        items.reduce((sum, f) => sum + f.size, 0) > 50 * 1024 * 1024
      )
        return warn("파일 30개, 합계 50MB까지 선택하세요.");
      if (!items.every((f) => /\.(pdf|jpe?g|png|webp|hei[cf])$/i.test(f.name)))
        return warn("PDF 또는 사진 파일을 선택하세요.");
      const target = items.every((f) => /\.pdf$/i.test(f.name))
        ? "merge"
        : "photos";
      send(target, items);
      return;
    }
    if (pic && !quick && (!files.length || demo) && items.every(heic))
      choose("jpeg");
    const next = multi && !demo ? [...files, ...items] : items;
    if (!multi && items.length > 1) return warn("파일 한 개만 선택해 주세요.");
    if (
      next.some(
        (f) => !accept.split(",").some((s) => f.name.toLowerCase().endsWith(s)),
      )
    )
      return warn(accept + " 파일을 선택해 주세요.");
    if (
      next.length > 30 ||
      next.reduce((n, f) => n + f.size, 0) > 50 * 1024 * 1024
    )
      return warn("최대 30개, 합계 50MB까지 가능해요.");
    if (merge) setRanges(next.map((_, i) => (demo ? "" : (ranges[i] ?? ""))));
    if (demo && quick === "watermark" && effects.stamp === "Mino")
      setEffects({ ...effects, stamp: "" });
    isDemo(false);
    offer(undefined);
    change(next);
  }
  function move(i: number, delta: number) {
    if (merge) {
      const copy = files.map((_, j) => ranges[j] ?? "");
      copy.splice(i + delta, 0, ...copy.splice(i, 1));
      setRanges(copy);
    }
    const next = files.slice();
    next.splice(i + delta, 0, ...next.splice(i, 1));
    change(next);
  }
  const [view, changeView] = useState("결과");
  const editing =
    pic &&
    [
      "부분 보정",
      "레이어",
      "색 보정",
      "모자이크",
      "문서 스캔",
      "자르기",
    ].includes(view);
  const source = files[index],
    after = joining
      ? result?.download
      : result?.bySource
        ? result.bySource[index]
        : result?.items[index];
  const editPages = split && files[0];
  const output = (
    <>
      <div aria-live="polite" className="mp-feedback">
        {busy && (
          <div className="mp-job">
            <span>
              {excel ? "표 변환 중" : split ? "PDF 편집 중" : "처리 중"}{" "}
              {progress[1] > 1 ? progress[0] + " / " + progress[1] : ""}
            </span>
            <progress
              aria-label="처리 진행률"
              value={progress[1] > 1 ? progress[0] : undefined}
              max={progress[1] || 1}
            />
            <button
              onClick={() => {
                job.current?.abort();
                wait(false);
                fail("작업을 취소했어요.");
              }}
            >
              취소
            </button>
          </div>
        )}
        {error && (
          <div className="mp-recover">
            <ImageOff aria-hidden="true" />
            <p role="alert">{error}</p>
            <div>
              <button onClick={() => retry(attempt + 1)}>다시 시도</button>
              <button
                onClick={() => {
                  const picker = document.createElement("input");
                  picker.type = "file";
                  picker.accept = accept;
                  picker.multiple = multi;
                  picker.onchange = () => {
                    const replacements = Array.from(picker.files || []);
                    if (!replacements.length) return;
                    if (
                      replacements.length > 30 ||
                      replacements.reduce((n, f) => n + f.size, 0) >
                        50 * 1024 * 1024 ||
                      replacements.some(
                        (f) =>
                          !accept
                            .split(",")
                            .some((ext) => f.name.toLowerCase().endsWith(ext)),
                      )
                    ) {
                      warn(
                        accept + " · 최대 30개, 합계 50MB까지 선택해 주세요.",
                      );
                      return;
                    }
                    if (
                      demo &&
                      quick === "watermark" &&
                      effects.stamp === "Mino"
                    )
                      setEffects({ ...effects, stamp: "" });
                    isDemo(false);
                    offer(undefined);
                    setRanges([]);
                    change(replacements);
                  };
                  picker.click();
                }}
              >
                {files.length > 1 ? "전체 파일 바꾸기" : "다른 파일 선택"}
              </button>
            </div>
          </div>
        )}
      </div>
      {!!result?.failed?.length && !editing && (
        <div className="batch-error" role="alert">
          {result.failed.length}개 실패 · ZIP에는 성공한 {result.items.length}
          개만 담았어요.{" "}
          <button onClick={() => retry(attempt + 1)}>
            실패한 사진 다시 시도
          </button>
        </div>
      )}
      {result && !editing && !(excel && editPanel) && (
        <ResultBar
          file={result.download}
          summary={
            <>
              {files.length > 1 &&
                (result.failed?.length
                  ? result.items.length + "/" + files.length
                  : files.length) + "개 · "}
              {size(files.reduce((n, f) => n + f.size, 0))} →{" "}
              {size(result.download.size)}
              {pic && !asPdf && (() => {
                const before = files.reduce((n, f) => n + f.size, 0),
                  saved = Math.round((1 - result.download.size / before) * 100);
                return saved > 0 ? <b className="mp-saved">{saved}% 줄었어요</b> : null;
              })()}
            </>
          }
        >
          {pic && !asPdf ? (
            <>
              <NextStep onClick={() => send("photos", result.items)}>
                변환한 사진을 PDF로
              </NextStep>
              {after && <>
                <NextStep onClick={() => send("cutout", [after])}>배경 제거</NextStep>
                <NextStep onClick={() => send("ocr", [after])}>글자 추출</NextStep>
              </>}
              <NextStep onClick={() => send("zip", result.items)}>ZIP으로 보내기</NextStep>
            </>
          ) : (
            <>
              {!split && (
                <NextStep
                  onClick={() =>
                    send("split", pic ? [result.download] : result.items)
                  }
                >
                  {pic ? "PDF 쪽 편집하기" : "쪽 편집하기"}
                </NextStep>
              )}
              {split && (
                <NextStep onClick={() => send("zip", result.items)}>
                  ZIP으로 보내기
                </NextStep>
              )}
              {!merge && !pic && (
                <NextStep onClick={() => send("merge", result.items)}>
                  다른 PDF와 합치기
                </NextStep>
              )}
            </>
          )}
        </ResultBar>
      )}
    </>
  );
  const preview: ReactNode =
    excel && editPanel && layout.sheet ? (
      <ExcelArea
        key={layout.sheet}
        file={files[0]}
        sheet={layout.sheet}
        area={layout.area}
        layout={layout}
        configure={configure}
        apply={(area) => {
          configure({ ...layout, area });
          showEditor(false);
        }}
      />
    ) : pic && error ? null : editPages && editPanel ? (
      <PdfView
        file={files[0]}
        edit={{
          range,
          select,
          angles,
          rotate,
          notes,
          annotate,
          writing,
          replace: (file, r, clones) => {
            if (clones) {
              const turns = { ...angles },
                ink = { ...notes };
              for (const { from, to } of clones) {
                turns[to] = angles[from] ?? 0;
                ink[to] = structuredClone(notes[from] ?? []);
              }
              rotate(turns);
              annotate(ink);
            }
            save(undefined);
            set([file]);
            select(r);
          },
        }}
      />
    ) : colors && source ? (
      <ColorSample
        key={index}
        file={source}
        add={(c) => setPalette([...new Set([c, ...palette])].slice(0, 32))}
      />
    ) : pic && source ? (
      <>
        {!editing && (
          <div role="group" aria-label="사진 비교 방식" className="mp-switch">
            {["결과", "비교"].map((choice) => (
              <button
                key={choice}
                aria-pressed={view === choice}
                onClick={() => changeView(choice)}
              >
                {choice === "비교" ? <><FlipHorizontal size={15}/>비교</> : choice}
              </button>
            ))}
          </div>
        )}
        {view === "부분 보정" ? (
          <LocalAdjust
            key={index}
            file={source}
            initial={marks.get(source)?.adjust}
            finish={(v) => {
              if (v !== null)
                mark(
                  new Map(marks).set(source, {
                    ...marks.get(source),
                    adjust: v,
                  }),
                );
              changeView("결과");
            }}
          />
        ) : view === "레이어" ? (
          <LayerPanel
            key={index}
            file={source}
            mark={marks.get(source)}
            effects={effects}
            width={validWidth ? Number(width) : 0}
            opaque={format === "jpeg"}
            output={{ quality, format, targetKB }}
            finish={(layers) => {
              if (layers)
                mark(
                  new Map(marks).set(source, { ...marks.get(source), layers }),
                );
              changeView("결과");
            }}
          />
        ) : view === "색 보정" ? (
          <TonePanel
            key={index}
            file={source}
            mark={marks.get(source)}
            effects={effects}
            width={validWidth ? Number(width) : 0}
            opaque={format === "jpeg"}
            count={files.length}
            finish={(tone) => {
              if (tone) setEffects({ ...effects, tone });
              changeView("결과");
            }}
          />
        ) : ["원본", "결과", "나란히"].includes(view) ? (
          <div className="mp-compare" data-view={peek ? "원본" : view}
            onPointerDown={e=>{
              if(view!=="결과"||e.button!==0||!after) return;
              e.currentTarget.setPointerCapture(e.pointerId);
              setPeek(true);
            }}
            onPointerUp={()=>setPeek(false)} onLostPointerCapture={()=>setPeek(false)}
            onPointerCancel={()=>setPeek(false)} onContextMenu={e=>e.preventDefault()}>
            <figure>
              <FileView file={source} />
              <figcaption>원본 · {size(source.size)}</figcaption>
            </figure>
            <figure>
              {after ? (
                <>
                  <FileView file={after} />
                  <figcaption>변환 후 · {size(after.size)}{after.size < source.size && <b className="mp-saved">−{Math.round((1 - after.size / source.size) * 100)}%</b>}<span className="mp-was"> (원본 {size(source.size)})</span></figcaption>
                </>
              ) : (
                <figcaption>
                  {busy
                    ? "변환 중…"
                    : result?.failed?.includes(index)
                      ? "이 사진은 변환하지 못했어요."
                      : "미리보기"}
                </figcaption>
              )}
            </figure>
          </div>
        ) : (
          <PhotoPanel
            key={view + index + source.name + source.lastModified}
            file={source}
            after={after}
            mode={view}
            mark={marks.get(source) || {}}
            update={(m) => mark(new Map(marks).set(source, m))}
            done={() => changeView("결과")}
          />
        )}
      </>
    ) : result ? (
      <PdfView file={result.items[0]} print={excel ? layout : undefined} />
    ) : null;
  return (
    <Workspace
      receive={load}
      sources={files}
      results={
        result && !editing && !(excel && editPanel)
          ? Array.from(
              new Set([
                ...result.items,
                ...(result.download.type === "application/zip" &&
                result.items.length > 1
                  ? []
                  : [result.download]),
              ]),
            )
          : []
      }
      pendingEdit={editing}
      settingsLater
      layerEditor={view === "레이어"}
      tools={
        pic &&
        !colors &&
        source &&
        !editing &&
        !error && (
          <div className="mp-editbar" role="group" aria-label="사진 편집">
            <button onClick={() => changeView("자르기")}>
              <Crop />
              자르기
            </button>
            <button
              aria-label={files.length > 1 ? "전체 사진 회전" : "사진 회전"}
              onClick={() => {
                changeView("결과");
                setEffects({ ...effects, turn: (effects.turn + 90) % 360 });
              }}
            >
              <RotateCw />
              {files.length > 1 ? "전체 회전" : "회전"}
            </button>
            <button onClick={() => changeView("색 보정")}>
              <Sun />색 보정
            </button>
            <button onClick={() => changeView("부분 보정")}>
              <Lasso />
              부분 보정
            </button>
            <button onClick={() => changeView("모자이크")}>
              <Grid2X2 />
              모자이크
            </button>
            <button onClick={() => changeView("레이어")}>
              <Layers />
              레이어
            </button>
            <button onClick={() => changeView("문서 스캔")}>
              <ScanLine />
              문서 스캔
            </button>
          </div>
        )
      }
      fileTitle={
        pic
          ? "사진 열기"
          : excel
            ? "엑셀 열기"
            : mode === "photos"
              ? "사진 · PDF 열기"
              : "PDF 열기"
      }
      toolbar={
        <>
          {" "}
          {message && <p role="alert">{message}</p>}
          {excel && layout.sheet && !editPanel && <div className="print-quick" role="group" aria-label="인쇄 미리보기 설정">
            <strong>{layout.sheet}</strong>
            {(["auto","portrait","landscape"] as const).map((dir,i)=>
              <button key={dir} aria-pressed={layout.direction===dir} onClick={()=>configure({...layout,direction:dir})}>{["자동","세로","가로"][i]}</button>)}
            {layout.area && <button onClick={()=>configure({...layout,area:""})}>전체 범위</button>}
          </div>}
          {(editPages || (excel && layout.sheet)) && (
            <div className="mp-modes" role="group" aria-label="작업 화면">
              <button
                aria-pressed={editPanel && !writing}
                onClick={() => {
                  write(false);
                  showEditor(true);
                }}
              >
                {excel ? <Table2/> : <PanelsTopLeft/>}{excel ? "셀로 범위 선택" : "쪽 편집"}
              </button>
              {editPages && (
                <button
                  aria-pressed={editPanel && writing}
                  onClick={() => {
                    write(true);
                    showEditor(true);
                  }}
                >
                  <PenLine/>서명·필기
                </button>
              )}
              <button
                aria-pressed={!editPanel}
                onClick={() => showEditor(false)}
              >
                <Eye/>출력 미리보기
              </button>
            </div>
          )}
        </>
      }
      settingsTitle={
        excel ? "인쇄 설정" : split ? "PDF 저장 설정" : colors ? "색상 팔레트" : joining ? "이어붙이기 설정" : undefined
      }
      output={
        colors ? (
          palette.length ? (
            <ResultBar
              file={paletteFile}
              summary={palette.length + "색"}
              text={palette.join("\n")}
            >
              <NextStep onClick={() => send("image", files)}>
                사진 편집하기
              </NextStep>
            </ResultBar>
          ) : null
        ) : (
          output
        )
      }
      edits={edits}
      active={!!files.length}
      example={async () => {
        const sample = await (await import("./examples")).examples(mode);
        if (joining)
          sample.push(
            new File([sample[0]], "한강 풍경 2.png", { type: sample[0].type }),
          );
        if (quick === "watermark")
          setEffects({ ...effects, stamp: effects.stamp || "Mino" });
        setRanges(sample.map(() => ""));
        change(sample);
        isDemo(true);
      }}
      reset={() => {
        changeView("결과");
        change([]);
        setRanges([]);
      }}
      status={
        (demo ? "예제 · " : "") +
        (pic
          ? !editing && view==="결과" && after ? "누르고 있는 동안 원본 보기" : editing
            ? view
            : source?.name || "사진"
          : (split || excel) && editPanel
            ? excel
              ? layout.sheet
              : files[0]?.name
            : "PDF 미리보기")
      }
      input={
        <>
          {" "}
          {resume && !files.length && (
            <small>
              이 탭에서 선택한 원본만 열어요. 편집 영역은 다시 지정해 주세요.
            </small>
          )}
          {resume && !files.length && (
            <div className="mp-picks">
              <button
                onClick={() => {
                  change(resume);
                  offer(undefined);
                }}
              >
                이전 파일 {resume.length}개 이어서 열기
              </button>
              <button
                onClick={() => {
                  forget(mode);
                  offer(undefined);
                }}
              >
                잊기
              </button>
            </div>
          )}
          <label className="mp-drop" data-full={!!files.length}>
            <input
              type="file"
              multiple={multi || pdfStart}
              disabled={opening}
              accept={
                pdfStart
                  ? ".pdf,.jpg,.jpeg,.png,.webp,.heic,.heif"
                  : pic && !colors
                    ? accept + ",.mino"
                    : accept
              }
              onChange={(e) => {
                load(Array.from(e.target.files ?? []));
                e.target.value = "";
              }}
            />
            <UploadCloud />
            <strong>
              {demo
                ? "내 파일로 바꾸기"
                : files.length
                  ? multi
                    ? "파일 추가"
                    : "파일 바꾸기"
                  : "파일 선택"}
            </strong>
            <small>
              {excel
                ? "XLSX"
                : pdfStart
                  ? "PDF 또는 사진"
                  : split || merge
                    ? "PDF"
                    : pic
                      ? "JPG · PNG · WebP · HEIC"
                      : "JPG · PNG · WebP · HEIC · PDF"}
              　{" · "}
              {multi || pdfStart ? "30개 · 합계 " : ""}최대 50MB
            </small>
          </label>
          {pic && !colors && !files.length && (
            <details className="mp-other-open">
              <summary>다른 방법으로 열기</summary>
              <Shelf restore={restoreProject} />
              <input
                hidden
                ref={projectPick}
                type="file"
                accept=".mino"
                onChange={(e) => {
                  load(Array.from(e.target.files ?? []));
                  e.target.value = "";
                }}
              />
              <button
                className="mp-action"
                disabled={opening}
                onClick={() => projectPick.current?.click()}
              >
                {opening ? "여는 중…" : "프로젝트 파일 열기 (.mino)"}
              </button>
              <button
                type="button"
                className="mp-action"
                onClick={() => {
                  const picker = document.createElement("input");
                  picker.type = "file";
                  picker.accept = "image/*";
                  picker.setAttribute("capture", "environment");
                  picker.onchange = () => {
                    const file = picker.files?.[0];
                    if (file) {
                      load([file]);
                      changeView("문서 스캔");
                    }
                  };
                  picker.click();
                }}
              >
                문서 촬영 또는 사진으로 스캔
              </button>
            </details>
          )}
        </>
      }
      preview={preview}
      listInSettings={multi && !pic && files.length === 1}
      listFirst={multi && !pic && files.length > 1}
      phoneSheet
      list={
        <div className="mp-filelist">
          {mode === "photos" &&
            files.some((f) => !f.name.toLowerCase().endsWith(".pdf")) && (
              <small>사진을 누르면 90°씩 돌아가요.</small>
            )}
          {multi && !pic && files.length > 1 && (
            <div className="mp-sequence">
              <strong>파일 순서 · {files.length}개</strong>
              <button
                onClick={() => {
                  if (merge)
                    setRanges(files.map((_, j) => ranges[j] ?? "").reverse());
                  change([...files].reverse());
                }}
              >
                순서 뒤집기
              </button>
            </div>
          )}
          {files.map((f, i) => (
            <div
              className="mp-file"
              key={i}
              data-file-index={i}
              data-target={targetRow === i}
            >
              {multi && !editing && files.length > 1 && (
                <span
                  className="mp-grip"
                  aria-hidden="true"
                  onPointerDown={(e) => {
                    if (e.button === 0)
                      e.currentTarget.setPointerCapture(e.pointerId);
                  }}
                  onPointerMove={(e) => {
                    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
                    const row = document
                      .elementFromPoint(e.clientX, e.clientY)
                      ?.closest<HTMLElement>("[data-file-index]");
                    targetFile(row ? Number(row.dataset.fileIndex) : undefined);
                  }}
                  onLostPointerCapture={() => targetFile(undefined)}
                  onPointerUp={(e) => {
                    const target = document
                      .elementFromPoint(e.clientX, e.clientY)
                      ?.closest<HTMLElement>("[data-file-index]");
                    if (
                      e.currentTarget.hasPointerCapture(e.pointerId) &&
                      target &&
                      Number(target.dataset.fileIndex) !== i
                    )
                      move(i, Number(target.dataset.fileIndex) - i);
                    targetFile(undefined);
                  }}
                >
                  <GripVertical />
                  {i + 1}
                </span>
              )}
              {mode === "photos" && !/\.pdf$/i.test(f.name) && (
                <button
                  className="mp-turn"
                  aria-label={f.name + " 회전"}
                  onClick={() =>
                    setTurns(
                      new Map(turns).set(f, ((turns.get(f) ?? 0) + 90) % 360),
                    )
                  }
                >
                  <span
                    style={{
                      transform: "rotate(" + (turns.get(f) ?? 0) + "deg)",
                    }}
                  >
                    <FileView file={f} />
                  </span>
                  <RotateCw />
                </button>
              )}
              {pic ? (
                <div className="batch-row">
                  <button
                    disabled={editing}
                    className="mp-name"
                    aria-pressed={i === index}
                    onClick={() => {
                      changeView("결과");
                      focus(i);
                    }}
                  >
                    {f.name}
                  </button>
                  {result?.bySource && (
                    <small>
                      {result.bySource[i]
                        ? size(f.size) +
                          " → " +
                          size(result.bySource[i]!.size) +
                          " · " +
                          result.bySource[i]!.name
                        : "변환 실패 · 파일 확인 필요"}
                    </small>
                  )}
                </div>
              ) : (
                <span>{f.name}</span>
              )}
              {!result?.bySource && <small>{size(f.size)}</small>}
              {multi && (pic || files.length > 1) && (
                <>
                  <button
                    aria-label={f.name + " 위로"}
                    disabled={!i || editing}
                    onClick={() => move(i, -1)}
                  >
                    <ArrowUp />
                  </button>
                  <button
                    aria-label={f.name + " 아래로"}
                    disabled={editing || i === files.length - 1}
                    onClick={() => move(i, 1)}
                  >
                    <ArrowDown />
                  </button>
                </>
              )}
              <button
                disabled={editing}
                aria-label={f.name + " 삭제"}
                onClick={() => {
                  if (merge) setRanges(ranges.filter((_, j) => j !== i));
                  change(files.filter((_, j) => j !== i));
                }}
              >
                <X />
              </button>
              {merge && (
                <label className="mp-range">
                  포함할 쪽
                  <input
                    aria-label={i + 1 + "번 파일 포함할 쪽"}
                    type="text"
                    placeholder="전체 또는 1, 3-5"
                    value={ranges[i] ?? ""}
                    onChange={(e) =>
                      setRanges(
                        files.map((_, j) =>
                          j === i ? e.target.value : (ranges[j] ?? ""),
                        ),
                      )
                    }
                  />
                </label>
              )}
            </div>
          ))}
        </div>
      }
    >
      {" "}
      {colors && (
        <>
          <small>최근 추가한 색상 32개까지 담을 수 있어요.</small>
          {palette.map((c) => (
            <div className="fine-tools" key={c}>
              <span
                style={{
                  width: 30,
                  height: 30,
                  borderRadius: 5,
                  background: c,
                  border: "1px solid var(--line)",
                }}
              />
              <code>{c}</code>
              <button
                aria-label={c + " 삭제"}
                onClick={() => setPalette(palette.filter((v) => v !== c))}
              >
                삭제
              </button>
            </div>
          ))}
        </>
      )}
      {pic && !colors && (
        <>
          {quick === "watermark" && (
            <Watermark value={effects} set={setEffects} />
          )}
          {joining && (
            <div className="batch-options">
              <label>
                연결 방향
                <select
                  value={join.direction}
                  onChange={(e) =>
                    arrange({
                      ...join,
                      direction: e.target.value === "down" ? "down" : "across",
                    })
                  }
                >
                  <option value="down">세로</option>
                  <option value="across">가로</option>
                </select>
              </label>
              <label>
                사진 간격 {join.gap}px
                <input
                  type="range"
                  min="0"
                  max="120"
                  value={join.gap}
                  onChange={(e) => arrange({ ...join, gap: +e.target.value })}
                />
              </label>
              <label>
                바탕색
                <input
                  type="color"
                  value={join.color}
                  onChange={(e) => arrange({ ...join, color: e.target.value })}
                />
              </label>
              <small>
                작은 사진의 폭이나 높이에 맞춰요. 결과는 PNG로 저장해요.
              </small>
            </div>
          )}
          {files.length > 1 && !asPdf && !joining && (
            <label>
              일괄 파일 이름
              <input
                maxLength={60}
                value={prefix}
                placeholder="원본 이름 유지"
                onChange={(e) => renameBatch(e.target.value)}
              />
            </label>
          )}
          <div className="mp-options">
            <label hidden={joining}>
              저장 형식
              <select value={format} onChange={(e) => choose(e.target.value)}>
                <option value="jpeg">JPG</option>
                <option value="png">PNG</option>
                <option value="webp">WebP</option>
              </select>
            </label>
            <label>
              가로 크기 (px)
              <input
                type="number"
                min="1"
                max="16000"
                placeholder="원본 유지"
                value={width}
                onChange={(e) => resize(e.target.value)}
              />
            </label>
          </div>
          {!validWidth && (
            <p role="alert">가로 크기는 1~16,000 사이의 정수로 입력하세요.</p>
          )}
          {format !== "png" && (
            <label>
              장당 목표 용량
              <select
                value={target}
                onChange={(e) => setTarget(+e.target.value)}
              >
                <option value={0}>품질 직접 조절</option>
                {[100, 300, 500, 1000, 2000].map((n) => (
                  <option key={n} value={n}>
                    {n.toLocaleString("ko-KR")} KB 이하
                  </option>
                ))}
              </select>
            </label>
          )}
          {format !== "png" && !target && (
            <label>
              품질　{quality}%
              <input
                type="range"
                min="10"
                max="100"
                value={quality}
                onChange={(e) => tune(+e.target.value)}
              />
            </label>
          )}
          <small>
            {target > 0 && "용량에 맞춰 품질을 자동 조절해요. "}
            {"여러 장은 " +
              (joining ? "한 장으로 연결해요." : "ZIP으로 저장해요.")}
            {format === "jpeg" && " 투명 배경은 흰색으로 바뀌어요."}
          </small>
        </>
      )}
      {pic && !colors && (
        <>
          <Presets
            current={{
              format,
              width,
              quality,
              targetKB,
              tone: effects.tone,
              crop: effects.crop,
              turn: effects.turn,
              mosaic: effects.mosaic,
              asPdf,
              numbered,
            }}
            apply={(r) => {
              choose(joining ? "png" : r.format);
              resize(r.width);
              tune(r.quality);
              setTarget(r.targetKB);
              setEffects({
                ...effects,
                tone: r.tone ?? neutral,
                crop: r.crop,
                turn: r.turn ?? 0,
                mosaic: r.mosaic ?? "off",
              });
              bundle(!joining && !!r.asPdf);
              setNumbered(!!r.numbered);
            }}
          />
          {source && <Privacy key={index + source.name} file={source} />}
          <Editor
            dedicated={quick === "watermark"}
            value={effects}
            set={setEffects}
          />
        </>
      )}
      {split && (
        <label>
          저장할 페이지
          <input
            type="text"
            placeholder="전체 또는 1, 3-5"
            value={range}
            onChange={(e) => select(e.target.value)}
          />
        </label>
      )}
      {split && (
        <>
          <label>
            출력 형식
            <select
              value={pageFormat || (separate ? "separate" : "")}
              onChange={(e) => {
                const v = e.target.value;
                setSeparate(v === "separate");
                exportAs(v === "separate" ? "" : v);
              }}
            >
              <option value="">PDF 한 개</option>
              <option value="separate">한 쪽씩 PDF · ZIP</option>
              <option value="png">쪽별 PNG · ZIP</option>
              <option value="jpeg">쪽별 JPG · ZIP</option>
            </select>
          </label>
          {pageFormat && (
            <label>
              해상도
              <select value={dpi} onChange={(e) => resolution(+e.target.value)}>
                {[96, 150, 300].map((n) => (
                  <option key={n} value={n}>
                    {n} dpi
                  </option>
                ))}
              </select>
            </label>
          )}
          {separate && !pageFormat && (
            <small>
              편집한 순서대로 001.pdf부터 저장해요. 다음 도구에는 한 문서로
              넘겨요.
            </small>
          )}
        </>
      )}
      {merge && (
        <p>
          파일마다 필요한 쪽을 골라 위에서부터 합쳐요. 비워 두면 모든 쪽을
          포함해요.
        </p>
      )}
      {mode === "photos" && (
        <>
          <label>
            사진 품질　{quality}%
            <input
              type="range"
              min="10"
              max="100"
              value={quality}
              onChange={(e) => tune(+e.target.value)}
            />
          </label>
          <details className="mp-extra">
            <summary>A4 출력 프리셋</summary>
            <button
              className="mp-action"
              onClick={() => {
                configure({ ...layout, margin: 10, direction: "portrait" });
                tune(90);
              }}
            >
              A4 세로 · 여백 10mm · 품질 90%
            </button>
          </details>
        </>
      )}
      {excel && (
        <>
          {sheets.length > 0 && (
            <label>
              시트
              <select
                value={layout.sheet}
                onChange={(e) =>
                  configure({
                    ...layout,
                    sheet: e.target.value,
                    area: "",
                    widths: {},
                    breaks: [],
                  })
                }
              >
                {sheets.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </label>
          )}
          <label>
            인쇄 영역
            <input
              type="text"
              placeholder="사용 영역 전체 또는 A1:F30"
              value={layout.area}
              onChange={(e) => configure({ ...layout, area: e.target.value })}
            />
          </label>
        </>
      )}
      {(excel || mode === "photos") && (
        <div className="mp-options">
          <label>
            용지 방향
            <select
              value={layout.direction}
              onChange={(e) =>
                configure({ ...layout, direction: e.target.value })
              }
            >
              <option value="auto">자동</option>
              <option value="portrait">세로</option>
              <option value="landscape">가로</option>
            </select>
          </label>
          <label>
            여백
            <select
              value={layout.margin}
              onChange={(e) =>
                configure({ ...layout, margin: +e.target.value })
              }
            >
              {[5, 10, 15, 20].map((n) => (
                <option value={n} key={n}>
                  {n} mm
                </option>
              ))}
            </select>
          </label>
        </div>
      )}
      {pic && !joining && !colors && (
        <label className="mp-check">
          <input
            type="checkbox"
            checked={asPdf}
            onChange={(e) => bundle(e.target.checked)}
          />
          편집 후 A4 PDF로 묶기
        </label>
      )}
      {pic && asPdf && result && (
        <details className="mp-extra">
          <summary>최종 PDF 미리보기</summary>
          <PdfView file={result.items[0]} print={excel ? layout : undefined} />
        </details>
      )}
      {(!pic || asPdf) && (
        <label className="mp-check">
          <input
            type="checkbox"
            checked={numbered}
            onChange={(e) => setNumbered(e.target.checked)}
          />
          쪽 번호 넣기
        </label>
      )}
      {split && (
        <>
          <label className="mp-check">
            <input
              type="checkbox"
              checked={compress}
              onChange={(e) => setCompress(e.target.checked)}
            />
            PDF 압축
          </label>
          <small>
            용량이 줄면 페이지를 이미지로 바꿔요. 텍스트 검색과 링크가 사라져요.
          </small>
          {files[0] && (
            <details className="mp-extra">
              <summary>삽입 이미지 추출</summary>
              <Extract file={files[0]} />
            </details>
          )}
        </>
      )}
      {excel && (
        <>
          <label className="mp-check">
            <input
              type="checkbox"
              checked={layout.repeat}
              onChange={(e) =>
                configure({ ...layout, repeat: e.target.checked })
              }
            />
            첫 행을 페이지마다 반복
          </label>
          <small>
            A4 · 최대 24열, 1,500행. 차트는 제외하고 수식은 저장된 값만
            표시해요.
          </small>
        </>
      )}
    </Workspace>
  );
}
