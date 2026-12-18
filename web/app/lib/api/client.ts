/**
 * API（Laravel）の呼び出しをまとめるクライアント。
 *
 * - ローカル: env.API_BASE_URL（例: http://localhost:8000。.dev.vars で設定）へ fetch する
 * - 本番: Service Binding（env.API → Worker hotel-api）経由で呼ぶ。API は公開 URL を持たない
 *
 * wrangler.jsonc に Service Binding があるため、ローカルの開発サーバーにも env.API は入るが、
 * hotel-api は手元で動いていないので呼べない。API_BASE_URL があればそちらを優先する
 * （本番では API_BASE_URL を設定しない）。
 *
 * サーバー側（loader / action）からだけ使う。ブラウザからは API を呼ばない。
 */

/** API の呼び出しに使う環境変数とバインディング */
export interface ApiEnv {
  /** 本番の Service Binding（Worker hotel-api） */
  API?: Fetcher;
  /** ローカル開発時の API のベース URL。設定されていればこちらを優先する */
  API_BASE_URL?: string;
}

/** Service Binding を使うときの仮のオリジン。パスだけが API に渡る */
const SERVICE_BINDING_ORIGIN = "https://api.internal";

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly path: string,
  ) {
    super(`API request failed: ${status} ${path}`);
    this.name = "ApiError";
  }
}

export interface ApiClient {
  /** API へリクエストを送り、Response をそのまま返す */
  fetch(path: string, init?: RequestInit): Promise<Response>;
  /** GET して JSON を返す。2xx 以外は ApiError を投げる */
  getJson<T>(path: string, init?: RequestInit): Promise<T>;
}

export function createApiClient(env: ApiEnv): ApiClient {
  const send = (path: string, init?: RequestInit): Promise<Response> => {
    const headers = new Headers(init?.headers);
    if (!headers.has("Accept")) headers.set("Accept", "application/json");
    const requestInit: RequestInit = { ...init, headers };

    if (env.API_BASE_URL) {
      return fetch(new URL(path, env.API_BASE_URL), requestInit);
    }
    if (env.API) {
      return env.API.fetch(
        new Request(new URL(path, SERVICE_BINDING_ORIGIN), requestInit),
      );
    }
    throw new Error(
      "API の接続先が未設定です（本番は API バインディング、ローカルは API_BASE_URL）",
    );
  };

  return {
    fetch: send,
    async getJson<T>(path: string, init?: RequestInit): Promise<T> {
      const res = await send(path, { ...init, method: "GET" });
      if (!res.ok) throw new ApiError(res.status, path);
      return (await res.json()) as T;
    },
  };
}
