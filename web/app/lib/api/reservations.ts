import { withToken } from "./auth";
import { ApiError, type ApiClient } from "./client";
import type { FieldErrors, PageMeta } from "./hotels";

/** 予約の状態（API の ReservationStatus と同じ値） */
export type ReservationStatus = "confirmed" | "cancelled";

/** 予約1件（API の ReservationResource）。内訳とキャンセル規定は詳細だけに入る */
export interface Reservation {
  code: string;
  status: ReservationStatus;
  status_label: string;
  hotel: { id: number; name: string };
  plan: { id: number; name: string };
  room_type: { id: number; name: string };
  checkin: string;
  checkout: string;
  nights: number;
  rooms: number;
  adults: number;
  total_price: number;
  nightly_prices?: Array<{ stay_date: string; price_per_room: number }>;
  cancellable: boolean;
  cancellation_policy?: string | null;
  guest_name: string;
  guest_phone: string;
  requests: string | null;
  cancelled_at: string | null;
  created_at: string | null;
}

/** POST /api/reservations の入力 */
export interface CreateReservationInput {
  plan_id: number;
  room_type_id: number;
  checkin: string;
  checkout: string;
  adults: number;
  rooms: number;
  guest_name: string;
  guest_phone: string;
  requests: string | null;
}

/**
 * 予約の作成の結果。
 * - invalid: 入力の誤り（422）。項目ごとの文言は errors
 * - sold_out: 満室・販売終了（409）
 */
export type CreateReservationResult =
  | { ok: true; reservation: Reservation }
  | { ok: false; reason: "invalid"; errors: FieldErrors }
  | { ok: false; reason: "sold_out"; message: string };

/** 項目の表示名（英語の文言を日本語にするときに使う） */
const FIELD_LABELS: Record<string, string> = {
  guest_name: "宿泊者名",
  guest_phone: "電話番号",
  requests: "ご要望",
  plan_id: "プラン",
  room_type_id: "客室タイプ",
  checkin: "チェックイン日",
  checkout: "チェックアウト日",
  adults: "大人の人数",
  rooms: "室数",
};

const JAPANESE = /[぀-ヿ一-鿿]/;

/** API の英語の文言（Laravel の既定）を日本語にする。日本語の文言はそのまま使う */
export function translateReservationMessage(
  field: string,
  message: string,
): string {
  if (JAPANESE.test(message)) return message;
  const label = FIELD_LABELS[field] ?? "入力";

  if (/is required/i.test(message)) return `${label}を入力してください。`;
  const max = /not be greater than (\d+) characters/i.exec(message);
  if (max) return `${label}は${max[1]}文字以内で入力してください。`;
  if (field === "guest_phone" && /format is invalid/i.test(message)) {
    return PHONE_FORMAT_MESSAGE;
  }
  return `${label}の指定が正しくありません。`;
}

/** 422 の errors（項目 → 文言の配列）を、項目 → 文言1件にする */
export function toReservationFieldErrors(
  errors: Record<string, string[] | undefined>,
): FieldErrors {
  const result: FieldErrors = {};
  for (const [field, messages] of Object.entries(errors)) {
    const first = messages?.[0];
    if (first) result[field] = translateReservationMessage(field, first);
  }
  return result;
}

const SOLD_OUT_MESSAGE =
  "申し訳ありません。ご指定の日程・客室は満室になりました。";

/**
 * 予約を確定する（POST /api/reservations）。
 * 422・409 は結果として返す。401（トークンの失効）とそれ以外の失敗は ApiError を投げる
 */
export async function createReservation(
  api: ApiClient,
  token: string,
  input: CreateReservationInput,
): Promise<CreateReservationResult> {
  const path = "/api/reservations";
  const res = await api.fetch(
    path,
    withToken(token, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    }),
  );

  if (res.status === 422) {
    const body = (await res.json()) as { errors?: Record<string, string[]> };
    return {
      ok: false,
      reason: "invalid",
      errors: toReservationFieldErrors(body.errors ?? {}),
    };
  }
  if (res.status === 409) {
    const body = (await res.json().catch(() => ({}))) as { message?: string };
    return {
      ok: false,
      reason: "sold_out",
      message:
        body.message && JAPANESE.test(body.message)
          ? body.message
          : SOLD_OUT_MESSAGE,
    };
  }
  if (!res.ok) throw new ApiError(res.status, path);

  const body = (await res.json()) as { data: Reservation };
  return { ok: true, reservation: body.data };
}

/**
 * 予約の詳細（GET /api/reservations/{code}）。
 * 見つからない（他人の予約を含む 404）なら null。401 とそれ以外の失敗は ApiError を投げる
 */
