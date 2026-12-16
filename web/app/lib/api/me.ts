import { withToken, type Member } from "./auth";
import { ApiError, type ApiClient } from "./client";
import type { FieldErrors } from "./hotels";

/** PATCH /api/me の入力（email は変えない） */
export interface UpdateMeInput {
  name: string;
  /** 空なら null（未登録に戻す） */
  phone: string | null;
}

/** PUT /api/me/password の入力 */
export interface UpdatePasswordInput {
  current_password: string;
  password: string;
  password_confirmation: string;
}

export type UpdateMeResult =
  { ok: true; member: Member } | { ok: false; errors: FieldErrors };

export type UpdatePasswordResult =
  { ok: true } | { ok: false; errors: FieldErrors };

/** 項目の表示名（英語の文言を日本語にするときに使う） */
const FIELD_LABELS: Record<string, string> = {
  name: "お名前",
  phone: "電話番号",
  current_password: "現在のパスワード",
  password: "新しいパスワード",
};

const JAPANESE = /[぀-ヿ一-鿿]/;

/** API の UpdateMeRequest と同じ電話番号の形式 */
const PHONE_PATTERN = /^[0-9+\-() ]+$/;
const PHONE_FORMAT_MESSAGE =
  "電話番号は半角の数字とハイフンで入力してください。";

/** API の英語の文言（Laravel の既定）を日本語にする。日本語の文言はそのまま使う */
export function translateMeMessage(field: string, message: string): string {
  if (JAPANESE.test(message)) return message;
  const label = FIELD_LABELS[field] ?? "入力";

  // current_password ルール: "The password is incorrect."
  if (field === "current_password" && /is incorrect/i.test(message)) {
    return "現在のパスワードが正しくありません。";
  }
  if (/confirmation does not match/i.test(message)) {
    return "確認用のパスワードが一致しません。";
  }
  if (/must be different/i.test(message)) {
    return "新しいパスワードは現在のパスワードと別のものにしてください。";
  }
  if (/is required/i.test(message)) return `${label}を入力してください。`;
  const min = /at least (\d+) characters/i.exec(message);
  if (min) return `${label}は${min[1]}文字以上で入力してください。`;
  const max = /not be greater than (\d+) characters/i.exec(message);
  if (max) return `${label}は${max[1]}文字以内で入力してください。`;
  if (field === "phone" && /format is invalid/i.test(message)) {
    return PHONE_FORMAT_MESSAGE;
  }
  return `${label}の入力が正しくありません。`;
}

/** 422 の errors（項目 → 文言の配列）を、項目 → 文言1件にする */
export function toMeFieldErrors(
  errors: Record<string, string[] | undefined>,
): FieldErrors {
  const result: FieldErrors = {};
  for (const [field, messages] of Object.entries(errors)) {
    const first = messages?.[0];
    if (first) result[field] = translateMeMessage(field, first);
  }
  return result;
}

/**
 * 会員情報の入力チェック（API の UpdateMeRequest と同じ条件）。
 * 送信時に API でも検証するので、ここは画面で先に知らせるためのもの
 */
export function validateProfile(input: UpdateMeInput): FieldErrors {
  const errors: FieldErrors = {};
  const name = input.name.trim();
  const phone = input.phone?.trim() ?? "";

  if (!name) errors.name = "お名前を入力してください。";
  else if (name.length > 255) {
    errors.name = "お名前は255文字以内で入力してください。";
  }

  if (phone.length > 20) {
    errors.phone = "電話番号は20文字以内で入力してください。";
  } else if (phone && !PHONE_PATTERN.test(phone)) {
    errors.phone = PHONE_FORMAT_MESSAGE;
  }
  return errors;
}

async function readErrors(res: Response): Promise<FieldErrors> {
  const body = (await res.json().catch(() => ({}))) as {
    errors?: Record<string, string[]>;
  };
  return toMeFieldErrors(body.errors ?? {});
}

/**
 * 会員情報を更新する（PATCH /api/me）。
 * 422 は結果として返す。401（トークンの失効）とそれ以外の失敗は ApiError を投げる
 */
export async function updateMe(
  api: ApiClient,
  token: string,
  input: UpdateMeInput,
): Promise<UpdateMeResult> {
  const path = "/api/me";
  const res = await api.fetch(
    path,
    withToken(token, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    }),
  );
  if (res.status === 422) return { ok: false, errors: await readErrors(res) };
  if (!res.ok) throw new ApiError(res.status, path);
  const body = (await res.json()) as { data: Member };
  return { ok: true, member: body.data };
}

/**
 * パスワードを変更する（PUT /api/me/password）。
 * API は使用中のトークンを残してほかのトークンを失効させるので、いまのセッションはそのまま使える。
 * 422 は結果として返す。401 とそれ以外の失敗は ApiError を投げる
 */
export async function updatePassword(
  api: ApiClient,
  token: string,
  input: UpdatePasswordInput,
): Promise<UpdatePasswordResult> {
  const path = "/api/me/password";
  const res = await api.fetch(
    path,
    withToken(token, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    }),
  );
  if (res.status === 422) return { ok: false, errors: await readErrors(res) };
  if (!res.ok) throw new ApiError(res.status, path);
  return { ok: true };
}
