import { describe, expect, it } from "vitest";

import { ApiError, type ApiClient } from "./client";
import {
  cancelReservation,
  createReservation,
  listReservations,
  parseListStatus,
  getReservation,
  translateReservationMessage,
  validateGuest,
  type CreateReservationInput,
} from "./reservations";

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

const input: CreateReservationInput = {
  plan_id: 7,
  room_type_id: 12,
  checkin: "2027-01-20",
  checkout: "2027-01-22",
  adults: 2,
  rooms: 1,
  guest_name: "山田 花子",
  guest_phone: "090-1234-5678",
  requests: null,
};

const reservation = { code: "R7K2M9QX", hotel: { id: 3, name: "宿" } };

describe("createReservation", () => {
  it("201 なら予約を返し、トークンと入力を送る", async () => {
    const calls: Call[] = [];
    const api = clientResponding(() => json({ data: reservation }, 201), calls);
    const res = await createReservation(api, "1|abc", input);
    expect(res).toEqual({ ok: true, reservation });
    expect(calls[0].path).toBe("/api/reservations");
    expect(calls[0].init?.method).toBe("POST");
    expect(new Headers(calls[0].init?.headers).get("Authorization")).toBe(
      "Bearer 1|abc",
    );
    expect(JSON.parse(String(calls[0].init?.body))).toEqual(input);
  });

  it("422 は項目ごとの日本語の文言にする", async () => {
    const api = clientResponding(() =>
      json(
        {
          errors: {
            guest_phone: ["The guest phone field format is invalid."],
            plan_id: ["予約できないプランです。"],
          },
        },
        422,
      ),
    );
    expect(await createReservation(api, "t", input)).toEqual({
      ok: false,
      reason: "invalid",
      errors: {
        guest_phone: "電話番号は半角の数字とハイフンで入力してください。",
        plan_id: "予約できないプランです。",
      },
    });
  });

  it("409 は満室として API の文言を返す", async () => {
    const api = clientResponding(() =>
      json({ message: "指定の日程は満室か、販売を終了しています。" }, 409),
    );
    expect(await createReservation(api, "t", input)).toEqual({
      ok: false,
      reason: "sold_out",
      message: "指定の日程は満室か、販売を終了しています。",
    });
  });

  it("401 は ApiError を投げる", async () => {
    const api = clientResponding(() => json({}, 401));
    await expect(createReservation(api, "t", input)).rejects.toEqual(
      new ApiError(401, "/api/reservations"),
    );
  });
});

describe("getReservation", () => {
  it("予約番号で取る", async () => {
    const calls: Call[] = [];
    const api = clientResponding(() => json({ data: reservation }), calls);
    expect(await getReservation(api, "t", "R7K2M9QX")).toEqual(reservation);
    expect(calls[0].path).toBe("/api/reservations/R7K2M9QX");
  });

  it("404 なら null", async () => {
    const api = clientResponding(() => json({}, 404));
    expect(await getReservation(api, "t", "NOPE")).toBeNull();
  });

  it("予約番号はパスに安全な形にする", async () => {
    const calls: Call[] = [];
    const api = clientResponding(() => json({}, 404), calls);
    await getReservation(api, "t", "../me");
    expect(calls[0].path).toBe("/api/reservations/..%2Fme");
  });
});

describe("translateReservationMessage", () => {
  it("英語の既定の文言を日本語にする", () => {
    expect(
      translateReservationMessage(
        "guest_name",
        "The guest name field is required.",
      ),
    ).toBe("宿泊者名を入力してください。");
    expect(
      translateReservationMessage(
        "requests",
        "The requests field must not be greater than 1000 characters.",
      ),
    ).toBe("ご要望は1000文字以内で入力してください。");
  });
});

describe("validateGuest", () => {
  it("正しい入力ならエラーなし", () => {
    expect(
      validateGuest({
        guest_name: "山田 花子",
        guest_phone: "090-1234-5678",
        requests: "",
      }),
    ).toEqual({});
  });

  it("未入力・形式・長さを確かめる", () => {
    expect(
      validateGuest({
        guest_name: "  ",
        guest_phone: "０９０",
        requests: "あ".repeat(1001),
      }),
    ).toEqual({
      guest_name: "宿泊者名を入力してください。",
      guest_phone: "電話番号は半角の数字とハイフンで入力してください。",
      requests: "ご要望は1000文字以内で入力してください。",
    });
    expect(
      validateGuest({ guest_name: "a", guest_phone: "", requests: "" }),
    ).toEqual({ guest_phone: "電話番号を入力してください。" });
  });
});

describe("listReservations", () => {
  const meta = {
    current_page: 2,
    last_page: 3,
    per_page: 10,
    total: 25,
    from: 11,
    to: 20,
  };

  it("status と page をクエリに付け、一覧と meta を返す", async () => {
    const calls: Call[] = [];
    const api = clientResponding(
      () => json({ data: [reservation], meta, links: {} }),
      calls,
    );
    expect(await listReservations(api, "1|abc", "past", 2)).toEqual({
      data: [reservation],
      meta,
    });
    expect(calls[0].path).toBe("/api/reservations?status=past&page=2");
    expect(new Headers(calls[0].init?.headers).get("Authorization")).toBe(
      "Bearer 1|abc",
    );
  });

  it("1ページ目は page を付けない", async () => {
    const calls: Call[] = [];
    const api = clientResponding(() => json({ data: [], meta }), calls);
    await listReservations(api, "t", "upcoming");
    expect(calls[0].path).toBe("/api/reservations?status=upcoming");
  });

  it("401 は ApiError を投げる", async () => {
    const api = clientResponding(() => json({}, 401));
    await expect(listReservations(api, "t", "upcoming")).rejects.toMatchObject({
      status: 401,
    });
  });
});

describe("parseListStatus", () => {
  it("知っている値はそのまま、それ以外は upcoming", () => {
    expect(parseListStatus("past")).toBe("past");
    expect(parseListStatus("cancelled")).toBe("cancelled");
    expect(parseListStatus("unknown")).toBe("upcoming");
    expect(parseListStatus(null)).toBe("upcoming");
  });
});

describe("cancelReservation", () => {
  it("200 なら予約を返し、POST で送る", async () => {
    const calls: Call[] = [];
    const api = clientResponding(() => json({ data: reservation }), calls);
    expect(await cancelReservation(api, "t", "R7K2M9QX")).toEqual({
      ok: true,
      reservation,
    });
    expect(calls[0].path).toBe("/api/reservations/R7K2M9QX/cancel");
    expect(calls[0].init?.method).toBe("POST");
  });

  it("409 なら API の理由を返す（英語なら既定の文言）", async () => {
    const message = "チェックイン当日以降はキャンセルできません。";
    expect(
      await cancelReservation(
        clientResponding(() => json({ message }, 409)),
        "t",
        "R1",
      ),
    ).toEqual({ ok: false, reason: "not_cancellable", message });
    expect(
      await cancelReservation(
        clientResponding(() => json({ message: "Conflict" }, 409)),
        "t",
        "R1",
      ),
    ).toEqual({
      ok: false,
      reason: "not_cancellable",
      message: "この予約はキャンセルできません。",
    });
  });

  it("404 は not_found、401 は ApiError", async () => {
    expect(
      await cancelReservation(
        clientResponding(() => json({}, 404)),
        "t",
        "R1",
      ),
    ).toEqual({ ok: false, reason: "not_found" });
    await expect(
      cancelReservation(
        clientResponding(() => json({}, 401)),
        "t",
        "R1",
      ),
    ).rejects.toBeInstanceOf(ApiError);
  });
});
