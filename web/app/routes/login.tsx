import { env } from "cloudflare:workers";
import { Form, Link, redirect, useNavigation } from "react-router";

import { AuthCard } from "~/components/auth/AuthCard";
import { Button } from "~/components/ui/Button";
import { TextField } from "~/components/ui/TextField";
import { getMe, login } from "~/lib/api/auth";
import { createApiClient } from "~/lib/api/client";
import {
  commitLogin,
  createSessionStorage,
  getUserToken,
  safeRedirect,
} from "~/lib/session.server";
import { SITE } from "~/lib/site";

import type { Route } from "./+types/login";

export function meta() {
  return [{ title: `ログイン | ${SITE.name}` }];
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
  const email = String(form.get("email") ?? "");
  const password = String(form.get("password") ?? "");
  const redirectTo = safeRedirect(form.get("redirectTo"));

  const result = await login(createApiClient(env), { email, password });
  if (!result.ok) {
    return { errors: result.errors, formError: result.formError, email };
  }

  const storage = createSessionStorage(env);
  return redirect(redirectTo, {
    headers: {
      "Set-Cookie": await commitLogin(storage, request, result.token),
    },
  });
}

export default function Login({
  loaderData,
  actionData,
}: Route.ComponentProps) {
  const { redirectTo } = loaderData;
  const navigation = useNavigation();
  const submitting = navigation.state === "submitting";
  const errors = actionData?.errors ?? {};
  const signupHref =
    redirectTo === "/"
      ? "/signup"
      : `/signup?${new URLSearchParams({ redirectTo })}`;

  return (
    <AuthCard
      title="ログイン"
      subtitle="会員の方はメールアドレスとパスワードでログインしてください。"
      formError={actionData?.formError}
      footer={
        <>
          はじめてご利用の方は{" "}
          <Link
            to={signupHref}
            className="text-gold-700 underline underline-offset-4 hover:text-gold-500"
          >
            会員登録（無料）
          </Link>
        </>
      }
    >
      <Form method="post" noValidate className="space-y-5">
        <input type="hidden" name="redirectTo" value={redirectTo} />
        <TextField
          label="メールアドレス"
          name="email"
          type="email"
          autoComplete="email"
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
        <Button
          type="submit"
          size="lg"
          className="w-full"
          disabled={submitting}
        >
          {submitting ? "ログイン中…" : "ログイン"}
        </Button>
      </Form>
    </AuthCard>
  );
}
