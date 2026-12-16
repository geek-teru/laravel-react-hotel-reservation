import { useId } from "react";
import { Form } from "react-router";

import { Button } from "~/components/ui/Button";
import { cn } from "~/components/ui/cn";
import { fieldBorder, fieldClass } from "~/components/ui/field";
import { Select } from "~/components/ui/Select";
import { TextField } from "~/components/ui/TextField";
import {
  groupAreasByPrefecture,
  type Area,
  type FieldErrors,
} from "~/lib/api/hotels";
import {
  DEFAULT_ADULTS,
  DEFAULT_ROOMS,
  DESTINATION_KEY,
  destinationValue,
  type SearchKey,
  type SearchQuery,
} from "~/lib/search-params";

export interface SearchFormProps {
  areas: Area[];
  /** 初期値（今の検索条件） */
  query?: SearchQuery;
  errors?: FieldErrors;
  /** 日付入力の min（日本時間の今日） */
  today: string;
  /** hero: トップのヒーローの上（縦に余裕がある）、bar: 検索結果の上 */
  layout?: "hero" | "bar";
  /** 送信時に引き継ぐ条件（絞り込み・並び替え） */
  keep?: SearchKey[];
  className?: string;
}

const adultOptions = Array.from({ length: 10 }, (_, i) => ({
  value: String(i + 1),
  label: `${i + 1}名`,
}));
const roomOptions = Array.from({ length: 5 }, (_, i) => ({
  value: String(i + 1),
  label: `${i + 1}室`,
}));

/** エリア・日程・人数・室数の検索フォーム。GET で /search に送る */
export function SearchForm({
  areas,
  query = {},
  errors = {},
  today,
  layout = "bar",
  keep = [],
  className,
}: SearchFormProps) {
  const destinationId = useId();
  const destinationError = errors.prefecture ?? errors.area;
  const groups = groupAreasByPrefecture(areas);
  const current = query.prefecture
    ? destinationValue(query.prefecture, query.area)
    : "";
  // 一覧に無いエリア（URL を直接書いたなど）でも、選んだ状態を保つ
  const known = areas.some(
    (a) =>
      current === a.prefecture ||
      current === destinationValue(a.prefecture, a.area),
  );

  return (
    <Form
      method="get"
      action="/search"
      className={cn(
        "grid gap-4 rounded-sm bg-white p-4 text-left text-body sm:grid-cols-2 sm:p-6 lg:grid-cols-[2fr_1.3fr_1.3fr_1fr_1fr_auto]",
        layout === "hero"
          ? "shadow-[0_8px_30px_rgba(11,17,32,0.18)]"
          : "border border-ivory-200",
        className,
      )}
    >
      <div className="sm:col-span-2 lg:col-span-1">
        <label
          htmlFor={destinationId}
          className="mb-1 block text-xs font-medium tracking-wider text-muted"
        >
          エリア
        </label>
        <select
          id={destinationId}
          name={DESTINATION_KEY}
          defaultValue={current}
          aria-invalid={destinationError ? true : undefined}
          className={cn(fieldClass, fieldBorder(Boolean(destinationError)))}
        >
          <option value="">すべてのエリア</option>
          {current && !known && <option value={current}>{current}</option>}
          {groups.map((g) => (
            <optgroup key={g.prefecture} label={g.prefecture}>
              <option value={g.prefecture}>{g.prefecture}（すべて）</option>
              {g.areas.map((a) => (
                <option
                  key={a.area}
                  value={destinationValue(a.prefecture, a.area)}
                >
                  {a.area}（{a.hotel_count}）
                </option>
              ))}
            </optgroup>
          ))}
        </select>
        {destinationError && (
          <p className="mt-1 text-xs text-red-700">{destinationError}</p>
        )}
      </div>

      <TextField
        label="チェックイン"
        type="date"
        name="checkin"
        min={today}
        defaultValue={query.checkin}
        error={errors.checkin}
      />
      <TextField
        label="チェックアウト"
        type="date"
        name="checkout"
        min={today}
        defaultValue={query.checkout}
        error={errors.checkout}
      />
      <Select
        label="大人"
        name="adults"
        options={adultOptions}
        defaultValue={query.adults ?? String(DEFAULT_ADULTS)}
        error={errors.adults}
      />
      <Select
        label="室数"
        name="rooms"
        options={roomOptions}
        defaultValue={query.rooms ?? String(DEFAULT_ROOMS)}
        error={errors.rooms}
      />

      {keep.map((key) =>
        query[key] ? (
          <input key={key} type="hidden" name={key} value={query[key]} />
        ) : null,
      )}

      <div className="flex items-end sm:col-span-2 lg:col-span-1">
        <Button
          type="submit"
          size={layout === "hero" ? "lg" : "md"}
          className={cn("w-full", layout === "bar" && "h-11")}
        >
          検索する
        </Button>
      </div>
    </Form>
  );
}
