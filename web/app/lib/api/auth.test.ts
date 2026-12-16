import { describe, expect, it } from "vitest";

import { getMe, login, logout, register, translateAuthMessage } from "./auth";
import { ApiError, type ApiClient } from "./client";

interface Call {
  path: string;
  init?: RequestInit;
}

const clientResponding = (
  respond: (path: string) => Response,
  calls: Call[] = [],
): ApiClient => ({
  fetch: async (path, init) => {
    calls.push({ path, init });
    return respond(path);
  },
  getJson: async <T>(path: string) => (await respond(path).json()) as T,
});

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });

const member = {
  id: 1,
  name: "山田 花子",
  email: "a@example.com",
  phone: null,
};

describe("login", () => {
  it("成功したらトークンと会員を返す", async () => {
    const calls: Call[] = [];
    const api = clientResponding(
      () => json({ token: "1|abc", user: member }),
      calls,
    );
    const res = await login(api, { email: "a@example.com", password: "pw" });
    expect(res).toEqual({ ok: true, token: "1|abc", member });
    expect(calls[0].path).toBe("/api/auth/login");
    expect(calls[0].init?.method).toBe("POST");
    expect(JSON.parse(String(calls[0].init?.body))).toEqual({
      email: "a@example.com",
      password: "pw",
    });
  });

  it("422 は項目ごとのエラー（日本語はそのまま）", async () => {
    const api = clientResponding(() =>
      json(
        {
          errors: {
            email: ["メールアドレスまたはパスワードが正しくありません。"],
          },
        },
        422,
      ),
    );
    expect(await login(api, { email: "a@example.com", password: "x" })).toEqual(
      {
        ok: false,
        errors: { email: "メールアドレスまたはパスワードが正しくありません。" },
      },
    );
  });

  it("429 は画面全体のエラー", async () => {
    const api = clientResponding(() => json({ message: "Too Many" }, 429));
    const res = await login(api, { email: "a@example.com", password: "x" });
    expect(res.ok).toBe(false);
    expect(!res.ok && res.formError).toMatch(/試行回数/);
  });

  it("それ以外の失敗は ApiError", async () => {
    const api = clientResponding(() => json({}, 500));
    await expect(
      login(api, { email: "a@example.com", password: "x" }),
    ).rejects.toBeInstanceOf(ApiError);
  });
});

describe("register", () => {
  it("201 でトークンと会員を返す", async () => {
    const api = clientResponding(() =>
      json({ token: "2|xyz", user: member }, 201),
    );
    const res = await register(api, {
      name: "山田 花子",
      email: "a@example.com",
      password: "password1",
      password_confirmation: "password1",
    });
    expect(res).toEqual({ ok: true, token: "2|xyz", member });
  });

  it("英語の 422 は日本語にする", async () => {
    const api = clientResponding(() =>
      json(
        {
          errors: {
            name: ["The name field is required."],
            email: ["The email has already been taken."],
            password: [
              "The password field confirmation does not match.",
              "The password field must be at least 8 characters.",
            ],
          },
        },
        422,
      ),
    );
    const res = await register(api, {
      name: "",
      email: "a@example.com",
      password: "x",
      password_confirmation: "y",
    });
    expect(res).toEqual({
      ok: false,
      errors: {
        name: "お名前を入力してください。",
        email: "このメールアドレスは既に登録されています。",
        password: "確認用のパスワードが一致しません。",
      },
    });
  });
});

describe("translateAuthMessage", () => {
  it.each([
    [
      "password",
      "The password field must be at least 8 characters.",
      "パスワードは8文字以上で入力してください。",
    ],
    [
      "email",
      "The email field must be a valid email address.",
      "メールアドレスの形式が正しくありません。",
    ],
    [
      "name",
      "The name field must not be greater than 255 characters.",
      "お名前は255文字以内で入力してください。",
    ],
    [
      "email",
      "The email field must be lowercase.",
      "メールアドレスは小文字で入力してください。",
    ],
    ["name", "Something else.", "お名前の入力が正しくありません。"],
  ])("%s: %s", (field, message, expected) => {
    expect(translateAuthMessage(field, message)).toBe(expected);
  });
});

describe("logout / getMe", () => {
  it("logout は Bearer トークンを付けて POST する。401 も成功扱い", async () => {
    const calls: Call[] = [];
    const api = clientResponding(
      () => new Response(null, { status: 401 }),
      calls,
    );
    await expect(logout(api, "1|abc")).resolves.toBeUndefined();
    expect(calls[0].path).toBe("/api/auth/logout");
    expect(new Headers(calls[0].init?.headers).get("Authorization")).toBe(
      "Bearer 1|abc",
    );
  });

  it("getMe は会員を返し、401 なら null", async () => {
    expect(
      await getMe(
        clientResponding(() => json({ data: member })),
        "t",
      ),
    ).toEqual(member);
    expect(
      await getMe(
        clientResponding(() => json({}, 401)),
        "t",
      ),
    ).toBeNull();
  });
});
