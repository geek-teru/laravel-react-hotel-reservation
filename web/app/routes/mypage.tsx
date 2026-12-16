import { env } from "cloudflare:workers";
import { NavLink, Outlet } from "react-router";

import { cn } from "~/components/ui/cn";
import { createSessionStorage, requireMember } from "~/lib/session.server";

import type { Route } from "./+types/mypage";

/** マイページ配下はすべて会員だけ（未ログインはログインへ。戻り先は今の URL） */
export async function loader({ request }: Route.LoaderArgs) {
  await requireMember(createSessionStorage(env), request);
  return null;
}

const MENU = [
  { to: "/mypage", label: "会員情報", end: true },
  { to: "/mypage/reservations", label: "予約の確認", end: false },
] as const;

export default function MypageLayout() {
  return (
    <main className="bg-ivory-100/60 px-4 pt-10 pb-20 sm:px-6">
      <div className="mx-auto max-w-5xl">
        <header>
          <p className="text-xs tracking-[0.35em] text-gold-700">MY PAGE</p>
          <h1 className="mt-1 text-2xl tracking-luxe text-ink-900 sm:text-3xl">
            マイページ
          </h1>
        </header>

        <div className="mt-8 grid gap-8 md:grid-cols-[12rem_1fr]">
          <nav aria-label="マイページのメニュー">
            <ul className="flex gap-2 border-b border-ivory-200 md:flex-col md:gap-1 md:border-b-0">
              {MENU.map((item) => (
                <li key={item.to}>
                  <NavLink
                    to={item.to}
                    end={item.end}
                    className={({ isActive }) =>
                      cn(
                        "block px-3 py-2 text-sm tracking-wider transition-colors",
                        "-mb-px border-b-2 md:mb-0 md:border-b-0 md:border-l-2",
                        isActive
                          ? "border-gold-500 text-ink-900"
                          : "border-transparent text-muted hover:text-ink-900",
                      )
                    }
                  >
                    {item.label}
                  </NavLink>
                </li>
              ))}
            </ul>
          </nav>

          <div className="min-w-0">
            <Outlet />
          </div>
        </div>
      </div>
    </main>
  );
}
