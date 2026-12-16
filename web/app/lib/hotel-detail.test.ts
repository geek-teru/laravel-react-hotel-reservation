import { describe, expect, it } from "vitest";

import type { PlanAvailability, RoomType } from "~/lib/api/hotels";

import { reservationHref, roomSpec } from "./hotel-detail";

const room = (patch: Partial<RoomType>): RoomType => ({
  id: 1,
  name: "和室",
  description: null,
  capacity_min: 2,
  capacity_max: 3,
  size_sqm: 45,
  bed_type: "ツイン",
  image_url: null,
  ...patch,
});

describe("roomSpec", () => {
  it("定員の幅・広さ・ベッドを並べる", () => {
    expect(roomSpec(room({}))).toBe("2〜3名 / 45㎡ / ツイン");
  });

  it("定員が同じなら1つ、広さ・ベッドが無ければ省く", () => {
    expect(
      roomSpec(
        room({
          capacity_min: 2,
          capacity_max: 2,
          size_sqm: null,
          bed_type: null,
        }),
      ),
    ).toBe("2名");
  });
});

describe("reservationHref", () => {
  it("宿・プラン・客室・日程・人数・室数を付けた /reservations/new", () => {
    const item = {
      plan: { id: 7 },
      room_type: { id: 12 },
    } as unknown as PlanAvailability;
    expect(
      reservationHref(3, item, {
        checkin: "2027-01-20",
        checkout: "2027-01-22",
        nights: 2,
        adults: 2,
        rooms: 1,
      }),
    ).toBe(
      "/reservations/new?hotel_id=3&plan_id=7&room_type_id=12&checkin=2027-01-20&checkout=2027-01-22&adults=2&rooms=1",
    );
  });
});
