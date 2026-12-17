/**
 * 管理 API の 422（Laravel のバリデーション）の文言を、管理画面に出す日本語にする。
 *
 * API の locale は en なので、既定のルールの文言は英語で返る（独自のルールは日本語）。
 * 日本語の文言はそのまま使い、英語の文言はルールの種類を見て日本語に置き換える。
 */

/** 項目 → 文言（複数）。配列の要素（room_type_ids.0 など）は親の項目にまとめる */
export type AdminFieldErrors = Partial<Record<string, string[]>>;

const JAPANESE = /[぀-ヿ一-鿿]/;

/** 選んで入れる項目（未入力の文言を「選んでください」にする） */
const SELECT_FIELDS = new Set([
  "room_type_ids",
  "room_type_id",
  "plan_id",
  "meal_type",
  "weekdays",
]);

/** 英語の文言を、項目の表示名を使った日本語にする */
export function translateAdminMessage(
  label: string,
  message: string,
  field = "",
): string {
  if (JAPANESE.test(message)) return message;

  if (/field is required|must be present/i.test(message)) {
    return SELECT_FIELDS.has(field)
      ? `${label}を選んでください。`
      : `${label}を入力してください。`;
  }
  if (/selected .* is invalid/i.test(message)) {
    return `${label}の選択が正しくありません。`;
  }
  const atLeastItems = /must have at least (\d+) items?/i.exec(message);
  if (atLeastItems) return `${label}を${atLeastItems[1]}つ以上選んでください。`;
  const between = /must be between (\d+) and (\d+)/i.exec(message);
  if (between) {
    return `${label}は${between[1]}〜${between[2]}の範囲で入力してください。`;
  }
  const maxChars = /not be greater than (\d+) characters/i.exec(message);
  if (maxChars) return `${label}は${maxChars[1]}文字以内で入力してください。`;
  if (/greater than or equal to/i.test(message)) {
    return `${label}は最小人数以上にしてください。`;
  }
  const atLeast = /must be at least (\d+(?:\.\d+)?)/i.exec(message);
  if (atLeast) return `${label}は${atLeast[1]}以上で入力してください。`;
  const atMost = /not be greater than (\d+(?:\.\d+)?)/i.exec(message);
  if (atMost) return `${label}は${atMost[1]}以下で入力してください。`;
  if (/must be an integer/i.test(message)) {
    return `${label}は整数で入力してください。`;
  }
  if (/must be a number/i.test(message)) {
    return `${label}は数値で入力してください。`;
  }
  if (/valid URL/i.test(message)) {
    return `${label}は http(s):// から始まる URL で入力してください。`;
  }
  if (/date after or equal to/i.test(message)) {
    return `${label}は開始日以降の日付にしてください。`;
  }
  if (/match the format|valid date/i.test(message)) {
    return `${label}の日付が正しくありません。`;
  }
  return `${label}の入力が正しくありません。`;
}

/**
 * 422 の errors を項目ごとの日本語の文言にする。
 * labels に無い項目は「入力」として扱う。同じ文言は1つにまとめる。
 */
export function toAdminFieldErrors(
  errors: Record<string, string[] | undefined>,
  labels: Record<string, string>,
): AdminFieldErrors {
  const result: Record<string, string[]> = {};
  for (const [key, messages] of Object.entries(errors)) {
    const field = key.split(".", 1)[0];
    const label = labels[field] ?? "入力";
    const list = (result[field] ??= []);
    for (const message of messages ?? []) {
      const text = translateAdminMessage(label, message, field);
      if (!list.includes(text)) list.push(text);
    }
  }
  return result;
}

/** 項目ごとの先頭の文言だけを取る（フォームの入力欄の下に出す用） */
export function firstErrors(
  errors: AdminFieldErrors,
): Partial<Record<string, string>> {
  const result: Partial<Record<string, string>> = {};
  for (const [field, messages] of Object.entries(errors)) {
    if (messages?.[0]) result[field] = messages[0];
  }
  return result;
}

/** 422 の応答本文から errors を読む */
export async function readValidationErrors(
  res: Response,
  labels: Record<string, string>,
): Promise<AdminFieldErrors> {
  const data = (await res.json().catch(() => ({}))) as {
    errors?: Record<string, string[]>;
  };
  return toAdminFieldErrors(data.errors ?? {}, labels);
}
