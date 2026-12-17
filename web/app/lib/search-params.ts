/**
 * 検索条件と URL クエリの相互変換。
 * クエリの名前は API（GET /api/hotels）と同じにし、値は文字列のまま API に渡す（検証は API が行う）。
 */

export const SEARCH_KEYS = [
  "prefecture",
  "area",
  "checkin",
  "checkout",
  "adults",
  "rooms",
  "hotel_type",
  "min_price",
  "max_price",
  "sort",
  "page",
] as const;

export type SearchKey = (typeof SEARCH_KEYS)[number];

/** 検索条件。未指定の項目は持たない */
export type SearchQuery = Partial<Record<SearchKey, string>>;

/** API の既定値と同じ（未指定のときの表示に使う） */
export const DEFAULT_ADULTS = 2;
export const DEFAULT_ROOMS = 1;

export const SORT_OPTIONS = [
  { value: "recommended", label: "おすすめ順" },
  { value: "price_asc", label: "料金の安い順" },
  { value: "price_desc", label: "料金の高い順" },
] as const;

/**
 * 検索フォームのエリアの選択肢の値。「都道府県」か「都道府県/エリア」。
 * フォームは1つの select で送り、ここで prefecture / area に分ける。
 */
export const DESTINATION_KEY = "destination";

export function destinationValue(prefecture: string, area?: string): string {
  return area ? `${prefecture}/${area}` : prefecture;
}

/** URL クエリから検索条件を取り出す。空の値は捨て、destination は prefecture / area に分ける */
export function parseSearchQuery(params: URLSearchParams): SearchQuery {
  const query: SearchQuery = {};
  for (const key of SEARCH_KEYS) {
    const value = params.get(key)?.trim();
    if (value) query[key] = value;
  }

  if (params.has(DESTINATION_KEY)) {
    const destination = params.get(DESTINATION_KEY)?.trim() ?? "";
    delete query.prefecture;
    delete query.area;
    if (destination) {
      const [prefecture, ...rest] = destination.split("/");
      const area = rest.join("/");
      if (prefecture) query.prefecture = prefecture;
      if (area) query.area = area;
    }
  }

  if (query.page === "1") delete query.page;
  return query;
}

/** 検索条件を URL クエリにする。並びは SEARCH_KEYS の順で、同じ条件なら同じ文字列になる */
export function toSearchParams(query: SearchQuery): URLSearchParams {
  const params = new URLSearchParams();
  for (const key of SEARCH_KEYS) {
    const value = query[key];
    if (value === undefined || value === "") continue;
    if (key === "page" && value === "1") continue;
    params.set(key, value);
  }
  return params;
}

/** /search へのリンク */
export function searchHref(query: SearchQuery): string {
  const qs = toSearchParams(query).toString();
  return qs ? `/search?${qs}` : "/search";
}

/**
 * 条件の一部を変えた検索条件。page を指定しなければ 1 ページ目に戻す
 * （絞り込み・並び替えを変えたら先頭から見せるため）。
 */
export function withQuery(
  query: SearchQuery,
  patch: Partial<Record<SearchKey, string | undefined>>,
): SearchQuery {
  const next: SearchQuery = { ...query };
  if (!("page" in patch)) delete next.page;
  for (const [key, value] of Object.entries(patch) as Array<
    [SearchKey, string | undefined]
  >) {
    if (value === undefined || value === "") delete next[key];
    else next[key] = value;
  }
  return next;
}

/**
 * URL が正規の形（空の値・destination・page=1 を含まない、並びが決まっている）でなければ、正規の検索文字列を返す。
 * 正規なら null。フォームの GET 送信のあとにリダイレクトして URL をきれいにするのに使う。
 */
export function canonicalSearch(params: URLSearchParams): string | null {
  const canonical = toSearchParams(parseSearchQuery(params)).toString();
  return canonical === params.toString() ? null : canonical;
}

/** 宿詳細へ引き継ぐ条件（日程・人数・室数） */
export function stayQuery(query: SearchQuery): SearchQuery {
  const { checkin, checkout, adults, rooms } = query;
  return Object.fromEntries(
    Object.entries({ checkin, checkout, adults, rooms }).filter(
      ([, v]) => v !== undefined,
    ),
  );
}

/** 日程が両方そろっているか */
export function hasDates(query: SearchQuery): boolean {
  return Boolean(query.checkin && query.checkout);
}

/** 泊数（日付が読めなければ null） */
export function nightsBetween(
  checkin: string,
  checkout: string,
): number | null {
  const from = Date.parse(`${checkin}T00:00:00Z`);
  const to = Date.parse(`${checkout}T00:00:00Z`);
  if (Number.isNaN(from) || Number.isNaN(to) || to <= from) return null;
  return Math.round((to - from) / 86_400_000);
}

/** 日本時間の今日（YYYY-MM-DD）。日付入力の min に使う */
export function todayInTokyo(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Tokyo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

/** YYYY-MM-DD に days 日足した日付（YYYY-MM-DD） */
export function addDays(date: string, days: number): string {
  const time = Date.parse(`${date}T00:00:00Z`);
  return new Date(time + days * 86_400_000).toISOString().slice(0, 10);
}

/**
 * ページ送りに出すページ番号。先頭・末尾・現在の前後 1 ページを出し、間は "gap" にする。
 * 例: (5, 10) → [1, "gap", 4, 5, 6, "gap", 10]
 */
export function pageWindow(
  current: number,
  last: number,
): Array<number | "gap"> {
  if (last <= 1) return [];
  const pages = new Set([1, last, current - 1, current, current + 1]);
  const sorted = [...pages]
    .filter((p) => p >= 1 && p <= last)
    .sort((a, b) => a - b);
  const items: Array<number | "gap"> = [];
  for (const p of sorted) {
    const prev = items.at(-1);
    if (typeof prev === "number" && p - prev === 2) items.push(prev + 1);
    else if (typeof prev === "number" && p - prev > 2) items.push("gap");
    items.push(p);
  }
  return items;
}
