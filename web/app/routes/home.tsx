import { env } from "cloudflare:workers";

import { createApiClient } from "~/lib/api/client";
import { checkHealth } from "~/lib/api/health";

import type { Route } from "./+types/home";

export function meta(_: Route.MetaArgs) {
  return [
    { title: "ホテル予約サイト" },
    { name: "description", content: "高級ホテル・旅館の予約サイト" },
  ];
}

// 疎通確認のための仮のトップ。画面のストーリーで置き換える
export async function loader() {
  return { health: await checkHealth(createApiClient(env)) };
}

export default function Home({ loaderData }: Route.ComponentProps) {
  const { health } = loaderData;
  return (
    <main className="mx-auto max-w-xl px-4 py-16">
      <h1 className="text-2xl font-bold">ホテル予約サイト</h1>
      <section className="mt-8 rounded border border-gray-200 p-4 dark:border-gray-700">
        <h2 className="font-semibold">API の疎通確認</h2>
        <p className="mt-2 text-sm">
          GET /api/health:{" "}
          {health.ok ? (
            <span className="font-mono text-green-700 dark:text-green-400">
              {health.status}
            </span>
          ) : (
            <span className="font-mono text-red-700 dark:text-red-400">
              NG（{health.error}）
            </span>
          )}
        </p>
      </section>
    </main>
  );
}
