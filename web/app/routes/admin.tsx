import { env } from "cloudflare:workers";
import { Form, NavLink, Outlet } from "react-router";

import { cn } from "~/components/ui/cn";
import {
  createAdminSessionStorage,
  logoutToAdminLogin,
  requireStaff,
} from "~/lib/admin-session.server";
import { getStaffMe } from "~/lib/api/admin/auth";
import { createApiClient } from "~/lib/api/client";
import { SITE } from "~/lib/site";

import type { Route } from "./+types/admin";

/**
 * /admin 配下（ログイン・ログアウトと /admin のリダイレクトを除く）はすべてスタッフだけ。
 * 未ログインは管理画面のログインへ、トークンが失効していればセッションを破棄してログインへ送る。
 */
export async function loader({ request }: Route.LoaderArgs) {
  const storage = createAdminSessionStorage(env);
  const token = await requireStaff(storage, request);
  const staff = await getStaffMe(createApiClient(env), token);
  if (!staff) return logoutToAdminLogin(storage, request);
  return { staff: { name: staff.name, hotelName: staff.hotel.name } };
}

export function meta() {
  return [
    { title: `宿管理画面 | ${SITE.name}` },
    { name: "robots", content: "noindex" },
  ];
}

const ADMIN_MENU = [
  { to: "/admin/dashboard", label: "ダッシュボード", end: false },
  { to: "/admin/room-types", label: "客室タイプ", end: false },
  { to: "/admin/plans", label: "プラン", end: false },
  { to: "/admin/calendar", label: "在庫・料金", end: false },
  { to: "/admin/reservations", label: "予約台帳", end: false },
] as const;

export default function AdminLayout({ loaderData }: Route.ComponentProps) {
  const { staff } = loaderData;

  return (
    <div className="flex min-h-screen flex-col bg-slate-100 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="flex h-14 items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex min-w-0 items-baseline gap-3">
            <span className="shrink-0 text-xs font-medium tracking-[0.2em] text-slate-500">
              {SITE.nameEn} ADMIN
            </span>
            <span className="truncate text-base font-medium" title="宿名">
              {staff.hotelName}
            </span>
          </div>
          <div className="flex shrink-0 items-center gap-3 text-sm">
            <span className="hidden text-slate-600 sm:inline">
              {staff.name}
            </span>
            <Form method="post" action="/admin/logout">
              <button
                type="submit"
                className="rounded border border-slate-300 px-3 py-1.5 text-slate-700 hover:bg-slate-50"
              >
                ログアウト
              </button>
            </Form>
          </div>
        </div>
      </header>

      <div className="flex flex-1 flex-col md:flex-row">
        <nav
          aria-label="管理メニュー"
          className="border-b border-slate-200 bg-white md:w-52 md:shrink-0 md:border-r md:border-b-0"
        >
          <ul className="flex gap-1 overflow-x-auto p-2 md:flex-col md:p-3">
            {ADMIN_MENU.map((item) => (
              <li key={item.to} className="shrink-0">
                <NavLink
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    cn(
                      "block rounded px-3 py-2 text-sm whitespace-nowrap",
                      isActive
                        ? "bg-slate-800 text-white"
                        : "text-slate-700 hover:bg-slate-100",
                    )
                  }
                >
                  {item.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>

        <main className="min-w-0 flex-1 p-4 sm:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
