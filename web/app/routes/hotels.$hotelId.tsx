import { env } from "cloudflare:workers";
import { data, Form, isRouteErrorResponse, Link } from "react-router";

import { Gallery } from "~/components/hotel/Gallery";
import {
  AvailablePlanList,
  PlanOverviewList,
} from "~/components/hotel/PlanList";
import { RoomTypeList } from "~/components/hotel/RoomTypeList";
import { Button } from "~/components/ui/Button";
import { buttonClass } from "~/components/ui/button-class";
import { Select } from "~/components/ui/Select";
import { TextField } from "~/components/ui/TextField";
import { createApiClient } from "~/lib/api/client";
import {
  getHotel,
  HOTEL_TYPE_LABELS,
  listPlanAvailability,
  type PlanAvailabilityResponse,
} from "~/lib/api/hotels";
import {
  DEFAULT_ADULTS,
  DEFAULT_ROOMS,
  hasDates,
  parseSearchQuery,
  searchHref,
  stayQuery,
  todayInTokyo,
  toSearchParams,
} from "~/lib/search-params";
import { SITE } from "~/lib/site";

import type { Route } from "./+types/hotels.$hotelId";

export function meta({ data }: Route.MetaArgs) {
  if (!data) return [{ title: `宿が見つかりません | ${SITE.name}` }];
  return [
    {
      title: `${data.hotel.name}（${data.hotel.prefecture}・${data.hotel.area}） | ${SITE.name}`,
    },
    {
      name: "description",
      content: data.hotel.description ?? SITE.description,
    },
  ];
}

export async function loader({ request, params }: Route.LoaderArgs) {
  const hotelId = Number(params.hotelId);
  if (!/^\d+$/.test(params.hotelId) || !Number.isSafeInteger(hotelId)) {
    throw data(null, { status: 404 });
  }

  const stay = stayQuery(parseSearchQuery(new URL(request.url).searchParams));
  const api = createApiClient(env);
  const [hotel, availability] = await Promise.all([
    getHotel(api, hotelId),
    hasDates(stay)
      ? listPlanAvailability(api, hotelId, toSearchParams(stay)).catch(
          (): PlanAvailabilityResponse | null => null,
        )
      : Promise.resolve(undefined),
  ]);
  if (!hotel) throw data(null, { status: 404 });

  return { hotel, stay, availability, today: todayInTokyo() };
}

const adultOptions = Array.from({ length: 10 }, (_, i) => ({
  value: String(i + 1),
  label: `${i + 1}名`,
}));
const roomOptions = Array.from({ length: 5 }, (_, i) => ({
  value: String(i + 1),
  label: `${i + 1}室`,
}));

