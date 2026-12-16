import { describe, expect, it } from "vitest";

import type { PlanAvailability } from "~/lib/api/hotels";

import {
  availabilityParams,
  findSelected,
  formatStayDate,
  hotelHref,
  parseReservationQuery,
} from "./reservation";

const full =
  "hotel_id=3&plan_id=7&room_type_id=12&checkin=2027-01-20&checkout=2027-01-22&adults=2&rooms=1";

describe("parseReservationQuery", () => {
  it("宿・プラン・客室・日程・人数・室数を読む", () => {
    expect(parseReservationQuery(new URLSearchParams(full))).toEqual({
      hotelId: 3,
      planId: 7,
      roomTypeId: 12,
      checkin: "2027-01-20",
      checkout: "2027-01-22",
      adults: 2,
      rooms: 1,
    });
  });

  it.each([
    ["hotel_id が無い", full.replace("hotel_id=3&", "")],
    ["数値でない", full.replace("plan_id=7", "plan_id=abc")],
    ["0", full.replace("adults=2", "adults=0")],
    ["日付の形が違う", full.replace("2027-01-20", "2027/01/20")],
  ])("%s なら null", (_, qs) => {
    expect(parseReservationQuery(new URLSearchParams(qs))).toBeNull();
  });
});

describe("availabilityParams / hotelHref", () => {
  const query = parseReservationQuery(new URLSearchParams(full))!;

  it("空室照会のクエリは日程・人数・室数だけ", () => {
    expect(availabilityParams(query).toString()).toBe(
      "checkin=2027-01-20&checkout=2027-01-22&adults=2&rooms=1",
    );
  });

  it("宿詳細へ日程を引き継いで戻る", () => {
    expect(hotelHref(query)).toBe(
      "/hotels/3?checkin=2027-01-20&checkout=2027-01-22&adults=2&rooms=1",
    );
  });
});

describe("findSelected", () => {
  const item = (planId: number, roomTypeId: number) =>
    ({
      plan: { id: planId },
      room_type: { id: roomTypeId },
    }) as unknown as PlanAvailability;

  it("プランと客室タイプが一致するものを返す", () => {
    const items = [item(7, 11), item(7, 12), item(8, 12)];
    expect(findSelected(items, { planId: 7, roomTypeId: 12 })).toBe(items[1]);
  });

  it("無ければ null", () => {
    expect(findSelected([item(7, 11)], { planId: 7, roomTypeId: 12 })).toBe(
      null,
    );
  });
});

describe("formatStayDate", () => {
  it("年月日と曜日にする", () => {
    expect(formatStayDate("2027-01-20")).toBe("2027年1月20日（水）");
  });

  it("形が違えばそのまま", () => {
    expect(formatStayDate("tomorrow")).toBe("tomorrow");
  });
});
