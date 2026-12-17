import { withToken } from "../auth";
import { ApiError, type ApiClient } from "../client";
import { readValidationErrors, type AdminFieldErrors } from "./errors";

/** 日別の在庫（行が無い日は販売しないので null） */
export interface InventoryDay {
  date: string;
  total_rooms: number | null;
  reserved_rooms: number | null;
}

/** 日別の料金（行が無い日は販売しないので null） */
export interface RateDay {
  date: string;
  price: number | null;
}

/** 期間（YYYY-MM-DD、両端を含む）と曜日（0=日〜6=土。省略で全日） */
export interface DateRange {
  from: string;
  to: string;
  weekdays?: number[];
}

export const BULK_LABELS: Record<string, string> = {
  room_type_id: "客室タイプ",
  plan_id: "プラン",
  from: "開始日",
  to: "終了日",
  weekdays: "曜日",
  total_rooms: "在庫数",
  price: "料金",
};

export type BulkResult = { ok: true } | { ok: false; errors: AdminFieldErrors };

function query(params: Record<string, string | number>): string {
  return new URLSearchParams(
    Object.entries(params).map(([k, v]) => [k, String(v)]),
  ).toString();
}

/** 客室タイプの日別の在庫（GET /api/admin/inventories） */
export async function getAdminInventories(
  api: ApiClient,
  token: string,
  roomTypeId: number,
  range: DateRange,
): Promise<InventoryDay[]> {
  const path = `/api/admin/inventories?${query({ room_type_id: roomTypeId, from: range.from, to: range.to })}`;
  const res = await api.fetch(path, withToken(token, { method: "GET" }));
  if (!res.ok) throw new ApiError(res.status, path);
  return ((await res.json()) as { data: InventoryDay[] }).data;
}

/** プラン × 客室タイプの日別の料金（GET /api/admin/rates） */
export async function getAdminRates(
  api: ApiClient,
  token: string,
  planId: number,
  roomTypeId: number,
  range: DateRange,
): Promise<RateDay[]> {
  const path = `/api/admin/rates?${query({ plan_id: planId, room_type_id: roomTypeId, from: range.from, to: range.to })}`;
  const res = await api.fetch(path, withToken(token, { method: "GET" }));
  if (!res.ok) throw new ApiError(res.status, path);
  return ((await res.json()) as { data: RateDay[] }).data;
}

async function put(
  api: ApiClient,
  token: string,
  path: string,
  body: Record<string, unknown>,
): Promise<BulkResult> {
  const res = await api.fetch(
    path,
    withToken(token, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }),
  );
  if (res.status === 422) {
    return { ok: false, errors: await readValidationErrors(res, BULK_LABELS) };
  }
  if (!res.ok) throw new ApiError(res.status, path);
  return { ok: true };
}

function rangeBody(range: DateRange): Record<string, unknown> {
  return {
    from: range.from,
    to: range.to,
    ...(range.weekdays && range.weekdays.length > 0
      ? { weekdays: range.weekdays }
      : {}),
  };
}

/** 在庫数の一括設定（PUT /api/admin/inventories）。予約数を下回る日があれば 422（文言に日付が入る） */
export function updateAdminInventories(
  api: ApiClient,
  token: string,
  roomTypeId: number,
  range: DateRange,
  totalRooms: number | string,
): Promise<BulkResult> {
  return put(api, token, "/api/admin/inventories", {
    room_type_id: roomTypeId,
    ...rangeBody(range),
    total_rooms: totalRooms,
  });
}

/** 料金の一括設定（PUT /api/admin/rates）。price が null なら販売停止（料金の行を消す） */
export function updateAdminRates(
  api: ApiClient,
  token: string,
  planId: number,
  roomTypeId: number,
  range: DateRange,
  price: number | string | null,
): Promise<BulkResult> {
  return put(api, token, "/api/admin/rates", {
    plan_id: planId,
    room_type_id: roomTypeId,
    ...rangeBody(range),
    price,
  });
}
