import { ApiError, type ApiClient } from "./client";

/** 宿の種別（API の HotelType と同じ値） */
export type HotelType = "hotel" | "ryokan";

export const HOTEL_TYPE_LABELS: Record<HotelType, string> = {
  hotel: "ホテル",
  ryokan: "旅館",
};

/** GET /api/hotels の1件。日程ありなら min_total_price、なしなら min_price_per_night が入る */
export interface HotelSummary {
  id: number;
  name: string;
  hotel_type: HotelType;
  prefecture: string;
  area: string;
  main_image_url: string | null;
  min_total_price: number | null;
  min_price_per_night: number | null;
}

/** Laravel のページネーションの meta */
export interface PageMeta {
  current_page: number;
  last_page: number;
  per_page: number;
  total: number;
  from: number | null;
  to: number | null;
}

export interface HotelSearchResult {
  data: HotelSummary[];
  meta: PageMeta;
}

/** GET /api/areas の1件 */
export interface Area {
  prefecture: string;
  area: string;
  hotel_count: number;
}

/** 項目名 → エラーの文言（項目ごとに先頭の1件） */
export type FieldErrors = Partial<Record<string, string>>;

export type HotelSearchResponse =
  { ok: true; result: HotelSearchResult } | { ok: false; errors: FieldErrors };

/**
 * API のバリデーションの文言が英語（Laravel の既定）のときに出す日本語の文言。
 * 日本語の文言（独自のルール）はそのまま使う。
 */
const FALLBACK_MESSAGES: Record<string, string> = {
  prefecture: "都道府県の指定が正しくありません。",
  area: "エリアの指定が正しくありません。",
  hotel_type: "宿の種別の指定が正しくありません。",
  checkin: "チェックイン日は今日以降の日付を指定してください。",
  checkout:
    "チェックアウト日はチェックイン日より後の日付を、チェックイン日と一緒に指定してください。",
  adults: "大人の人数は1〜10名で指定してください。",
  rooms: "室数は1〜5室で、大人の人数以下にしてください。",
  min_price: "下限の料金は0円以上の整数で指定してください。",
  max_price: "上限の料金は0円以上の整数で指定してください。",
  sort: "並び順の指定が正しくありません。",
  page: "ページの指定が正しくありません。",
};

const JAPANESE = /[぀-ヿ一-鿿]/;

/** 422 の errors（項目 → 文言の配列）を、画面に出す項目 → 文言1件にする */
export function toFieldErrors(
  errors: Record<string, string[] | undefined>,
): FieldErrors {
  const result: FieldErrors = {};
  for (const [field, messages] of Object.entries(errors)) {
    const first = messages?.[0];
    if (!first) continue;
    result[field] = JAPANESE.test(first)
      ? first
      : (FALLBACK_MESSAGES[field] ?? "指定が正しくありません。");
  }
  return result;
}

/** 宿を検索する（GET /api/hotels）。422 は errors として返し、それ以外の失敗は ApiError を投げる */
export async function searchHotels(
  api: ApiClient,
  params: URLSearchParams,
): Promise<HotelSearchResponse> {
  const qs = params.toString();
  const path = `/api/hotels${qs ? `?${qs}` : ""}`;
  const res = await api.fetch(path, { method: "GET" });

  if (res.status === 422) {
    const body = (await res.json()) as {
      errors?: Record<string, string[]>;
    };
    return { ok: false, errors: toFieldErrors(body.errors ?? {}) };
  }
  if (!res.ok) throw new ApiError(res.status, path);

  const body = (await res.json()) as HotelSearchResult;
  return { ok: true, result: { data: body.data, meta: body.meta } };
}

/** 検索フォーム用のエリア一覧（GET /api/areas） */
export async function listAreas(api: ApiClient): Promise<Area[]> {
  const body = await api.getJson<{ data: Area[] }>("/api/areas");
  return body.data;
}

