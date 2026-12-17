import { env } from "cloudflare:workers";
import { redirect } from "react-router";

import {
  ADMIN_LOGIN,
  createAdminSessionStorage,
  destroyStaffLogin,
  getStaffToken,
} from "~/lib/admin-session.server";
import { staffLogout } from "~/lib/api/admin/auth";
import { createApiClient } from "~/lib/api/client";

import type { Route } from "./+types/admin.logout";

/** GET では何もせずログイン画面へ（ログアウトは POST だけ受ける） */
export function loader() {
  return redirect(ADMIN_LOGIN);
}

/** スタッフのログアウト。API のトークンを失効させ、セッションを破棄して管理画面のログインへ */
export async function action({ request }: Route.ActionArgs) {
  const storage = createAdminSessionStorage(env);
  const token = await getStaffToken(storage, request);
  if (token) {
    // API 側の失効に失敗しても、手元のセッションは必ず破棄する
    await staffLogout(createApiClient(env), token).catch(() => undefined);
  }
  return redirect(ADMIN_LOGIN, {
    headers: { "Set-Cookie": await destroyStaffLogin(storage, request) },
  });
}
