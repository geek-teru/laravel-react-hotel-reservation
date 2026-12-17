import { describe, expect, it } from "vitest";

import {
  addMonths,
  datesInMessages,
  formatMonth,
  monthRange,
  monthWeeks,
  parseMonth,
  weekdayOf,
} from "./admin-calendar";

describe("parseMonth", () => {
  it("YYYY-MM はそのまま、不正・無しは今月", () => {
    expect(parseMonth("2027-02", "2026-12-17")).toBe("2027-02");
    expect(parseMonth("2027-13", "2026-12-17")).toBe("2026-12");
    expect(parseMonth("2027-2", "2026-12-17")).toBe("2026-12");
    expect(parseMonth(null, "2026-12-17")).toBe("2026-12");
  });
});

describe("addMonths", () => {
  it("年をまたぐ", () => {
    expect(addMonths("2026-12", 1)).toBe("2027-01");
    expect(addMonths("2027-01", -1)).toBe("2026-12");
  });
});

describe("monthRange", () => {
  it("末日（うるう年を含む）", () => {
    expect(monthRange("2027-02")).toEqual({
      from: "2027-02-01",
      to: "2027-02-28",
    });
    expect(monthRange("2028-02").to).toBe("2028-02-29");
    expect(monthRange("2026-12").to).toBe("2026-12-31");
  });
});

describe("monthWeeks", () => {
  it("日曜始まりで、月の外は null", () => {
    // 2027-02-01 は月曜
    expect(weekdayOf("2027-02-01")).toBe(1);
    const weeks = monthWeeks("2027-02");
    expect(weeks).toHaveLength(5);
    expect(weeks[0]).toEqual([
      null,
      "2027-02-01",
      "2027-02-02",
      "2027-02-03",
      "2027-02-04",
      "2027-02-05",
      "2027-02-06",
    ]);
    expect(weeks[4]).toEqual([
      "2027-02-28",
      null,
      null,
      null,
      null,
      null,
      null,
    ]);
  });
});

describe("formatMonth / datesInMessages", () => {
  it("表示用の月", () => {
    expect(formatMonth("2027-02")).toBe("2027年2月");
  });

  it("文言の中の日付を重複なしで並べる", () => {
    expect(
      datesInMessages([
        "2027-02-10 は予約が2室あるため、2室より少なくできません。",
        "2027-02-03 は予約が1室あるため、1室より少なくできません。",
        "2027-02-10 は…",
      ]),
    ).toEqual(["2027-02-03", "2027-02-10"]);
  });
});
