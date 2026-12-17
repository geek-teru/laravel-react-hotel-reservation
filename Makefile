-include .env
export

.PHONY: up down api-setup api-dev web-setup web-dev migrate seed test lint fmt e2e-setup e2e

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

web-setup: ## UI の初回準備（.dev.vars・npm install）
	test -f web/.dev.vars || cp web/.dev.vars.example web/.dev.vars
	cd web && npm install

web-dev: ## UI を起動（http://localhost:5173）。初回は make web-setup
	cd web && npm run dev

migrate: ## マイグレーションを適用（api の起動中に実行）
	docker compose exec api php artisan migrate

seed: ## シードデータを投入（api の起動中に実行）
	docker compose exec api php artisan db:seed

test: ## テスト（api は hotel_test DB を使う。api の起動中に実行）
	docker compose exec api php artisan test
	cd web && npm run test

lint: ## 静的解析（api は Pint・Larastan、web は ESLint・Prettier・型）
	docker compose exec api ./vendor/bin/pint --test
	docker compose exec api ./vendor/bin/phpstan analyse --memory-limit=1G
	cd web && npm run lint && npm run format:check && npm run typecheck

fmt: ## 整形（api は Pint、web は Prettier）
	docker compose exec api ./vendor/bin/pint
	cd web && npm run format

e2e-setup: ## E2E の初回準備（Playwright と Chromium）
	cd e2e && npm install && npx playwright install chromium

e2e: ## E2E（api の起動中に実行。web の dev サーバーは無ければ起動する）。DB（hotel）を migrate:fresh + DemoSeeder で作り直すので、手で入れたデータは消える
	docker compose exec api php artisan migrate:fresh --seeder=DemoSeeder --force
	cd e2e && npx playwright test
