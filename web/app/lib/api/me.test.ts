import { describe, expect, it } from "vitest";

import { ApiError, type ApiClient } from "./client";
import {
  translateMeMessage,
  updateMe,
  updatePassword,
  validateProfile,
} from "./me";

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
  email: "hanako@example.com",
  phone: "090-1234-5678",
};

describe("updateMe", () => {
  it("200 なら会員を返し、トークンと入力を PATCH で送る", async () => {
    const calls: Call[] = [];
    const api = clientResponding(() => json({ data: member }), calls);
    const input = { name: "山田 花子", phone: "090-1234-5678" };
    expect(await updateMe(api, "1|abc", input)).toEqual({ ok: true, member });
    expect(calls[0].path).toBe("/api/me");
    expect(calls[0].init?.method).toBe("PATCH");
    expect(new Headers(calls[0].init?.headers).get("Authorization")).toBe(
      "Bearer 1|abc",
    );
    expect(JSON.parse(String(calls[0].init?.body))).toEqual(input);
  });

  it("422 なら項目ごとの日本語の文言を返す", async () => {
    const api = clientResponding(() =>
      json(
        {
          errors: {
            name: ["The name field is required."],
            phone: ["The phone field format is invalid."],
          },
        },
        422,
      ),
    );
    expect(await updateMe(api, "t", { name: "", phone: "abc" })).toEqual({
      ok: false,
      errors: {
        name: "お名前を入力してください。",
        phone: "電話番号は半角の数字とハイフンで入力してください。",
      },
    });
  });

  it("401 は ApiError を投げる", async () => {
    const api = clientResponding(() => json({}, 401));
    await expect(
      updateMe(api, "t", { name: "a", phone: null }),
    ).rejects.toMatchObject({ status: 401 });
    await expect(
      updateMe(api, "t", { name: "a", phone: null }),
    ).rejects.toBeInstanceOf(ApiError);
  });
});

describe("updatePassword", () => {
  const input = {
    current_password: "old-password",
    password: "new-password",
    password_confirmation: "new-password",
  };

  it("204 なら ok を返し、PUT で送る", async () => {
    const calls: Call[] = [];
    const api = clientResponding(
      () => new Response(null, { status: 204 }),
      calls,
    );
    expect(await updatePassword(api, "t", input)).toEqual({ ok: true });
    expect(calls[0].path).toBe("/api/me/password");
    expect(calls[0].init?.method).toBe("PUT");
    expect(JSON.parse(String(calls[0].init?.body))).toEqual(input);
  });

  it("422 なら日本語の文言を返す", async () => {
    const api = clientResponding(() =>
      json(
        {
          errors: {
            current_password: ["The password is incorrect."],
            password: ["The password field confirmation does not match."],
          },
        },
        422,
      ),
    );
    expect(await updatePassword(api, "t", input)).toEqual({
      ok: false,
      errors: {
        current_password: "現在のパスワードが正しくありません。",
        password: "確認用のパスワードが一致しません。",
      },
    });
  });

  it("500 は ApiError を投げる", async () => {
    const api = clientResponding(() => json({}, 500));
    await expect(updatePassword(api, "t", input)).rejects.toBeInstanceOf(
      ApiError,
    );
  });
});

describe("translateMeMessage", () => {
  it("Laravel の既定の文言を日本語にする", () => {
    expect(
      translateMeMessage(
        "password",
        "The password field must be at least 8 characters.",
      ),
    ).toBe("新しいパスワードは8文字以上で入力してください。");
    expect(
      translateMeMessage(
        "password",
        "The password field and current password must be different.",
      ),
    ).toBe("新しいパスワードは現在のパスワードと別のものにしてください。");
    expect(
      translateMeMessage(
        "phone",
        "The phone field must not be greater than 20 characters.",
      ),
    ).toBe("電話番号は20文字以内で入力してください。");
  });

  it("日本語の文言はそのまま返す", () => {
    expect(translateMeMessage("name", "お名前が長すぎます。")).toBe(
      "お名前が長すぎます。",
    );
  });
});

describe("validateProfile", () => {
  it("正しい入力ならエラーなし（電話番号は空でよい）", () => {
    expect(validateProfile({ name: "山田", phone: null })).toEqual({});
    expect(
      validateProfile({ name: "山田", phone: "+81 (90) 1234-5678" }),
    ).toEqual({});
  });

  it("名前の空・長すぎ、電話番号の形式・長さを検出する", () => {
    expect(validateProfile({ name: " ", phone: "abc" })).toEqual({
      name: "お名前を入力してください。",
      phone: "電話番号は半角の数字とハイフンで入力してください。",
    });
    expect(
      validateProfile({ name: "あ".repeat(256), phone: "0".repeat(21) }),
    ).toEqual({
      name: "お名前は255文字以内で入力してください。",
      phone: "電話番号は20文字以内で入力してください。",
    });
  });
});
