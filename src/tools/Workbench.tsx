import { original } from "./effects";
import { Presets, Editor } from "./Presets";
import { Extract } from "./Extract";
import { useDefaults, useRemember } from "./preferences";
import { useEdits } from "./history";
import { useEffect, useState, type ReactNode } from "react";
import {
  ArrowUp,
  ArrowDown,
  X,
  UploadCloud,
  Download,
  ArrowRight,
} from "lucide-react";
import { prepare, type Layout } from "./convert";
import { Workspace } from "./Workspace";
import { PdfView } from "./PdfView";

function size(n: number) {
  return n >= 1048576
    ? (n / 1048576).toFixed(2) + " MB"
    : Math.ceil(n / 1024) + " KB";
}
export function FileView({
  file,
  download = false,
  hide = false,
}: {
  file: File;
  download?: boolean;
  hide?: boolean;
}) {
  const [url, set] = useState("");
  useEffect(() => {
    const u = URL.createObjectURL(file);
    set(u);
    return () => URL.revokeObjectURL(u);
  }, [file]);
  return (
    <>
      {!hide && url && file.type.startsWith("image/") && (
        <img src={url} alt={file.name} />
      )}
      {url && download && (
        <a href={url} download={file.name}>
          <Download /> {file.name.split(".").pop()?.toUpperCase()} 다운로드 ·{" "}
          {size(file.size)}
        </a>
      )}
    </>
  );
}
type Props = {
  mode: string;
  initial: File[];
  send: (mode: string, files: File[]) => void;
};
export function Workbench({ mode, initial, send }: Props) {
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
        ? ".jpg,.jpeg,.png,.webp"
        : ".jpg,.jpeg,.png,.webp,.pdf";
  const [effects, setEffects] = useState(original),
    [compress, setCompress] = useState(false),
    [numbered, setNumbered] = useState(false);
  const prefs = useDefaults(mode);
  const [demo, isDemo] = useState(false);
  const [files, set] = useState(initial),
    [over, drag] = useState(false),
    [message, warn] = useState("");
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
  const [ranges, setRanges] = useState<string[]>([]);
  const [format, choose] = useState(String(prefs.format ?? "jpeg")),
    [quality, tune] = useState(Number(prefs.quality ?? 82)),
    [width, resize] = useState("");
  const [result, save] = useState<Awaited<ReturnType<typeof prepare>>>();
  const [error, fail] = useState(""),
    [busy, wait] = useState(false),
    [index, focus] = useState(0);
  useRemember(mode, {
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
      effects,
      compress,
      numbered,
      demo,
      range,
      ranges,
      angles,
      layout,
      format,
      targetKB,
      quality,
      width,
      separate,
    },
    (s) => {
      set(s.files);
      setEffects(s.effects);
      setCompress(s.compress);
      setNumbered(s.numbered);
      isDemo(s.demo);
      select(s.range);
      setRanges(s.ranges);
      rotate(s.angles);
      configure(s.layout);
      choose(s.format);
      setTarget(s.targetKB);
      tune(s.quality);
      resize(s.width);
      setSeparate(s.separate);
      focus(0);
      warn("");
      save(undefined);
    },
    files.length === 0 || !!(excel && !layout.sheet),
  );
  const target = format === "png" ? 0 : targetKB;
  const validWidth =
    !width || (+width > 0 && +width <= 16000 && Number.isInteger(+width));
  const ready =
    files.length >= (merge ? 2 : 1) && (!excel || !!layout.sheet) && validWidth;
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
  useEffect(() => {
    save(undefined);
    fail("");
    wait(Boolean(ready));
    if (!ready) return;
    const abort = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const out = await prepare(
          mode,
          files,
          {
            target,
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
            angles,
          },
          abort.signal,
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
    }, 300);
    return () => {
      abort.abort();
      clearTimeout(timer);
    };
  }, [
    ready,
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
    angles,
  ]);
  function change(next: File[]) {
    save(undefined);
    if (!next.length) {
      isDemo(false);
      setEffects(original);
      setCompress(false);
      setNumbered(false);
    }
    set(next);
    warn("");
    focus(0);
    if (split) {
      select("");
      rotate({});
    }
    if (excel) {
      options([]);
      configure((o) => ({ ...o, sheet: "", area: "" }));
    }
  }
  function load(items: File[]) {
    if (!items.length) return;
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
    isDemo(false);
    change(next);
  }
  function move(i: number, delta: number) {
    if (merge) {
      const copy = ranges.slice();
      copy.splice(i + delta, 0, ...copy.splice(i, 1));
      setRanges(copy);
    }
    const next = files.slice();
    next.splice(i + delta, 0, ...next.splice(i, 1));
    change(next);
  }
  const [view, changeView] = useState("결과");
  const source = files[index],
    after = result?.items[index];
  const editPages = split && files[0];
  function link(next: string, label: string) {
    if (!result || next === mode) return;
    return (
      <button className="mp-next" onClick={() => send(next, result.items)}>
        {label}
        <ArrowRight />
      </button>
    );
  }
  const preview: ReactNode = editPages ? (
    <PdfView file={files[0]} edit={{ range, select, angles, rotate }} />
  ) : pic && source ? (
    <>
      <div role="group" aria-label="사진 비교 방식" className="mp-switch">
        {["원본", "결과", "나란히"].map((choice) => (
          <button
            key={choice}
            aria-pressed={view === choice}
            onClick={() => changeView(choice)}
          >
            {choice}
          </button>
        ))}
      </div>
      <div className="mp-compare" data-view={view}>
        <figure>
          <FileView file={source} />
          <figcaption>원본 · {size(source.size)}</figcaption>
        </figure>
        <figure>
          {after ? (
            <>
              <FileView file={after} />
              <figcaption>변환 후 · {size(after.size)}</figcaption>
            </>
          ) : (
            <figcaption>{busy ? "변환 중…" : "미리보기"}</figcaption>
          )}
        </figure>
      </div>
    </>
  ) : result ? (
    <PdfView file={result.download} />
  ) : null;
  return (
    <Workspace
      edits={edits}
      active={!!files.length}
      example={async () => {
        const sample = await (await import("./examples")).examples(mode);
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
        (pic ? "원본과 변환 결과" : split ? "페이지 편집" : "PDF 미리보기")
      }
      input={
        <>
          {" "}
          <label
            className="mp-drop"
            data-over={over}
            data-full={!!files.length}
            onDragOver={(e) => {
              e.preventDefault();
              drag(true);
            }}
            onDragLeave={() => drag(false)}
            onDrop={(e) => {
              e.preventDefault();
              drag(false);
              load(Array.from(e.dataTransfer.files));
            }}
          >
            <input
              type="file"
              multiple={multi}
              accept={accept}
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
                : split || merge
                  ? "PDF"
                  : pic
                    ? "JPG · PNG · WebP"
                    : "JPG · PNG · WebP · PDF"}
              　{" · "}
              {multi ? "30개 · 합계 " : ""}최대 50MB
            </small>
          </label>
          {message && <p role="alert">{message}</p>}
        </>
      }
      preview={preview}
      list={
        <div className="mp-filelist">
          {files.map((f, i) => (
            <div className="mp-file" key={i}>
              {pic ? (
                <button
                  className="mp-name"
                  aria-pressed={i === index}
                  onClick={() => focus(i)}
                >
                  {f.name}
                </button>
              ) : (
                <span>{f.name}</span>
              )}
              <small>{size(f.size)}</small>
              {multi && (
                <>
                  <button
                    aria-label={f.name + " 위로"}
                    disabled={!i}
                    onClick={() => move(i, -1)}
                  >
                    <ArrowUp />
                  </button>
                  <button
                    aria-label={f.name + " 아래로"}
                    disabled={i === files.length - 1}
                    onClick={() => move(i, 1)}
                  >
                    <ArrowDown />
                  </button>
                </>
              )}
              <button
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
      {pic && (
        <>
          <Presets
            current={{ format, width, quality, targetKB, crop: effects.crop }}
            apply={(r) => {
              choose(r.format);
              resize(r.width);
              tune(r.quality);
              setTarget(r.targetKB);
              setEffects({ ...effects, crop: r.crop });
            }}
          />
          <Editor value={effects} set={setEffects} />
          <div className="mp-options">
            <label>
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
            {target > 0 && "용량에 맞춰 품질을 자동 조절해요. "}여러 장은
            ZIP으로 저장해요.
            {format === "jpeg" && " 투명 배경은 흰색으로 바뀌어요."}
          </small>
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
          <label className="mp-check">
            <input
              type="checkbox"
              checked={separate}
              onChange={(e) => setSeparate(e.target.checked)}
            />
            한 쪽씩 나눠 ZIP으로 저장
          </label>
          {separate && (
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
                  configure({ ...layout, sheet: e.target.value, area: "" })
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
      {!pic && (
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
          {result && (compress || numbered) && (
            <details className="mp-extra">
              <summary>
                출력 미리보기 · {size(files[0].size)} →{" "}
                {size(result.items[0].size)}
              </summary>
              <PdfView file={result.items[0]} />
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
      <div aria-live="polite">
        {busy && <p>결과를 만드는 중…</p>}
        {error && <p role="alert">{error}</p>}
      </div>
      {result && (
        <div className="mp-result">
          {pic && (
            <small className="mp-summary">
              {files.length}장 합계 ·{" "}
              {size(files.reduce((n, f) => n + f.size, 0))} →{" "}
              {size(result.items.reduce((n, f) => n + f.size, 0))}
            </small>
          )}
          <FileView
            key={result.download.name}
            file={result.download}
            download
            hide
          />
          {pic ? (
            link("photos", "변환한 사진을 PDF로")
          ) : (
            <>
              {" "}
              {link("split", "페이지 편집하기")}{" "}
              {link("merge", "다른 PDF와 합치기")}{" "}
            </>
          )}
        </div>
      )}
    </Workspace>
  );
}
