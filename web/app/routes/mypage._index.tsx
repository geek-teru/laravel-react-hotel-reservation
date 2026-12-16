import { env } from "cloudflare:workers";
import { Form, useNavigation } from "react-router";

import { Button } from "~/components/ui/Button";
import { Card, CardBody } from "~/components/ui/Card";
import { TextField } from "~/components/ui/TextField";
import { getMe } from "~/lib/api/auth";
import { ApiError, createApiClient } from "~/lib/api/client";
import type { FieldErrors } from "~/lib/api/hotels";
import { updateMe, updatePassword, validateProfile } from "~/lib/api/me";
import {
  createSessionStorage,
  logoutToLogin,
  requireMember,
} from "~/lib/session.server";
import { SITE } from "~/lib/site";

import type { Route } from "./+types/mypage._index";

export function meta() {
  return [{ title: `会員情報 | マイページ | ${SITE.name}` }];
}

/** API が 401（トークンの失効）ならセッションを破棄してログインへ送る */
async function onUnauthorized(
  request: Request,
  error: unknown,
): Promise<never> {
  if (error instanceof ApiError && error.status === 401) {
    await logoutToLogin(createSessionStorage(env), request);
  }
  throw error;
}

export async function loader({ request }: Route.LoaderArgs) {
  const storage = createSessionStorage(env);
  const token = await requireMember(storage, request);
  const member = await getMe(createApiClient(env), token);
  if (member === null) return logoutToLogin(storage, request);
  return { member };
}

type ActionData =
  | {
      intent: "profile";
      ok: boolean;
      errors: FieldErrors;
      values: { name: string; phone: string };
    }
  | { intent: "password"; ok: boolean; errors: FieldErrors };

export async function action({
  request,
}: Route.ActionArgs): Promise<ActionData> {
  const storage = createSessionStorage(env);
  const token = await requireMember(storage, request);
  const form = await request.formData();
  const api = createApiClient(env);

  if (form.get("intent") === "password") {
    const result = await updatePassword(api, token, {
      current_password: String(form.get("current_password") ?? ""),
      password: String(form.get("password") ?? ""),
      password_confirmation: String(form.get("password_confirmation") ?? ""),
    }).catch((error: unknown) => onUnauthorized(request, error));
    return {
      intent: "password",
      ok: result.ok,
      errors: result.ok ? {} : result.errors,
    };
  }

  const values = {
    name: String(form.get("name") ?? ""),
    phone: String(form.get("phone") ?? ""),
  };
  const input = {
    name: values.name.trim(),
    phone: values.phone.trim() || null,
  };
  const errors = validateProfile(input);
  if (Object.keys(errors).length > 0) {
    return { intent: "profile", ok: false, errors, values };
  }
  const result = await updateMe(api, token, input).catch((error: unknown) =>
    onUnauthorized(request, error),
  );
  return {
    intent: "profile",
    ok: result.ok,
    errors: result.ok ? {} : result.errors,
    values,
  };
}

export default function MypageProfile({
  loaderData,
  actionData,
}: Route.ComponentProps) {
  const { member } = loaderData;
  const navigation = useNavigation();
  const submittingIntent =
    navigation.state === "submitting"
      ? navigation.formData?.get("intent")
      : null;

  const profile = actionData?.intent === "profile" ? actionData : null;
  const password = actionData?.intent === "password" ? actionData : null;

  // 保存に失敗したときだけ入力した値を残す（成功したら API の値を出す）
  const profileValues =
    profile && !profile.ok
      ? profile.values
      : { name: member.name, phone: member.phone ?? "" };

  return (
    <div className="space-y-8">
      <Card>
        <CardBody>
          <h2 className="text-lg tracking-wider text-ink-900">会員情報</h2>
          {profile?.ok && <Notice>会員情報を保存しました。</Notice>}
          <Form
            method="post"
            noValidate
            className="mt-5 space-y-5"
            // 保存のたびに入力欄を API の値で作り直す
            key={profile?.ok ? `saved-${member.name}-${member.phone}` : "edit"}
          >
            <input type="hidden" name="intent" value="profile" />
            <div>
              <p className="mb-1 text-xs font-medium tracking-wider text-muted">
                メールアドレス
              </p>
              <p className="text-sm text-ink-900">{member.email}</p>
              <p className="mt-1 text-xs text-muted">
                メールアドレスは変更できません。
              </p>
            </div>
            <TextField
              label="お名前"
              name="name"
              autoComplete="name"
              required
              defaultValue={profileValues.name}
              error={profile?.errors.name}
            />
            <TextField
              label="電話番号（任意）"
              name="phone"
              type="tel"
              autoComplete="tel"
              defaultValue={profileValues.phone}
              error={profile?.errors.phone}
              hint="ご予約の際に宿泊者の電話番号の初期値として使います。"
            />
            <Button type="submit" disabled={submittingIntent === "profile"}>
              {submittingIntent === "profile" ? "保存中…" : "保存する"}
            </Button>
          </Form>
        </CardBody>
      </Card>

      <Card>
        <CardBody>
          <h2 className="text-lg tracking-wider text-ink-900">
            パスワードの変更
          </h2>
          {password?.ok && (
            <Notice>
              パスワードを変更しました。ほかの端末ではログアウトされます。
            </Notice>
          )}
          <Form
            method="post"
            noValidate
            className="mt-5 space-y-5"
            // 変更に成功したら入力欄を空にする
            key={password?.ok ? "changed" : "edit"}
          >
            <input type="hidden" name="intent" value="password" />
            <TextField
              label="現在のパスワード"
              name="current_password"
              type="password"
              autoComplete="current-password"
              required
              error={password?.errors.current_password}
            />
            <TextField
              label="新しいパスワード"
              name="password"
              type="password"
              autoComplete="new-password"
              required
              hint="8文字以上"
              error={password?.errors.password}
            />
            <TextField
              label="新しいパスワード（確認）"
              name="password_confirmation"
              type="password"
              autoComplete="new-password"
              required
              error={password?.errors.password_confirmation}
            />
            <Button type="submit" disabled={submittingIntent === "password"}>
              {submittingIntent === "password" ? "変更中…" : "変更する"}
            </Button>
          </Form>
        </CardBody>
      </Card>
    </div>
  );
}

function Notice({ children }: { children: React.ReactNode }) {
  return (
    <p
      role="status"
      className="mt-4 rounded-sm border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
    >
      {children}
    </p>
  );
}
