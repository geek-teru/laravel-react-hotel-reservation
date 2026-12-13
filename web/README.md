# web

ホテル予約サイトの画面（React Router v7 framework モード / TypeScript / Tailwind CSS v4）。Cloudflare Workers で動かす。

## ローカルで動かす

```sh
cp .dev.vars.example .dev.vars   # API_BASE_URL=http://localhost:8000
npm install
npm run dev                      # http://localhost:5173
```

API（`make api-dev`）を起動しておくと、トップに `/api/health` の結果が表示される。

## API の呼び出し

`app/lib/api/client.ts` に集約する。loader / action（サーバー側）からだけ呼び、ブラウザからは呼ばない。

- 本番: Service Binding `env.API`
- ローカル: `env.API_BASE_URL` への fetch

## scripts

| コマンド                          | 内容               |
| --------------------------------- | ------------------ |
| `npm run dev`                     | 開発サーバー       |
| `npm run build`                   | ビルド             |
| `npm run typecheck`               | 型生成と型チェック |
| `npm run lint`                    | ESLint             |
| `npm run format` / `format:check` | Prettier           |
| `npm run test`                    | Vitest             |
