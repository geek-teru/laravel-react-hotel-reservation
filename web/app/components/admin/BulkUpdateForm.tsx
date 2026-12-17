import { useState } from "react";
import { Form, useNavigation } from "react-router";

import { TextField } from "~/components/ui/TextField";
import { WEEKDAY_LABELS } from "~/lib/admin-calendar";
import type { AdminFieldErrors } from "~/lib/api/admin/errors";

import { adminButton } from "./button-class";

export type BulkTarget = "inventory" | "rate";

/**
 * 在庫数・料金の一括設定。期間と曜日（未選択なら全日）を選び、在庫数か料金を入れる。
 * 料金を空欄で送るとその日の販売を止める。客室タイプ・プランはカレンダーで選んでいるものを使う。
 */
export function BulkUpdateForm({
  roomTypeId,
  planId,
  defaultFrom,
  defaultTo,
  roomTypeName,
  planName,
  errors,
}: {
  roomTypeId: number;
  planId: number | null;
  defaultFrom: string;
  defaultTo: string;
  roomTypeName: string;
  /** プランを選んでいなければ null（料金は設定できない） */
  planName: string | null;
  errors: AdminFieldErrors;
}) {
  const [target, setTarget] = useState<BulkTarget>("inventory");
  const navigation = useNavigation();
  const submitting =
    navigation.state === "submitting" &&
    navigation.formData?.get("intent") === "bulk";
  const first = (field: string) => errors[field]?.[0];
  const valueErrors = errors[target === "inventory" ? "total_rooms" : "price"];
  const otherErrors = [
    ...(errors.room_type_id ?? []),
    ...(errors.plan_id ?? []),
  ];

  return (
    <Form
      method="post"
      noValidate
      className="space-y-4 rounded border border-slate-200 bg-white p-4"
      aria-labelledby="bulk-heading"
    >
      <input type="hidden" name="intent" value="bulk" />
      <input type="hidden" name="room_type_id" value={roomTypeId} />
      {planId !== null && <input type="hidden" name="plan_id" value={planId} />}
      <h2 id="bulk-heading" className="text-base font-medium">
        一括設定
      </h2>

      <fieldset>
        <legend className="mb-2 text-xs font-medium tracking-wider text-muted">
          設定する項目
        </legend>
        <div className="flex flex-wrap gap-4 text-sm">
          <label className="flex items-center gap-2">
            <input
              type="radio"
              name="target"
              value="inventory"
              checked={target === "inventory"}
              onChange={() => setTarget("inventory")}
              className="size-4"
            />
            在庫数（{roomTypeName}）
          </label>
          <label
            className={
              planName === null
                ? "flex items-center gap-2 text-slate-400"
                : "flex items-center gap-2"
            }
          >
            <input
              type="radio"
              name="target"
              value="rate"
              checked={target === "rate"}
              onChange={() => setTarget("rate")}
              disabled={planName === null}
              className="size-4"
            />
            料金（{planName ?? "プランを選ぶと設定できます"}）
          </label>
        </div>
      </fieldset>

      <div className="grid gap-4 sm:grid-cols-2">
        <TextField
          label="開始日"
          name="from"
          type="date"
          required
          defaultValue={defaultFrom}
          error={first("from")}
        />
        <TextField
          label="終了日"
          name="to"
          type="date"
          required
          defaultValue={defaultTo}
          error={first("to")}
        />
      </div>

      <fieldset>
        <legend className="mb-2 text-xs font-medium tracking-wider text-muted">
          曜日（選ばなければ期間の全日）
        </legend>
        <div className="flex flex-wrap gap-3 text-sm">
          {WEEKDAY_LABELS.map((label, i) => (
            <label key={label} className="flex items-center gap-1.5">
              <input
                type="checkbox"
                name="weekdays"
                value={i}
                className="size-4"
              />
              {label}
            </label>
          ))}
        </div>
        {first("weekdays") && (
          <p className="mt-1 text-xs text-red-700">{first("weekdays")}</p>
        )}
      </fieldset>

      {target === "inventory" ? (
        <TextField
          key="total_rooms"
          label="在庫数（室）"
          name="total_rooms"
          type="number"
          inputMode="numeric"
          min={0}
          max={999}
          required
          className="sm:max-w-xs"
        />
      ) : (
        <TextField
          key="price"
          label="料金（1室1泊・税込の円）"
          name="price"
          type="number"
          inputMode="numeric"
          min={1}
          hint="空欄で保存すると、その日の販売を停止します。"
          className="sm:max-w-xs"
        />
      )}

      {(valueErrors?.length || otherErrors.length > 0) && (
        <div role="alert" className="text-xs text-red-700">
          <ul className="list-inside list-disc space-y-0.5">
            {[...(valueErrors ?? []), ...otherErrors].map((message) => (
              <li key={message}>{message}</li>
            ))}
          </ul>
        </div>
      )}

      <button
        type="submit"
        className={adminButton.primary}
        disabled={submitting}
      >
        {submitting ? "保存中…" : "この内容で設定"}
      </button>
    </Form>
  );
}
