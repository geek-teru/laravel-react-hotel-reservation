import { describe, expect, it } from "vitest";

import { ApiError, type ApiClient } from "../client";
import { getStaffMe, staffLogin, staffLogout } from "./auth";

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

const staff = {
  id: 1,
  name: "宿音 京都 スタッフ",
  email: "staff1@hotel-demo.test",
  hotel: { id: 1, name: "宿音 京都" },
};

describe("staffLogin", () => {
  it("200 ならトークンとスタッフを返し、入力を POST で送る", async () => {
    const calls: Call[] = [];
    const api = clientResponding(() => json({ token: "9|abc", staff }), calls);
    expect(
      await staffLogin(api, { email: staff.email, password: "password" }),
    ).toEqual({ ok: true, token: "9|abc", staff });
    expect(calls[0].path).toBe("/api/admin/auth/login");
    expect(calls[0].init?.method).toBe("POST");
    expect(JSON.parse(String(calls[0].init?.body))).toEqual({
      email: staff.email,
      password: "password",
    });
  });

  it("422 は項目のエラーにする（日本語の文言はそのまま）", async () => {
    const api = clientResponding(() =>
      json(
        {
          errors: {
            email: ["メールアドレスまたはパスワードが正しくありません。"],
            password: ["The password field is required."],
          },
        },
        422,
      ),
    );
    expect(await staffLogin(api, { email: "a@b.c", password: "" })).toEqual({
      ok: false,
      errors: {
        email: "メールアドレスまたはパスワードが正しくありません。",
        password: "パスワードを入力してください。",
      },
    });
  });

  it("429 は画面全体のエラーにする", async () => {
    const api = clientResponding(() => json({}, 429));
    const result = await staffLogin(api, { email: "a@b.c", password: "x" });
    expect(result.ok).toBe(false);
    expect(result.ok === false && result.formError).toMatch(/試行回数/);
  });

  it("それ以外の失敗は ApiError", async () => {
    const api = clientResponding(() => json({}, 500));
    await expect(
      staffLogin(api, { email: "a@b.c", password: "x" }),
    ).rejects.toBeInstanceOf(ApiError);
  });
});

describe("getStaffMe", () => {
  it("200 ならスタッフを返し、トークンを付けて GET する", async () => {
    const calls: Call[] = [];
    const api = clientResponding(() => json({ data: staff }), calls);
    expect(await getStaffMe(api, "9|abc")).toEqual(staff);
    expect(calls[0].path).toBe("/api/admin/me");
    expect(new Headers(calls[0].init?.headers).get("Authorization")).toBe(
      "Bearer 9|abc",
    );
  });

  it.each([401, 403])("%i なら null", async (status) => {
    const api = clientResponding(() => json({}, status));
    expect(await getStaffMe(api, "9|abc")).toBeNull();
  });

  it("500 は ApiError", async () => {
    const api = clientResponding(() => json({}, 500));
    await expect(getStaffMe(api, "9|abc")).rejects.toBeInstanceOf(ApiError);
  });
});

describe("staffLogout", () => {
  it.each([204, 401, 403])("%i は成功として扱う", async (status) => {
    const calls: Call[] = [];
    const api = clientResponding(() => new Response(null, { status }), calls);
    await expect(staffLogout(api, "9|abc")).resolves.toBeUndefined();
    expect(calls[0].path).toBe("/api/admin/auth/logout");
    expect(calls[0].init?.method).toBe("POST");
  });

  it("500 は ApiError", async () => {
    const api = clientResponding(() => new Response(null, { status: 500 }));
    await expect(staffLogout(api, "9|abc")).rejects.toBeInstanceOf(ApiError);
  });
});
