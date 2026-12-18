// wrangler secret で登録するシークレット（wrangler types は .dev.vars が無いと拾わないため、ここで宣言する）
interface Env {
  APP_KEY: string;
  DB_URL: string;
}
