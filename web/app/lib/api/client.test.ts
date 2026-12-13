import { afterEach, describe, expect, it, vi } from "vitest";

import { ApiError, createApiClient } from "./client";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });

describe("createApiClient", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("Service Binding があればそちらを使う", async () => {
    const bindingFetch = vi.fn(async (_req: Request) => json({ status: "ok" }));
    const globalFetch = vi.fn();
    vi.stubGlobal("fetch", globalFetch);

    const api = createApiClient({
      API: { fetch: bindingFetch } as unknown as Fetcher,
      API_BASE_URL: "http://localhost:8000",
    });

    await expect(api.getJson("/api/health")).resolves.toEqual({ status: "ok" });
    expect(globalFetch).not.toHaveBeenCalled();
    const req = bindingFetch.mock.calls[0][0];
    expect(new URL(req.url).pathname).toBe("/api/health");
    expect(req.headers.get("Accept")).toBe("application/json");
  });

  it("バインディングが無ければ API_BASE_URL へ fetch する", async () => {
    const globalFetch = vi.fn(async (_url: URL, _init?: RequestInit) =>
      json({ status: "ok" }),
    );
    vi.stubGlobal("fetch", globalFetch);

    const api = createApiClient({ API_BASE_URL: "http://localhost:8000" });

    await expect(api.getJson("/api/health")).resolves.toEqual({ status: "ok" });
    const [url, init] = globalFetch.mock.calls[0];
    expect(url.toString()).toBe("http://localhost:8000/api/health");
    expect(new Headers(init?.headers).get("Accept")).toBe("application/json");
  });

  it("2xx 以外は ApiError を投げる", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => json({ message: "down" }, 503)),
    );
    const api = createApiClient({ API_BASE_URL: "http://localhost:8000" });

    await expect(api.getJson("/api/health")).rejects.toBeInstanceOf(ApiError);
  });

  it("接続先が無ければエラーにする", () => {
    const api = createApiClient({});
    expect(() => api.fetch("/api/health")).toThrow(/API の接続先が未設定/);
  });
});
