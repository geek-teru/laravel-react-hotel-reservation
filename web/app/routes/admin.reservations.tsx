import { Form, Link } from "react-router";

import { adminButton } from "~/components/admin/button-class";
import { PageHeader } from "~/components/admin/fields";
import { ReservationStatusBadge } from "~/components/admin/ReservationStatusBadge";
import { cn } from "~/components/ui/cn";
import { Select } from "~/components/ui/Select";
import { TextField } from "~/components/ui/TextField";
import { withAdminApi } from "~/lib/admin-api.server";
import {
  ADMIN_RESERVATION_STATUSES,
  adminReservationsHref,
  formatAdminDate,
  parseAdminReservationFilter,
} from "~/lib/admin-reservations";
import { listAdminReservations } from "~/lib/api/admin/reservations";
import { formatYen } from "~/lib/format";
import { pageWindow, todayInTokyo } from "~/lib/search-params";
import { SITE } from "~/lib/site";

import type { Route } from "./+types/admin.reservations";

export function meta() {
  return [
    { title: `予約台帳 | 宿管理画面 | ${SITE.name}` },
    { name: "robots", content: "noindex" },
  ];
}

/**
 * チェックイン日の範囲（from / to、既定は今日から 30 日）・状態（status）・キーワード（q）・ページ（page）を
 * URL のクエリで受け、予約台帳 API で絞り込む
 */
export async function loader({ request }: Route.LoaderArgs) {
  const filter = parseAdminReservationFilter(
    new URL(request.url).searchParams,
    todayInTokyo(),
  );
  return withAdminApi(request, async (api, token) => {
    const list = await listAdminReservations(api, token, filter);
    return { filter, reservations: list.data, meta: list.meta };
  });
}

export default function AdminReservations({
  loaderData,
}: Route.ComponentProps) {
  const { filter, reservations, meta } = loaderData;

  return (
    <div className="space-y-6">
      <PageHeader title="予約台帳" />

      <Form
        method="get"
        role="search"
        aria-label="予約の絞り込み"
        className="grid gap-4 rounded border border-slate-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-[repeat(4,minmax(0,1fr))_auto] lg:items-end"
      >
        <TextField
          label="チェックイン日（から）"
          type="date"
          name="from"
          defaultValue={filter.from ?? ""}
        />
        <TextField
          label="チェックイン日（まで）"
          type="date"
          name="to"
          defaultValue={filter.to ?? ""}
        />
        <Select
          label="状態"
          name="status"
          placeholder="すべて"
          options={ADMIN_RESERVATION_STATUSES}
          defaultValue={filter.status ?? ""}
        />
        <TextField
          label="キーワード"
          type="search"
          name="q"
          maxLength={100}
          placeholder="予約番号・宿泊者名"
          defaultValue={filter.q ?? ""}
        />
        <div className="flex gap-2 sm:col-span-2 lg:col-span-1">
          <button type="submit" className={adminButton.primary}>
            絞り込む
          </button>
          <Link to="/admin/reservations" className={adminButton.secondary}>
            クリア
          </Link>
        </div>
      </Form>

      <p className="text-sm text-slate-600" aria-live="polite">
        {meta.total === 0 ? (
          "条件に合う予約はありません。"
        ) : (
          <>
            <span className="font-medium text-slate-900 tabular-nums">
              {meta.total}
            </span>{" "}
            件中 {meta.from}〜{meta.to} 件を表示
          </>
        )}
      </p>

      {reservations.length > 0 && (
        <div className="overflow-x-auto rounded border border-slate-200 bg-white">
          <table className="w-full min-w-max text-sm">
            <thead className="bg-slate-50 text-left text-xs text-slate-600">
              <tr>
                <th scope="col" className="px-4 py-2 font-medium">
                  チェックイン日
                </th>
                <th scope="col" className="px-4 py-2 text-right font-medium">
                  泊数
                </th>
                <th scope="col" className="px-4 py-2 font-medium">
                  宿泊者名
                </th>
                <th scope="col" className="px-4 py-2 font-medium">
                  プラン
                </th>
                <th scope="col" className="px-4 py-2 font-medium">
                  客室
                </th>
                <th scope="col" className="px-4 py-2 text-right font-medium">
                  室数・人数
                </th>
                <th scope="col" className="px-4 py-2 text-right font-medium">
                  合計
                </th>
                <th scope="col" className="px-4 py-2 font-medium">
                  状態
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {reservations.map((r) => (
                <tr
                  key={r.code}
                  className={cn(r.status === "cancelled" && "text-slate-500")}
                >
                  <td className="px-4 py-3 whitespace-nowrap tabular-nums">
                    {formatAdminDate(r.checkin)}
                  </td>
                  <td className="px-4 py-3 text-right whitespace-nowrap tabular-nums">
                    {r.nights}泊
                  </td>
                  <td className="px-4 py-3">
                    <Link
                      to={`/admin/reservations/${encodeURIComponent(r.code)}`}
                      className="font-medium hover:underline"
                    >
                      {r.guest_name}
                    </Link>
                    <span className="block text-xs text-slate-500 tabular-nums">
                      {r.code}
                    </span>
                  </td>
                  <td className="px-4 py-3">{r.plan.name}</td>
                  <td className="px-4 py-3">{r.room_type.name}</td>
                  <td className="px-4 py-3 text-right whitespace-nowrap tabular-nums">
                    {r.rooms}室・{r.adults}名
                  </td>
                  <td className="px-4 py-3 text-right whitespace-nowrap tabular-nums">
                    ¥{formatYen(r.total_price)}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <ReservationStatusBadge
                      status={r.status}
                      label={r.status_label}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <AdminPagination
        current={meta.current_page}
        last={meta.last_page}
        href={(page) => adminReservationsHref({ ...filter, page })}
      />
    </div>
  );
}

const pageItem =
  "inline-flex h-9 min-w-9 items-center justify-center rounded px-3 text-sm";

/** 予約台帳のページ送り（条件はそのままに page だけ変える） */
function AdminPagination({
  current,
  last,
  href,
}: {
  current: number;
  last: number;
  href: (page: number) => string;
}) {
  const pages = pageWindow(current, last);
  if (pages.length === 0) return null;

  return (
    <nav aria-label="ページ送り" className="flex justify-center">
      <ul className="flex flex-wrap items-center gap-1">
        <li>
          {current > 1 ? (
            <Link
              to={href(current - 1)}
              className={cn(pageItem, "text-slate-700 hover:bg-slate-200")}
            >
              ← 前へ
            </Link>
          ) : (
            <span className={cn(pageItem, "text-slate-400")}>← 前へ</span>
          )}
        </li>
        {pages.map((p, i) =>
          p === "gap" ? (
            <li
              key={`gap-${i}`}
              aria-hidden
              className={cn(pageItem, "text-slate-500")}
            >
              …
            </li>
          ) : (
            <li key={p}>
              {p === current ? (
                <span
                  aria-current="page"
                  className={cn(pageItem, "bg-slate-800 text-white")}
                >
                  {p}
                </span>
              ) : (
                <Link
                  to={href(p)}
                  className={cn(
                    pageItem,
                    "border border-slate-300 bg-white text-slate-700 hover:bg-slate-50",
                  )}
                >
                  {p}
                </Link>
              )}
            </li>
          ),
        )}
        <li>
          {current < last ? (
            <Link
              to={href(current + 1)}
              className={cn(pageItem, "text-slate-700 hover:bg-slate-200")}
            >
              次へ →
            </Link>
          ) : (
            <span className={cn(pageItem, "text-slate-400")}>次へ →</span>
          )}
        </li>
      </ul>
    </nav>
  );
}
