import { env } from "cloudflare:workers";
import { Form, redirect, useNavigation } from "react-router";

import { Button } from "~/components/ui/Button";
import { Card, CardBody } from "~/components/ui/Card";
import { TextField } from "~/components/ui/TextField";
import {
  commitStaffLogin,
  createAdminSessionStorage,
  getStaffToken,
  safeAdminRedirect,
} from "~/lib/admin-session.server";
import { getStaffMe, staffLogin } from "~/lib/api/admin/auth";
import { createApiClient } from "~/lib/api/client";
import { SITE } from "~/lib/site";

import type { Route } from "./+types/admin.login";

export function meta() {
  return [
    { title: `管理画面ログイン | ${SITE.name}` },
    { name: "robots", content: "noindex" },
  ];
}

export async function loader({ request }: Route.LoaderArgs) {
  const redirectTo = safeAdminRedirect(
    new URL(request.url).searchParams.get("redirectTo"),
  );

  // ログイン済み（トークンが有効）なら戻り先へ
  const token = await getStaffToken(createAdminSessionStorage(env), request);
  if (
    token &&
    (await getStaffMe(createApiClient(env), token).catch(() => null))
  ) {
    throw redirect(redirectTo);
  }
  return { redirectTo };
}

export async function action({ request }: Route.ActionArgs) {
  const form = await request.formData();
  const email = String(form.get("email") ?? "");
  const password = String(form.get("password") ?? "");
  const redirectTo = safeAdminRedirect(form.get("redirectTo"));

  const result = await staffLogin(createApiClient(env), { email, password });
  if (!result.ok) {
    return { errors: result.errors, formError: result.formError, email };
  }

  const storage = createAdminSessionStorage(env);
  return redirect(redirectTo, {
    headers: {
      "Set-Cookie": await commitStaffLogin(storage, request, result.token),
    },
  });
}

export default function AdminLogin({
  loaderData,
  actionData,
}: Route.ComponentProps) {
  const navigation = useNavigation();
  const submitting = navigation.state === "submitting";
  const errors = actionData?.errors ?? {};

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-100 px-4 py-16">
      <div className="w-full max-w-sm">
        <header className="text-center">
          <p className="text-xs tracking-[0.3em] text-slate-500">
            {SITE.nameEn} ADMIN
          </p>
          <h1 className="mt-2 text-xl font-medium text-slate-900">
            宿管理画面 ログイン
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            宿のスタッフ用のアカウントでログインしてください。
          </p>
        </header>
        <Card className="mt-6">
          <CardBody>
            {actionData?.formError && (
              <p
                role="alert"
                className="mb-5 rounded-sm border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
              >
                {actionData.formError}
              </p>
            )}
            <Form method="post" noValidate className="space-y-5">
              <input
                type="hidden"
                name="redirectTo"
                value={loaderData.redirectTo}
              />
              <TextField
                label="メールアドレス"
                name="email"
                type="email"
                autoComplete="username"
                required
                defaultValue={actionData?.email}
                error={errors.email}
              />
              <TextField
                label="パスワード"
                name="password"
                type="password"
                autoComplete="current-password"
                required
                error={errors.password}
              />
              <Button type="submit" className="w-full" disabled={submitting}>
                {submitting ? "ログイン中…" : "ログイン"}
              </Button>
            </Form>
          </CardBody>
        </Card>
      </div>
    </main>
  );
}
