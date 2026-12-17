/** 管理画面の予約台帳（/admin/reservations）の絞り込み条件の読み書き */
import type { AdminReservationFilter } from "~/lib/api/admin/reservations";
import type { ReservationStatus } from "~/lib/api/reservations";
import { WEEKDAY_LABELS, weekdayOf } from "~/lib/admin-calendar";
import { addDays } from "~/lib/search-params";

/** 既定の表示期間（今日を含めた日数） */
export const DEFAULT_RANGE_DAYS = 30;

/** 状態の選択肢（空はすべて） */
export const ADMIN_RESERVATION_STATUSES: Array<{
  value: ReservationStatus;
  label: string;
}> = [
  { value: "confirmed", label: "予約確定" },
  { value: "cancelled", label: "キャンセル済み" },
];

const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** 実在する日付の YYYY-MM-DD か */
function isDate(value: string): boolean {
  if (!DATE.test(value)) return false;
  const time = Date.parse(`${value}T00:00:00Z`);
  return (
    !Number.isNaN(time) && new Date(time).toISOString().slice(0, 10) === value
  );
}

/**
 * チェックイン日の端。クエリに無ければ既定値、空なら指定なし（undefined）、形が違えば既定値
 */
function readDate(
  params: URLSearchParams,
  key: string,
  fallback: string,
): string | undefined {
  const value = params.get(key);
  if (value === null) return fallback;
  const trimmed = value.trim();
  if (trimmed === "") return undefined;
  return isDate(trimmed) ? trimmed : fallback;
}

/**
 * /admin/reservations のクエリを予約台帳 API の絞り込みにする。
 * - from / to: チェックイン日の範囲。クエリに無ければ今日から 30 日（今日を含む）。空で送られたら指定なし
 * - from が to より後なら入れ替える（API は 422 にするため）
 * - status: confirmed / cancelled 以外はすべて
 * - q: 前後の空白を除き、100 文字まで
 * - page: 正の整数以外は 1
 */
export function parseAdminReservationFilter(
  params: URLSearchParams,
  today: string,
): AdminReservationFilter & { page: number } {
  let from = readDate(params, "from", today);
  let to = readDate(params, "to", addDays(today, DEFAULT_RANGE_DAYS - 1));
  if (from !== undefined && to !== undefined && from > to) {
    [from, to] = [to, from];
  }

  const rawStatus = params.get("status");
  const status = ADMIN_RESERVATION_STATUSES.find(
    (s) => s.value === rawStatus,
  )?.value;

  const q = (params.get("q") ?? "").trim().slice(0, 100) || undefined;

  const rawPage = params.get("page") ?? "";
  const page = /^[1-9]\d{0,5}$/.test(rawPage) ? Number(rawPage) : 1;

  return { from, to, status, q, page };
}

/**
 * 画面の URL のクエリ。from / to は指定なしでも空で残す（消すと既定の期間に戻るため）。
 * page は 1 なら付けない
 */
export function adminReservationsHref(
  filter: AdminReservationFilter,
  path = "/admin/reservations",
): string {
  const params = new URLSearchParams();
  params.set("from", filter.from ?? "");
  params.set("to", filter.to ?? "");
  if (filter.status) params.set("status", filter.status);
  if (filter.q) params.set("q", filter.q);
  if (filter.page && filter.page > 1) params.set("page", String(filter.page));
  return `${path}?${params.toString()}`;
}

/** 2027-02-09 → 2027/02/09（火）。形が違えばそのまま */
export function formatAdminDate(date: string): string {
  if (!isDate(date)) return date;
  return `${date.replaceAll("-", "/")}（${WEEKDAY_LABELS[weekdayOf(date)]}）`;
}
