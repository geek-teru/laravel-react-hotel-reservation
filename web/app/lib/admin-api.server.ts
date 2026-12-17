/**
 * 管理画面の loader / action で管理 API を呼ぶときの共通処理。
 * スタッフのトークンを取り（未ログインはログインへ）、API が 401 / 403 を返したらセッションを破棄してログインへ送る。
 */
import { env } from "cloudflare:workers";

import {
  createAdminSessionStorage,
  logoutToAdminLogin,
  requireStaff,
} from "./admin-session.server";
import { ApiError, createApiClient, type ApiClient } from "./api/client";

export async function withAdminApi<T>(
  request: Request,
  fn: (api: ApiClient, token: string) => Promise<T>,
): Promise<T> {
  const storage = createAdminSessionStorage(env);
  const token = await requireStaff(storage, request);
  try {
    return await fn(createApiClient(env), token);
  } catch (error) {
    if (
      error instanceof ApiError &&
      (error.status === 401 || error.status === 403)
    ) {
      return logoutToAdminLogin(storage, request);
    }
    if (error instanceof ApiError && error.status === 404) {
      throw new Response("Not Found", { status: 404 });
    }
    throw error;
  }
}

/** URL のパラメーターの id（正の整数）。それ以外は 404 */
export function parseId(value: string | undefined): number {
  const id = Number(value);
  if (!Number.isSafeInteger(id) || id <= 0) {
    throw new Response("Not Found", { status: 404 });
  }
  return id;
}
