import { Form, Link, useSubmit } from "react-router";

import { BulkUpdateForm } from "~/components/admin/BulkUpdateForm";
import { adminButton } from "~/components/admin/button-class";
import { Notice, PageHeader } from "~/components/admin/fields";
import { InventoryCalendar } from "~/components/admin/InventoryCalendar";
import { Select } from "~/components/ui/Select";
import { withAdminApi } from "~/lib/admin-api.server";
import {
  addMonths,
  datesInMessages,
  formatMonth,
  monthRange,
  parseMonth,
} from "~/lib/admin-calendar";
import type { AdminFieldErrors } from "~/lib/api/admin/errors";
import {
  getAdminInventories,
  getAdminRates,
  updateAdminInventories,
  updateAdminRates,
  type BulkResult,
  type DateRange,
} from "~/lib/api/admin/inventory";
import { listAdminPlans } from "~/lib/api/admin/plans";
import { listAdminRoomTypes } from "~/lib/api/admin/room-types";
import { todayInTokyo } from "~/lib/search-params";
import { SITE } from "~/lib/site";

import type { Route } from "./+types/admin.calendar";

export function meta() {
  return [
    { title: `在庫・料金 | 宿管理画面 | ${SITE.name}` },
    { name: "robots", content: "noindex" },
  ];
}

/**
 * 客室タイプ（room_type_id、既定は先頭）・プラン（plan_id、既定はその客室タイプを売る先頭のプラン）・
 * 月（month=YYYY-MM、既定は今月）を URL のクエリで選び、その月の在庫と料金を出す。
 */
export async function loader({ request }: Route.LoaderArgs) {
  const params = new URL(request.url).searchParams;
  const today = todayInTokyo();
  const month = parseMonth(params.get("month"), today);

  return withAdminApi(request, async (api, token) => {
    const [roomTypes, allPlans] = await Promise.all([
      listAdminRoomTypes(api, token),
      listAdminPlans(api, token),
    ]);
    const roomType =
      roomTypes.find((r) => String(r.id) === params.get("room_type_id")) ??
      roomTypes[0] ??
      null;
    if (!roomType) {
      return {
        month,
        today,
        roomTypes,
        roomType: null,
        plans: [],
        plan: null,
        inventories: [],
        rates: null,
      };
    }

    const plans = allPlans.filter((p) => p.room_type_ids.includes(roomType.id));
    const plan =
      plans.find((p) => String(p.id) === params.get("plan_id")) ??
      plans[0] ??
      null;

    const range = monthRange(month);
    const [inventories, rates] = await Promise.all([
      getAdminInventories(api, token, roomType.id, range),
      plan ? getAdminRates(api, token, plan.id, roomType.id, range) : null,
    ]);
    return {
      month,
      today,
      roomTypes,
      roomType,
      plans,
      plan,
      inventories,
      rates,
    };
  });
}

type ActionData =
  { ok: true; message: string } | { ok: false; errors: AdminFieldErrors };

export async function action({
  request,
}: Route.ActionArgs): Promise<ActionData> {
  const form = await request.formData();
  const text = (key: string) => String(form.get(key) ?? "").trim();
  const range: DateRange = {
    from: text("from"),
    to: text("to"),
    weekdays: form.getAll("weekdays").map(Number),
  };
  const roomTypeId = Number(text("room_type_id"));
  const target = text("target") === "rate" ? "rate" : "inventory";

  const result: BulkResult = await withAdminApi(request, (api, token) => {
    if (target === "inventory") {
      return updateAdminInventories(
        api,
        token,
        roomTypeId,
        range,
        text("total_rooms"),
      );
    }
    const price = text("price");
    return updateAdminRates(
      api,
      token,
      Number(text("plan_id")),
      roomTypeId,
      range,
      price === "" ? null : price,
    );
  });
  if (!result.ok) return { ok: false, errors: result.errors };

  const message =
    target === "inventory"
      ? "在庫数を設定しました。"
      : text("price") === ""
        ? "選んだ日の販売を停止しました。"
        : "料金を設定しました。";
  return { ok: true, message };
}

export default function AdminCalendar({
  loaderData,
  actionData,
}: Route.ComponentProps) {
  const { month, today, roomTypes, roomType, plans, plan, inventories, rates } =
    loaderData;
  const submit = useSubmit();

  if (!roomType) {
    return (
      <div className="space-y-6">
        <PageHeader title="在庫・料金" />
        <p className="rounded border border-slate-200 bg-white p-6 text-sm text-slate-600">
          客室タイプがまだありません。
          <Link to="/admin/room-types/new" className="underline">
            客室タイプを登録
          </Link>
          してください。
        </p>
      </div>
    );
  }

  const monthHref = (m: string) => {
    const params = new URLSearchParams({ room_type_id: String(roomType.id) });
    if (plan) params.set("plan_id", String(plan.id));
    params.set("month", m);
    return `/admin/calendar?${params}`;
  };
  const errors = actionData && !actionData.ok ? actionData.errors : {};
  const errorDates = datesInMessages([
    ...(errors.total_rooms ?? []),
    ...(errors.price ?? []),
  ]);
  const { from, to } = monthRange(month);

  return (
    <div className="space-y-6">
      <PageHeader title="在庫・料金" />

      <Form
        method="get"
        className="flex flex-wrap items-end gap-4"
        onChange={(event) => submit(event.currentTarget)}
      >
        <input type="hidden" name="month" value={month} />
        <Select
          label="客室タイプ"
          name="room_type_id"
          options={roomTypes.map((r) => ({
            value: String(r.id),
            label: r.name,
          }))}
          defaultValue={String(roomType.id)}
          key={`room-${roomType.id}`}
          className="w-64"
        />
        <Select
          label="料金を表示するプラン"
          name="plan_id"
          options={plans.map((p) => ({
            value: String(p.id),
            label: p.is_published ? p.name : `${p.name}（非公開）`,
          }))}
          placeholder={
            plans.length === 0
              ? "この客室タイプを売るプランがありません"
              : undefined
          }
          defaultValue={plan ? String(plan.id) : ""}
          key={`plan-${roomType.id}-${plan?.id ?? ""}`}
          className="w-72"
        />
        <noscript>
          <button type="submit" className={adminButton.secondary}>
            表示
          </button>
        </noscript>
      </Form>

      {actionData?.ok && <Notice tone="success">{actionData.message}</Notice>}
      {errorDates.length > 0 && (
        <Notice tone="error">
          設定できない日があります（赤枠の日）。どの日も更新していません。
        </Notice>
      )}

      <section aria-labelledby="calendar-heading" className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <Link
            to={monthHref(addMonths(month, -1))}
            className={adminButton.secondary}
          >
            ← 前の月
          </Link>
          <h2 id="calendar-heading" className="text-lg font-medium">
            {formatMonth(month)}
          </h2>
          <Link
            to={monthHref(addMonths(month, 1))}
            className={adminButton.secondary}
          >
            次の月 →
          </Link>
        </div>
        <InventoryCalendar
          month={month}
          inventories={inventories}
          rates={rates}
          highlight={errorDates}
          today={today}
        />
      </section>

      <BulkUpdateForm
        key={`${roomType.id}-${plan?.id ?? ""}-${month}`}
        roomTypeId={roomType.id}
        planId={plan?.id ?? null}
        defaultFrom={from < today && to >= today ? today : from}
        defaultTo={to}
        roomTypeName={roomType.name}
        planName={plan?.name ?? null}
        errors={errors}
      />
    </div>
  );
}
