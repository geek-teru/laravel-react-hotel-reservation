/**
 * ログイン状態（Sanctum の API トークン）を持つ Cookie セッション。
 *
 * - Cookie 名 __session、HttpOnly / SameSite=Lax / path=/。本番は Secure
 * - セッションに入れるのはトークンだけ（会員名などは API の /api/me から取る）
 * - 署名の鍵は Workers のシークレット SESSION_SECRET
 *
 * loader / action（サーバー側）からだけ使う。
 */
import { createCookieSessionStorage, redirect } from "react-router";

/** セッションに使う環境変数 */
export interface SessionEnv {
  SESSION_SECRET?: string;
}

interface SessionData {
  token: string;
}

/** API のトークンの有効期限（api/config/sanctum.php の expiration の既定 = 30日）と揃える */
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 30;

/** ローカル開発で SESSION_SECRET が未設定のときだけ使う鍵（本番では使わない） */
const DEV_FALLBACK_SECRET = "local-dev-session-secret";

export interface SessionStorageOptions {
  /** 本番か（Secure 属性を付け、SESSION_SECRET を必須にする） */
  production?: boolean;
}

export function createSessionStorage(
  env: SessionEnv,
  { production = import.meta.env.PROD }: SessionStorageOptions = {},
) {
  const secret = env.SESSION_SECRET || (production ? "" : DEV_FALLBACK_SECRET);
  if (!secret) {
    throw new Error(
      "SESSION_SECRET が未設定です（wrangler secret put SESSION_SECRET）",
    );
  }
  return createCookieSessionStorage<SessionData>({
    cookie: {
      name: "__session",
      httpOnly: true,
      secure: production,
      sameSite: "lax",
      path: "/",
      maxAge: SESSION_MAX_AGE_SECONDS,
      secrets: [secret],
    },
  });
}

export type AppSessionStorage = ReturnType<typeof createSessionStorage>;

/** リクエストの Cookie からセッションを取り出す */
export function getSession(storage: AppSessionStorage, request: Request) {
  return storage.getSession(request.headers.get("Cookie"));
}

/** セッションに入っている API トークン。未ログインなら null */
export async function getUserToken(
  storage: AppSessionStorage,
  request: Request,
): Promise<string | null> {
  const session = await getSession(storage, request);
  return session.get("token") ?? null;
}

/** safeRedirect でパスを正規化するときの仮のオリジン */
const REDIRECT_BASE = "http://redirect.invalid";

/**
 * ログイン後に戻す先として使ってよいパスか確かめ、だめなら fallback を返す。
 * サイト内のパス（`/` 始まりで `//` や `/\` ではない）だけ許す。
 * 返すパスは URL として正規化（日本語などはパーセントエンコード）し、Location ヘッダーにそのまま使える形にする。
 */
export function safeRedirect(
  to: FormDataEntryValue | string | null | undefined,
  fallback = "/",
): string {
  if (typeof to !== "string" || !to) return fallback;
  if (!to.startsWith("/") || to.startsWith("//") || to.startsWith("/\\")) {
    return fallback;
  }
  // 制御文字（改行など）を含むものは使わない
  // eslint-disable-next-line no-control-regex
  if (/[\u0000-\u001f\u007f]/.test(to)) return fallback;

  let url: URL;
  try {
    url = new URL(to, REDIRECT_BASE);
  } catch {
    return fallback;
  }
  // 解釈した結果が別のオリジンになるもの（`/\\evil` の変形など）は使わない
  if (url.origin !== REDIRECT_BASE) return fallback;
  return `${url.pathname}${url.search}${url.hash}`;
}

/** 今のリクエストのパスとクエリ（ログインから戻すときの redirectTo に使う） */
export function currentPath(request: Request): string {
  const url = new URL(request.url);
  return `${url.pathname}${url.search}`;
}

/** ログイン画面の URL（戻り先付き） */
export function loginPath(redirectTo?: string): string {
  const to = safeRedirect(redirectTo, "");
  return to && to !== "/"
    ? `/login?${new URLSearchParams({ redirectTo: to })}`
    : "/login";
}

/**
 * 会員だけが見られる画面の loader / action で使う。
 * 未ログインならログイン画面へ送り（戻り先は今の URL）、ログイン中ならトークンを返す。
 */
export async function requireMember(
  storage: AppSessionStorage,
  request: Request,
): Promise<string> {
  const token = await getUserToken(storage, request);
  if (!token) throw redirect(loginPath(currentPath(request)));
  return token;
}

/** トークンを入れたセッションを作り、Set-Cookie ヘッダーの値を返す */
export async function commitLogin(
  storage: AppSessionStorage,
  request: Request,
  token: string,
): Promise<string> {
  const session = await getSession(storage, request);
  session.set("token", token);
  return storage.commitSession(session);
}

/** セッションを破棄する Set-Cookie ヘッダーの値を返す */
export async function destroyLogin(
  storage: AppSessionStorage,
  request: Request,
): Promise<string> {
  const session = await getSession(storage, request);
  return storage.destroySession(session);
}

/**
 * API が 401 を返したとき（トークンの期限切れ・失効）に使う。
 * セッションを破棄してログイン画面へ送る（戻り先は今の URL）。
 */
export async function logoutToLogin(
  storage: AppSessionStorage,
  request: Request,
): Promise<never> {
  throw redirect(loginPath(currentPath(request)), {
    headers: { "Set-Cookie": await destroyLogin(storage, request) },
  });
}
