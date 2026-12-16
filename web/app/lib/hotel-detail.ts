/** 宿詳細画面の表示とリンクの組み立て */
import type {
  PlanAvailability,
  PlanAvailabilityMeta,
  RoomType,
} from "~/lib/api/hotels";

/** 残り室数がこれ以下なら「残りわずか」を出す */
export const FEW_ROOMS_LEFT = 3;

/** 定員・広さ・ベッドの表示（「2〜3名 / 45㎡ / ツイン」） */
export function roomSpec(room: RoomType): string {
  const capacity =
    room.capacity_min === room.capacity_max
      ? `${room.capacity_max}名`
      : `${room.capacity_min}〜${room.capacity_max}名`;
  return [
    capacity,
    room.size_sqm !== null ? `${room.size_sqm}㎡` : null,
    room.bed_type,
  ]
    .filter(Boolean)
    .join(" / ");
}

/** 予約画面（/reservations/new）へのリンク */
export function reservationHref(
  hotelId: number,
  item: Pick<PlanAvailability, "plan" | "room_type">,
  meta: PlanAvailabilityMeta,
): string {
  const params = new URLSearchParams({
    hotel_id: String(hotelId),
    plan_id: String(item.plan.id),
    room_type_id: String(item.room_type.id),
    checkin: meta.checkin,
    checkout: meta.checkout,
    adults: String(meta.adults),
    rooms: String(meta.rooms),
  });
  return `/reservations/new?${params}`;
}
