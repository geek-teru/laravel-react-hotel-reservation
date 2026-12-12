# laravel-react-hotel-reservation

学習・ポートフォリオ用の、高級ホテル・旅館の予約サイト。API（Laravel）と画面（React Router v7）を 1 つのリポジトリに置くモノレポで、Cloudflare で動かす。
宿・プラン・空室の検索、予約（現地払い）、会員登録・ログイン、宿側の管理画面を実装する。

## ディレクトリ構成

```
.
├── api/                    API（Laravel 12 / PHP 8.4）（予定）
├── web/                    画面（React Router v7 / TypeScript / Tailwind CSS v4）（予定）
├── docker/db/init/         Postgres の初回起動時に流す SQL（テスト用 DB の作成）
├── docker-compose.yml      ローカルのミドルウェア
├── Makefile                開発コマンドの入口
├── mise.toml               ツールのバージョン
└── .env.example            環境変数の見本（.env にコピーして使う）
```
