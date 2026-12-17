import { useState, useRef } from "react";
import { Plus, Eye, Search, X } from "lucide-react";
import { apps } from "../data";
import { matchesApp } from "../appSearch.mjs";
import { ToolIcon } from "./ToolIcon";

const sections = [
  ["사진과 문서", ["image", "photos", "xlsx-to-pdf"]],
  ["PDF", ["merge", "split"]],
  ["기타 도구", ["qr", "text"]],
] as const;
const titles: Record<string, string> = {
  image: "이미지 편집·압축",
  photos: "사진을 PDF로",
  "xlsx-to-pdf": "엑셀을 PDF로",
  merge: "PDF 합치기",
  split: "PDF 페이지 편집",
  qr: "QR 만들기·읽기",
  text: "텍스트 정리",
};
export function ToolHome({ dark }: { dark: boolean }) {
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
