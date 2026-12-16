import { env } from "cloudflare:workers";
import { Link } from "react-router";

import { SearchForm } from "~/components/search/SearchForm";
import { createApiClient } from "~/lib/api/client";
import { groupAreasByPrefecture, listAreas } from "~/lib/api/hotels";
import { searchHref, todayInTokyo } from "~/lib/search-params";
import { SITE } from "~/lib/site";

import type { Route } from "./+types/home";

/** ヒーローの写真（デモデータの宿の写真と同じ配信元。宿名・ロゴは入らない） */
const HERO_IMAGE_URL = "https://picsum.photos/seed/yadone-hero/1920/1080";

export function meta(_: Route.MetaArgs) {
  return [
    { title: `${SITE.name} | 高級ホテル・旅館の予約` },
    { name: "description", content: SITE.description },
  ];
}

export async function loader() {
  const areas = await listAreas(createApiClient(env)).then(
    (data) => ({ ok: true as const, data }),
    () => ({ ok: false as const, data: [] }),
  );
  return { areas, today: todayInTokyo() };
}

export default function Home({ loaderData }: Route.ComponentProps) {
  const { areas, today } = loaderData;
  const groups = groupAreasByPrefecture(areas.data);

  return (
    <main>
      <section className="relative isolate overflow-hidden bg-ink-900 text-ivory-50">
        <img
          src={HERO_IMAGE_URL}
          alt=""
          aria-hidden
          className="absolute inset-0 -z-20 h-full w-full object-cover"
        />
        <div
          aria-hidden
          className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_top_right,rgba(201,171,100,0.25),transparent_60%),linear-gradient(160deg,rgba(24,33,54,0.82)_0%,rgba(11,17,32,0.92)_100%)]"
        />
        <div className="mx-auto max-w-6xl px-4 pt-20 pb-16 sm:px-6 sm:pt-32 sm:pb-24">
          <p className="text-xs tracking-[0.4em] text-gold-300">
            {SITE.nameEn}
          </p>
          <h1 className="mt-6 text-3xl leading-snug tracking-luxe sm:text-5xl">
            {SITE.tagline}
          </h1>
          <p className="mt-6 max-w-xl text-sm leading-loose text-ink-100 sm:text-base">
            全国の厳選された高級ホテル・旅館から、空室とプランを探して予約できます。
          </p>
          <SearchForm
            areas={areas.data}
            today={today}
            layout="hero"
            className="mt-12"
          />
        </div>
      </section>

      <section
        aria-labelledby="areas-heading"
        className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24"
      >
        <p className="text-xs tracking-[0.4em] text-gold-600">AREA</p>
        <h2
          id="areas-heading"
          className="mt-3 text-2xl tracking-luxe text-ink-900 sm:text-3xl"
        >
          エリアから探す
        </h2>

        {!areas.ok && (
          <p className="mt-8 text-sm text-muted">
            エリアの一覧を取得できませんでした。時間をおいてもう一度お試しください。
          </p>
        )}
        {areas.ok && groups.length === 0 && (
          <p className="mt-8 text-sm text-muted">
            掲載中の宿はまだありません。
          </p>
        )}

        <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {groups.map((g) => (
            <div
              key={g.prefecture}
              className="border-t border-gold-500/40 pt-5"
            >
              <h3 className="text-lg tracking-wider text-ink-900">
                <Link
                  to={searchHref({ prefecture: g.prefecture })}
                  className="hover:text-gold-700"
                >
                  {g.prefecture}
                </Link>
              </h3>
              <ul className="mt-3 flex flex-wrap gap-2">
                {g.areas.map((a) => (
                  <li key={a.area}>
                    <Link
                      to={searchHref({
                        prefecture: a.prefecture,
                        area: a.area,
                      })}
                      className="inline-block rounded-sm border border-ivory-300 bg-white px-3 py-1.5 text-sm tracking-wider text-ink-700 hover:border-gold-500 hover:text-gold-700"
                    >
                      {a.area}
                      <span className="ml-1 text-xs text-muted">
                        {a.hotel_count}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
