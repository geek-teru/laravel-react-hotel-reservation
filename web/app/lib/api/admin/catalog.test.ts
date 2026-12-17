import { describe, expect, it } from "vitest";

import { ApiError, type ApiClient } from "../client";
import { toAdminFieldErrors, translateAdminMessage } from "./errors";
import { updateAdminInventories, updateAdminRates } from "./inventory";
import { deleteAdminPlan, saveAdminPlan } from "./plans";
import { saveAdminRoomType, ROOM_TYPE_LABELS } from "./room-types";

interface Call {
  path: string;
  method?: string;
  body: unknown;
  auth: string | null;
}

function fakeApi(response: () => Response): { api: ApiClient; calls: Call[] } {
  const calls: Call[] = [];
  const api: ApiClient = {
    fetch: async (path, init) => {
      calls.push({
        path,
        method: init?.method,
        body: init?.body ? JSON.parse(String(init.body)) : undefined,
        auth: new Headers(init?.headers).get("Authorization"),
      });
      return response();
    },
    getJson: async () => {
      throw new Error("unused");
    },
  };
  return { api, calls };
}

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status });

describe("translateAdminMessage", () => {
  it("日本語の文言はそのまま", () => {
    expect(
      translateAdminMessage("在庫数", "2027-02-10 は予約が2室あるため…"),
    ).toBe("2027-02-10 は予約が2室あるため…");
  });

  it("選ぶ項目の未入力は「選んでください」", () => {
    expect(
      translateAdminMessage(
        "販売する客室タイプ",
        "The room type ids field is required.",
        "room_type_ids",
      ),
    ).toBe("販売する客室タイプを選んでください。");
  });

  it("Laravel の既定の英語を日本語にする", () => {
    expect(
      translateAdminMessage("プラン名", "The name field is required."),
    ).toBe("プラン名を入力してください。");
    expect(
      translateAdminMessage(
        "在庫数",
        "The total rooms field must be between 0 and 999.",
      ),
    ).toBe("在庫数は0〜999の範囲で入力してください。");
    expect(
      translateAdminMessage(
        "販売する客室タイプ",
        "The room type ids field must have at least 1 items.",
      ),
    ).toBe("販売する客室タイプを1つ以上選んでください。");
    expect(
      translateAdminMessage(
        "客室タイプ名",
        "The name field must not be greater than 100 characters.",
      ),
    ).toBe("客室タイプ名は100文字以内で入力してください。");
    expect(
      translateAdminMessage(
        "最大人数",
        "The capacity max field must not be greater than 20.",
      ),
    ).toBe("最大人数は20以下で入力してください。");
  });
});

describe("toAdminFieldErrors", () => {
  it("配列の要素の項目は親にまとめ、同じ文言は1つにする", () => {
    expect(
      toAdminFieldErrors(
        {
          "room_type_ids.0": ["The selected room_type_ids.0 is invalid."],
          "room_type_ids.1": ["The selected room_type_ids.1 is invalid."],
          name: ["The name field is required."],
        },
        { room_type_ids: "販売する客室タイプ", name: "プラン名" },
      ),
    ).toEqual({
      room_type_ids: ["販売する客室タイプの選択が正しくありません。"],
      name: ["プラン名を入力してください。"],
    });
  });
});

