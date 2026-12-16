import { env } from "cloudflare:workers";
import { useEffect, useRef, useState } from "react";
import {
  data,
  Form,
  isRouteErrorResponse,
  Link,
  useNavigation,
} from "react-router";

import { StatusBadge } from "~/components/reservation/StatusBadge";
import { Button } from "~/components/ui/Button";
import { buttonClass } from "~/components/ui/button-class";
import { Card, CardBody } from "~/components/ui/Card";
import { Price } from "~/components/ui/Price";
import { ApiError, createApiClient } from "~/lib/api/client";
import { cancelReservation, getReservation } from "~/lib/api/reservations";
import { formatYen } from "~/lib/format";
import { formatStayDate } from "~/lib/reservation";
import {
  createSessionStorage,
  logoutToLogin,
  requireMember,
} from "~/lib/session.server";
import { SITE } from "~/lib/site";

import type { Route } from "./+types/mypage.reservations.$code";

export function meta({ params }: Route.MetaArgs) {
  return [{ title: `予約 ${params.code} | マイページ | ${SITE.name}` }];
}

/** API が 401（トークンの失効）ならセッションを破棄してログインへ送る */
async function onUnauthorized(
  request: Request,
  error: unknown,
): Promise<never> {
  if (error instanceof ApiError && error.status === 401) {
    await logoutToLogin(createSessionStorage(env), request);
  }
  throw error;
}

export async function loader({ request, params }: Route.LoaderArgs) {
  const token = await requireMember(createSessionStorage(env), request);
  const reservation = await getReservation(
    createApiClient(env),
    token,
    params.code,
  ).catch((error: unknown) => onUnauthorized(request, error));
  if (!reservation) throw data(null, { status: 404 });
  return { reservation };
}

export async function action({ request, params }: Route.ActionArgs) {
  const token = await requireMember(createSessionStorage(env), request);
  const form = await request.formData();
  if (form.get("intent") !== "cancel") throw data(null, { status: 400 });

  const result = await cancelReservation(
    createApiClient(env),
    token,
    params.code,
  ).catch((error: unknown) => onUnauthorized(request, error));

  if (result.ok) return { cancelled: true as const, error: null };
  if (result.reason === "not_found") throw data(null, { status: 404 });
  return { cancelled: false as const, error: result.message };
}