export async function getReservation(
  api: ApiClient,
  token: string,
  code: string,
): Promise<Reservation | null> {
  const path = `/api/reservations/${encodeURIComponent(code)}`;
  const res = await api.fetch(path, withToken(token, { method: "GET" }));
  if (res.status === 404) return null;
  if (!res.ok) throw new ApiError(res.status, path);
  const body = (await res.json()) as { data: Reservation };
  return body.data;
}

/** 予約一覧の絞り込み（API の ListReservationsRequest と同じ値） */
export const RESERVATION_LIST_STATUSES = [
  "upcoming",
  "past",
  "cancelled",
] as const;
export type ReservationListStatus = (typeof RESERVATION_LIST_STATUSES)[number];

/** 予約一覧のタブの表示名 */
export const RESERVATION_LIST_LABELS: Record<ReservationListStatus, string> = {
  upcoming: "今後の予約",
  past: "過去の予約",
  cancelled: "キャンセル",
};

/** クエリの status を読む。無い・知らない値なら upcoming（API の既定と同じ） */
export function parseListStatus(value: string | null): ReservationListStatus {
  return (RESERVATION_LIST_STATUSES as readonly string[]).includes(value ?? "")
    ? (value as ReservationListStatus)
    : "upcoming";
}

export interface ReservationList {
  data: Reservation[];
  meta: PageMeta;
}

/**
 * 自分の予約の一覧（GET /api/reservations?status=&page=）。内訳は含まない。
 * 401 とそれ以外の失敗は ApiError を投げる
 */
export async function listReservations(
  api: ApiClient,
  token: string,
  status: ReservationListStatus,
  page = 1,
): Promise<ReservationList> {
  const params = new URLSearchParams({ status });
  if (page > 1) params.set("page", String(page));
  const path = `/api/reservations?${params}`;
  const res = await api.fetch(path, withToken(token, { method: "GET" }));
  if (!res.ok) throw new ApiError(res.status, path);
  const body = (await res.json()) as ReservationList;
  return { data: body.data, meta: body.meta };
}

/**
 * キャンセルの結果。
 * - not_found: 予約が無い（他人の予約を含む 404）
 * - not_cancellable: キャンセル済み・チェックイン当日以降（409）。理由は message
 */
export type CancelReservationResult =
  | { ok: true; reservation: Reservation }
  | { ok: false; reason: "not_found" }
  | { ok: false; reason: "not_cancellable"; message: string };

const NOT_CANCELLABLE_MESSAGE = "この予約はキャンセルできません。";

/**
 * 予約をキャンセルする（POST /api/reservations/{code}/cancel）。
 * 404・409 は結果として返す。401 とそれ以外の失敗は ApiError を投げる
 */
export async function cancelReservation(
  api: ApiClient,
  token: string,
  code: string,
): Promise<CancelReservationResult> {
  const path = `/api/reservations/${encodeURIComponent(code)}/cancel`;
  const res = await api.fetch(path, withToken(token, { method: "POST" }));
  if (res.status === 404) return { ok: false, reason: "not_found" };
  if (res.status === 409) {
    const body = (await res.json().catch(() => ({}))) as { message?: string };
    return {
      ok: false,
      reason: "not_cancellable",
      message:
        body.message && JAPANESE.test(body.message)
          ? body.message
          : NOT_CANCELLABLE_MESSAGE,
    };
  }
  if (!res.ok) throw new ApiError(res.status, path);
  const body = (await res.json()) as { data: Reservation };
  return { ok: true, reservation: body.data };
}

/** 宿泊者の入力（画面のフォームの値） */
export interface GuestInput {
  guest_name: string;
  guest_phone: string;
  requests: string;
}

/** API の StoreReservationRequest と同じ電話番号の形式 */
const PHONE_PATTERN = /^[0-9+\-() ]+$/;
const PHONE_FORMAT_MESSAGE =
  "電話番号は半角の数字とハイフンで入力してください。";

/**
 * 確認画面へ進む前の入力チェック（API の StoreReservationRequest と同じ条件）。
 * 確定時に API でも検証するので、ここは画面で先に知らせるためのもの
 */
export function validateGuest(input: GuestInput): FieldErrors {
  const errors: FieldErrors = {};
  const name = input.guest_name.trim();
  const phone = input.guest_phone.trim();

  if (!name) errors.guest_name = "宿泊者名を入力してください。";
  else if (name.length > 100) {
    errors.guest_name = "宿泊者名は100文字以内で入力してください。";
  }

  if (!phone) errors.guest_phone = "電話番号を入力してください。";
  else if (phone.length > 20) {
    errors.guest_phone = "電話番号は20文字以内で入力してください。";
  } else if (!PHONE_PATTERN.test(phone)) {
    errors.guest_phone = PHONE_FORMAT_MESSAGE;
  }

  if (input.requests.trim().length > 1000) {
    errors.requests = "ご要望は1000文字以内で入力してください。";
  }
  return errors;
}
