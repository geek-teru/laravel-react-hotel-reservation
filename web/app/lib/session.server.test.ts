import { describe, expect, it } from "vitest";

import {
  commitLogin,
  createSessionStorage,
  destroyLogin,
  getUserToken,
  loginPath,
  requireMember,
  safeRedirect,
  SESSION_MAX_AGE_SECONDS,
} from "./session.server";

const storage = createSessionStorage(
  { SESSION_SECRET: "test-secret" },
  { production: false },
);

const requestWithCookie = (url: string, setCookie?: string) =>
  new Request(url, {
    headers: setCookie ? { Cookie: setCookie.split(";")[0] } : {},
  });

describe("safeRedirect", () => {
  it.each([
    ["/mypage", "/mypage"],
    ["/hotels/1?checkin=2027-01-20", "/hotels/1?checkin=2027-01-20"],
    ["//evil.example.com", "/"],
    ["/\\evil.example.com", "/"],
    ["https://evil.example.com", "/"],
    ["mypage", "/"],
    ["/a\nb", "/"],
    [
      "/search?prefecture=京都府",
      "/search?prefecture=%E4%BA%AC%E9%83%BD%E5%BA%9C",
    ],
    ["/%2F%2Fevil.example.com", "/%2F%2Fevil.example.com"],
    ["", "/"],
    [null, "/"],
    [undefined, "/"],
  ])("%j → %j", (input, expected) => {
    expect(safeRedirect(input)).toBe(expected);
  });

  it("fallback を指定できる", () => {
    expect(safeRedirect("//x", "/mypage")).toBe("/mypage");
  });
});

describe("loginPath", () => {
  it("戻り先をクエリに付ける", () => {
    expect(loginPath("/hotels/1?adults=2")).toBe(
      "/login?redirectTo=%2Fhotels%2F1%3Fadults%3D2",
    );
  });
  it("戻り先がトップ・不正なら付けない", () => {
    expect(loginPath("/")).toBe("/login");
    expect(loginPath("//evil")).toBe("/login");
    expect(loginPath()).toBe("/login");
  });
});

describe("createSessionStorage", () => {
  it("本番で SESSION_SECRET が無ければ例外", () => {
    expect(() => createSessionStorage({}, { production: true })).toThrow(
      /SESSION_SECRET/,
    );
  });

  it("Cookie の属性（本番）", async () => {
    const prod = createSessionStorage(
      { SESSION_SECRET: "s" },
      { production: true },
    );
    const cookie = await commitLogin(
      prod,
      new Request("https://example.com/"),
      "1|abc",
    );
    expect(cookie).toMatch(/^__session=/);
    expect(cookie).toContain("HttpOnly");
    expect(cookie).toContain("Secure");
    expect(cookie).toContain("SameSite=Lax");
    expect(cookie).toContain("Path=/");
    expect(cookie).toContain(`Max-Age=${SESSION_MAX_AGE_SECONDS}`);
  });

  it("ローカルでは Secure を付けない", async () => {
    const cookie = await commitLogin(
      storage,
      new Request("http://localhost/"),
      "1|abc",
    );
    expect(cookie).not.toContain("Secure");
  });
});

describe("セッションのトークン", () => {
  it("保存したトークンを読み出せる", async () => {
    const cookie = await commitLogin(
      storage,
      new Request("http://localhost/"),
      "1|token",
    );
    const req = requestWithCookie("http://localhost/", cookie);
    expect(await getUserToken(storage, req)).toBe("1|token");
  });

  it("別の鍵で署名した Cookie は読まない", async () => {
    const other = createSessionStorage(
      { SESSION_SECRET: "other" },
      { production: false },
    );
    const cookie = await commitLogin(
      other,
      new Request("http://localhost/"),
      "1|token",
    );
    const req = requestWithCookie("http://localhost/", cookie);
    expect(await getUserToken(storage, req)).toBeNull();
  });

  it("破棄すると Max-Age=0 / 過去の Expires になる", async () => {
    const cookie = await destroyLogin(
      storage,
      new Request("http://localhost/"),
    );
    expect(cookie).toMatch(/Expires=Thu, 01 Jan 1970/);
  });
});

describe("requireMember", () => {
  it("未ログインなら今の URL を戻り先にしてログインへ", async () => {
    const req = new Request("http://localhost/reservations/new?plan=1");
    const thrown = await requireMember(storage, req).catch((e: unknown) => e);
    expect(thrown).toBeInstanceOf(Response);
    const res = thrown as Response;
    expect(res.status).toBe(302);
    expect(res.headers.get("Location")).toBe(
      "/login?redirectTo=%2Freservations%2Fnew%3Fplan%3D1",
    );
  });

  it("ログイン中ならトークンを返す", async () => {
    const cookie = await commitLogin(
      storage,
      new Request("http://localhost/"),
      "1|token",
    );
    const req = requestWithCookie("http://localhost/mypage", cookie);
    expect(await requireMember(storage, req)).toBe("1|token");
  });
});
