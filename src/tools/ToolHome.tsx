import { drafts, forget } from "./drafts";
import { useState, useRef, useEffect } from "react";
import { Plus, Eye, Search, X, Star, History } from "lucide-react";
import { apps } from "../data";
import { matchesApp } from "../appSearch.mjs";
import { ToolIcon } from "./ToolIcon";

const sections = [
  ["사진과 문서", ["image", "cutout", "ocr", "photos", "xlsx-to-pdf"]],
  ["PDF", ["merge", "split"]],
  ["기타 도구", ["qr", "text"]],
] as const;
const titles: Record<string, string> = {
  cutout: "배경 제거",
  ocr: "글자 추출 · OCR",
  image: "이미지 편집·압축",
  photos: "사진을 PDF로",
  "xlsx-to-pdf": "엑셀을 PDF로",
  merge: "PDF 합치기",
  split: "PDF 페이지 편집",
  qr: "QR 만들기·읽기",
  text: "텍스트 정리",
};
export function ToolHome({
  dark,
  getKit,
  pin,
  resume,
}: {
  dark: boolean;
  getKit: () => { pinned: string[]; recent: string[] };
  pin: (id: string, active: boolean) => string[];
  resume: (key: string) => void;
}) {
  const [kit] = useState(getKit);
  const [pinned, setPinned] = useState(kit.pinned);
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
  function toggle(id: string) {
    const active = !pinned.includes(id);
    try {
      setPinned(pin(id, active));
      say(active ? "내 앱에 담았어요." : "내 앱에서 뺐어요.");
    } catch {
      say("저장할 수 없어요. 미노팩 설정에서 저장 상태를 확인하세요.");
    }
  }
  const [query, edit] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const [preview, show] = useState<(typeof apps)[number]>();
  const tools = apps.filter(
    (a) =>
      a.id.startsWith("tool-") &&
      (matchesApp(a, query) || titles[a.symbol!]?.includes(query.trim())),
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
                        "이 탭에서 이어서 작업할 내용을 모두 지울까요?",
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
                    {titles[key]}
                  </button>
                ))}
              </div>
              <small>
                도구마다 마지막 작업 1개를 기억해요. 새로고침하거나 탭을 닫으면
                사라져요.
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
                  {titles[key]}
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
                        {titles[a.symbol!]}
                      </a>
                      <button
                        aria-label={
                          titles[a.symbol!] +
                          (pinned.includes(a.id)
                            ? " 내 앱에서 빼기"
                            : " 내 앱에 담기")
                        }
                        title={
                          pinned.includes(a.id)
                            ? "내 앱에서 빼기"
                            : "내 앱에 담기"
                        }
                        aria-pressed={pinned.includes(a.id)}
                        onClick={() => toggle(a.id)}
                      >
                        <Star
                          size={18}
                          fill={pinned.includes(a.id) ? "currentColor" : "none"}
                        />
                      </button>
                      <button
                        title="작업 화면 미리보기"
                        aria-label={titles[a.symbol!] + " 미리보기"}
                        onClick={() => {
                          show(a);
                          dialog.current?.showModal();
                        }}
                      >
                        <Eye size={17} />
                      </button>
                    </div>
                  ))}
                </div>
              )
            );
          })}
          {!tools.length && (
            <p role="status">
              일치하는 도구가 없어요.{" "}
              <button className="mp-clear" onClick={() => edit("")}>
                전체 보기
              </button>
            </p>
          )}
        </div>
      </div>
      <dialog
        ref={dialog}
        className="mp-sample"
        aria-label="도구 미리보기"
        onClose={() => show(undefined)}
      >
        {preview && (
          <>
            <div className="mp-bar">
              <h2>{titles[preview.symbol!]}</h2>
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
