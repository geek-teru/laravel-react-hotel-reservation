# syntax=docker/dockerfile:1

# ---- base: FrankenPHP（PHP 8.4）と拡張 ----
FROM dunglas/frankenphp:1-php8.4 AS base

RUN install-php-extensions \
    pdo_pgsql \
    intl \
    zip \
    bcmath \
    opcache

COPY --from=composer:2 /usr/bin/composer /usr/bin/composer

WORKDIR /app

# ---- dev: ローカル開発（api/ をマウントして artisan serve で動かす） ----
FROM base AS dev

RUN apt-get update \
    && apt-get install -y --no-install-recommends git unzip \
    && rm -rf /var/lib/apt/lists/*

ENV COMPOSER_ALLOW_SUPERUSER=1

EXPOSE 8000

CMD ["php", "artisan", "serve", "--host=0.0.0.0", "--port=8000"]

# ---- prod: 本番（Cloudflare Containers。FrankenPHP が public/ を 8000 番で配信する） ----
# api/worker/wrangler.jsonc がこの Dockerfile の最後のステージ（prod）をビルドする。最後のステージのままにすること
FROM base AS prod

# コンテナのファイルシステムは揮発するので、セッション・キャッシュ・ログをファイルに書かない。
# APP_KEY / DB_URL は Worker（hotel-api）のシークレットから実行時に渡される
ENV APP_ENV=production \
    APP_DEBUG=false \
    LOG_CHANNEL=stderr \
    DB_CONNECTION=pgsql \
    SESSION_DRIVER=array \
    CACHE_STORE=array \
    QUEUE_CONNECTION=sync \
    SERVER_NAME=:8000

RUN cp "$PHP_INI_DIR/php.ini-production" "$PHP_INI_DIR/php.ini"

COPY composer.json composer.lock ./
RUN composer install --no-dev --no-scripts --no-autoloader --prefer-dist --no-interaction

COPY . .
# route:cache は環境変数に依存しないのでビルド時に作る。
# config:cache は env() をその場で固めるため、シークレットが渡る起動時（docker/prod-entrypoint.sh）に作る
RUN composer dump-autoload --optimize --no-dev \
    && php artisan package:discover --ansi \
    && php artisan route:cache \
    && chmod +x docker/prod-entrypoint.sh

EXPOSE 8000

ENTRYPOINT ["/app/docker/prod-entrypoint.sh"]
CMD ["frankenphp", "run", "--config", "/etc/frankenphp/Caddyfile", "--adapter", "caddyfile"]
