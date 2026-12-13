import { defineConfig } from "vitest/config";

// テストは Node で動かす。Cloudflare の Vite プラグインは読み込まない
export default defineConfig({
  resolve: {
    tsconfigPaths: true,
  },
  test: {
    environment: "node",
    include: ["app/**/*.test.{ts,tsx}"],
  },
});
