import { ApiError, type ApiClient } from "./client";
import type { FieldErrors } from "./hotels";

/** 会員（API の UserResource） */
export interface Member {
  id: number;
  name: string;
  email: string;
  phone: string | null;
}

export interface RegisterInput {
  name: string;
  email: string;
  password: string;
  password_confirmation: string;
}

export interface LoginInput {
  email: string;
  password: string;
}

/**
 * 登録・ログインの結果。
 * 失敗のうち、項目ごとのエラー（422）は errors、画面全体に出すもの（429 など）は formError に入れる。
 */
export type AuthResult =
  | { ok: true; token: string; member: Member }
  | { ok: false; errors: FieldErrors; formError?: string };

/** 項目の表示名（英語の文言を日本語にするときに使う） */
const FIELD_LABELS: Record<string, string> = {
  name: "お名前",
  email: "メールアドレス",
  password: "パスワード",
};

const JAPANESE = /[぀-ヿ一-鿿]/;

/** API の英語の文言（Laravel の既定）を日本語にする。日本語の文言はそのまま使う */
export function translateAuthMessage(field: string, message: string): string {
  if (JAPANESE.test(message)) return message;
  const label = FIELD_LABELS[field] ?? "入力";

  if (/has already been taken/i.test(message)) {
    return "このメールアドレスは既に登録されています。";
  }
  if (/confirmation does not match/i.test(message)) {
    return "確認用のパスワードが一致しません。";
  }
  if (/is required/i.test(message)) return `${label}を入力してください。`;
  if (/valid email/i.test(message)) {
    return "メールアドレスの形式が正しくありません。";
  }
  if (/must be lowercase/i.test(message)) {
    return "メールアドレスは小文字で入力してください。";
  }
  const min = /at least (\d+) characters/i.exec(message);
  if (min) return `${label}は${min[1]}文字以上で入力してください。`;
  const max = /not be greater than (\d+) characters/i.exec(message);
  if (max) return `${label}は${max[1]}文字以内で入力してください。`;
  return `${label}の入力が正しくありません。`;
}

/** 422 の errors（項目 → 文言の配列）を、項目 → 文言1件にする */
export function toAuthFieldErrors(
  errors: Record<string, string[] | undefined>,
): FieldErrors {
  const result: FieldErrors = {};
  for (const [field, messages] of Object.entries(errors)) {
    const first = messages?.[0];
    if (first) result[field] = translateAuthMessage(field, first);
  }
  return result;
}

const TOO_MANY_ATTEMPTS =
  "ログインの試行回数が多すぎます。しばらく時間をおいてからお試しください。";

/** Authorization ヘッダー付きの RequestInit */
export function withToken(token: string, init: RequestInit = {}): RequestInit {
  const headers = new Headers(init.headers);
  headers.set("Authorization", `Bearer ${token}`);
  return { ...init, headers };
}

async function postAuth(
  api: ApiClient,
  path: string,
  body: unknown,
): Promise<AuthResult> {
  const res = await api.fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  if (res.status === 422) {
    const data = (await res.json()) as {
      errors?: Record<string, string[]>;
    };
    return { ok: false, errors: toAuthFieldErrors(data.errors ?? {}) };
  }
  if (res.status === 429) {
    return { ok: false, errors: {}, formError: TOO_MANY_ATTEMPTS };
  }
  if (!res.ok) throw new ApiError(res.status, path);

  const data = (await res.json()) as {
    token: string;
    user: Member;
  };
  return { ok: true, token: data.token, member: data.user };
}

/** 会員登録（POST /api/auth/register） */
export function register(
  api: ApiClient,
  input: RegisterInput,
): Promise<AuthResult> {
  return postAuth(api, "/api/auth/register", input);
}

/** ログイン（POST /api/auth/login） */
export function login(api: ApiClient, input: LoginInput): Promise<AuthResult> {
  return postAuth(api, "/api/auth/login", input);
}

/**
 * ログアウト（POST /api/auth/logout）。使っているトークンを失効させる。
 * すでに失効している（401）ときも成功として扱う。
 */
export async function logout(api: ApiClient, token: string): Promise<void> {
  const path = "/api/auth/logout";
  const res = await api.fetch(path, withToken(token, { method: "POST" }));
  if (!res.ok && res.status !== 401) throw new ApiError(res.status, path);
}

/** ログイン中の会員（GET /api/me）。トークンが無効（401）なら null */
export async function getMe(
  api: ApiClient,
  token: string,
): Promise<Member | null> {
  const path = "/api/me";
  const res = await api.fetch(path, withToken(token, { method: "GET" }));
  if (res.status === 401) return null;
  if (!res.ok) throw new ApiError(res.status, path);
  const data = (await res.json()) as { data: Member };
  return data.data;
}
