import { Form, Link, useNavigation } from "react-router";

import { TextField } from "~/components/ui/TextField";
import type { AdminRoomType } from "~/lib/api/admin/room-types";

import { adminButton } from "./button-class";
import { TextAreaField } from "./fields";

/** 入力し直し用の値（422 のとき送った値を戻す） */
export type RoomTypeFormValues = Partial<
  Record<keyof AdminRoomType, string | number | null>
>;

export function RoomTypeForm({
  values,
  errors,
  submitLabel,
}: {
  values?: RoomTypeFormValues;
  errors: Partial<Record<string, string>>;
  submitLabel: string;
}) {
  const navigation = useNavigation();
  const submitting =
    navigation.state === "submitting" &&
    navigation.formData?.get("intent") === "save";
  const v = (key: keyof AdminRoomType) => values?.[key] ?? "";

  return (
    <Form method="post" noValidate className="max-w-2xl space-y-5">
      <input type="hidden" name="intent" value="save" />
      <TextField
        label="客室タイプ名"
        name="name"
        required
        maxLength={100}
        defaultValue={v("name")}
        error={errors.name}
      />
      <TextAreaField
        label="説明"
        name="description"
        required
        maxLength={2000}
        defaultValue={v("description")}
        error={errors.description}
      />
      <div className="grid gap-5 sm:grid-cols-2">
        <TextField
          label="最小人数"
          name="capacity_min"
          type="number"
          inputMode="numeric"
          min={1}
          max={20}
          required
          defaultValue={v("capacity_min")}
          error={errors.capacity_min}
        />
        <TextField
          label="最大人数"
          name="capacity_max"
          type="number"
          inputMode="numeric"
          min={1}
          max={20}
          required
          defaultValue={v("capacity_max")}
          error={errors.capacity_max}
        />
        <TextField
          label="広さ（㎡・任意）"
          name="size_sqm"
          type="number"
          inputMode="decimal"
          step="0.1"
          min={1}
          defaultValue={v("size_sqm")}
          error={errors.size_sqm}
        />
        <TextField
          label="ベッド（任意）"
          name="bed_type"
          maxLength={50}
          placeholder="例: ツイン"
          defaultValue={v("bed_type")}
          error={errors.bed_type}
        />
      </div>
      <TextField
        label="画像 URL（任意）"
        name="image_url"
        type="url"
        placeholder="https://"
        defaultValue={v("image_url")}
        error={errors.image_url}
      />
      <div className="flex gap-3">
        <button
          type="submit"
          className={adminButton.primary}
          disabled={submitting}
        >
          {submitting ? "保存中…" : submitLabel}
        </button>
        <Link to="/admin/room-types" className={adminButton.secondary}>
          一覧へ戻る
        </Link>
      </div>
    </Form>
  );
}
