import { env } from "cloudflare:workers";
import {
  data,
  isRouteErrorResponse,
  Link,
  Links,
  Meta,
  Outlet,
  Scripts,
  ScrollRestoration,
  useLocation,
  useRouteLoaderData,
} from "react-router";

import { Footer } from "~/components/layout/Footer";
import { Header } from "~/components/layout/Header";
import { buttonClass } from "~/components/ui/button-class";
import { getMe } from "~/lib/api/auth";
import { createApiClient } from "~/lib/api/client";
import {
  createSessionStorage,
  destroyLogin,
  getUserToken,
} from "~/lib/session.server";

import type { Route } from "./+types/root";
import "./app.css";

export const links: Route.LinksFunction = () => [
  { rel: "preconnect", href: "https://fonts.googleapis.com" },
  {
    rel: "preconnect",
    href: "https://fonts.gstatic.com",
    crossOrigin: "anonymous",
  },
  {
    rel: "stylesheet",
    href: "https://fonts.googleapis.com/css2?family=Noto+Sans+JP:wght@400;500;700&family=Noto+Serif+JP:wght@400;500;600&display=swap",
  },
];

/**
 * ログイン中の会員の名前を取る（ヘッダーの表示用）。
 * トークンが無効（API が 401）ならセッションを破棄して未ログインとして扱う。
 * API に届かないときは未ログインの表示にする（セッションは残す）。
 */
export async function loader({ request }: Route.LoaderArgs) {
  // 管理画面（/admin 配下）は会員のヘッダーを出さないので、会員の情報は取らない
  if (isAdminPath(new URL(request.url).pathname)) return data({ member: null });

  const storage = createSessionStorage(env);
  const token = await getUserToken(storage, request);
  if (!token) return data({ member: null });

  const api = createApiClient(env);
  const me = await getMe(api, token).catch(() => undefined);
  if (me === null) {
    return data(
      { member: null },
      { headers: { "Set-Cookie": await destroyLogin(storage, request) } },
    );
  }
  return data({ member: me ? { name: me.name } : null });
}

/** loader でセッションを破棄したときの Set-Cookie を返す */
export const headers: Route.HeadersFunction = ({ loaderHeaders }) => {
  const cookie = loaderHeaders.get("Set-Cookie");
  return cookie ? { "Set-Cookie": cookie } : new Headers();
};

/** 宿のスタッフ向けの管理画面のパスか（会員向けのヘッダー・フッターを出さない） */
function isAdminPath(pathname: string): boolean {
  return pathname === "/admin" || pathname.startsWith("/admin/");
}

export function Layout({ children }: { children: React.ReactNode }) {
  // エラー画面でも使うので、loader のデータが無いこともある
  const rootData = useRouteLoaderData<typeof loader>("root");
  const admin = isAdminPath(useLocation().pathname);
  return (
    <html lang="ja">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <Meta />
        <Links />
      </head>
      <body className="flex min-h-screen flex-col">
        {!admin && <Header member={rootData?.member ?? null} />}
        <div className="flex-1">{children}</div>
        {!admin && <Footer />}
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  );
}

export default function App() {
  return <Outlet />;
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  let title = "エラーが発生しました";
  let details = "申し訳ありません。時間をおいてもう一度お試しください。";
  let status: number | undefined;
  let stack: string | undefined;

  if (isRouteErrorResponse(error)) {
    status = error.status;
    if (error.status === 404) {
      title = "ページが見つかりません";
      details = "お探しのページは移動または削除された可能性があります。";
    }
  } else if (import.meta.env.DEV && error && error instanceof Error) {
    details = error.message;
    stack = error.stack;
  }

  return (
    <main className="mx-auto max-w-2xl px-4 py-24 text-center sm:px-6">
      {status && (
        <p className="font-serif text-5xl tracking-luxe text-gold-500">
          {status}
        </p>
      )}
      <h1 className="mt-4 text-2xl tracking-wider text-ink-900">{title}</h1>
      <p className="mt-4 text-sm leading-relaxed text-muted">{details}</p>
      <Link to="/" className={buttonClass({ className: "mt-10" })}>
        トップへ戻る
      </Link>
      {stack && (
        <pre className="mt-10 w-full overflow-x-auto rounded-sm bg-ink-950 p-4 text-left text-xs text-ivory-100">
          <code>{stack}</code>
        </pre>
      )}
    </main>
  );
}
