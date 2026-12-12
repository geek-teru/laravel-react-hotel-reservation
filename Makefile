-include .env
export

.PHONY: up down api-setup api-dev web-dev migrate seed test lint fmt

up: ## Postgres を起動
	docker compose up -d --wait db

down: ## 停止（データは残す。消すなら docker compose down -v）
	docker compose down

api-setup: ## API の初回準備（.env・composer install・APP_KEY）
	test -f api/.env || cp api/.env.example api/.env
	docker compose run --rm --no-deps api composer install
	grep -q '^APP_KEY=base64' api/.env || docker compose run --rm --no-deps api php artisan key:generate

api-dev: ## API を起動（http://localhost:8000/api/health）。初回は make api-setup
	docker compose up --build api

web-dev: ## UI を起動（後続タスクで実装）
	@echo "TODO: cd web && npm run dev"

migrate: ## マイグレーションを適用（api の起動中に実行）
	docker compose exec api php artisan migrate

seed: ## シードデータを投入（api の起動中に実行）
	docker compose exec api php artisan db:seed

test: ## テスト（api は hotel_test DB を使う。web は後続タスクで追加）
	docker compose exec api php artisan test

lint: ## 静的解析（api は Pint。Larastan・web は後続タスクで追加）
	docker compose exec api ./vendor/bin/pint --test

fmt: ## 整形（api は Pint。web は後続タスクで追加）
	docker compose exec api ./vendor/bin/pint
