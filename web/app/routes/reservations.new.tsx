import { env } from "cloudflare:workers";
import {
  data,
  Form,
  isRouteErrorResponse,
  Link,
  redirect,
  useNavigation,
} from "react-router";

import { Button } from "~/components/ui/Button";
import { buttonClass } from "~/components/ui/button-class";
import { Card, CardBody } from "~/components/ui/Card";
import { cn } from "~/components/ui/cn";
import { fieldBorder } from "~/components/ui/field";
import { Price } from "~/components/ui/Price";
import { TextField } from "~/components/ui/TextField";
import { getMe } from "~/lib/api/auth";
import { ApiError, createApiClient } from "~/lib/api/client";
import type { FieldErrors, PlanAvailability } from "~/lib/api/hotels";
import { getHotel, listPlanAvailability } from "~/lib/api/hotels";
import {
  createReservation,
  validateGuest,
  type GuestInput,
} from "~/lib/api/reservations";
import { formatYen } from "~/lib/format";
import { roomSpec } from "~/lib/hotel-detail";
import {
  availabilityParams,
  findSelected,
  formatStayDate,
  hotelHref,
  parseReservationQuery,
  type ReservationQuery,
} from "~/lib/reservation";
import {
  createSessionStorage,
  logoutToLogin,
  requireMember,
} from "~/lib/session.server";
import { SITE } from "~/lib/site";

import type { Route } from "./+types/reservations.new";

export function meta() {
  return [{ title: `ご予約内容の入力 | ${SITE.name}` }];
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

function readQuery(request: Request): ReservationQuery {
  const query = parseReservationQuery(new URL(request.url).searchParams);
  if (!query) throw data(null, { status: 400 });
  return query;
}

export async function loader({ request }: Route.LoaderArgs) {
  const storage = createSessionStorage(env);
  const token = await requireMember(storage, request);
  const query = readQuery(request);

  // 料金と空きは宿詳細で見たものを使わず、ここで取り直す
  const api = createApiClient(env);
  const [member, hotel, availability] = await Promise.all([
    getMe(api, token),
    getHotel(api, query.hotelId),
    listPlanAvailability(api, query.hotelId, availabilityParams(query)),
  ]);
  if (member === null) return logoutToLogin(storage, request);
  if (!hotel) throw data(null, { status: 404 });

  return {
    query,
    hotel: {
      name: hotel.name,
      checkin_time: hotel.checkin_time,
      checkout_time: hotel.checkout_time,
    },
    /** 予約しようとしているプラン × 客室タイプ。満室・条件に合わないなら null */
    selected: availability.ok ? findSelected(availability.data, query) : null,
    /** 日程・人数の指定が API の検証で通らなかった（422） */
    invalidStay: !availability.ok,
    member: { name: member.name, phone: member.phone ?? "" },
  };
}

type Step = "input" | "confirm";

interface ActionResult {
  step: Step;
  values: GuestInput;
  errors: FieldErrors;
  /** 項目に紐づかないエラー（確定時の日程・プランの誤りなど） */
  formError?: string;
  /** 確定時に満室だった（409） */
  soldOut?: string;
}

const GUEST_FIELDS = ["guest_name", "guest_phone", "requests"];

export async function action({
  request,
}: Route.ActionArgs): Promise<ActionResult | Response> {
  const form = await request.formData();
  const intent = String(form.get("intent") ?? "");
  const values: GuestInput = {
    guest_name: String(form.get("guest_name") ?? ""),
    guest_phone: String(form.get("guest_phone") ?? ""),
    requests: String(form.get("requests") ?? ""),
  };

  if (intent === "back") return { step: "input", values, errors: {} };

  const errors = validateGuest(values);
  if (Object.keys(errors).length > 0) {
    return { step: "input", values, errors };
  }
  if (intent !== "submit") return { step: "confirm", values, errors: {} };

  const storage = createSessionStorage(env);
  const token = await requireMember(storage, request);
  const query = readQuery(request);

  const result = await createReservation(createApiClient(env), token, {
    plan_id: query.planId,
    room_type_id: query.roomTypeId,
    checkin: query.checkin,
    checkout: query.checkout,
    adults: query.adults,
    rooms: query.rooms,
    guest_name: values.guest_name.trim(),
    guest_phone: values.guest_phone.trim(),
    requests: values.requests.trim() || null,
  }).catch((error: unknown) => onUnauthorized(request, error));

  if (result.ok) {
    return redirect(
      `/reservations/${encodeURIComponent(result.reservation.code)}/complete`,
    );
  }
  if (result.reason === "sold_out") {
    return { step: "confirm", values, errors: {}, soldOut: result.message };
  }

  // 宿泊者の項目以外（日程・プラン・人数）の誤りは、項目が画面に無いのでまとめて出す
  const other = Object.entries(result.errors)
    .filter(([field]) => !GUEST_FIELDS.includes(field))
    .map(([, message]) => message);
  return {
    step: "input",
    values,
    errors: result.errors,
    formError:
      other.length > 0
        ? `${other.join(" ")} 宿詳細から選び直してください。`
        : undefined,
  };
}

export default function NewReservation({
  loaderData,
  actionData,
}: Route.ComponentProps) {
  const { query, hotel, selected, invalidStay, member } = loaderData;
  const result = actionData as ActionResult | undefined;
  const step: Step = result?.step ?? "input";
  const values: GuestInput = result?.values ?? {
    guest_name: member.name,
    guest_phone: member.phone,
    requests: "",
  };

  return (
    <main className="bg-ivory-100/60 px-4 pt-8 pb-20 sm:px-6">
      <div className="mx-auto max-w-5xl">
        <Steps current={step} />
        <h1 className="mt-6 text-2xl tracking-luxe text-ink-900 sm:text-3xl">
          {step === "input" ? "ご予約内容の入力" : "ご予約内容の確認"}
        </h1>

        {!selected ? (
          <Unavailable query={query} invalidStay={invalidStay} />
        ) : (
          <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_360px]">
            <div className="order-2 lg:order-1">
              {step === "input" ? (
                <InputStep values={values} result={result} />
              ) : (
                <ConfirmStep
                  values={values}
                  selected={selected}
                  query={query}
                  soldOut={result?.soldOut}
                />
              )}
            </div>
            <aside className="order-1 lg:order-2">
              <Summary hotel={hotel} selected={selected} query={query} />
            </aside>
          </div>
        )}
      </div>
    </main>
  );
}

