import { Link } from "react-router";

import { buttonClass } from "~/components/ui/button-class";
import { SITE } from "~/lib/site";

import type { Route } from "./+types/home";

export function meta(_: Route.MetaArgs) {
  return [
    { title: `${SITE.name} | 高級ホテル・旅館の予約` },
    { name: "description", content: SITE.description },
  ];
}

// トップの骨組み。検索フォームとエリア一覧は「トップ・検索結果画面の追加」で入れる
export default function Home() {
  return (
    <main>
      <section className="relative isolate overflow-hidden bg-ink-900 text-ivory-50">
        <div
          aria-hidden
          className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_top_right,rgba(201,171,100,0.25),transparent_60%),linear-gradient(160deg,#182136_0%,#0b1120_100%)]"
        />
        <div className="mx-auto flex max-w-6xl flex-col items-start px-4 py-24 sm:px-6 sm:py-36">
          <p className="text-xs tracking-[0.4em] text-gold-300">
            {SITE.nameEn}
          </p>
          <h1 className="mt-6 text-3xl leading-snug tracking-luxe sm:text-5xl">
            {SITE.tagline}
          </h1>
          <p className="mt-6 max-w-xl text-sm leading-loose text-ink-100 sm:text-base">
            全国の厳選された高級ホテル・旅館から、空室とプランを探して予約できます。
          </p>
          <Link
            to="/search"
            className={buttonClass({
              variant: "inverse",
              size: "lg",
              className: "mt-10",
            })}
          >
            宿を探す
          </Link>
        </div>
      </section>
    </main>
  );
}
