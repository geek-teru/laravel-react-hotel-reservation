import type { Config } from "@react-router/dev/config";

export default {
  ssr: true,
  future: {
    // Cloudflare の Vite プラグインと組み合わせるのに必要（v7 の Cloudflare テンプレートと同じ）
    v8_viteEnvironmentApi: true,
  },
} satisfies Config;
