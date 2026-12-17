# 宿音 YADONE — 高級ホテル・旅館の予約サイト

学習・ポートフォリオ用の、高級ホテル・旅館の予約サイト（一休風）。API（Laravel）と画面（React Router v7）を 1 つのリポジトリに置くモノレポで、Cloudflare で動かす。

- 利用者: エリア・日程・人数で空室のある宿を探し、プランと客室を選んで予約（現地払い）。マイページで予約の確認とキャンセル
- 宿のスタッフ: `/admin` から、客室タイプ・プランの登録、在庫と料金のカレンダー管理、予約台帳の参照

| トップ | 検索結果 |
| --- | --- |
| ![トップ](doc/images/top.png) | ![検索結果](doc/images/search.png) |

| 宿管理画面（在庫・料金のカレンダー） |
| --- |
| ![在庫・料金のカレンダー](doc/images/admin-calendar.png) |

> スクリーンショットはローカル（DemoSeeder のデータ）で撮影。宿の写真は撮影環境から外部の画像を読めなかったため、トップと検索結果では表示されていない。

## 公開 URL

準備中（Cloudflare Workers の `workers.dev` で公開する予定。本番デプロイの基盤を構築中）

## 技術スタック

| 領域 | 使っているもの |
| --- | --- |
| API | PHP 8.4 / Laravel 12 / Sanctum（API トークン）/ FrankenPHP |
| 画面 | React Router v7（framework モード・SSR）/ TypeScript / Tailwind CSS v4 |
| DB | PostgreSQL 17（本番は Neon、ローカルは Docker Compose） |
| 実行環境 | Cloudflare Workers（画面）/ Cloudflare Containers + Durable Objects（API） |
| テスト | PHPUnit（API）/ Vitest（画面）/ Playwright（E2E） |
| 静的解析 | Pint・Larastan（API）/ ESLint・Prettier・tsc（画面） |
| CI/CD | GitHub Actions |

## 構成図

![構成図](doc/architecture.png)

- ブラウザは画面の Worker（hotel-web）だけにアクセスする。API は hotel-web から **Service Binding** で呼び、ブラウザからは直接呼ばない
- API の Worker（hotel-api）は前段で、Durable Object（`@cloudflare/containers` の Container クラス）経由で Laravel のコンテナへリクエストを転送する
- main へのマージで GitHub Actions が API（マイグレーション → デプロイ）と画面をデプロイする

元データは [doc/architecture.drawio](doc/architecture.drawio)（draw.io で編集できる）。テーブルと関係は [doc/er.md](doc/er.md)。

> 本番デプロイ（Cloudflare Containers・デプロイのワークフロー）は構築中。図はその完成形を表している。ローカルの開発環境と CI（lint・テスト・E2E）は動いている。

## 設計の見どころ

### 在庫を二重に売らない

在庫は「客室タイプ × 日付」の行（`room_inventories`）で持ち、予約の作成とキャンセルは 1 つのトランザクションで行う（[ReservationService](api/app/Services/ReservationService.php)）。

1. 宿泊日の在庫行を `SELECT ... FOR UPDATE` で **stay_date の順に**ロックする（同時予約どうしのデッドロックを避けるため、ロックの順番をそろえる）
2. 全泊に在庫行があり、各日に必要な室数が残っているかを確かめる。足りなければ 409（満室）
3. 全泊の料金を予約時点の値で確定し、在庫の `reserved_rooms` を増やして予約と泊ごとの内訳を作る

キャンセルは予約の行を先にロックして読み直してから在庫を戻すので、同じ予約への同時キャンセルでも在庫が二重に戻らない。

### API トークンをブラウザに渡さない認証

- API は Laravel Sanctum の API トークンで認証する。会員とスタッフは別のテーブルで、トークンの ability（`member` / `staff`）で区別する
- トークンを受け取るのは画面の Worker（SSR の loader / action）だけ。ブラウザには **署名付きの HttpOnly Cookie**（SameSite=Lax、本番は Secure）にトークンを入れて渡し、JavaScript からは読めない（[session.server.ts](web/app/lib/session.server.ts)）
- API の呼び出しは [client.ts](web/app/lib/api/client.ts) に集約し、本番は Service Binding、ローカルは `API_BASE_URL` への fetch に切り替える。ブラウザから API へは通信しないので、CORS の設定も要らない
- ログイン API はレート制限をかけている（会員とスタッフで別）

