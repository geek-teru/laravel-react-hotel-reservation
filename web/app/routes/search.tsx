import { env } from "cloudflare:workers";
import { Form, Link, redirect } from "react-router";

import { HotelCard } from "~/components/search/HotelCard";
import { Pagination } from "~/components/search/Pagination";
import { SearchForm } from "~/components/search/SearchForm";
import { buttonClass } from "~/components/ui/button-class";
import { cn } from "~/components/ui/cn";
import { TextField } from "~/components/ui/TextField";
import { createApiClient } from "~/lib/api/client";
import {
  HOTEL_TYPE_LABELS,
  listAreas,
  searchHotels,
  type Area,
  type HotelSearchResponse,
} from "~/lib/api/hotels";
import {
  canonicalSearch,
  hasDates,
  nightsBetween,
  parseSearchQuery,
  searchHref,
  SORT_OPTIONS,
  stayQuery,
  todayInTokyo,
  toSearchParams,
  withQuery,
  type SearchKey,
  type SearchQuery,
} from "~/lib/search-params";
import { SITE } from "~/lib/site";

import type { Route } from "./+types/search";

export function meta({ data }: Route.MetaArgs) {
  const place = data ? placeLabel(data.query) : "";
  return [
    { title: `${place ? `${place}の宿` : "宿の検索"} | ${SITE.name}` },
    { name: "description", content: SITE.description },
  ];
}

export async function loader({ request }: Route.LoaderArgs) {
  const url = new URL(request.url);
  // フォームの GET 送信（空の値・destination を含む）は正規の URL へ寄せる
  const canonical = canonicalSearch(url.searchParams);
  if (canonical !== null) {
    throw redirect(canonical ? `${url.pathname}?${canonical}` : url.pathname);
  }

  const query = parseSearchQuery(url.searchParams);
  const api = createApiClient(env);
  const [search, areas] = await Promise.all([
    searchHotels(api, toSearchParams(query)).catch(
      (): HotelSearchResponse | null => null,
    ),
    listAreas(api).catch((): Area[] => []),
  ]);

  return { query, search, areas, today: todayInTokyo() };
}

/** 都道府県・エリアの表示（「京都府・嵐山」） */
function placeLabel(query: SearchQuery): string {
  return [query.prefecture, query.area].filter(Boolean).join("・");
}

/** 日程・人数の表示（「1/20〜1/22（2泊）大人2名・1室」） */
function stayLabel(query: SearchQuery): string | null {
  if (!query.checkin || !query.checkout) return null;
  const nights = nightsBetween(query.checkin, query.checkout);
  const md = (d: string) => {
    const [, m, day] = d.split("-");
    return `${Number(m)}/${Number(day)}`;
  };
  return `${md(query.checkin)}〜${md(query.checkout)}${nights ? `（${nights}泊）` : ""} 大人${query.adults ?? 2}名・${query.rooms ?? 1}室`;
}

/** 絞り込み・並び替えのフォームで引き継ぐ条件 */
const BASE_KEYS: SearchKey[] = [
  "prefecture",
  "area",
  "checkin",
  "checkout",
  "adults",
  "rooms",
];

