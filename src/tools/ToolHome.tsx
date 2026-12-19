import { Cabinet } from "./Archive";
import { shortcuts } from "./shortcuts";
import { drafts, forget, useDesk } from "./drafts";
import { useState, useRef, useEffect } from "react";
import { Plus, Search, X, Star, History } from "lucide-react";
import { apps } from "../data";
import { matchesApp } from "../appSearch.mjs";
import { ActionIcon, ToolIcon, toolsByMode } from "./ToolIcon";

const sections = [
  ["이미지", ["image", "cutout", "ocr"]],
  ["문서", ["split", "scan", "xlsx-to-pdf"]],
  ["기타 도구", ["zip", "qr", "text"]],
] as const;
type KitActions = {
  getKit: () => { recent: string[]; pinned: string[] };
  pin: (id: string, active: boolean) => string[];
};
export function ToolPin({
  app,
  getKit,
  pin,
}: KitActions & { app: (typeof apps)[number] }) {
  const [active, setActive] = useState(() => getKit().pinned.includes(app.id));
  const [notice, say] = useState("");
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => say(""), 2400);
    return () => clearTimeout(timer);
  }, [notice]);
  const action = active ? "내 앱에서 빼기" : "내 앱에 담기";
  return (
    <>
      <button
        type="button"
        className="mp-pin"
        aria-label={app.name + " " + action}
        title={action}
        aria-pressed={active}
        onClick={() => {
          try {
            setActive(pin(app.id, !active).includes(app.id));
            say(active ? "내 앱에서 뺐어요." : "내 앱에 담았어요.");
          } catch {
            say("저장할 수 없어요. 미노팩 설정에서 저장 상태를 확인하세요.");
          }
        }}
      >
        <Star size={18} fill={active ? "currentColor" : "none"} />
      </button>
      {notice && (
        <div className="mp-pin-notice" role="status">
          {notice}
        </div>
      )}
    </>
  );
}
export function ToolHome({
  dark,
  getKit,
  pin,
  resume,
}: {
  dark: boolean;
  getKit: () => { pinned: string[]; recent: string[] };
  pin: (id: string, active: boolean) => string[];
  resume: (key: string, route?: string) => void;
}) {
  const { on } = useDesk();
  const [kit] = useState(getKit);

  const [notice, say] = useState("");
  useEffect(() => {
    if (!notice) return;
    const id = setTimeout(() => say(""), 2400);
    return () => clearTimeout(id);
  }, [notice]);
  const [saved, setSaved] = useState(() => [...drafts.keys()].reverse());
  const recent = kit.recent
    .filter((id) => id.startsWith("tool-"))
    .map((id) => id.slice(5))
    .filter((key) => !saved.includes(key))
    .slice(0, 3);
  const [query, edit] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const [preview, show] = useState<(typeof apps)[number]>();
  const quick = shortcuts.filter(
    (item) =>
      (!!query.trim() || !["heic-jpg", "watermark"].includes(item.path)) &&
      (item.title + item.hint)
        .replace(/\s/g, "")
        .toLowerCase()
        .includes(query.replace(/\s/g, "").toLowerCase()),
  );
  const tools = apps.filter(
    (a) => a.id.startsWith("tool-") && matchesApp(a, query),
  );
  return (
    <>
      <div className="mp-intro">
        <h1>간편 도구</h1>
        <label>
          <Search />
          <input
            aria-label="간편 도구 검색"
            placeholder="도구 이름이나 할 일 검색"
            value={query}
            onChange={(e) => edit(e.target.value)}
          />
          {query && (
            <button aria-label="검색어 지우기" onClick={() => edit("")}>
              <X />
            </button>
          )}
        </label>
      </div>

      {!query && (saved.length > 0 || recent.length > 0) && (
        <div className="mp-return">
          {saved.length > 0 && (
            <>
              <div className="mp-return-title">
                <strong>이어서 작업</strong>
                <button
                  onClick={() => {
                    if (
                      !window.confirm(
                        "이어서 작업 목록과 해당 복구본을 지울까요? 작업 보관함은 유지돼요.",
                      )
                    )
                      return;
                    saved.forEach(forget);
                    setSaved([]);
                    say("이 탭의 작업을 비웠어요.");
                  }}
                >
                  작업 비우기
                </button>
              </div>
              <div className="mp-return-items">
                {saved.map((key) => (
                  <button key={key} onClick={() => resume(key)}>
                    <ToolIcon name={key} />
                    {toolsByMode.get(key)?.name}
                  </button>
                ))}
              </div>
              <small>
                {on
                  ? "자동 복구가 켜져 있어요. 이 기기에 마지막 작업을 저장해요."
                  : "도구마다 마지막 작업 1개를 기억해요. 새로고침하거나 탭을 닫으면 사라져요."}
              </small>
            </>
          )}
          {!!recent.length && (
            <div className="mp-return-items">
              <strong>
                <History size={15} />
                최근 도구
              </strong>
              {recent.map((key) => (
                <a key={key} href={"#/tools/" + key}>
                  {toolsByMode.get(key)?.name}
                </a>
              ))}
            </div>
          )}
        </div>
      )}
      <div className="mp-pin-notice" role="status">
        {notice}
      </div>
      <div className="mp-shelf">
        <div className="start-column">
          {" "}
          <div className="mp-start">
            <div className="mp-print" aria-hidden="true" />
            <div>
              <h2>파일로 시작하기</h2>
              <p>파일을 놓거나 복사한 내용을 붙여넣으세요.</p>
            </div>
            <button
              className="mp-import"
              onClick={() => window.dispatchEvent(new Event("mino-pick"))}
            >
              파일 선택 <Plus size={18} />
            </button>
          </div>
          {!!quick.length && (
            <details
              className="conversion-options"
              key={query ? "search" : "home"}
              open={!!query}
            >
              <summary>변환 바로가기</summary>
              <nav className="mp-convert" aria-label="변환 바로가기">
                {quick.map((item) => (
                  <a key={item.path} href={"#/tools/" + item.path}>
                    <ActionIcon name={item.path} />
                    {item.title}
                  </a>
                ))}
              </nav>
            </details>
          )}
        </div>
        <div className="mp-gallery">
          {sections.map(([name, ids]) => {
            const rows = ids.flatMap((id) =>
              tools.filter((a) => a.symbol === id),
            );
            return (
              rows.length > 0 && (
                <div key={name}>
                  <h2>{name}</h2>
                  {rows.map((a) => (
                    <div className="mp-row" key={a.id}>
                      <a href={a.url}>
                        <ToolIcon name={a.symbol!} />
                        <span className="mp-row-text">
                          {a.name}
                          <small>{a.short}</small>
                        </span>
                      </a>
                      <ToolPin app={a} getKit={getKit} pin={pin} />
                      <button
                        className="mp-example"
                        title="작업 화면 예시 보기"
                        aria-label={a.name + " 예시 화면 보기"}
                        onClick={() => {
                          show(a);
                          dialog.current?.showModal();
                        }}
                      >
                        <span>예시</span>
                      </button>
                    </div>
                  ))}
                </div>
              )
            );
          })}
          {!tools.length && !quick.length && (
            <p role="status">
              일치하는 도구가 없어요.{" "}
              <button className="mp-clear" onClick={() => edit("")}>
                전체 보기
              </button>
            </p>
          )}
        </div>
      </div>
      {!query && <Cabinet resume={resume} />}
      <dialog
        ref={dialog}
        className="mp-sample"
        aria-label="도구 미리보기"
        onClose={() => show(undefined)}
      >
        {preview && (
          <>
            <div className="mp-bar">
              <h2>{preview.name}</h2>
              <button aria-label="닫기" onClick={() => dialog.current?.close()}>
                <X />
              </button>
            </div>
            <p>{preview.description}</p>
            <img
              alt="예제 작업 화면"
              src={
                import.meta.env.BASE_URL +
                "tools/" +
                preview.symbol +
                (dark ? "-dark" : "") +
                ".jpg"
              }
            />
            <a href={preview.url}>도구 열기 →</a>
          </>
        )}
      </dialog>
    </>
  );
}
