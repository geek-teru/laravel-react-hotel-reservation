import { withToken } from "../auth";
import { ApiError, type ApiClient } from "../client";
import { readValidationErrors } from "./errors";
import {
  deleteResource,
  type DeleteResult,
  type SaveResult,
} from "./room-types";

export type MealType = "none" | "breakfast" | "dinner" | "half_board";

/** 食事条件の選択肢（API の MealType と同じ並び・表示名） */
export const MEAL_TYPE_OPTIONS: Array<{ value: MealType; label: string }> = [
  { value: "none", label: "食事なし" },
  { value: "breakfast", label: "朝食付き" },
  { value: "dinner", label: "夕食付き" },
  { value: "half_board", label: "朝夕食付き" },
];

/** プラン（API の Admin\PlanResource） */
export interface AdminPlan {
  id: number;
  name: string;
  description: string;
  meal_type: MealType;
  meal_type_label: string;
  cancellation_policy: string;
  is_published: boolean;
  room_type_ids: number[];
  created_at: string | null;
  updated_at: string | null;
}

/** プランの作成・更新の入力（更新も全項目を置き換える） */
export interface PlanInput {
  name: string;
  description: string;
  meal_type: string;
  cancellation_policy: string;
  is_published: boolean;
  room_type_ids: number[];
}

export const PLAN_LABELS: Record<string, string> = {
  name: "プラン名",
  description: "説明",
  meal_type: "食事",
  cancellation_policy: "キャンセルポリシー",
  is_published: "公開",
  room_type_ids: "販売する客室タイプ",
};

/** 自分の宿のプラン（非公開を含む。GET /api/admin/plans） */
export async function listAdminPlans(
  api: ApiClient,
  token: string,
): Promise<AdminPlan[]> {
  const path = "/api/admin/plans";
  const res = await api.fetch(path, withToken(token, { method: "GET" }));
  if (!res.ok) throw new ApiError(res.status, path);
  return ((await res.json()) as { data: AdminPlan[] }).data;
}

/** プラン1件（GET /api/admin/plans/{id}）。他の宿・無い id は ApiError(404) */
export async function getAdminPlan(
  api: ApiClient,
  token: string,
  id: number,
): Promise<AdminPlan> {
  const path = `/api/admin/plans/${id}`;
  const res = await api.fetch(path, withToken(token, { method: "GET" }));
  if (!res.ok) throw new ApiError(res.status, path);
  return ((await res.json()) as { data: AdminPlan }).data;
}

/** プランの作成（id なし、POST）・更新（id あり、PUT） */
export async function saveAdminPlan(
  api: ApiClient,
  token: string,
  input: PlanInput,
  id?: number,
): Promise<SaveResult<AdminPlan>> {
  const path = id === undefined ? "/api/admin/plans" : `/api/admin/plans/${id}`;
  const res = await api.fetch(
    path,
    withToken(token, {
      method: id === undefined ? "POST" : "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    }),
  );
  if (res.status === 422) {
    return { ok: false, errors: await readValidationErrors(res, PLAN_LABELS) };
  }
  if (!res.ok) throw new ApiError(res.status, path);
  return { ok: true, data: ((await res.json()) as { data: AdminPlan }).data };
}

/** プランの削除（DELETE /api/admin/plans/{id}）。予約があれば 409 の理由を返す */
export function deleteAdminPlan(
  api: ApiClient,
  token: string,
  id: number,
): Promise<DeleteResult> {
  return deleteResource(api, token, `/api/admin/plans/${id}`);
}
