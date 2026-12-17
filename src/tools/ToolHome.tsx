import { useState, type CSSProperties } from "react";
import { ArrowUpRight, Search, X } from "lucide-react";
import { apps } from "../data";
import { matchesApp } from "../appSearch.mjs";
import { ToolIcon } from "./ToolIcon";

export function ToolHome({ dark }: { dark: boolean }) {
  const [query, edit] = useState("");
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
      <div className="mp-gallery">
        {tools.map((a) => (
          <a
            key={a.id}
            href={a.url}
            style={{ "--app-color": a.color } as CSSProperties}
          >
            <div className="mp-mini">
              <img
                alt=""
                src={
                  import.meta.env.BASE_URL +
                  "tools/" +
                  a.symbol +
                  (dark ? "-dark" : "") +
                  ".jpg"
                }
              />
            </div>
            <div className="mp-caption">
              <span className="app-icon">
                <ToolIcon name={a.symbol!} />
              </span>
              <span>
                <strong>{a.name}</strong>
                <small>{a.short}</small>
              </span>
              <ArrowUpRight />
            </div>
          </a>
        ))}
      </div>
      {!tools.length && (
        <p role="status">
          일치하는 도구가 없어요.{" "}
          <button className="mp-clear" onClick={() => edit("")}>
            전체 보기
          </button>
        </p>
      )}
    </>
  );
}
