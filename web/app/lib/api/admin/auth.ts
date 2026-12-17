import { toAuthFieldErrors, withToken } from "../auth";
import { ApiError, type ApiClient } from "../client";
import type { FieldErrors } from "../hotels";

/** 宿のスタッフ（API の Admin\StaffUserResource） */
export interface Staff {
  id: number;
  name: string;
  email: string;
  hotel: { id: number; name: string };
}

export interface StaffLoginInput {
  email: string;
  password: string;
}

/**
 * スタッフのログインの結果。
 * 項目ごとのエラー（422）は errors、画面全体に出すもの（429）は formError に入れる。
 */
export type StaffLoginResult =
  | { ok: true; token: string; staff: Staff }
  | { ok: false; errors: FieldErrors; formError?: string };

const TOO_MANY_ATTEMPTS =
  "ログインの試行回数が多すぎます。しばらく時間をおいてからお試しください。";

/** スタッフのログイン（POST /api/admin/auth/login） */
export async function staffLogin(
  api: ApiClient,
  input: StaffLoginInput,
): Promise<StaffLoginResult> {
  const path = "/api/admin/auth/login";
  const res = await api.fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });

  if (res.status === 422) {
    const data = (await res.json()) as { errors?: Record<string, string[]> };
    return { ok: false, errors: toAuthFieldErrors(data.errors ?? {}) };
  }
  if (res.status === 429) {
    return { ok: false, errors: {}, formError: TOO_MANY_ATTEMPTS };
  }
  if (!res.ok) throw new ApiError(res.status, path);

  const data = (await res.json()) as { token: string; staff: Staff };
  return { ok: true, token: data.token, staff: data.staff };
}

/**
 * スタッフのログアウト（POST /api/admin/auth/logout）。使っているトークンを失効させる。
 * すでに失効している（401 / 403）ときも成功として扱う。
 */
export async function staffLogout(
  api: ApiClient,
  token: string,
): Promise<void> {
  const path = "/api/admin/auth/logout";
  const res = await api.fetch(path, withToken(token, { method: "POST" }));
  if (!res.ok && res.status !== 401 && res.status !== 403) {
    throw new ApiError(res.status, path);
  }
}

/**
 * ログイン中のスタッフ（GET /api/admin/me）。
 * トークンが無効（401）かスタッフのトークンでない（403）なら null
 */
export async function getStaffMe(
  api: ApiClient,
  token: string,
): Promise<Staff | null> {
  const path = "/api/admin/me";
  const res = await api.fetch(path, withToken(token, { method: "GET" }));
  if (res.status === 401 || res.status === 403) return null;
  if (!res.ok) throw new ApiError(res.status, path);
  const data = (await res.json()) as { data: Staff };
  return data.data;
}
