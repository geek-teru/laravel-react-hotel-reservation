/** 管理画面のフォームの値を管理 API の入力にする */
import type { PlanInput } from "./api/admin/plans";
import type { RoomTypeInput } from "./api/admin/room-types";

/** フォームの値を API の入力にする（空欄の任意項目は null） */
export function roomTypeInputFromForm(form: FormData): RoomTypeInput {
  const text = (key: string) => String(form.get(key) ?? "");
  const optional = (key: string) => {
    const value = text(key).trim();
    return value === "" ? null : value;
  };
  return {
    name: text("name"),
    description: text("description"),
    capacity_min: text("capacity_min"),
    capacity_max: text("capacity_max"),
    size_sqm: optional("size_sqm"),
    bed_type: optional("bed_type"),
    image_url: optional("image_url"),
  };
}

/** フォームの値を API の入力にする */
export function planInputFromForm(form: FormData): PlanInput {
  const text = (key: string) => String(form.get(key) ?? "");
  return {
    name: text("name"),
    description: text("description"),
    meal_type: text("meal_type"),
    cancellation_policy: text("cancellation_policy"),
    is_published: form.get("is_published") === "1",
    room_type_ids: form
      .getAll("room_type_ids")
      .map(Number)
      .filter((id) => Number.isSafeInteger(id) && id > 0),
  };
}
