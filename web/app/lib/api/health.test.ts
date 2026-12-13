import { describe, expect, it } from "vitest";

import type { ApiClient } from "./client";
import { checkHealth } from "./health";

const clientReturning = (getJson: ApiClient["getJson"]): ApiClient => ({
  fetch: () => Promise.reject(new Error("unused")),
  getJson,
});

describe("checkHealth", () => {
  it("API が ok を返したら ok: true", async () => {
    const api = clientReturning(async <T>() => ({ status: "ok" }) as T);
    await expect(checkHealth(api)).resolves.toEqual({ ok: true, status: "ok" });
  });

  it("API に届かなければ ok: false とエラーの内容", async () => {
    const api = clientReturning(async () => {
      throw new Error("fetch failed");
    });
    await expect(checkHealth(api)).resolves.toEqual({
      ok: false,
      error: "fetch failed",
    });
  });
});