export default function MypageReservationDetail({
  loaderData,
  actionData,
}: Route.ComponentProps) {
  const { reservation: r } = loaderData;
  const cancelled = r.status === "cancelled";
  const navigation = useNavigation();
  const submitting =
    navigation.state === "submitting" &&
    navigation.formData?.get("intent") === "cancel";
  // 確認ダイアログを開いたときの actionData。送信が終わって actionData が変わったら閉じる（結果は画面上部に出す）
  const [openedWith, setOpenedWith] = useState<{
    data: typeof actionData;
  } | null>(null);
  const confirming = openedWith !== null && openedWith.data === actionData;
  const setConfirming = (open: boolean) =>
    setOpenedWith(open ? { data: actionData } : null);

  return (
    <div className="space-y-6">
      <div>
        <Link
          to="/mypage/reservations"
          className="text-sm text-muted hover:text-ink-900"
        >
          ← 予約の一覧へ
        </Link>
        <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
          <StatusBadge cancelled={cancelled} label={r.status_label} />
          <span className="tracking-wider text-muted">予約番号 {r.code}</span>
        </div>
        <h2 className="mt-2 font-serif text-2xl leading-snug text-ink-900">
          <Link to={`/hotels/${r.hotel.id}`} className="hover:text-gold-700">
            {r.hotel.name}
          </Link>
        </h2>
      </div>

      {actionData?.cancelled && (
        <p
          role="status"
          className="rounded-sm border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
        >
          ご予約をキャンセルしました。
        </p>
      )}
      {actionData?.error && (
        <p
          role="alert"
          className="rounded-sm border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
        >
          {actionData.error}
        </p>
      )}

      <Card>
        <CardBody>
          <h3 className="text-lg tracking-wider text-ink-900">ご予約内容</h3>
          <dl className="mt-4 space-y-3 text-sm">
            <Row label="プラン">{r.plan.name}</Row>
            <Row label="客室">{r.room_type.name}</Row>
            <Row label="日程">
              {formatStayDate(r.checkin)} 〜 {formatStayDate(r.checkout)}
              <span className="ml-1 text-xs text-muted">（{r.nights}泊）</span>
            </Row>
            <Row label="人数・室数">
              大人{r.adults}名・{r.rooms}室
            </Row>
            {r.created_at && (
              <Row label="予約日時">{formatDateTime(r.created_at)}</Row>
            )}
            {r.cancelled_at && (
              <Row label="キャンセル日時">{formatDateTime(r.cancelled_at)}</Row>
            )}
          </dl>
        </CardBody>
      </Card>

      <Card>
        <CardBody>
          <h3 className="text-lg tracking-wider text-ink-900">料金の内訳</h3>
          {r.nightly_prices && r.nightly_prices.length > 0 && (
            <table className="mt-4 w-full text-sm">
              <thead>
                <tr className="border-b border-ivory-200 text-left text-xs text-muted">
                  <th className="py-2 font-normal">宿泊日</th>
                  <th className="py-2 text-right font-normal">1室あたり</th>
                  <th className="py-2 text-right font-normal">
                    小計（{r.rooms}室）
                  </th>
                </tr>
              </thead>
              <tbody>
                {r.nightly_prices.map((night) => (
                  <tr
                    key={night.stay_date}
                    className="border-b border-ivory-200 text-ink-900"
                  >
                    <td className="py-2">{formatStayDate(night.stay_date)}</td>
                    <td className="py-2 text-right">
                      {formatYen(night.price_per_room)}円
                    </td>
                    <td className="py-2 text-right">
                      {formatYen(night.price_per_room * r.rooms)}円
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          <div className="mt-4 text-right">
            <Price amount={r.total_price} label="合計" size="lg" />
            <p className="mt-1 text-xs text-muted">お支払いは現地払いです</p>
          </div>
        </CardBody>
      </Card>

      <Card>
        <CardBody>
          <h3 className="text-lg tracking-wider text-ink-900">宿泊者情報</h3>
          <dl className="mt-4 space-y-3 text-sm">
            <Row label="宿泊者名">{r.guest_name}</Row>
            <Row label="電話番号">{r.guest_phone}</Row>
            <Row label="ご要望">
              <span className="whitespace-pre-line">
                {r.requests || "なし"}
              </span>
            </Row>
          </dl>
        </CardBody>
      </Card>

      <Card>
        <CardBody>
          <h3 className="text-lg tracking-wider text-ink-900">
            キャンセル規定
          </h3>
          <p className="mt-3 text-sm leading-relaxed whitespace-pre-line text-body">
            {r.cancellation_policy ??
              "キャンセル規定は宿へお問い合わせください。"}
          </p>
          <p className="mt-2 text-xs text-muted">
            マイページからのキャンセルは、チェックイン日の前日まで受け付けます。キャンセル料が発生する場合は、宿から直接ご案内があります。
          </p>
          {!cancelled && !r.cancellable && (
            <p className="mt-4 rounded-sm bg-ink-50 px-4 py-3 text-sm text-ink-700">
              チェックイン当日以降のため、マイページからはキャンセルできません。宿へ直接ご連絡ください。
            </p>
          )}
          {r.cancellable && (
            <div className="mt-6">
              <Button
                type="button"
                variant="secondary"
                onClick={() => setConfirming(true)}
              >
                この予約をキャンセルする
              </Button>
            </div>
          )}
        </CardBody>
      </Card>

      {confirming && r.cancellable && (
        <CancelDialog
          code={r.code}
          hotelName={r.hotel.name}
          submitting={submitting}
          onClose={() => setConfirming(false)}
        />
      )}
    </div>
  );
}

/** キャンセルの確認ダイアログ。「キャンセルを確定する」で action に POST する */
function CancelDialog({
  code,
  hotelName,
  submitting,
  onClose,
}: {
  code: string;
  hotelName: string;
  submitting: boolean;
  onClose: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="cancel-dialog-title"
      onCancel={(event) => {
        event.preventDefault();
        if (!submitting) onClose();
      }}
      className="m-auto w-[calc(100%-2rem)] max-w-md rounded-sm bg-white p-0 shadow-xl backdrop:bg-ink-900/60"
    >
      <div className="p-6">
        <h3
          id="cancel-dialog-title"
          className="text-lg tracking-wider text-ink-900"
        >
          ご予約をキャンセルしますか？
        </h3>
        <p className="mt-3 text-sm leading-relaxed text-body">
          {hotelName}（予約番号 {code}
          ）のご予約をキャンセルします。キャンセル後は元に戻せません。
        </p>
        <Form method="post" className="mt-6 flex flex-wrap justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className={buttonClass({ variant: "ghost" })}
          >
            戻る
          </button>
          <Button
            type="submit"
            name="intent"
            value="cancel"
            disabled={submitting}
          >
            {submitting ? "キャンセル中…" : "キャンセルを確定する"}
          </Button>
        </Form>
      </div>
    </dialog>
  );
}

const dateTimeFormatter = new Intl.DateTimeFormat("ja-JP", {
  timeZone: "Asia/Tokyo",
  year: "numeric",
  month: "long",
  day: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

/** ISO 8601 の日時を日本時間の「2027年1月20日 14:30」にする */
function formatDateTime(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : dateTimeFormatter.format(date);
}

function Row({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="grid grid-cols-[7rem_1fr] gap-2">
      <dt className="text-muted">{label}</dt>
      <dd className="text-ink-900">{children}</dd>
    </div>
  );
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  const notFound = isRouteErrorResponse(error) && error.status === 404;

  return (
    <div className="py-12 text-center">
      <h2 className="text-xl tracking-wider text-ink-900">
        {notFound ? "予約が見つかりません" : "予約を表示できませんでした"}
      </h2>
      <p className="mt-4 text-sm leading-relaxed text-muted">
        {notFound
          ? "予約番号が間違っているか、別の会員の予約です。"
          : "申し訳ありません。時間をおいてもう一度お試しください。"}
      </p>
      <div className="mt-8">
        <Link
          to="/mypage/reservations"
          className={buttonClass({ variant: "secondary" })}
        >
          予約の一覧へ
        </Link>
      </div>
    </div>
  );
}
