import { Container, getRandom } from "@cloudflare/containers";

/**
 * Laravel（FrankenPHP）のコンテナ。Durable Object として 1 インスタンスに 1 コンテナが対応する。
 * シークレット（APP_KEY / DB_URL）は Worker の env から受け取り、コンテナの環境変数として渡す。
 */
export class ApiContainer extends Container<Env> {
  defaultPort = 8000;
  sleepAfter = "10m";

  constructor(ctx: DurableObjectState<Env>, env: Env) {
    super(ctx, env);
    this.envVars = {
      APP_ENV: "production",
      APP_DEBUG: "false",
      APP_KEY: env.APP_KEY,
      LOG_CHANNEL: "stderr",
      DB_CONNECTION: "pgsql",
      DB_URL: env.DB_URL,
    };
  }

  override onError(error: unknown): never {
    console.error("container error", error);
    throw error;
  }
}

// max_instances（wrangler.jsonc）と合わせる
const INSTANCES = 2;

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const container = await getRandom(env.API_CONTAINER, INSTANCES);
    return container.fetch(request);
  },
} satisfies ExportedHandler<Env>;
