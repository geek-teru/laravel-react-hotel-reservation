/**
 * 宿のスタッフのログイン状態（管理 API の Sanctum トークン）を持つ Cookie セッション。
 *
 * - Cookie 名 __admin_session、HttpOnly / SameSite=Lax / path=/admin。本番は Secure
 * - 会員のセッション（__session、path=/）とは独立。同じブラウザで会員とスタッフの両方にログインできる
 * - セッションに入れるのはトークンだけ（スタッフ名・宿名は API の /api/admin/me から取る）
 * - 署名の鍵は会員と同じ SESSION_SECRET（Cookie 名が違うので値は混ざらない）
 *
 * 注意: path=/admin の Cookie は、React Router が /admin の画面遷移で使うデータ取得の URL
 * （/admin.data）には送られない（パスの一致は /admin と /admin/〜 だけ）。そのため、
 * ログインが要る画面は /admin/〜 に置き、/admin ちょうどは /admin/dashboard へのリダイレクトだけにする。
 *
 * loader / action（サーバー側）からだけ使う。
 */
import { createCookieSessionStorage, redirect } from "react-router";

import {
  currentPath,
  safeRedirect,
  SESSION_MAX_AGE_SECONDS,
  type SessionEnv,
  type SessionStorageOptions,
} from "./session.server";

interface AdminSessionData {
  token: string;
}

export const ADMIN_COOKIE_NAME = "__admin_session";
export const ADMIN_COOKIE_PATH = "/admin";
export const ADMIN_ROOT = "/admin";
/** ログイン後の既定の戻り先（ダッシュボード） */
export const ADMIN_HOME = "/admin/dashboard";
export const ADMIN_LOGIN = "/admin/login";

/** ローカル開発で SESSION_SECRET が未設定のときだけ使う鍵（本番では使わない） */
const DEV_FALLBACK_SECRET = "local-dev-session-secret";

export function createAdminSessionStorage(
  env: SessionEnv,
  { production = import.meta.env.PROD }: SessionStorageOptions = {},
) {
  const secret = env.SESSION_SECRET || (production ? "" : DEV_FALLBACK_SECRET);
  if (!secret) {
    throw new Error(
      "SESSION_SECRET が未設定です（wrangler secret put SESSION_SECRET）",
    );
  }
  return createCookieSessionStorage<AdminSessionData>({
    cookie: {
      name: ADMIN_COOKIE_NAME,
      httpOnly: true,
      secure: production,
      sameSite: "lax",
      path: ADMIN_COOKIE_PATH,
      // スタッフのトークンも Sanctum の expiration（既定 30 日）に従う
      maxAge: SESSION_MAX_AGE_SECONDS,
      secrets: [secret],
    },
  });
}

export type AdminSessionStorage = ReturnType<typeof createAdminSessionStorage>;

function getSession(storage: AdminSessionStorage, request: Request) {
  return storage.getSession(request.headers.get("Cookie"));
}

/** セッションに入っているスタッフの API トークン。未ログインなら null */
export async function getStaffToken(
  storage: AdminSessionStorage,
  request: Request,
): Promise<string | null> {
  const session = await getSession(storage, request);
  return session.get("token") ?? null;
}

/**
 * ログイン後に戻す先として使ってよい管理画面のパスか確かめ、だめなら /admin/dashboard を返す。
 * サイト内のパス（safeRedirect）のうち /admin 配下だけ許す。ログイン・ログアウト画面へは戻さない。
 */
export function safeAdminRedirect(
  to: FormDataEntryValue | string | null | undefined,
): string {
  const path = safeRedirect(to, ADMIN_HOME);
  const pathname = path.split(/[?#]/, 1)[0];
  if (!pathname.startsWith(`${ADMIN_ROOT}/`)) {
    return ADMIN_HOME;
  }
  if (pathname === ADMIN_LOGIN || pathname === "/admin/logout") {
    return ADMIN_HOME;
  }
  return path;
}

/** 管理画面のログインの URL（戻り先付き） */
export function adminLoginPath(redirectTo?: string): string {
  const to = safeAdminRedirect(redirectTo);
  return to !== ADMIN_HOME
    ? `${ADMIN_LOGIN}?${new URLSearchParams({ redirectTo: to })}`
    : ADMIN_LOGIN;
}

/**
 * スタッフだけが見られる画面の loader / action で使う。
 * 未ログインなら管理画面のログインへ送り（戻り先は今の URL）、ログイン中ならトークンを返す。
 */
export async function requireStaff(
  storage: AdminSessionStorage,
  request: Request,
): Promise<string> {
  const token = await getStaffToken(storage, request);
  if (!token) throw redirect(adminLoginPath(currentPath(request)));
  return token;
}

/** トークンを入れたセッションを作り、Set-Cookie ヘッダーの値を返す */
export async function commitStaffLogin(
  storage: AdminSessionStorage,
  request: Request,
  token: string,
): Promise<string> {
  const session = await getSession(storage, request);
  session.set("token", token);
  return storage.commitSession(session);
}

/** セッションを破棄する Set-Cookie ヘッダーの値を返す */
export async function destroyStaffLogin(
  storage: AdminSessionStorage,
  request: Request,
): Promise<string> {
  const session = await getSession(storage, request);
  return storage.destroySession(session);
}

/**
 * 管理 API が 401 を返したとき（トークンの期限切れ・失効）に使う。
 * セッションを破棄して管理画面のログインへ送る（戻り先は今の URL）。
 */
export async function logoutToAdminLogin(
  storage: AdminSessionStorage,
  request: Request,
): Promise<never> {
  throw redirect(adminLoginPath(currentPath(request)), {
    headers: { "Set-Cookie": await destroyStaffLogin(storage, request) },
  });
}
