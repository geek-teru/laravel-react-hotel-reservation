import { describe, expect, it } from "vitest";

import {
  adminReservationsHref,
  formatAdminDate,
  parseAdminReservationFilter,
} from "./admin-reservations";

const TODAY = "2027-02-09";
const parse = (query: string) =>
  parseAdminReservationFilter(new URLSearchParams(query), TODAY);

describe("parseAdminReservationFilter", () => {
  it("クエリが無ければ今日から 30 日（今日を含む）", () => {
    expect(parse("")).toEqual({
      from: "2027-02-09",
      to: "2027-03-10",
      status: undefined,
      q: undefined,
      page: 1,
    });
  });

  it("指定した条件をそのまま使う", () => {
    expect(
      parse("from=2027-01-01&to=2027-01-31&status=cancelled&q=+山田+&page=3"),
    ).toEqual({
      from: "2027-01-01",
      to: "2027-01-31",
      status: "cancelled",
      q: "山田",
      page: 3,
    });
  });

  it("空の from / to は指定なし、形の違う日付は既定値", () => {
    expect(parse("from=&to=")).toMatchObject({
      from: undefined,
      to: undefined,
    });
    expect(parse("from=2027-02-30&to=abc")).toMatchObject({
      from: "2027-02-09",
      to: "2027-03-10",
    });
  });

  it("from が to より後なら入れ替える", () => {
    expect(parse("from=2027-03-01&to=2027-02-01")).toMatchObject({
      from: "2027-02-01",
      to: "2027-03-01",
    });
  });

  it("不正な状態・ページ・空の検索語は無視する", () => {
    expect(parse("status=upcoming&page=0&q=+")).toMatchObject({
      status: undefined,
      page: 1,
      q: undefined,
    });
    expect(parse("page=abc").page).toBe(1);
    expect(parse(`q=${"a".repeat(150)}`).q).toHaveLength(100);
  });
});

describe("adminReservationsHref", () => {
  it("from / to は空でも残し、page=1 は付けない", () => {
    expect(adminReservationsHref({ page: 1 })).toBe(
      "/admin/reservations?from=&to=",
    );
    expect(
      adminReservationsHref({
        from: "2027-02-09",
        to: "2027-03-10",
        status: "confirmed",
        q: "HR",
        page: 2,
      }),
    ).toBe(
      "/admin/reservations?from=2027-02-09&to=2027-03-10&status=confirmed&q=HR&page=2",
    );
  });

  it("読み直すと同じ条件になる", () => {
    const filter = {
      from: undefined,
      to: "2027-03-10",
      status: "cancelled" as const,
      q: "山田 花子",
      page: 4,
    };
    const href = adminReservationsHref(filter);
    expect(
      parseAdminReservationFilter(
        new URL(href, "http://localhost").searchParams,
        TODAY,
      ),
    ).toEqual(filter);
  });
});

describe("formatAdminDate", () => {
  it("曜日付きの YYYY/MM/DD にする", () => {
    expect(formatAdminDate("2027-02-09")).toBe("2027/02/09（火）");
    expect(formatAdminDate("abc")).toBe("abc");
  });
});