export default function HotelDetailPage({ loaderData }: Route.ComponentProps) {
  const { hotel, stay, availability, today } = loaderData;
  const errors = availability && !availability.ok ? availability.errors : {};
  const images =
    hotel.images.length > 0
      ? hotel.images
      : hotel.main_image_url
        ? [{ id: 0, url: hotel.main_image_url, caption: null }]
        : [];

  return (
    <main className="bg-ivory-100/60 pb-20">
      <div className="mx-auto max-w-6xl px-4 pt-6 sm:px-6">
        <nav aria-label="パンくず" className="text-xs text-muted">
          <ol className="flex flex-wrap gap-2">
            <li>
              <Link to="/" className="hover:underline">
                トップ
              </Link>
            </li>
            <li aria-hidden>›</li>
            <li>
              <Link
                to={searchHref({ prefecture: hotel.prefecture, ...stay })}
                className="hover:underline"
              >
                {hotel.prefecture}
              </Link>
            </li>
            <li aria-hidden>›</li>
            <li>
              <Link
                to={searchHref({
                  prefecture: hotel.prefecture,
                  area: hotel.area,
                  ...stay,
                })}
                className="hover:underline"
              >
                {hotel.area}
              </Link>
            </li>
            <li aria-hidden>›</li>
            <li aria-current="page" className="text-ink-700">
              {hotel.name}
            </li>
          </ol>
        </nav>

        <header className="mt-6">
          <p className="text-xs tracking-wider text-gold-700">
            {HOTEL_TYPE_LABELS[hotel.hotel_type] ?? hotel.hotel_type}
            <span className="mx-2 text-ivory-300">|</span>
            {hotel.prefecture}・{hotel.area}
          </p>
          <h1 className="mt-2 text-2xl leading-snug tracking-luxe text-ink-900 sm:text-4xl">
            {hotel.name}
          </h1>
        </header>

        <div className="mt-6">
          <Gallery images={images} hotelName={hotel.name} />
        </div>

        <section
          aria-labelledby="about-heading"
          className="mt-12 grid gap-8 lg:grid-cols-[2fr_1fr]"
        >
          <div>
            <h2
              id="about-heading"
              className="text-xl tracking-wider text-ink-900"
            >
              宿について
            </h2>
            {hotel.description && (
              <p className="mt-4 text-sm leading-loose whitespace-pre-line text-body">
                {hotel.description}
              </p>
            )}
          </div>
          <dl className="h-fit rounded-sm border border-ivory-200 bg-white p-5 text-sm">
            <div className="flex justify-between gap-4 border-b border-ivory-200 pb-3">
              <dt className="text-muted">チェックイン</dt>
              <dd className="text-ink-900">{hotel.checkin_time}〜</dd>
            </div>
            <div className="flex justify-between gap-4 border-b border-ivory-200 py-3">
              <dt className="text-muted">チェックアウト</dt>
              <dd className="text-ink-900">〜{hotel.checkout_time}</dd>
            </div>
            <div className="flex justify-between gap-4 pt-3">
              <dt className="shrink-0 text-muted">所在地</dt>
              <dd className="text-right text-ink-900">{hotel.address}</dd>
            </div>
          </dl>
        </section>

        <section aria-labelledby="plans-heading" className="mt-14">
          <h2
            id="plans-heading"
            className="text-xl tracking-wider text-ink-900"
          >
            プラン・空室
          </h2>

          <Form
            method="get"
            className="mt-4 grid gap-4 rounded-sm border border-ivory-200 bg-white p-4 sm:grid-cols-2 sm:p-6 lg:grid-cols-[1.3fr_1.3fr_1fr_1fr_auto]"
          >
            <TextField
              label="チェックイン"
              type="date"
              name="checkin"
              min={today}
              required
              defaultValue={stay.checkin}
              error={errors.checkin}
            />
            <TextField
              label="チェックアウト"
              type="date"
              name="checkout"
              min={today}
              required
              defaultValue={stay.checkout}
              error={errors.checkout}
            />
            <Select
              label="大人"
              name="adults"
              options={adultOptions}
              defaultValue={stay.adults ?? String(DEFAULT_ADULTS)}
              error={errors.adults}
            />
            <Select
              label="室数"
              name="rooms"
              options={roomOptions}
              defaultValue={stay.rooms ?? String(DEFAULT_ROOMS)}
              error={errors.rooms}
            />
            <div className="flex items-end sm:col-span-2 lg:col-span-1">
              <Button type="submit" className="h-11 w-full">
                空室を確認
              </Button>
            </div>
          </Form>

          <div className="mt-8">
            {availability === undefined && (
              <>
                <p className="mb-6 rounded-sm bg-ink-50 px-4 py-3 text-sm text-ink-700">
                  日程を入れると、空室のあるプランと合計料金を確認して予約へ進めます。
                </p>
                <PlanOverviewList hotel={hotel} />
              </>
            )}

            {availability === null && (
              <Notice title="空室の情報を取得できませんでした">
                時間をおいて、もう一度お試しください。
              </Notice>
            )}

            {availability && !availability.ok && (
              <Notice title="日程・人数をご確認ください">
                入力内容に誤りがあります。フォームの赤字の項目を直して、もう一度お試しください。
              </Notice>
            )}

            {availability?.ok && availability.data.length === 0 && (
              <Notice title="この日程で空室のあるプランはありません">
                日程・人数・室数を変えてお試しください。
              </Notice>
            )}

            {availability?.ok && availability.data.length > 0 && (
              <AvailablePlanList
                hotelId={hotel.id}
                items={availability.data}
                meta={availability.meta}
              />
            )}
          </div>
        </section>

        <section aria-labelledby="rooms-heading" className="mt-14">
          <h2
            id="rooms-heading"
            className="text-xl tracking-wider text-ink-900"
          >
            客室
          </h2>
          <div className="mt-6">
            <RoomTypeList roomTypes={hotel.room_types} />
          </div>
        </section>
      </div>
    </main>
  );
}

function Notice({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-sm border border-ivory-300 bg-white px-6 py-12 text-center">
      <p className="font-serif text-lg tracking-wider text-ink-900">{title}</p>
      <p className="mt-3 text-sm leading-relaxed text-muted">{children}</p>
    </div>
  );
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  const notFound = isRouteErrorResponse(error) && error.status === 404;

  return (
    <main className="mx-auto max-w-2xl px-4 py-24 text-center sm:px-6">
      <p className="font-serif text-5xl tracking-luxe text-gold-500">
        {notFound ? 404 : "Error"}
      </p>
      <h1 className="mt-4 text-2xl tracking-wider text-ink-900">
        {notFound ? "宿が見つかりません" : "宿の情報を表示できませんでした"}
      </h1>
      <p className="mt-4 text-sm leading-relaxed text-muted">
        {notFound
          ? "お探しの宿は掲載を終了したか、URL が間違っている可能性があります。"
          : "申し訳ありません。時間をおいてもう一度お試しください。"}
      </p>
      <div className="mt-10 flex flex-wrap justify-center gap-3">
        <Link to="/search" className={buttonClass()}>
          宿を探す
        </Link>
        <Link to="/" className={buttonClass({ variant: "secondary" })}>
          トップへ戻る
        </Link>
      </div>
    </main>
  );
}
