import { describe, expect, it } from "vitest";

import {
  addDays,
  canonicalSearch,
  destinationValue,
  nightsBetween,
  pageWindow,
  parseSearchQuery,
  searchHref,
  stayQuery,
  todayInTokyo,
  toSearchParams,
  withQuery,
} from "./search-params";

const params = (s: string) => new URLSearchParams(s);

describe("parseSearchQuery", () => {
  it("API と同じ名前のクエリだけを取り出し、空の値と前後の空白を捨てる", () => {
    expect(
      parseSearchQuery(
        params(
          "prefecture=京都府&checkin=2027-01-20&adults=%202%20&min_price=&foo=bar",
        ),
      ),
    ).toEqual({ prefecture: "京都府", checkin: "2027-01-20", adults: "2" });
  });

  it("destination を prefecture / area に分け、元の prefecture / area より優先する", () => {
    expect(
      parseSearchQuery(params("prefecture=東京都&destination=京都府/嵐山")),
    ).toEqual({ prefecture: "京都府", area: "嵐山" });
    expect(parseSearchQuery(params("destination=京都府"))).toEqual({
      prefecture: "京都府",
    });
  });

  it("destination が空なら（「すべてのエリア」）エリアの条件を外す", () => {
    expect(
      parseSearchQuery(params("prefecture=京都府&area=嵐山&destination=")),
    ).toEqual({});
  });

  it("page=1 は持たない", () => {
    expect(parseSearchQuery(params("page=1&sort=price_asc"))).toEqual({
      sort: "price_asc",
    });
  });
});

describe("toSearchParams / searchHref", () => {
  it("決まった並びで、空の値と page=1 を省く", () => {
    expect(
      toSearchParams({
        page: "1",
        sort: "price_asc",
        prefecture: "京都府",
        area: "",
        adults: "2",
      }).toString(),
    ).toBe("prefecture=%E4%BA%AC%E9%83%BD%E5%BA%9C&adults=2&sort=price_asc");
  });

  it("条件が無ければ /search だけ", () => {
    expect(searchHref({})).toBe("/search");
    expect(searchHref({ page: "3" })).toBe("/search?page=3");
  });

  it("parse → toSearchParams で条件が保たれる", () => {
    const q = {
      prefecture: "沖縄県",
      area: "恩納村",
      checkin: "2027-02-01",
      checkout: "2027-02-03",
      adults: "3",
      rooms: "2",
      hotel_type: "hotel",
      min_price: "10000",
      max_price: "90000",
      sort: "price_desc",
      page: "2",
    };
    expect(parseSearchQuery(toSearchParams(q))).toEqual(q);
  });
});

describe("withQuery", () => {
  it("変えた項目を上書きし、page を 1 ページ目に戻す", () => {
    expect(
      withQuery({ prefecture: "京都府", page: "3" }, { sort: "price_asc" }),
    ).toEqual({ prefecture: "京都府", sort: "price_asc" });
  });

  it("page を指定したら残す。undefined・空は消す", () => {
    expect(
      withQuery(
        { prefecture: "京都府", hotel_type: "ryokan" },
        {
          page: "2",
          hotel_type: undefined,
          prefecture: "",
        },
      ),
    ).toEqual({ page: "2" });
  });
});

describe("canonicalSearch", () => {
  it("正規の形なら null", () => {
    expect(canonicalSearch(params("adults=2&sort=price_asc"))).toBeNull();
    expect(canonicalSearch(params(""))).toBeNull();
  });

  it("フォーム送信の空の値・destination・並びの違いを正規の形にする", () => {
    expect(
      canonicalSearch(
        params("destination=京都府&checkin=&checkout=&adults=2&rooms=1"),
      ),
    ).toBe("prefecture=%E4%BA%AC%E9%83%BD%E5%BA%9C&adults=2&rooms=1");
    expect(canonicalSearch(params("sort=price_asc&adults=2"))).toBe(
      "adults=2&sort=price_asc",
    );
  });
});

describe("stayQuery", () => {
  it("日程・人数・室数だけを残す", () => {
    expect(
      stayQuery({
        prefecture: "京都府",
        checkin: "2027-01-20",
        checkout: "2027-01-21",
        adults: "2",
        sort: "price_asc",
      }),
    ).toEqual({ checkin: "2027-01-20", checkout: "2027-01-21", adults: "2" });
  });
});

describe("destinationValue", () => {
  it("エリアがあれば「都道府県/エリア」", () => {
    expect(destinationValue("京都府", "嵐山")).toBe("京都府/嵐山");
    expect(destinationValue("京都府")).toBe("京都府");
  });
});

describe("nightsBetween", () => {
  it("泊数を返す。読めない・逆順なら null", () => {
    expect(nightsBetween("2027-01-30", "2027-02-02")).toBe(3);
    expect(nightsBetween("2027-01-30", "2027-01-30")).toBeNull();
    expect(nightsBetween("x", "2027-01-30")).toBeNull();
  });
});

describe("todayInTokyo", () => {
  it("日本時間の日付を返す（UTC 15時以降は翌日）", () => {
    expect(todayInTokyo(new Date("2026-12-16T14:59:00Z"))).toBe("2026-12-16");
    expect(todayInTokyo(new Date("2026-12-16T15:00:00Z"))).toBe("2026-12-17");
  });
});

describe("addDays", () => {
  it("月末・年末・うるう年をまたいで日付を足す", () => {
    expect(addDays("2027-02-05", 1)).toBe("2027-02-06");
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2028-02-28", 1)).toBe("2028-02-29");
    expect(addDays("2027-03-01", -1)).toBe("2027-02-28");
  });
});

describe("pageWindow", () => {
  it("1ページなら何も出さない", () => {
    expect(pageWindow(1, 1)).toEqual([]);
  });

  it("少なければ全部出す", () => {
    expect(pageWindow(1, 3)).toEqual([1, 2, 3]);
    expect(pageWindow(2, 5)).toEqual([1, 2, 3, 4, 5]);
  });

  it("離れたところは gap にする", () => {
    expect(pageWindow(5, 10)).toEqual([1, "gap", 4, 5, 6, "gap", 10]);
    expect(pageWindow(1, 10)).toEqual([1, 2, "gap", 10]);
    expect(pageWindow(10, 10)).toEqual([1, "gap", 9, 10]);
  });
});
