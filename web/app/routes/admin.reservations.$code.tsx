import type { ReactNode } from "react";
import { isRouteErrorResponse, Link } from "react-router";

import { adminButton } from "~/components/admin/button-class";
import { ReservationStatusBadge } from "~/components/admin/ReservationStatusBadge";
import { withAdminApi } from "~/lib/admin-api.server";
import { formatAdminDate } from "~/lib/admin-reservations";
import { getAdminReservation } from "~/lib/api/admin/reservations";
import { formatYen } from "~/lib/format";
import { SITE } from "~/lib/site";

import type { Route } from "./+types/admin.reservations.$code";

export function meta({ params }: Route.MetaArgs) {
  return [
    { title: `予約 ${params.code} | 宿管理画面 | ${SITE.name}` },
    { name: "robots", content: "noindex" },
  ];
}

/** 予約台帳の詳細。他の宿の予約・存在しない予約番号は 404 */
export async function loader({ request, params }: Route.LoaderArgs) {
  return withAdminApi(request, async (api, token) => ({
    reservation: await getAdminReservation(api, token, params.code),
  }));
}

const dateTimeFormatter = new Intl.DateTimeFormat("ja-JP", {
  timeZone: "Asia/Tokyo",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
});

/** ISO 8601 の日時を日本時間の「2027/01/20 14:30」にする */
function formatDateTime(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : dateTimeFormatter.format(date);
}

export default function AdminReservationDetail({
  loaderData,
}: Route.ComponentProps) {
  const { reservation: r } = loaderData;
  const nights = r.nightly_prices ?? [];

  return (
    <div className="space-y-6">
      <div>
        <Link
          to="/admin/reservations"
          className="text-sm text-slate-600 hover:text-slate-900 hover:underline"
        >
          ← 予約台帳へ
        </Link>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <h1 className="text-xl font-medium">予約 {r.code}</h1>
          <ReservationStatusBadge status={r.status} label={r.status_label} />
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Section title="予約内容">
          <Row label="予約番号">
            <span className="tabular-nums">{r.code}</span>
          </Row>
          <Row label="プラン">{r.plan.name}</Row>
          <Row label="客室">{r.room_type.name}</Row>
          <Row label="日程">
            {formatAdminDate(r.checkin)} 〜 {formatAdminDate(r.checkout)}
            <span className="ml-1 text-slate-500">（{r.nights}泊）</span>
          </Row>
          <Row label="室数・人数">
            {r.rooms}室・大人{r.adults}名
          </Row>
          {r.created_at && (
            <Row label="予約日時">{formatDateTime(r.created_at)}</Row>
          )}
          {r.cancelled_at && (
            <Row label="キャンセル日時">{formatDateTime(r.cancelled_at)}</Row>
          )}
        </Section>

        <Section title="宿泊者">
          <Row label="宿泊者名">{r.guest_name}</Row>
          <Row label="電話番号">
            <a
              href={`tel:${r.guest_phone.replace(/[^\d+]/g, "")}`}
              className="tabular-nums underline-offset-4 hover:underline"
            >
              {r.guest_phone}
            </a>
          </Row>
          <Row label="要望">
            <span className="whitespace-pre-line">{r.requests || "なし"}</span>
          </Row>
        </Section>
      </div>

      <section
        aria-labelledby="breakdown-heading"
        className="rounded border border-slate-200 bg-white"
      >
        <h2
          id="breakdown-heading"
          className="border-b border-slate-200 px-4 py-3 text-sm font-medium"
        >
          料金の内訳
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-xs text-slate-600">
              <tr>
                <th scope="col" className="px-4 py-2 font-medium">
                  宿泊日
                </th>
                <th scope="col" className="px-4 py-2 text-right font-medium">
                  1室あたり
                </th>
                <th scope="col" className="px-4 py-2 text-right font-medium">
                  小計（{r.rooms}室）
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {nights.map((night) => (
                <tr key={night.stay_date}>
                  <td className="px-4 py-2 whitespace-nowrap tabular-nums">
                    {formatAdminDate(night.stay_date)}
                  </td>
                  <td className="px-4 py-2 text-right tabular-nums">
                    ¥{formatYen(night.price_per_room)}
                  </td>
                  <td className="px-4 py-2 text-right tabular-nums">
                    ¥{formatYen(night.price_per_room * r.rooms)}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t border-slate-300 font-medium">
                <th scope="row" colSpan={2} className="px-4 py-3 text-right">
                  合計（現地払い）
                </th>
                <td className="px-4 py-3 text-right text-base tabular-nums">
                  ¥{formatYen(r.total_price)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </section>
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded border border-slate-200 bg-white">
      <h2 className="border-b border-slate-200 px-4 py-3 text-sm font-medium">
        {title}
      </h2>
      <dl className="space-y-3 p-4 text-sm">{children}</dl>
    </section>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[7rem_1fr] gap-2">
      <dt className="text-slate-500">{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  const notFound = isRouteErrorResponse(error) && error.status === 404;

  return (
    <div className="rounded border border-slate-200 bg-white p-8 text-center">
      <h1 className="text-lg font-medium">
        {notFound ? "予約が見つかりません" : "予約を表示できませんでした"}
      </h1>
      <p className="mt-2 text-sm text-slate-600">
        {notFound
          ? "予約番号が間違っているか、この宿の予約ではありません。"
          : "時間をおいてもう一度お試しください。"}
      </p>
      <Link
        to="/admin/reservations"
        className={`${adminButton.secondary} mt-6`}
      >
        予約台帳へ
      </Link>
    </div>
  );
}
