import { env } from "cloudflare:workers";
import { Form, Link, redirect, useNavigation } from "react-router";

import { AuthCard } from "~/components/auth/AuthCard";
import { Button } from "~/components/ui/Button";
import { TextField } from "~/components/ui/TextField";
import { getMe, register } from "~/lib/api/auth";
import { createApiClient } from "~/lib/api/client";
import {
  commitLogin,
  createSessionStorage,
  getUserToken,
  safeRedirect,
} from "~/lib/session.server";
import { SITE } from "~/lib/site";

import type { Route } from "./+types/signup";

export function meta() {
  return [{ title: `会員登録 | ${SITE.name}` }];
}

export async function loader({ request }: Route.LoaderArgs) {
  const redirectTo = safeRedirect(
    new URL(request.url).searchParams.get("redirectTo"),
  );

  // ログイン済み（トークンが有効）なら戻り先へ
  const token = await getUserToken(createSessionStorage(env), request);
  if (token && (await getMe(createApiClient(env), token).catch(() => null))) {
    throw redirect(redirectTo);
  }
  return { redirectTo };
}

export async function action({ request }: Route.ActionArgs) {
  const form = await request.formData();
  const input = {
    name: String(form.get("name") ?? ""),
    email: String(form.get("email") ?? ""),
    password: String(form.get("password") ?? ""),
    password_confirmation: String(form.get("password_confirmation") ?? ""),
  };
  const redirectTo = safeRedirect(form.get("redirectTo"));

  const result = await register(createApiClient(env), input);
  if (!result.ok) {
    return {
      errors: result.errors,
      formError: result.formError,
      values: { name: input.name, email: input.email },
    };
  }

  const storage = createSessionStorage(env);
  return redirect(redirectTo, {
    headers: {
      "Set-Cookie": await commitLogin(storage, request, result.token),
    },
  });
}

export default function Signup({
  loaderData,
  actionData,
}: Route.ComponentProps) {
  const { redirectTo } = loaderData;
  const navigation = useNavigation();
  const submitting = navigation.state === "submitting";
  const errors = actionData?.errors ?? {};
  const loginHref =
    redirectTo === "/"
      ? "/login"
      : `/login?${new URLSearchParams({ redirectTo })}`;

  return (
    <AuthCard
      title="会員登録"
      subtitle="登録すると、宿の予約とマイページでの予約の確認ができます。"
      formError={actionData?.formError}
      footer={
        <>
          すでに会員の方は{" "}
          <Link
            to={loginHref}
            className="text-gold-700 underline underline-offset-4 hover:text-gold-500"
          >
            ログイン
          </Link>
        </>
      }
    >
      <Form method="post" noValidate className="space-y-5">
        <input type="hidden" name="redirectTo" value={redirectTo} />
        <TextField
          label="お名前"
          name="name"
          autoComplete="name"
          required
          maxLength={255}
          defaultValue={actionData?.values.name}
          error={errors.name}
        />
        <TextField
          label="メールアドレス"
          name="email"
          type="email"
          autoComplete="email"
          required
          maxLength={255}
          defaultValue={actionData?.values.email}
          error={errors.email}
        />
        <TextField
          label="パスワード"
          name="password"
          type="password"
          autoComplete="new-password"
          required
          hint="8文字以上"
          error={errors.password}
        />
        <TextField
          label="パスワード（確認）"
          name="password_confirmation"
          type="password"
          autoComplete="new-password"
          required
          error={errors.password_confirmation}
        />
        <Button
          type="submit"
          size="lg"
          className="w-full"
          disabled={submitting}
        >
          {submitting ? "登録中…" : "登録する"}
        </Button>
      </Form>
    </AuthCard>
  );
}
