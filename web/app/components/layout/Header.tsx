import { Link } from "react-router";

import { SITE } from "~/lib/site";

export function Header() {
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
            <li>
              <Link
                to="/login"
                className="rounded-sm border border-gold-400/60 px-3 py-1.5 tracking-wider text-gold-300 hover:bg-gold-400/10"
              >
                ログイン
              </Link>
            </li>
          </ul>
        </nav>
      </div>
    </header>
  );
}
