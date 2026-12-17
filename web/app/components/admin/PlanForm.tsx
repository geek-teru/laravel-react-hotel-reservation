import { Form, Link, useNavigation } from "react-router";

import { Select } from "~/components/ui/Select";
import { TextField } from "~/components/ui/TextField";
import { MEAL_TYPE_OPTIONS, type PlanInput } from "~/lib/api/admin/plans";
import type { AdminRoomType } from "~/lib/api/admin/room-types";

import { adminButton } from "./button-class";
import { TextAreaField } from "./fields";

export function PlanForm({
  values,
  roomTypes,
  errors,
  submitLabel,
}: {
  values?: Partial<PlanInput>;
  roomTypes: AdminRoomType[];
  errors: Partial<Record<string, string>>;
  submitLabel: string;
}) {
  const navigation = useNavigation();
  const submitting =
    navigation.state === "submitting" &&
    navigation.formData?.get("intent") === "save";
  const selected = new Set(values?.room_type_ids ?? []);

  return (
    <Form method="post" noValidate className="max-w-2xl space-y-5">
      <input type="hidden" name="intent" value="save" />
      <TextField
        label="プラン名"
        name="name"
        required
        maxLength={150}
        defaultValue={values?.name ?? ""}
        error={errors.name}
      />
      <TextAreaField
        label="説明"
        name="description"
        required
        maxLength={2000}
        defaultValue={values?.description ?? ""}
        error={errors.description}
      />
      <Select
        label="食事"
        name="meal_type"
        required
        options={MEAL_TYPE_OPTIONS}
        placeholder="選んでください"
        defaultValue={values?.meal_type ?? ""}
        error={errors.meal_type}
        className="sm:max-w-xs"
      />
      <TextAreaField
        label="キャンセルポリシー"
        name="cancellation_policy"
        required
        rows={3}
        maxLength={1000}
        defaultValue={values?.cancellation_policy ?? ""}
        error={errors.cancellation_policy}
      />

      <fieldset
        aria-describedby={errors.room_type_ids ? "room-types-error" : undefined}
      >
        <legend className="mb-2 text-xs font-medium tracking-wider text-muted">
          販売する客室タイプ
        </legend>
        {roomTypes.length === 0 ? (
          <p className="text-sm text-slate-600">
            客室タイプがありません。
            <Link to="/admin/room-types/new" className="underline">
              先に客室タイプを登録
            </Link>
            してください。
          </p>
        ) : (
          <ul className="grid gap-2 sm:grid-cols-2">
            {roomTypes.map((roomType) => (
              <li key={roomType.id}>
                <label className="flex items-center gap-2 rounded border border-slate-200 bg-white px-3 py-2 text-sm">
                  <input
                    type="checkbox"
                    name="room_type_ids"
                    value={roomType.id}
                    defaultChecked={selected.has(roomType.id)}
                    className="size-4"
                  />
                  <span>{roomType.name}</span>
                  <span className="ml-auto text-xs text-slate-500">
                    {roomType.capacity_min}〜{roomType.capacity_max}名
                  </span>
                </label>
              </li>
            ))}
          </ul>
        )}
        {errors.room_type_ids && (
          <p id="room-types-error" className="mt-1 text-xs text-red-700">
            {errors.room_type_ids}
          </p>
        )}
      </fieldset>

      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          name="is_published"
          value="1"
          defaultChecked={values?.is_published ?? false}
          className="size-4"
        />
        公開する（オフにすると検索・予約に出ない）
      </label>

      <div className="flex gap-3">
        <button
          type="submit"
          className={adminButton.primary}
          disabled={submitting}
        >
          {submitting ? "保存中…" : submitLabel}
        </button>
        <Link to="/admin/plans" className={adminButton.secondary}>
          一覧へ戻る
        </Link>
      </div>
    </Form>
  );
}
