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

- ローカル: `env.API_BASE_URL` への fetch（`.dev.vars`。設定されていれば優先する）
- 本番: Service Binding `env.API` → Worker `hotel-api`（`wrangler.jsonc` の `services`）。hotel-api は workers.dev に公開しない

## 本番デプロイ

Worker 名は `hotel-web`、公開 URL は `https://hotel-web.<サブドメイン>.workers.dev`。
先に `hotel-api`（`api/worker`）をデプロイし、シークレット `SESSION_SECRET` を登録しておく。

```sh
npx wrangler secret put SESSION_SECRET   # 初回だけ
npm run deploy                           # build → wrangler deploy
```

本番では `API_BASE_URL` を設定しない（設定すると Service Binding ではなくその URL を呼ぶ）。

## scripts

| コマンド                          | 内容               |
| --------------------------------- | ------------------ |
| `npm run dev`                     | 開発サーバー       |
| `npm run build`                   | ビルド             |
| `npm run typecheck`               | 型生成と型チェック |
| `npm run lint`                    | ESLint             |
| `npm run format` / `format:check` | Prettier           |
| `npm run test`                    | Vitest             |
