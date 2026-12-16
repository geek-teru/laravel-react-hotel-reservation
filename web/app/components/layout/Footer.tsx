import { Link } from "react-router";

import { SITE } from "~/lib/site";

export function Footer() {
  return (
    <footer className="mt-24 bg-ink-950 text-ink-200">
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <div className="flex flex-col gap-8 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="font-serif text-xl tracking-luxe text-ivory-50">
              {SITE.name}
            </p>
            <p className="mt-2 text-xs tracking-wider text-ink-300">
              {SITE.tagline}
            </p>
          </div>
          <nav aria-label="フッターメニュー">
            <ul className="grid grid-cols-2 gap-x-10 gap-y-2 text-sm">
              <li>
                <Link to="/" className="hover:text-gold-300">
                  トップ
                </Link>
              </li>
              <li>
                <Link to="/search" className="hover:text-gold-300">
                  宿を探す
                </Link>
              </li>
              <li>
                <Link to="/login" className="hover:text-gold-300">
                  ログイン
                </Link>
              </li>
              <li>
                <Link to="/mypage" className="hover:text-gold-300">
                  マイページ
                </Link>
              </li>
            </ul>
          </nav>
        </div>
        <div className="mt-10 border-t border-ink-800 pt-6 text-[11px] leading-relaxed text-ink-400">
          <p>
            このサイトは学習・ポートフォリオ用のデモです。実在の宿の予約はできません。
          </p>
          <p className="mt-1">
            &copy; {new Date().getFullYear()} {SITE.nameEn}
          </p>
        </div>
      </div>
    </footer>
  );
}
