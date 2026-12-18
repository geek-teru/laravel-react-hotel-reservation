#!/bin/sh
# 本番コンテナ（Cloudflare Containers）の起動スクリプト。
# config:cache は env() をその場で固めるので、シークレット（APP_KEY / DB_URL）が環境変数で渡ったこの時点で作る。
# マイグレーションはここでは流さない（コンテナは複数・何度も起動するため。デプロイのワークフローで流す）
set -e

php artisan config:cache --no-interaction

exec "$@"
