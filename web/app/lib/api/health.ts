import type { ApiClient } from "./client";

export type HealthResult =
  { ok: true; status: string } | { ok: false; error: string };

/** GET /api/health を呼び、疎通の結果を返す（例外は投げない） */
export async function checkHealth(api: ApiClient): Promise<HealthResult> {
  try {
    const body = await api.getJson<{ status: string }>("/api/health");
    return { ok: true, status: body.status };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  }
}
