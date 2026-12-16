import { env } from "cloudflare:workers";
import { data, isRouteErrorResponse, Link } from "react-router";

import { buttonClass } from "~/components/ui/button-class";
import { Card, CardBody } from "~/components/ui/Card";
import { Price } from "~/components/ui/Price";
import { ApiError, createApiClient } from "~/lib/api/client";
import { getReservation } from "~/lib/api/reservations";
import { formatStayDate } from "~/lib/reservation";
import {
  createSessionStorage,
  logoutToLogin,
  requireMember,
} from "~/lib/session.server";
import { SITE } from "~/lib/site";

import type { Route } from "./+types/reservations.$code.complete";

export function meta() {
  return [{ title: `ご予約が完了しました | ${SITE.name}` }];
}

export async function loader({ request, params }: Route.LoaderArgs) {
  const storage = createSessionStorage(env);
  const token = await requireMember(storage, request);

  const reservation = await getReservation(
    createApiClient(env),
    token,
    params.code,
  ).catch(async (error: unknown) => {
    if (error instanceof ApiError && error.status === 401) {
      return logoutToLogin(storage, request);
    }
    throw error;
  });
  if (!reservation) throw data(null, { status: 404 });

  return { reservation };
}

export default function ReservationComplete({
  loaderData,
}: Route.ComponentProps) {
  const { reservation: r } = loaderData;

  return (
    <main className="bg-ivory-100/60 px-4 pt-12 pb-20 sm:px-6">
      <div className="mx-auto max-w-2xl">
        <header className="text-center">
          <p className="text-xs tracking-wider text-gold-700">3. 完了</p>
          <h1 className="mt-2 text-2xl tracking-luxe text-ink-900 sm:text-3xl">
            ご予約が完了しました
          </h1>
          <p className="mt-4 text-sm leading-relaxed text-muted">
            ご予約ありがとうございます。当日は宿のフロントで予約番号をお伝えください。
          </p>
        </header>

        <Card className="mt-8">
          <CardBody>
            <div className="rounded-sm bg-ink-50 px-4 py-4 text-center">
              <p className="text-xs tracking-wider text-muted">予約番号</p>
              <p className="mt-1 font-serif text-2xl tracking-luxe text-ink-900">
                {r.code}
              </p>
            </div>

            <dl className="mt-6 space-y-3 text-sm">
              <Row label="宿">{r.hotel.name}</Row>
              <Row label="プラン">{r.plan.name}</Row>
              <Row label="客室">{r.room_type.name}</Row>
              <Row label="日程">
                {formatStayDate(r.checkin)} 〜 {formatStayDate(r.checkout)}
                <span className="ml-1 text-xs text-muted">
                  （{r.nights}泊）
                </span>
              </Row>
              <Row label="人数・室数">
                大人{r.adults}名・{r.rooms}室
              </Row>
              <Row label="宿泊者名">{r.guest_name}</Row>
            </dl>

            <div className="mt-6 border-t border-ivory-200 pt-4 text-right">
              <Price amount={r.total_price} label="合計" size="lg" />
              <p className="mt-1 text-xs text-muted">お支払いは現地払いです</p>
            </div>
          </CardBody>
        </Card>

        <div className="mt-10 flex flex-wrap justify-center gap-3">
          <Link to="/mypage/reservations" className={buttonClass()}>
            マイページで予約を確認
          </Link>
          <Link to="/" className={buttonClass({ variant: "secondary" })}>
            トップへ戻る
          </Link>
        </div>
      </div>
    </main>
  );
}

function Row({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="grid grid-cols-[6rem_1fr] gap-2">
      <dt className="text-muted">{label}</dt>
      <dd className="text-ink-900">{children}</dd>
    </div>
  );
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  const notFound = isRouteErrorResponse(error) && error.status === 404;

  return (
    <main className="mx-auto max-w-2xl px-4 py-24 text-center sm:px-6">
      <h1 className="text-2xl tracking-wider text-ink-900">
        {notFound ? "予約が見つかりません" : "予約を表示できませんでした"}
      </h1>
      <p className="mt-4 text-sm leading-relaxed text-muted">
        {notFound
          ? "予約番号が間違っているか、別の会員の予約です。"
          : "申し訳ありません。時間をおいてもう一度お試しください。"}
      </p>
      <div className="mt-10 flex flex-wrap justify-center gap-3">
        <Link to="/" className={buttonClass({ variant: "secondary" })}>
          トップへ戻る
        </Link>
      </div>
    </main>
  );
}
