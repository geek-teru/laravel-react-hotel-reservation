-include .env
export

.PHONY: up down api-dev web-dev migrate seed test lint fmt

up: ## Postgres を起動
	docker compose up -d --wait

down: ## 停止（データは残す。消すなら docker compose down -v）
	docker compose down

api-dev: ## API を起動（後続タスクで実装）
	@echo "TODO: docker compose up api"

web-dev: ## UI を起動（後続タスクで実装）
	@echo "TODO: cd web && npm run dev"

migrate: ## マイグレーションを適用（後続タスクで実装）
	@echo "TODO: docker compose exec api php artisan migrate"

seed: ## シードデータを投入（後続タスクで実装）
	@echo "TODO: docker compose exec api php artisan db:seed"

test: ## テスト（後続タスクで実装）
	@echo "TODO: docker compose exec api php artisan test && cd web && npm test"

lint: ## 静的解析（後続タスクで実装）
	@echo "TODO: api は pint --test と phpstan、web は npm run lint"

fmt: ## 整形（後続タスクで実装）
	@echo "TODO: api は pint、web は npm run format"
