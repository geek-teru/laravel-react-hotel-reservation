import { describe, expect, it } from "vitest";

import { ApiError, type ApiClient } from "./client";
import {
  getHotel,
  groupAreasByPrefecture,
  groupAvailabilityByPlan,
  listAreas,
  listPlanAvailability,
  searchHotels,
  toFieldErrors,
  type PlanAvailability,
} from "./hotels";

const clientResponding = (
  respond: (path: string) => Response,
  calls: string[] = [],
): ApiClient => ({
  fetch: async (path) => {
    calls.push(path);
    return respond(path);
  },
  getJson: async <T>(path: string) => {
    calls.push(path);
    return (await respond(path).json()) as T;
  },
});

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });

describe("searchHotels", () => {
  it("クエリを付けて /api/hotels を呼び、data と meta を返す", async () => {
    const calls: string[] = [];
    const api = clientResponding(
      () =>
        json({
          data: [{ id: 1, name: "宿" }],
          links: {},
          meta: { current_page: 1, last_page: 1, per_page: 20, total: 1 },
        }),
      calls,
    );
    const res = await searchHotels(
      api,
      new URLSearchParams("prefecture=京都府&adults=2"),
    );
    expect(calls).toEqual([
      "/api/hotels?prefecture=%E4%BA%AC%E9%83%BD%E5%BA%9C&adults=2",
    ]);
    expect(res).toEqual({
      ok: true,
      result: {
        data: [{ id: 1, name: "宿" }],
        meta: { current_page: 1, last_page: 1, per_page: 20, total: 1 },
      },
    });
  });

  it("条件が無ければクエリを付けない", async () => {
    const calls: string[] = [];
    const api = clientResponding(
      () => json({ data: [], meta: { current_page: 1, last_page: 1 } }),
      calls,
    );
    await searchHotels(api, new URLSearchParams());
    expect(calls).toEqual(["/api/hotels"]);
  });

  it("422 は項目ごとのエラーとして返す", async () => {
    const api = clientResponding(() =>
      json(
        {
          message: "invalid",
          errors: {
            checkin: [
              "The checkin field must be a date after or equal to today.",
            ],
            checkout: ["泊数は14泊までです。"],
          },
        },
        422,
      ),
    );
    await expect(
      searchHotels(api, new URLSearchParams("checkin=2000-01-01")),
    ).resolves.toEqual({
      ok: false,
      errors: {
        checkin: "チェックイン日は今日以降の日付を指定してください。",
        checkout: "泊数は14泊までです。",
      },
    });
  });

  it("422 以外の失敗は ApiError を投げる", async () => {
    const api = clientResponding(() => json({ message: "error" }, 500));
    await expect(searchHotels(api, new URLSearchParams())).rejects.toThrow(
      ApiError,
    );
  });
});

describe("toFieldErrors", () => {
  it("項目ごとに先頭の1件を取り、英語の文言は日本語に置き換える", () => {
    expect(
      toFieldErrors({
        rooms: ["The rooms field must be less than or equal to adults.", "x"],
        max_price: ["上限は下限以上にしてください。"],
        unknown: ["Something wrong."],
        empty: [],
      }),
    ).toEqual({
      rooms: "室数は1〜5室で、大人の人数以下にしてください。",
      max_price: "上限は下限以上にしてください。",
      unknown: "指定が正しくありません。",
    });
  });
});

describe("listAreas / groupAreasByPrefecture", () => {
  it("エリア一覧を取り、都道府県ごとにまとめる", async () => {
    const api = clientResponding(() =>
      json({
        data: [
          { prefecture: "京都府", area: "嵐山", hotel_count: 2 },
          { prefecture: "京都府", area: "祇園", hotel_count: 1 },
          { prefecture: "沖縄県", area: "恩納村", hotel_count: 3 },
        ],
      }),
    );
    const areas = await listAreas(api);
    expect(groupAreasByPrefecture(areas)).toEqual([
      {
        prefecture: "京都府",
        areas: [
          { prefecture: "京都府", area: "嵐山", hotel_count: 2 },
          { prefecture: "京都府", area: "祇園", hotel_count: 1 },
        ],
      },
      {
        prefecture: "沖縄県",
        areas: [{ prefecture: "沖縄県", area: "恩納村", hotel_count: 3 }],
      },
    ]);
  });
});

describe("getHotel", () => {
  it("/api/hotels/{id} を呼び、data を返す", async () => {
    const calls: string[] = [];
    const api = clientResponding(
      () => json({ data: { id: 3, name: "宿" } }),
      calls,
    );
    await expect(getHotel(api, 3)).resolves.toEqual({ id: 3, name: "宿" });
    expect(calls).toEqual(["/api/hotels/3"]);
  });

  it("404 は null を返す", async () => {
    const api = clientResponding(() => json({ message: "Not Found" }, 404));
    await expect(getHotel(api, 999)).resolves.toBeNull();
  });

  it("404 以外の失敗は ApiError を投げる", async () => {
    const api = clientResponding(() => json({ message: "error" }, 500));
    await expect(getHotel(api, 1)).rejects.toThrow(ApiError);
  });
});

describe("listPlanAvailability", () => {
  const meta = {
    checkin: "2027-01-20",
    checkout: "2027-01-22",
    nights: 2,
    adults: 2,
    rooms: 1,
  };

  it("日程を付けて /api/hotels/{id}/plans を呼び、data と meta を返す", async () => {
    const calls: string[] = [];
    const api = clientResponding(() => json({ data: [], meta }), calls);
    await expect(
      listPlanAvailability(
        api,
        5,
        new URLSearchParams("checkin=2027-01-20&checkout=2027-01-22"),
      ),
    ).resolves.toEqual({ ok: true, data: [], meta });
    expect(calls).toEqual([
      "/api/hotels/5/plans?checkin=2027-01-20&checkout=2027-01-22",
    ]);
  });

  it("422 は項目ごとのエラーとして返す", async () => {
    const api = clientResponding(() =>
      json({ errors: { checkout: ["The checkout field is required."] } }, 422),
    );
    await expect(
      listPlanAvailability(api, 5, new URLSearchParams("checkin=2027-01-20")),
    ).resolves.toEqual({
      ok: false,
      errors: {
        checkout:
          "チェックアウト日はチェックイン日より後の日付を、チェックイン日と一緒に指定してください。",
      },
    });
  });

  it("404 などの失敗は ApiError を投げる", async () => {
    const api = clientResponding(() => json({ message: "Not Found" }, 404));
    await expect(
      listPlanAvailability(api, 5, new URLSearchParams()),
    ).rejects.toThrow(ApiError);
  });
});

describe("groupAvailabilityByPlan", () => {
  const item = (planId: number, roomTypeId: number): PlanAvailability =>
    ({
      plan: { id: planId, name: `プラン${planId}` },
      room_type: { id: roomTypeId, name: `客室${roomTypeId}` },
      total_price: 10000,
      remaining_rooms: 5,
      nightly_prices: [],
    }) as unknown as PlanAvailability;

  it("プランごとにまとめ、最初に出てきた順を保つ", () => {
    const groups = groupAvailabilityByPlan([
      item(2, 10),
      item(1, 10),
      item(2, 11),
    ]);
    expect(groups.map((g) => g.plan.id)).toEqual([2, 1]);
    expect(groups[0].rooms.map((r) => r.room_type.id)).toEqual([10, 11]);
    expect(groups[1].rooms.map((r) => r.room_type.id)).toEqual([10]);
  });
});
