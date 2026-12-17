import { withToken } from "../auth";
import { ApiError, type ApiClient } from "../client";
import type { PageMeta } from "../hotels";
import type { ReservationStatus } from "../reservations";

/** 予約台帳の絞り込み（GET /api/admin/reservations のクエリ）。どれも任意 */
export interface AdminReservationFilter {
  /** チェックイン日の範囲の開始（YYYY-MM-DD、両端を含む） */
  from?: string;
  /** チェックイン日の範囲の終了（YYYY-MM-DD） */
  to?: string;
  status?: ReservationStatus;
  /** 予約番号・宿泊者名の部分一致 */
  q?: string;
  page?: number;
}

/** 予約台帳の1件（API の Admin\ReservationResource）。内訳は詳細だけに入る */
export interface AdminReservation {
  code: string;
  status: ReservationStatus;
  status_label: string;
  plan: { id: number; name: string };
  room_type: { id: number; name: string };
  checkin: string;
  checkout: string;
  nights: number;
  rooms: number;
  adults: number;
  total_price: number;
  nightly_prices?: Array<{ stay_date: string; price_per_room: number }>;
  guest_name: string;
  guest_phone: string;
  requests: string | null;
  cancelled_at: string | null;
  created_at: string | null;
}

export interface AdminReservationList {
  data: AdminReservation[];
  meta: PageMeta;
}

/** 絞り込みをクエリ文字列にする（空の値は付けない） */
export function adminReservationQuery(filter: AdminReservationFilter): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filter)) {
    if (value !== undefined && value !== null && String(value) !== "") {
      params.set(key, String(value));
    }
  }
  const query = params.toString();
  return query ? `?${query}` : "";
}

/**
 * 予約台帳（GET /api/admin/reservations）。
 * 401 / 403（トークンの失効）とそれ以外の失敗は ApiError を投げる
 */
export async function listAdminReservations(
  api: ApiClient,
  token: string,
  filter: AdminReservationFilter = {},
): Promise<AdminReservationList> {
  const path = `/api/admin/reservations${adminReservationQuery(filter)}`;
  const res = await api.fetch(path, withToken(token, { method: "GET" }));
  if (!res.ok) throw new ApiError(res.status, path);
  return (await res.json()) as AdminReservationList;
}

/** 条件に合う予約の件数（予約台帳の meta.total） */
export async function countAdminReservations(
  api: ApiClient,
  token: string,
  filter: Omit<AdminReservationFilter, "page">,
): Promise<number> {
  const list = await listAdminReservations(api, token, filter);
  return list.meta.total;
}

/**
 * 予約台帳の詳細（GET /api/admin/reservations/{code}）。宿泊日ごとの内訳を含む。
 * 他の宿の予約・存在しない予約番号は 404 の ApiError を投げる（401 / 403 も ApiError）
 */
export async function getAdminReservation(
  api: ApiClient,
  token: string,
  code: string,
): Promise<AdminReservation> {
  const path = `/api/admin/reservations/${encodeURIComponent(code)}`;
  const res = await api.fetch(path, withToken(token, { method: "GET" }));
  if (!res.ok) throw new ApiError(res.status, path);
  const body = (await res.json()) as { data: AdminReservation };
  return body.data;
}
