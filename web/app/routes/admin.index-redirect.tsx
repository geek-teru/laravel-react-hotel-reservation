import { redirect } from "react-router";

import { ADMIN_HOME } from "~/lib/admin-session.server";

/**
 * /admin はダッシュボード（/admin/dashboard）へ送るだけ。
 * スタッフの Cookie は path=/admin で、画面遷移のデータ取得の URL /admin.data には送られない。
 * そのため /admin ちょうどにはログインが要る画面を置かない（admin-session.server.ts を参照）
 */
export function loader() {
  return redirect(ADMIN_HOME);
}
