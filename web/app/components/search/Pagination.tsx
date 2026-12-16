import { Link } from "react-router";

import { cn } from "~/components/ui/cn";
import {
  pageWindow,
  searchHref,
  withQuery,
  type SearchQuery,
} from "~/lib/search-params";

export interface PaginationProps {
  query: SearchQuery;
  currentPage: number;
  lastPage: number;
}

const itemClass =
  "inline-flex h-10 min-w-10 items-center justify-center rounded-sm px-3 text-sm tracking-wider";

/** 検索結果のページ送り。条件はそのままに page だけ変える */
export function Pagination({ query, currentPage, lastPage }: PaginationProps) {
  const pages = pageWindow(currentPage, lastPage);
  if (pages.length === 0) return null;
  const href = (page: number) =>
    searchHref(withQuery(query, { page: String(page) }));

  return (
    <nav aria-label="ページ送り" className="mt-10 flex justify-center">
      <ul className="flex flex-wrap items-center gap-1">
        <li>
          {currentPage > 1 ? (
            <Link
              to={href(currentPage - 1)}
              className={cn(itemClass, "text-ink-700 hover:bg-ink-50")}
            >
              ← 前へ
            </Link>
          ) : (
            <span className={cn(itemClass, "text-ivory-300")}>← 前へ</span>
          )}
        </li>
        {pages.map((p, i) =>
          p === "gap" ? (
            <li
              key={`gap-${i}`}
              aria-hidden
              className={cn(itemClass, "text-muted")}
            >
              …
            </li>
          ) : (
            <li key={p}>
              {p === currentPage ? (
                <span
                  aria-current="page"
                  className={cn(itemClass, "bg-ink-800 text-ivory-50")}
                >
                  {p}
                </span>
              ) : (
                <Link
                  to={href(p)}
                  className={cn(
                    itemClass,
                    "border border-ivory-300 text-ink-700 hover:border-gold-500",
                  )}
                >
                  {p}
                </Link>
              )}
            </li>
          ),
        )}
        <li>
          {currentPage < lastPage ? (
            <Link
              to={href(currentPage + 1)}
              className={cn(itemClass, "text-ink-700 hover:bg-ink-50")}
            >
              次へ →
            </Link>
          ) : (
            <span className={cn(itemClass, "text-ivory-300")}>次へ →</span>
          )}
        </li>
      </ul>
    </nav>
  );
}
