import { env } from "cloudflare:workers";
import { redirect } from "react-router";

import { logout } from "~/lib/api/auth";
import { createApiClient } from "~/lib/api/client";
import {
  createSessionStorage,
  destroyLogin,
  getUserToken,
} from "~/lib/session.server";

import type { Route } from "./+types/logout";

/** ログアウト（POST だけ受ける）。API のトークンを失効させ、セッションを破棄してトップへ */
export async function action({ request }: Route.ActionArgs) {
  const storage = createSessionStorage(env);
  const token = await getUserToken(storage, request);
  if (token) {
    // API 側の失効に失敗しても、手元のセッションは必ず破棄する
    await logout(createApiClient(env), token).catch(() => undefined);
  }
  return redirect("/", {
    headers: { "Set-Cookie": await destroyLogin(storage, request) },
  });
}
