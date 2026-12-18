// .dev.vars の変数と wrangler secret で登録するシークレット。
// wrangler types は .dev.vars が無い（CI・本番のビルド）と拾わないため、ここでも宣言する。
// API_BASE_URL はローカル開発だけで使い、本番では設定しない（Service Binding の env.API を使う）
declare namespace Cloudflare {
  interface Env {
    API_BASE_URL: string;
    SESSION_SECRET: string;
  }
}
interface Env {
  API_BASE_URL: string;
  SESSION_SECRET: string;
}