### Cloudflare Containers で Laravel を動かす

- API のイメージは FrankenPHP（PHP と HTTP サーバーが 1 プロセス）。Workers の前段からコンテナの 8000 番へ転送する
- コンテナは複数・何度も起動するので、マイグレーションはコンテナの起動時ではなくデプロイのワークフローから流す
- コンテナのファイルシステムは揮発するので、セッション・キャッシュ・ログをファイルに書かない（ログは stderr）
- Neon へはアプリは pooled、マイグレーションは direct の接続文字列でつなぐ

## ローカルで動かす

### 必要なもの

- Docker（Compose）
- Node.js（[mise.toml](mise.toml) の版。`mise install` で入る）
- make

### 起動

```sh
cp .env.example .env
make up          # Postgres を起動
make api-setup   # 初回だけ（api/.env・composer install・APP_KEY）
make api-dev     # API を起動 → http://localhost:8000/api/health
```

別のターミナルで:

```sh
make migrate     # マイグレーション
make seed        # デモデータ（宿 20 軒と、今日から 90 日分の在庫・料金）
make web-setup   # 初回だけ（web/.dev.vars・npm install）
make web-dev     # 画面を起動 → http://localhost:5173
```

### デモ用アカウント（ローカル）

| 種類 | ログイン | パスワード |
| --- | --- | --- |
| 会員 | 画面の「会員登録」から作る | 登録時に決める |
| 宿のスタッフ | `staff1@hotel-demo.test` 〜 `staff20@hotel-demo.test`（番号は宿の定義順。`/admin/login`） | `api/.env` の `DEMO_STAFF_PASSWORD`（既定値 `password`） |

本番のデモ用アカウントは公開しない（会員は会員登録で試せる。宿管理画面は上のスクリーンショットを参照）。

## テスト・静的解析

| コマンド | 内容 |
| --- | --- |
| `make test` | API の PHPUnit（`hotel_test` DB）と画面の Vitest。API の起動中に実行 |
| `make lint` | API の Pint・Larastan、画面の ESLint・Prettier・型チェック |
| `make fmt` | 整形（Pint・Prettier） |
| `make e2e-setup` | E2E の初回準備（Playwright と Chromium） |
| `make e2e` | Playwright の E2E。DB を `migrate:fresh` + DemoSeeder で作り直してから流す（手で入れたデータは消える） |

E2E のシナリオ（[e2e/tests](e2e/tests)）:

- 会員登録 → 検索 → 宿詳細 → 予約 → マイページで確認 → キャンセル
- 未ログインで予約へ進むと、ログイン後に予約の画面へ戻る
- 宿のスタッフが在庫を 0 にすると、その日程の検索に出なくなる
- 会員の予約が宿の予約台帳に出る

CI（GitHub Actions）は PR と main への push で、API（[api-ci.yml](.github/workflows/api-ci.yml)）・画面（[web-ci.yml](.github/workflows/web-ci.yml)）・E2E（[e2e.yml](.github/workflows/e2e.yml)）を流す。

## ディレクトリ構成

```
.
├── api/                    API（Laravel 12 / PHP 8.4）
├── web/                    画面（React Router v7 / TypeScript / Tailwind CSS v4）
├── e2e/                    E2E テスト（Playwright）
├── doc/                    構成図・ER 図・スクリーンショット
├── docker/db/init/         Postgres の初回起動時に流す SQL（テスト用 DB の作成）
├── .github/workflows/      CI（api-ci / web-ci / e2e）と本番のシード（api-seed）
├── docker-compose.yml      ローカルのミドルウェア
├── Makefile                開発コマンドの入口
├── mise.toml               ツールのバージョン
└── .env.example            環境変数の見本（.env にコピーして使う）
```
