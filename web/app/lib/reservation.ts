/** 予約画面（入力・確認・完了）のクエリと表示の組み立て */
import type { PlanAvailability } from "~/lib/api/hotels";

/** /reservations/new のクエリ（宿詳細の「予約へ進む」が付ける） */
export interface ReservationQuery {
  hotelId: number;
  planId: number;
  roomTypeId: number;
  checkin: string;
  checkout: string;
  adults: number;
  rooms: number;
}

const ID = /^[1-9]\d{0,9}$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

function parseId(value: string | null): number | null {
  return value && ID.test(value) ? Number(value) : null;
}

/**
 * /reservations/new のクエリを読む。足りない・形が違うものがあれば null。
 * 日付の前後や人数の範囲は API（空室照会）で確かめる
 */
export function parseReservationQuery(
  params: URLSearchParams,
): ReservationQuery | null {
  const hotelId = parseId(params.get("hotel_id"));
  const planId = parseId(params.get("plan_id"));
  const roomTypeId = parseId(params.get("room_type_id"));
  const adults = parseId(params.get("adults"));
  const rooms = parseId(params.get("rooms"));
  const checkin = params.get("checkin") ?? "";
  const checkout = params.get("checkout") ?? "";

  if (
    hotelId === null ||
    planId === null ||
    roomTypeId === null ||
    adults === null ||
    rooms === null ||
    !DATE.test(checkin) ||
    !DATE.test(checkout)
  ) {
    return null;
  }
  return { hotelId, planId, roomTypeId, checkin, checkout, adults, rooms };
}

/** 空室照会（GET /api/hotels/{id}/plans）に渡すクエリ */
export function availabilityParams(query: ReservationQuery): URLSearchParams {
  return new URLSearchParams({
    checkin: query.checkin,
    checkout: query.checkout,
    adults: String(query.adults),
    rooms: String(query.rooms),
  });
}

/** 空室照会の結果から、予約しようとしているプラン × 客室タイプを探す */
export function findSelected(
  items: PlanAvailability[],
  query: Pick<ReservationQuery, "planId" | "roomTypeId">,
): PlanAvailability | null {
  return (
    items.find(
      (item) =>
        item.plan.id === query.planId && item.room_type.id === query.roomTypeId,
    ) ?? null
  );
}

/** 宿詳細へ戻るリンク（日程・人数・室数を引き継ぐ） */
export function hotelHref(query: ReservationQuery): string {
  return `/hotels/${query.hotelId}?${availabilityParams(query)}`;
}

const WEEKDAYS = ["日", "月", "火", "水", "木", "金", "土"];

/** 「2027-01-20」を「2027年1月20日（水）」にする。形が違えばそのまま返す */
export function formatStayDate(date: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!m) return date;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const weekday = WEEKDAYS[new Date(Date.UTC(y, mo - 1, d)).getUTCDay()];
  return `${y}年${mo}月${d}日（${weekday}）`;
}
