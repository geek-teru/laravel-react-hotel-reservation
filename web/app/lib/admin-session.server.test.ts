import { describe, expect, it } from "vitest";

import {
  adminLoginPath,
  commitStaffLogin,
  createAdminSessionStorage,
  destroyStaffLogin,
  getStaffToken,
  requireStaff,
  safeAdminRedirect,
} from "./admin-session.server";
import { createSessionStorage, getUserToken } from "./session.server";

const storage = createAdminSessionStorage(
  { SESSION_SECRET: "test-secret" },
  { production: false },
);

const requestWithCookie = (url: string, setCookie?: string) =>
  new Request(url, {
    headers: setCookie ? { Cookie: setCookie.split(";")[0] } : {},
  });

describe("safeAdminRedirect", () => {
  it.each([
    ["/admin", "/admin/dashboard"],
    ["/admin/dashboard", "/admin/dashboard"],
    [
      "/admin/reservations?from=2027-02-05",
      "/admin/reservations?from=2027-02-05",
    ],
    ["/admin/login", "/admin/dashboard"],
    ["/admin/logout", "/admin/dashboard"],
    ["/administrator", "/admin/dashboard"],
    ["/mypage", "/admin/dashboard"],
    ["//evil.example.com", "/admin/dashboard"],
    ["https://evil.example.com/admin", "/admin/dashboard"],
    [null, "/admin/dashboard"],
  ])("%s → %s", (input, expected) => {
    expect(safeAdminRedirect(input)).toBe(expected);
  });
});

describe("adminLoginPath", () => {
  it("戻り先が既定（ダッシュボード）なら付けない", () => {
    expect(adminLoginPath("/admin/dashboard")).toBe("/admin/login");
    expect(adminLoginPath("/admin")).toBe("/admin/login");
    expect(adminLoginPath()).toBe("/admin/login");
  });

  it("管理画面の別のページなら redirectTo を付ける", () => {
    expect(adminLoginPath("/admin/plans")).toBe(
      "/admin/login?redirectTo=%2Fadmin%2Fplans",
    );
  });
});

describe("スタッフのセッション", () => {
  it("Cookie は __admin_session、path=/admin、HttpOnly、SameSite=Lax", async () => {
    const cookie = await commitStaffLogin(
      storage,
      new Request("http://localhost/admin/login"),
      "9|staff",
    );
    expect(cookie).toMatch(/^__admin_session=/);
    expect(cookie).toContain("Path=/admin");
    expect(cookie).toContain("HttpOnly");
    expect(cookie).toContain("SameSite=Lax");
    expect(cookie).not.toContain("Secure");
  });

  it("本番では Secure を付け、SESSION_SECRET が無ければエラー", async () => {
    const prod = createAdminSessionStorage(
      { SESSION_SECRET: "s" },
      { production: true },
    );
    const cookie = await commitStaffLogin(
      prod,
      new Request("https://example.com/admin/login"),
      "9|staff",
    );
    expect(cookie).toContain("Secure");
    expect(() => createAdminSessionStorage({}, { production: true })).toThrow(
      /SESSION_SECRET/,
    );
  });

  it("保存したトークンを読み出せ、会員のセッションとは混ざらない", async () => {
    const cookie = await commitStaffLogin(
      storage,
      new Request("http://localhost/admin/login"),
      "9|staff",
    );
    const request = requestWithCookie("http://localhost/admin", cookie);
    expect(await getStaffToken(storage, request)).toBe("9|staff");

    const memberStorage = createSessionStorage(
      { SESSION_SECRET: "test-secret" },
      { production: false },
    );
    expect(await getUserToken(memberStorage, request)).toBeNull();
  });

  it("破棄すると期限切れの Cookie を返す", async () => {
    const cookie = await destroyStaffLogin(
      storage,
      new Request("http://localhost/admin"),
    );
    expect(cookie).toMatch(/^__admin_session=;/);
    expect(cookie).toContain("Expires=Thu, 01 Jan 1970");
  });
});

describe("requireStaff", () => {
  it("未ログインなら管理画面のログインへ（戻り先付き）", async () => {
    const result = await requireStaff(
      storage,
      new Request("http://localhost/admin/plans?page=2"),
    ).catch((e: unknown) => e);
    expect(result).toBeInstanceOf(Response);
    const res = result as Response;
    expect(res.status).toBe(302);
    expect(res.headers.get("Location")).toBe(
      "/admin/login?redirectTo=%2Fadmin%2Fplans%3Fpage%3D2",
    );
  });

  it("ログイン中ならトークンを返す", async () => {
    const cookie = await commitStaffLogin(
      storage,
      new Request("http://localhost/admin/login"),
      "9|staff",
    );
    expect(
      await requireStaff(
        storage,
        requestWithCookie("http://localhost/admin", cookie),
      ),
    ).toBe("9|staff");
  });
});