function Steps({ current }: { current: Step }) {
  const steps = [
    { key: "input", label: "入力" },
    { key: "confirm", label: "確認" },
    { key: "complete", label: "完了" },
  ];
  return (
    <ol className="flex items-center gap-2 text-xs tracking-wider sm:text-sm">
      {steps.map((s, i) => (
        <li key={s.key} className="flex items-center gap-2">
          {i > 0 && <span aria-hidden className="h-px w-6 bg-ivory-300" />}
          <span
            aria-current={s.key === current ? "step" : undefined}
            className={cn(
              "rounded-full px-3 py-1",
              s.key === current
                ? "bg-ink-800 text-ivory-50"
                : "bg-white text-muted",
            )}
          >
            {i + 1}. {s.label}
          </span>
        </li>
      ))}
    </ol>
  );
}

function Summary({
  hotel,
  selected,
  query,
}: {
  hotel: { name: string; checkin_time: string; checkout_time: string };
  selected: PlanAvailability;
  query: ReservationQuery;
}) {
  const nights = selected.nightly_prices.length;
  return (
    <Card>
      <CardBody>
        <p className="text-xs tracking-wider text-gold-700">ご予約の宿</p>
        <p className="mt-1 font-serif text-lg leading-snug text-ink-900">
          {hotel.name}
        </p>
        <dl className="mt-4 space-y-3 border-t border-ivory-200 pt-4 text-sm">
          <SummaryRow label="プラン">
            {selected.plan.name}
            <span className="ml-1 text-xs text-muted">
              （{selected.plan.meal_type_label}）
            </span>
          </SummaryRow>
          <SummaryRow label="客室">
            {selected.room_type.name}
            <span className="block text-xs text-muted">
              {roomSpec(selected.room_type)}
            </span>
          </SummaryRow>
          <SummaryRow label="チェックイン">
            {formatStayDate(query.checkin)} {hotel.checkin_time}〜
          </SummaryRow>
          <SummaryRow label="チェックアウト">
            {formatStayDate(query.checkout)} 〜{hotel.checkout_time}
          </SummaryRow>
          <SummaryRow label="人数・室数">
            {nights}泊・大人{query.adults}名・{query.rooms}室
          </SummaryRow>
        </dl>
        <div className="mt-4 border-t border-ivory-200 pt-4 text-right">
          <Price amount={selected.total_price} label="合計" size="lg" />
        </div>
      </CardBody>
    </Card>
  );
}

