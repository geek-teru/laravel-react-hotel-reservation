import { expect, type Page } from "@playwright/test";

/** DemoSeeder のスタッフのパスワード（api/.env.example の DEMO_STAFF_PASSWORD） */
export const DEMO_STAFF_PASSWORD =
  process.env.DEMO_STAFF_PASSWORD ?? "password";

export const MEMBER_PASSWORD = "e2e-password-123";

/** DemoSeeder の宿（宿の番号はシーダーの定義順。スタッフは staff{番号}@hotel-demo.test） */
export const HOTELS = {
  hakoneSuika: { no: 1, name: "箱根 翠霞亭" },
  hakoneYunomori: { no: 2, name: "箱根 湯ノ森テラス" },
  kyotoHakuran: { no: 4, name: "京都 東山 白藍" },
  karuizawaMorinone: { no: 8, name: "軽井沢 森の音ヴィラ" },
} as const;

export const HAKONE = "神奈川県/箱根";

/** 日本時間の今日から n 日後（YYYY-MM-DD）。DemoSeeder は今日から 90 日分の在庫を入れる */
export function daysFromToday(n: number): string {
  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Tokyo",
  }).format(new Date());
  const date = new Date(`${today}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + n);
  return date.toISOString().slice(0, 10);
}

/** テストごとに重ならない会員のメールアドレス */
export function uniqueEmail(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.floor(Math.random() * 1e6)}@e2e.test`;
}

export function searchPath(params: {
  destination: string;
  checkin: string;
  checkout: string;
  adults?: number;
  rooms?: number;
}): string {
  const qs = new URLSearchParams({
    destination: params.destination,
    checkin: params.checkin,
    checkout: params.checkout,
    adults: String(params.adults ?? 2),
    rooms: String(params.rooms ?? 1),
  });
  return `/search?${qs}`;
}

/** 会員登録の画面で登録する。登録後は redirectTo（既定はトップ）へ移る */
export async function fillSignup(
  page: Page,
  member: { name: string; email: string; password?: string },
) {
  const password = member.password ?? MEMBER_PASSWORD;
  await page.getByLabel("お名前").fill(member.name);
  await page.getByLabel("メールアドレス").fill(member.email);
  await page.getByLabel("パスワード", { exact: true }).fill(password);
  await page.getByLabel("パスワード（確認）").fill(password);
  await page.getByRole("button", { name: "登録する" }).click();
}

export async function signup(
  page: Page,
  member: { name: string; email: string },
) {
  await page.goto("/signup");
  await fillSignup(page, member);
  await expect(page).toHaveURL(/\/$/);
}

/** 宿の詳細（日程あり）で、指定の客室の「予約へ進む」を押す */
export async function proceedToReservation(
  page: Page,
  plan: RegExp | string,
  roomType?: string,
) {
  const planCard = page.locator("li").filter({
    has: page.getByRole("heading", { level: 3, name: plan }),
  });
  const row = roomType
    ? planCard.locator("li").filter({ hasText: roomType })
    : planCard.locator("li");
  await row.first().getByRole("link", { name: "予約へ進む" }).click();
}

/** 予約の入力 → 確認 → 確定まで進め、予約番号を返す */
export async function completeReservation(
  page: Page,
  guest: { name: string; phone: string; requests?: string },
): Promise<string> {
  await page.getByLabel("宿泊者名（代表者）").fill(guest.name);
  await page.getByLabel("電話番号").fill(guest.phone);
  if (guest.requests) {
    await page.getByLabel("ご要望（任意）").fill(guest.requests);
  }
  await page.getByRole("button", { name: "確認へ進む" }).click();
  await page.getByRole("button", { name: "予約を確定する" }).click();

  await expect(
    page.getByRole("heading", { name: "ご予約が完了しました" }),
  ).toBeVisible();
  await expect(page).toHaveURL(/\/reservations\/[^/]+\/complete$/);
  const code = decodeURIComponent(
    new URL(page.url()).pathname.split("/")[2] ?? "",
  );
  expect(code).not.toBe("");
  return code;
}

/** 宿管理画面にスタッフでログインし、ダッシュボードが出るまで待つ */
export async function loginStaff(page: Page, hotelNo: number) {
  await page.goto("/admin/login");
  await page
    .getByLabel("メールアドレス")
    .fill(`staff${hotelNo}@hotel-demo.test`);
  await page.getByLabel("パスワード").fill(DEMO_STAFF_PASSWORD);
  await page.getByRole("button", { name: "ログイン" }).click();
  await expect(page).toHaveURL(/\/admin\/dashboard/);
}
