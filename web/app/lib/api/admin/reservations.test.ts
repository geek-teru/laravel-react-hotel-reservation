import { describe, expect, it } from "vitest";

import { ApiError, type ApiClient } from "../client";
import {
  adminReservationQuery,
  countAdminReservations,
  getAdminReservation,
} from "./reservations";

const meta = (total: number) => ({
  current_page: 1,
  last_page: 1,
  per_page: 50,
  total,
  from: total ? 1 : null,
  to: total || null,
});

describe("adminReservationQuery", () => {
  it("空の値は付けない", () => {
    expect(adminReservationQuery({})).toBe("");
    expect(
      adminReservationQuery({ from: "2027-02-05", q: "", status: undefined }),
    ).toBe("?from=2027-02-05");
  });

  it("値をエンコードする", () => {
    expect(
      adminReservationQuery({ status: "confirmed", q: "山田", page: 2 }),
    ).toBe("?status=confirmed&q=%E5%B1%B1%E7%94%B0&page=2");
  });
});

describe("countAdminReservations", () => {
  it("meta.total を返し、条件とトークンを付けて GET する", async () => {
    const paths: string[] = [];
    let auth: string | null = null;
    const api: ApiClient = {
      fetch: async (path, init) => {
        paths.push(path);
        auth = new Headers(init?.headers).get("Authorization");
        return new Response(JSON.stringify({ data: [], meta: meta(3) }));
      },
      getJson: async () => {
        throw new Error("unused");
      },
    };
    expect(
      await countAdminReservations(api, "9|abc", {
        from: "2027-02-05",
        to: "2027-02-05",
        status: "confirmed",
      }),
    ).toBe(3);
    expect(paths[0]).toBe(
      "/api/admin/reservations?from=2027-02-05&to=2027-02-05&status=confirmed",
    );
    expect(auth).toBe("Bearer 9|abc");
  });

  it("失敗は ApiError（401 を含む）", async () => {
    const api: ApiClient = {
      fetch: async () => new Response(null, { status: 401 }),
      getJson: async () => {
        throw new Error("unused");
      },
    };
    await expect(
      countAdminReservations(api, "9|abc", {}),
    ).rejects.toMatchObject({ status: 401 });
    await expect(
      countAdminReservations(api, "9|abc", {}),
    ).rejects.toBeInstanceOf(ApiError);
  });
});

describe("getAdminReservation", () => {
  it("data を返し、予約番号をエンコードしてトークン付きで GET する", async () => {
    const paths: string[] = [];
    const api: ApiClient = {
      fetch: async (path) => {
        paths.push(path);
        return new Response(JSON.stringify({ data: { code: "HR1" } }));
      },
      getJson: async () => {
        throw new Error("unused");
      },
    };
    expect(await getAdminReservation(api, "9|abc", "HR1")).toEqual({
      code: "HR1",
    });
    await getAdminReservation(api, "9|abc", "a/b");
    expect(paths).toEqual([
      "/api/admin/reservations/HR1",
      "/api/admin/reservations/a%2Fb",
    ]);
  });

  it("404 は ApiError", async () => {
    const api: ApiClient = {
      fetch: async () => new Response(null, { status: 404 }),
      getJson: async () => {
        throw new Error("unused");
      },
    };
    await expect(getAdminReservation(api, "9|abc", "X")).rejects.toMatchObject({
      status: 404,
    });
  });
});