function SummaryRow({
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

function FormError({ children }: { children: React.ReactNode }) {
  return (
    <div
      role="alert"
      className="mb-6 rounded-sm border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
    >
      {children}
    </div>
  );
}

function InputStep({
  values,
  result,
}: {
  values: GuestInput;
  result?: ActionResult;
}) {
  const navigation = useNavigation();
  const submitting = navigation.state === "submitting";
  const errors = result?.errors ?? {};

  return (
    <Card>
      <CardBody>
        {result?.formError && <FormError>{result.formError}</FormError>}
        <h2 className="text-lg tracking-wider text-ink-900">宿泊者情報</h2>
        <Form method="post" noValidate className="mt-5 space-y-5">
          <TextField
            label="宿泊者名（代表者）"
            name="guest_name"
            autoComplete="name"
            required
            maxLength={100}
            defaultValue={values.guest_name}
            error={errors.guest_name}
          />
          <TextField
            label="電話番号"
            name="guest_phone"
            type="tel"
            autoComplete="tel"
            required
            maxLength={20}
            defaultValue={values.guest_phone}
            error={errors.guest_phone}
            hint="当日ご連絡のつく番号を入力してください（例: 090-1234-5678）"
          />
          <TextArea
            label="ご要望（任意）"
            name="requests"
            maxLength={1000}
            defaultValue={values.requests}
            error={errors.requests}
            hint="到着時刻の目安やアレルギーなど。ご希望に添えない場合もございます。"
          />
          <div className="pt-2">
            <Button
              type="submit"
              name="intent"
              value="confirm"
              size="lg"
              className="w-full sm:w-auto"
              disabled={submitting}
            >
              確認へ進む
            </Button>
          </div>
        </Form>
      </CardBody>
    </Card>
  );
}

function TextArea({
  label,
  error,
  hint,
  ...props
}: React.TextareaHTMLAttributes<HTMLTextAreaElement> & {
  label: string;
  error?: string;
  hint?: string;
}) {
  const id = "requests";
  const message = error ?? hint;
  return (
    <div>
      <label
        htmlFor={id}
        className="mb-1 block text-xs font-medium tracking-wider text-muted"
      >
        {label}
      </label>
      <textarea
        id={id}
        rows={4}
        aria-invalid={error ? true : undefined}
        aria-describedby={message ? `${id}-message` : undefined}
        className={cn(
          "block w-full rounded-sm border bg-white px-3 py-2 text-sm text-body",
          "focus:border-gold-500 focus:ring-2 focus:ring-gold-400/60 focus:outline-none",
          fieldBorder(Boolean(error)),
        )}
        {...props}
      />
      {message && (
        <p
          id={`${id}-message`}
          className={cn("mt-1 text-xs", error ? "text-red-700" : "text-muted")}
        >
          {message}
        </p>
      )}
    </div>
  );
}

function ConfirmStep({
  values,
  selected,
  query,
  soldOut,
}: {
  values: GuestInput;
  selected: PlanAvailability;
  query: ReservationQuery;
  soldOut?: string;
}) {
  const navigation = useNavigation();
  const submitting = navigation.state === "submitting";
  const confirming =
    submitting && navigation.formData?.get("intent") === "submit";

  return (
    <div className="space-y-6">
      {soldOut && (
        <FormError>
          <p>{soldOut}</p>
          <Link
            to={hotelHref(query)}
            className="mt-2 inline-block underline underline-offset-4"
          >
            宿詳細へ戻って選び直す
          </Link>
        </FormError>
      )}

      <Card>
        <CardBody>
          <h2 className="text-lg tracking-wider text-ink-900">料金の内訳</h2>
          <table className="mt-4 w-full text-sm">
            <thead>
              <tr className="border-b border-ivory-200 text-left text-xs text-muted">
                <th className="py-2 font-normal">宿泊日</th>
                <th className="py-2 text-right font-normal">1室あたり</th>
                <th className="py-2 text-right font-normal">
                  小計（{query.rooms}室）
                </th>
              </tr>
            </thead>
            <tbody>
              {selected.nightly_prices.map((night) => (
                <tr
                  key={night.stay_date}
                  className="border-b border-ivory-200 text-ink-900"
                >
                  <td className="py-2">{formatStayDate(night.stay_date)}</td>
                  <td className="py-2 text-right">
                    {formatYen(night.price_per_room)}円
                  </td>
                  <td className="py-2 text-right">
                    {formatYen(night.price_per_room * query.rooms)}円
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="mt-4 text-right">
            <Price amount={selected.total_price} label="合計" size="lg" />
          </div>
          <p className="mt-4 rounded-sm bg-ink-50 px-4 py-3 text-sm text-ink-700">
            お支払いは<strong className="font-medium">現地払い</strong>
            です。宿でチェックアウトまでにお支払いください。
          </p>
        </CardBody>
      </Card>

      <Card>
        <CardBody>
          <h2 className="text-lg tracking-wider text-ink-900">宿泊者情報</h2>
          <dl className="mt-4 space-y-3 text-sm">
            <SummaryRow label="宿泊者名">{values.guest_name.trim()}</SummaryRow>
            <SummaryRow label="電話番号">
              {values.guest_phone.trim()}
            </SummaryRow>
            <SummaryRow label="ご要望">
              <span className="whitespace-pre-line">
                {values.requests.trim() || "なし"}
              </span>
            </SummaryRow>
          </dl>
        </CardBody>
      </Card>

      <Card>
        <CardBody>
          <h2 className="text-lg tracking-wider text-ink-900">
            キャンセル規定
          </h2>
          <p className="mt-3 text-sm leading-relaxed whitespace-pre-line text-body">
            {selected.plan.cancellation_policy ??
              "キャンセル規定は宿へお問い合わせください。"}
          </p>
          <p className="mt-2 text-xs text-muted">
            マイページからのキャンセルは、チェックイン日の前日まで受け付けます。
          </p>
        </CardBody>
      </Card>

      <Form
        method="post"
        className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-between"
      >
        <input type="hidden" name="guest_name" value={values.guest_name} />
        <input type="hidden" name="guest_phone" value={values.guest_phone} />
        <input type="hidden" name="requests" value={values.requests} />
        <Button
          type="submit"
          name="intent"
          value="back"
          variant="secondary"
          size="lg"
          disabled={submitting}
        >
          入力に戻る
        </Button>
        <Button
          type="submit"
          name="intent"
          value="submit"
          size="lg"
          disabled={submitting || Boolean(soldOut)}
        >
          {confirming ? "予約を確定しています…" : "予約を確定する"}
        </Button>
      </Form>
    </div>
  );
}

function Unavailable({
  query,
  invalidStay,
}: {
  query: ReservationQuery;
  invalidStay: boolean;
}) {
  return (
    <div className="mt-8 rounded-sm border border-ivory-300 bg-white px-6 py-12 text-center">
      <p className="font-serif text-lg tracking-wider text-ink-900">
        {invalidStay
          ? "日程・人数の指定が正しくありません"
          : "ご指定の日程・客室は予約できません"}
      </p>
      <p className="mt-3 text-sm leading-relaxed text-muted">
        {invalidStay
          ? "チェックイン日が過ぎているか、日程・人数の組み合わせが正しくありません。"
          : "満室になったか、販売を終了した可能性があります。宿詳細で空室をご確認ください。"}
      </p>
      <Link
        to={hotelHref(query)}
        className={buttonClass({ className: "mt-8" })}
      >
        宿詳細へ戻る
      </Link>
    </div>
  );
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  const status = isRouteErrorResponse(error) ? error.status : 500;
  const title =
    status === 404
      ? "宿が見つかりません"
      : status === 400
        ? "予約の条件が正しくありません"
        : "予約画面を表示できませんでした";
  const message =
    status === 404 || status === 400
      ? "宿の詳細からプランと客室を選び直してください。"
      : "申し訳ありません。時間をおいてもう一度お試しください。";

  return (
    <main className="mx-auto max-w-2xl px-4 py-24 text-center sm:px-6">
      <h1 className="text-2xl tracking-wider text-ink-900">{title}</h1>
      <p className="mt-4 text-sm leading-relaxed text-muted">{message}</p>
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
