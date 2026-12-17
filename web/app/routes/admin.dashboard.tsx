import { env } from "cloudflare:workers";
import { Link } from "react-router";

import {
  createAdminSessionStorage,
  logoutToAdminLogin,
  requireStaff,
} from "~/lib/admin-session.server";
import {
  adminReservationQuery,
  countAdminReservations,
} from "~/lib/api/admin/reservations";
import { ApiError, createApiClient } from "~/lib/api/client";
import { addDays, todayInTokyo } from "~/lib/search-params";
import { SITE } from "~/lib/site";

import type { Route } from "./+types/admin.dashboard";

export function meta() {
  return [
    { title: `ダッシュボード | 宿管理画面 | ${SITE.name}` },
    { name: "robots", content: "noindex" },
  ];
}

/** 本日・明日チェックインの予約（確定のみ）の件数 */
export async function loader({ request }: Route.LoaderArgs) {
  const storage = createAdminSessionStorage(env);
  const token = await requireStaff(storage, request);
  const api = createApiClient(env);

  const today = todayInTokyo();
  const tomorrow = addDays(today, 1);
  try {
    const [todayCount, tomorrowCount] = await Promise.all(
      [today, tomorrow].map((date) =>
        countAdminReservations(api, token, {
          from: date,
          to: date,
          status: "confirmed",
        }),
      ),
    );
    return {
      days: [
        { label: "本日", date: today, count: todayCount },
        { label: "明日", date: tomorrow, count: tomorrowCount },
      ],
    };
  } catch (error) {
    if (
      error instanceof ApiError &&
      (error.status === 401 || error.status === 403)
    ) {
      return logoutToAdminLogin(storage, request);
    }
    throw error;
  }
}

const WEEKDAYS = ["日", "月", "火", "水", "木", "金", "土"];

/** 2027-02-05 → 2月5日（金） */
function formatDay(date: string): string {
  const [y, m, d] = date.split("-").map(Number);
  const weekday = WEEKDAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
  return `${m}月${d}日（${weekday}）`;
}

export default function AdminDashboard({ loaderData }: Route.ComponentProps) {
  return (
    <div className="space-y-6">
      <h1 className="text-xl font-medium">ダッシュボード</h1>

      <section aria-labelledby="checkins-heading">
        <h2
          id="checkins-heading"
          className="text-sm font-medium text-slate-600"
        >
          チェックイン予定（予約確定）
        </h2>
        <ul className="mt-3 grid gap-4 sm:grid-cols-2 lg:max-w-2xl">
          {loaderData.days.map((day) => (
            <li
              key={day.date}
              className="rounded border border-slate-200 bg-white p-5"
            >
              <p className="text-sm text-slate-600">
                {day.label}{" "}
                <span className="text-slate-500">{formatDay(day.date)}</span>
              </p>
              <p className="mt-2 text-3xl font-semibold tabular-nums">
                {day.count}
                <span className="ml-1 text-base font-normal text-slate-600">
                  件
                </span>
              </p>
              <Link
                to={`/admin/reservations${adminReservationQuery({
                  from: day.date,
                  to: day.date,
                  status: "confirmed",
                })}`}
                className="mt-3 inline-block text-sm text-slate-700 underline underline-offset-4 hover:text-slate-900"
              >
                予約台帳で見る
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