describe("saveAdminRoomType", () => {
  const input = {
    name: "和室",
    description: "説明",
    capacity_min: "1",
    capacity_max: "4",
    size_sqm: null,
    bed_type: null,
    image_url: null,
  };

  it("id なしは POST、ありは PUT", async () => {
    const { api, calls } = fakeApi(() => json(200, { data: { id: 5 } }));
    const created = await saveAdminRoomType(api, "1|t", input);
    await saveAdminRoomType(api, "1|t", input, 5);
    expect(created).toEqual({ ok: true, data: { id: 5 } });
    expect(calls.map((c) => [c.method, c.path])).toEqual([
      ["POST", "/api/admin/room-types"],
      ["PUT", "/api/admin/room-types/5"],
    ]);
    expect(calls[0].auth).toBe("Bearer 1|t");
    expect(calls[0].body).toEqual(input);
  });

  it("422 は項目ごとの日本語のエラー", async () => {
    const { api } = fakeApi(() =>
      json(422, {
        errors: { capacity_min: ["The capacity min field is required."] },
      }),
    );
    expect(await saveAdminRoomType(api, "1|t", input)).toEqual({
      ok: false,
      errors: {
        capacity_min: [`${ROOM_TYPE_LABELS.capacity_min}を入力してください。`],
      },
    });
  });

  it("404 は ApiError", async () => {
    const { api } = fakeApi(() => json(404, {}));
    await expect(
      saveAdminRoomType(api, "1|t", input, 9),
    ).rejects.toBeInstanceOf(ApiError);
  });
});

describe("saveAdminPlan / deleteAdminPlan", () => {
  it("is_published と room_type_ids を送る", async () => {
    const { api, calls } = fakeApi(() => json(201, { data: { id: 3 } }));
    await saveAdminPlan(api, "1|t", {
      name: "素泊まり",
      description: "説明",
      meal_type: "none",
      cancellation_policy: "前日まで無料",
      is_published: false,
      room_type_ids: [1, 2],
    });
    expect(calls[0].body).toMatchObject({
      is_published: false,
      room_type_ids: [1, 2],
    });
  });

  it("409 は理由の文言を返す", async () => {
    const { api, calls } = fakeApi(() =>
      json(409, {
        message: "予約のあるプランは削除できません。非公開にしてください。",
      }),
    );
    expect(await deleteAdminPlan(api, "1|t", 3)).toEqual({
      ok: false,
      message: "予約のあるプランは削除できません。非公開にしてください。",
    });
    expect(calls[0]).toMatchObject({
      method: "DELETE",
      path: "/api/admin/plans/3",
    });
  });

  it("204 は成功", async () => {
    const { api } = fakeApi(() => new Response(null, { status: 204 }));
    expect(await deleteAdminPlan(api, "1|t", 3)).toEqual({ ok: true });
  });
});

describe("一括設定", () => {
  it("曜日が空なら weekdays を送らない", async () => {
    const { api, calls } = fakeApi(() => json(200, { data: [] }));
    await updateAdminInventories(
      api,
      "1|t",
      2,
      { from: "2027-02-01", to: "2027-02-28", weekdays: [] },
      "5",
    );
    expect(calls[0]).toMatchObject({
      method: "PUT",
      path: "/api/admin/inventories",
      body: {
        room_type_id: 2,
        from: "2027-02-01",
        to: "2027-02-28",
        total_rooms: "5",
      },
    });
    expect(calls[0].body).not.toHaveProperty("weekdays");
  });

  it("料金の null（販売停止）と曜日を送る", async () => {
    const { api, calls } = fakeApi(() => json(200, { data: [] }));
    await updateAdminRates(
      api,
      "1|t",
      3,
      2,
      { from: "2027-02-01", to: "2027-02-28", weekdays: [5, 6] },
      null,
    );
    expect(calls[0].body).toEqual({
      plan_id: 3,
      room_type_id: 2,
      from: "2027-02-01",
      to: "2027-02-28",
      weekdays: [5, 6],
      price: null,
    });
  });

  it("422 の対象日の文言をそのまま返す", async () => {
    const { api } = fakeApi(() =>
      json(422, {
        errors: {
          total_rooms: [
            "2027-02-10 は予約が2室あるため、2室より少なくできません。",
          ],
        },
      }),
    );
    expect(
      await updateAdminInventories(
        api,
        "1|t",
        2,
        { from: "2027-02-01", to: "2027-02-28" },
        1,
      ),
    ).toEqual({
      ok: false,
      errors: {
        total_rooms: [
          "2027-02-10 は予約が2室あるため、2室より少なくできません。",
        ],
      },
    });
  });
});
