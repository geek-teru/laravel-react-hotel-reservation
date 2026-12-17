import { defineConfig, devices } from "@playwright/test";

/**
 * 予約フローの E2E。ローカルの API（compose の api、http://localhost:8000）と
 * web の dev サーバー（http://localhost:5173）に対して流す。
 *
 * - 実行前に DB を migrate:fresh + DemoSeeder で作り直しておく（make e2e が行う）
 * - テストは同じ DB の在庫を書き換えるので、1 ワーカーで順に流す
 * - web の dev サーバーが起動していなければ、ここで起動する（API は起動しない）
 */
const baseURL = process.env.E2E_BASE_URL ?? "http://localhost:5173";

export default defineConfig({
  testDir: "./tests",
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: process.env.CI
    ? [["list"], ["html", { open: "never" }]]
    : [["list"]],
  use: {
    baseURL,
    locale: "ja-JP",
    timezoneId: "Asia/Tokyo",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    {
      name: "chromium",
      use: {
        ...devices["Desktop Chrome"],
        // 手元に別の版の Chromium しか無いときに使う（例: /opt/pw-browsers/chromium-1243/chrome-linux/chrome）
        launchOptions: process.env.E2E_CHROMIUM_PATH
          ? { executablePath: process.env.E2E_CHROMIUM_PATH }
          : {},
      },
    },
  ],
  webServer: {
    command: "npm --prefix ../web run dev -- --host 127.0.0.1 --port 5173",
    url: baseURL,
    reuseExistingServer: true,
    timeout: 120_000,
    stdout: "ignore",
    stderr: "pipe",
  },
});
