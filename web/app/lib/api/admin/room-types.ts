import { withToken } from "../auth";
import { ApiError, type ApiClient } from "../client";
import { readValidationErrors, type AdminFieldErrors } from "./errors";

/** 客室タイプ（API の Admin\RoomTypeResource） */
export interface AdminRoomType {
  id: number;
  name: string;
  description: string;
  capacity_min: number;
  capacity_max: number;
  size_sqm: number | null;
  bed_type: string | null;
  image_url: string | null;
  created_at: string | null;
  updated_at: string | null;
}

/** 客室タイプの作成・更新の入力（更新も全項目を置き換える） */
export interface RoomTypeInput {
  name: string;
  description: string;
  capacity_min: number | string;
  capacity_max: number | string;
  size_sqm: number | string | null;
  bed_type: string | null;
  image_url: string | null;
}

export const ROOM_TYPE_LABELS: Record<string, string> = {
  name: "客室タイプ名",
  description: "説明",
  capacity_min: "最小人数",
  capacity_max: "最大人数",
  size_sqm: "広さ",
  bed_type: "ベッド",
  image_url: "画像 URL",
};

/** 保存の結果。422 は項目ごとのエラー */
export type SaveResult<T> =
  { ok: true; data: T } | { ok: false; errors: AdminFieldErrors };

/** 削除の結果。409（予約がある）は理由の文言 */
export type DeleteResult = { ok: true } | { ok: false; message: string };

/** 自分の宿の客室タイプ（GET /api/admin/room-types） */
export async function listAdminRoomTypes(
  api: ApiClient,
  token: string,
): Promise<AdminRoomType[]> {
  const path = "/api/admin/room-types";
  const res = await api.fetch(path, withToken(token, { method: "GET" }));
  if (!res.ok) throw new ApiError(res.status, path);
  return ((await res.json()) as { data: AdminRoomType[] }).data;
}

/** 客室タイプ1件（GET /api/admin/room-types/{id}）。他の宿・無い id は ApiError(404) */
export async function getAdminRoomType(
  api: ApiClient,
  token: string,
  id: number,
): Promise<AdminRoomType> {
  const path = `/api/admin/room-types/${id}`;
  const res = await api.fetch(path, withToken(token, { method: "GET" }));
  if (!res.ok) throw new ApiError(res.status, path);
  return ((await res.json()) as { data: AdminRoomType }).data;
}

/** 客室タイプの作成（id なし、POST）・更新（id あり、PUT） */
export async function saveAdminRoomType(
  api: ApiClient,
  token: string,
  input: RoomTypeInput,
  id?: number,
): Promise<SaveResult<AdminRoomType>> {
  const path =
    id === undefined ? "/api/admin/room-types" : `/api/admin/room-types/${id}`;
  const res = await api.fetch(
    path,
    withToken(token, {
      method: id === undefined ? "POST" : "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    }),
  );
  if (res.status === 422) {
    return {
      ok: false,
      errors: await readValidationErrors(res, ROOM_TYPE_LABELS),
    };
  }
  if (!res.ok) throw new ApiError(res.status, path);
  return {
    ok: true,
    data: ((await res.json()) as { data: AdminRoomType }).data,
  };
}

/** 客室タイプの削除（DELETE /api/admin/room-types/{id}）。予約があれば 409 の理由を返す */
export async function deleteAdminRoomType(
  api: ApiClient,
  token: string,
  id: number,
): Promise<DeleteResult> {
  return deleteResource(api, token, `/api/admin/room-types/${id}`);
}

export async function deleteResource(
  api: ApiClient,
  token: string,
  path: string,
): Promise<DeleteResult> {
  const res = await api.fetch(path, withToken(token, { method: "DELETE" }));
  if (res.status === 409) {
    const data = (await res.json().catch(() => ({}))) as { message?: string };
    return {
      ok: false,
      message: data.message ?? "予約があるため削除できません。",
    };
  }
  if (!res.ok) throw new ApiError(res.status, path);
  return { ok: true };
}
