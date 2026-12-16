import { Form, Link, useLocation } from "react-router";

import { SITE } from "~/lib/site";

/** ヘッダーに出すログイン中の会員（未ログインなら null） */
export interface HeaderMember {
  name: string;
}

export function Header({ member }: { member: HeaderMember | null }) {
  const location = useLocation();
  // ログイン後に今の画面へ戻す（ログイン・登録の画面にいるときは付けない）
  const here = `${location.pathname}${location.search}`;
  const loginHref =
    location.pathname === "/" ||
    location.pathname === "/login" ||
    location.pathname === "/signup"
      ? "/login"
      : `/login?${new URLSearchParams({ redirectTo: here })}`;

  return (
    <header className="sticky top-0 z-40 border-b border-gold-500/30 bg-ink-900/95 text-ivory-50 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Link
          to="/"
          className="group flex items-baseline gap-3"
          aria-label={`${SITE.name} トップへ`}
        >
          <span className="font-serif text-2xl tracking-luxe">{SITE.name}</span>
          <span className="hidden text-[10px] tracking-[0.35em] text-gold-300 sm:inline">
            {SITE.nameEn}
          </span>
        </Link>
        <nav aria-label="メインメニュー">
          <ul className="flex items-center gap-1 text-sm sm:gap-4">
            <li>
              <Link
                to="/search"
                className="rounded-sm px-2 py-2 tracking-wider hover:text-gold-300"
              >
                宿を探す
              </Link>
            </li>
            {member ? (
              <>
                <li>
                  <Link
                    to="/mypage"
                    className="flex items-center gap-2 rounded-sm px-2 py-2 tracking-wider hover:text-gold-300"
                  >
                    <span className="hidden max-w-[10em] truncate text-ivory-200 sm:inline">
                      {member.name} 様
                    </span>
                    <span>マイページ</span>
                  </Link>
                </li>
                <li>
                  <Form method="post" action="/logout">
                    <button
                      type="submit"
                      className="rounded-sm border border-gold-400/60 px-3 py-1.5 tracking-wider text-gold-300 hover:bg-gold-400/10"
                    >
                      ログアウト
                    </button>
                  </Form>
                </li>
              </>
            ) : (
              <li>
                <Link
                  to={loginHref}
                  className="rounded-sm border border-gold-400/60 px-3 py-1.5 tracking-wider text-gold-300 hover:bg-gold-400/10"
                >
                  ログイン
                </Link>
              </li>
            )}
          </ul>
        </nav>
      </div>
    </header>
  );
}
