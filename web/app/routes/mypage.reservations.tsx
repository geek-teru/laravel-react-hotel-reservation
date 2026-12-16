import { env } from "cloudflare:workers";
import { Link } from "react-router";

import { StatusBadge } from "~/components/reservation/StatusBadge";
import { Card } from "~/components/ui/Card";
import { cn } from "~/components/ui/cn";
import { Price } from "~/components/ui/Price";
import { ApiError, createApiClient } from "~/lib/api/client";
import {
  listReservations,
  parseListStatus,
  RESERVATION_LIST_LABELS,
  RESERVATION_LIST_STATUSES,
  type Reservation,
  type ReservationListStatus,
} from "~/lib/api/reservations";
import { formatStayDate } from "~/lib/reservation";
import {
  createSessionStorage,
  logoutToLogin,
  requireMember,
} from "~/lib/session.server";
import { SITE } from "~/lib/site";

import type { Route } from "./+types/mypage.reservations";

export function meta() {
  return [{ title: `予約の確認 | マイページ | ${SITE.name}` }];
}

function parsePage(value: string | null): number {
  return value && /^[1-9]\d{0,5}$/.test(value) ? Number(value) : 1;
}

export async function loader({ request }: Route.LoaderArgs) {
  const storage = createSessionStorage(env);
  const token = await requireMember(storage, request);
  const params = new URL(request.url).searchParams;
  const status = parseListStatus(params.get("status"));
  const page = parsePage(params.get("page"));

  const list = await listReservations(
    createApiClient(env),
    token,
    status,
    page,
  ).catch(async (error: unknown) => {
    if (error instanceof ApiError && error.status === 401) {
      return logoutToLogin(storage, request);
    }
    throw error;
  });
  return { status, ...list };
}

/** 一覧のタブ・ページ送りの URL */
function listHref(status: ReservationListStatus, page = 1): string {
  const params = new URLSearchParams();
  if (status !== "upcoming") params.set("status", status);
  if (page > 1) params.set("page", String(page));
  const query = params.toString();
  return query ? `/mypage/reservations?${query}` : "/mypage/reservations";
}

const EMPTY_MESSAGES: Record<ReservationListStatus, string> = {
  upcoming: "今後のご予約はありません。",
  past: "過去のご予約はありません。",
  cancelled: "キャンセルしたご予約はありません。",
};

export default function MypageReservations({
  loaderData,
}: Route.ComponentProps) {
  const { status, data, meta } = loaderData;

  return (
    <div>
      <h2 className="text-lg tracking-wider text-ink-900">予約の確認</h2>

      <nav aria-label="予約の絞り込み" className="mt-4">
        <ul className="flex gap-1 border-b border-ivory-200">
          {RESERVATION_LIST_STATUSES.map((s) => (
            <li key={s}>
              <Link
                to={listHref(s)}
                aria-current={s === status ? "page" : undefined}
                className={cn(
                  "-mb-px block border-b-2 px-4 py-2 text-sm tracking-wider",
                  s === status
                    ? "border-gold-500 text-ink-900"
                    : "border-transparent text-muted hover:text-ink-900",
                )}
              >
                {RESERVATION_LIST_LABELS[s]}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      {data.length === 0 ? (
        <div className="mt-8 rounded-sm border border-dashed border-ivory-300 px-6 py-12 text-center">
          <p className="text-sm text-muted">{EMPTY_MESSAGES[status]}</p>
          {status === "upcoming" && (
            <Link
              to="/search"
              className="mt-4 inline-block text-sm text-gold-700 underline underline-offset-4 hover:text-gold-500"
            >
              宿を探す
            </Link>
          )}
        </div>
      ) : (
        <ul className="mt-6 space-y-4">
          {data.map((r) => (
            <li key={r.code}>
              <ReservationItem reservation={r} />
            </li>
          ))}
        </ul>
      )}

      {meta.last_page > 1 && (
        <nav
          aria-label="ページ送り"
          className="mt-8 flex items-center justify-center gap-4 text-sm"
        >
          {meta.current_page > 1 ? (
            <Link
              to={listHref(status, meta.current_page - 1)}
              className="text-ink-700 hover:text-gold-700"
            >
              ← 前へ
            </Link>
          ) : (
            <span className="text-ivory-300">← 前へ</span>
          )}
          <span className="text-muted">
            {meta.current_page} / {meta.last_page}
          </span>
          {meta.current_page < meta.last_page ? (
            <Link
              to={listHref(status, meta.current_page + 1)}
              className="text-ink-700 hover:text-gold-700"
            >
              次へ →
            </Link>
          ) : (
            <span className="text-ivory-300">次へ →</span>
          )}
        </nav>
      )}
    </div>
  );
}

function ReservationItem({ reservation: r }: { reservation: Reservation }) {
  const cancelled = r.status === "cancelled";

  return (
    <Link
      to={`/mypage/reservations/${encodeURIComponent(r.code)}`}
      className="group block focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-500"
    >
      <Card className="transition-shadow group-hover:shadow-md">
        <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <StatusBadge cancelled={cancelled} label={r.status_label} />
              <span className="tracking-wider text-muted">
                予約番号 {r.code}
              </span>
            </div>
            <p className="mt-2 font-serif text-lg leading-snug text-ink-900 group-hover:text-gold-700">
              {r.hotel.name}
            </p>
            <p className="mt-1 truncate text-sm text-body">
              {r.plan.name}／{r.room_type.name}
            </p>
            <p className="mt-1 text-sm text-body">
              {formatStayDate(r.checkin)} 〜 {formatStayDate(r.checkout)}
              <span className="ml-1 text-xs text-muted">
                （{r.nights}泊・大人{r.adults}名・{r.rooms}室）
              </span>
            </p>
          </div>
          <div className="shrink-0 text-right">
            <Price
              amount={r.total_price}
              label="合計"
              size="sm"
              className={cancelled ? "text-muted line-through" : undefined}
            />
            <span className="mt-2 inline-block text-xs tracking-wider text-gold-700">
              詳細を見る →
            </span>
          </div>
        </div>
      </Card>
    </Link>
  );
}