export default function Search({ loaderData }: Route.ComponentProps) {
  const { query, search, areas, today } = loaderData;
  const errors = search && !search.ok ? search.errors : {};
  const result = search?.ok ? search.result : null;
  const place = placeLabel(query);
  const stay = stayLabel(query);
  const dated = hasDates(query);
  const filtered = Boolean(
    query.hotel_type || query.min_price || query.max_price,
  );
  const sort = query.sort ?? "recommended";

  return (
    <main className="bg-ivory-100/60 pb-20">
      <div className="border-b border-ivory-200 bg-ivory-100">
        <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
          <SearchForm
            areas={areas}
            query={query}
            errors={errors}
            today={today}
            keep={["hotel_type", "min_price", "max_price", "sort"]}
          />
        </div>
      </div>

      <div className="mx-auto grid max-w-6xl gap-8 px-4 pt-8 sm:px-6 lg:grid-cols-[240px_1fr]">
        <aside aria-label="絞り込み">
          <Form method="get" action="/search" className="space-y-6">
            {BASE_KEYS.map((key) =>
              query[key] ? (
                <input key={key} type="hidden" name={key} value={query[key]} />
              ) : null,
            )}
            {query.sort && (
              <input type="hidden" name="sort" value={query.sort} />
            )}

            <fieldset>
              <legend className="mb-2 font-serif text-sm tracking-wider text-ink-900">
                宿の種別
              </legend>
              <div className="flex gap-4 lg:flex-col lg:gap-2">
                {[
                  { value: "", label: "すべて" },
                  ...Object.entries(HOTEL_TYPE_LABELS).map(
                    ([value, label]) => ({
                      value,
                      label,
                    }),
                  ),
                ].map((o) => (
                  <label
                    key={o.value}
                    className="flex items-center gap-2 text-sm"
                  >
                    <input
                      type="radio"
                      name="hotel_type"
                      value={o.value}
                      defaultChecked={(query.hotel_type ?? "") === o.value}
                      className="accent-ink-800"
                    />
                    {o.label}
                  </label>
                ))}
              </div>
              {errors.hotel_type && (
                <p className="mt-1 text-xs text-red-700">{errors.hotel_type}</p>
              )}
            </fieldset>

            <fieldset>
              <legend className="mb-2 font-serif text-sm tracking-wider text-ink-900">
                料金（{dated ? "合計" : "1室1泊"}・円）
              </legend>
              <div className="grid grid-cols-2 gap-3">
                <TextField
                  label="下限"
                  type="number"
                  name="min_price"
                  min={0}
                  step={1000}
                  inputMode="numeric"
                  defaultValue={query.min_price}
                  error={errors.min_price}
                />
                <TextField
                  label="上限"
                  type="number"
                  name="max_price"
                  min={0}
                  step={1000}
                  inputMode="numeric"
                  defaultValue={query.max_price}
                  error={errors.max_price}
                />
              </div>
            </fieldset>

            <div className="flex items-center gap-4">
              <button
                type="submit"
                className={buttonClass({ variant: "secondary" })}
              >
                絞り込む
              </button>
              {filtered && (
                <Link
                  to={searchHref(
                    withQuery(query, {
                      hotel_type: undefined,
                      min_price: undefined,
                      max_price: undefined,
                    }),
                  )}
                  className="text-xs tracking-wider text-muted underline hover:text-ink-700"
                >
                  解除
                </Link>
              )}
            </div>
          </Form>
        </aside>

        <section aria-labelledby="result-heading">
          <div className="flex flex-col gap-3 border-b border-ivory-300 pb-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h1
                id="result-heading"
                className="text-2xl tracking-wider text-ink-900"
              >
                {place ? `${place}の宿` : "すべての宿"}
                {result && (
                  <span className="ml-3 font-sans text-sm tracking-normal text-muted">
                    {result.meta.total}件
                  </span>
                )}
              </h1>
              <p className="mt-1 text-xs text-muted">
                {stay ??
                  "日程を入れると、空室のある宿を合計料金で探せます（料金は今日から30日間の1室1泊の最安）"}
              </p>
            </div>
            <nav aria-label="並び替え">
              <ul className="flex gap-1 text-xs">
                {SORT_OPTIONS.map((o) => (
                  <li key={o.value}>
                    <Link
                      to={searchHref(
                        withQuery(query, {
                          sort: o.value === "recommended" ? undefined : o.value,
                        }),
                      )}
                      aria-current={sort === o.value ? "true" : undefined}
                      className={cn(
                        "inline-block rounded-sm px-3 py-2 tracking-wider",
                        sort === o.value
                          ? "bg-ink-800 text-ivory-50"
                          : "text-ink-700 hover:bg-ink-50",
                      )}
                    >
                      {o.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          </div>

          {search === null && (
            <Notice title="宿の情報を取得できませんでした">
              時間をおいて、もう一度お試しください。
            </Notice>
          )}

          {search && !search.ok && (
            <Notice title="検索条件をご確認ください">
              入力内容に誤りがあります。フォームの赤字の項目を直して、もう一度検索してください。
            </Notice>
          )}

          {result && result.data.length === 0 && (
            <Notice title="条件に合う宿が見つかりませんでした">
              日程・人数・エリアを変えるか、絞り込みを外してお試しください。
              <span className="mt-6 flex flex-wrap justify-center gap-3">
                {filtered && (
                  <Link
                    to={searchHref(
                      withQuery(query, {
                        hotel_type: undefined,
                        min_price: undefined,
                        max_price: undefined,
                      }),
                    )}
                    className={buttonClass({ variant: "secondary" })}
                  >
                    絞り込みを解除
                  </Link>
                )}
                {place && (
                  <Link
                    to={searchHref(stayQuery(query))}
                    className={buttonClass({ variant: "secondary" })}
                  >
                    すべてのエリアで探す
                  </Link>
                )}
              </span>
            </Notice>
          )}

          {result && result.data.length > 0 && (
            <>
              <ul className="mt-6 space-y-6">
                {result.data.map((hotel) => (
                  <li key={hotel.id}>
                    <HotelCard hotel={hotel} stay={stayQuery(query)} />
                  </li>
                ))}
              </ul>
              <Pagination
                query={query}
                currentPage={result.meta.current_page}
                lastPage={result.meta.last_page}
              />
            </>
          )}
        </section>
      </div>
    </main>
  );
}

function Notice({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="mt-10 rounded-sm border border-ivory-300 bg-white px-6 py-12 text-center">
      <p className="font-serif text-lg tracking-wider text-ink-900">{title}</p>
      <p className="mt-3 text-sm leading-relaxed text-muted">{children}</p>
    </div>
  );
}