/** エリア一覧を都道府県ごとにまとめる（API の並び順を保つ） */
export function groupAreasByPrefecture(
  areas: Area[],
): Array<{ prefecture: string; areas: Area[] }> {
  const groups = new Map<string, Area[]>();
  for (const a of areas) {
    const list = groups.get(a.prefecture) ?? [];
    list.push(a);
    groups.set(a.prefecture, list);
  }
  return [...groups].map(([prefecture, list]) => ({
    prefecture,
    areas: list,
  }));
}

/** 客室タイプ（宿詳細・空室照会の room_type） */
export interface RoomType {
  id: number;
  name: string;
  description: string | null;
  capacity_min: number;
  capacity_max: number;
  size_sqm: number | null;
  bed_type: string | null;
  image_url: string | null;
}

/** プランの概要 */
export interface Plan {
  id: number;
  name: string;
  description: string | null;
  meal_type: string;
  meal_type_label: string;
  cancellation_policy: string | null;
}

/** GET /api/hotels/{id}（data の中身） */
export interface HotelDetail {
  id: number;
  name: string;
  description: string | null;
  hotel_type: HotelType;
  prefecture: string;
  area: string;
  address: string;
  checkin_time: string;
  checkout_time: string;
  main_image_url: string | null;
  images: Array<{ id: number; url: string; caption: string | null }>;
  room_types: RoomType[];
  plans: Array<Plan & { room_type_ids: number[] }>;
}

/** GET /api/hotels/{id}/plans の1件（予約できるプラン × 客室タイプ） */
export interface PlanAvailability {
  plan: Plan;
  room_type: RoomType;
  total_price: number;
  remaining_rooms: number;
  nightly_prices: Array<{ stay_date: string; price_per_room: number }>;
}

export interface PlanAvailabilityMeta {
  checkin: string;
  checkout: string;
  nights: number;
  adults: number;
  rooms: number;
}

export type PlanAvailabilityResponse =
  | { ok: true; data: PlanAvailability[]; meta: PlanAvailabilityMeta }
  | { ok: false; errors: FieldErrors };

/** 宿詳細（GET /api/hotels/{id}）。見つからなければ null、それ以外の失敗は ApiError を投げる */
export async function getHotel(
  api: ApiClient,
  hotelId: number,
): Promise<HotelDetail | null> {
  const path = `/api/hotels/${hotelId}`;
  const res = await api.fetch(path, { method: "GET" });
  if (res.status === 404) return null;
  if (!res.ok) throw new ApiError(res.status, path);
  const body = (await res.json()) as { data: HotelDetail };
  return body.data;
}

/**
 * 宿の空室のあるプラン × 客室タイプと合計料金（GET /api/hotels/{id}/plans）。
 * params は checkin / checkout / adults / rooms。422 は errors として返し、それ以外の失敗は ApiError を投げる
 */
export async function listPlanAvailability(
  api: ApiClient,
  hotelId: number,
  params: URLSearchParams,
): Promise<PlanAvailabilityResponse> {
  const qs = params.toString();
  const path = `/api/hotels/${hotelId}/plans${qs ? `?${qs}` : ""}`;
  const res = await api.fetch(path, { method: "GET" });

  if (res.status === 422) {
    const body = (await res.json()) as { errors?: Record<string, string[]> };
    return { ok: false, errors: toFieldErrors(body.errors ?? {}) };
  }
  if (!res.ok) throw new ApiError(res.status, path);

  const body = (await res.json()) as {
    data: PlanAvailability[];
    meta: PlanAvailabilityMeta;
  };
  return { ok: true, data: body.data, meta: body.meta };
}

/** 空室照会の結果をプランごとにまとめる（API の並び順を保つ） */
export function groupAvailabilityByPlan(
  items: PlanAvailability[],
): Array<{ plan: Plan; rooms: PlanAvailability[] }> {
  const groups = new Map<number, { plan: Plan; rooms: PlanAvailability[] }>();
  for (const item of items) {
    const group = groups.get(item.plan.id) ?? { plan: item.plan, rooms: [] };
    group.rooms.push(item);
    groups.set(item.plan.id, group);
  }
  return [...groups.values()];
}
