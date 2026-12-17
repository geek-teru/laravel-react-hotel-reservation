import { expect, test } from "@playwright/test";
import {
  completeReservation,
  daysFromToday,
  fillSignup,
  HAKONE,
  HOTELS,
  MEMBER_PASSWORD,
  proceedToReservation,
  signup,
  uniqueEmail,
} from "./helpers";

test.describe("会員の予約フロー", () => {
  test("会員登録 → 検索 → 宿詳細 → 予約 → マイページで確認 → キャンセル", async ({
    page,
  }) => {
    const hotel = HOTELS.hakoneYunomori;
    const checkin = daysFromToday(10);
    const checkout = daysFromToday(11);

    // 会員登録（登録後はトップへ戻る）
    await signup(page, { name: "E2E 太郎", email: uniqueEmail("flow") });

    // トップの検索フォームで、エリア・日程・人数を指定して検索
    const form = page.locator('form[action="/search"]');
    await form.getByLabel("エリア", { exact: true }).selectOption(HAKONE);
    await form.getByLabel("チェックイン").fill(checkin);
    await form.getByLabel("チェックアウト").fill(checkout);
    await form.getByLabel("大人").selectOption("2");
    await form.getByLabel("室数").selectOption("1");
    await form.getByRole("button", { name: "検索する" }).click();

    await expect(page).toHaveURL(/\/search\?/);
    await page.getByRole("heading", { level: 2, name: hotel.name }).click();

    // 宿詳細: 日程を引き継いで、空室のあるプランが出る
    await expect(
      page.getByRole("heading", { level: 1, name: hotel.name }),
    ).toBeVisible();
    await expect(page.getByLabel("チェックイン")).toHaveValue(checkin);
    await proceedToReservation(
      page,
      "【朝食付き】シェフ特製ブレックファスト",
      "スタンダードツイン",
    );
    await expect(page).toHaveURL(/\/reservations\/new\?/);

    // 予約の入力 → 確認 → 確定
    const code = await completeReservation(page, {
      name: "E2E 太郎",
      phone: "090-1234-5678",
      requests: "到着は 18 時ごろです",
    });

    // マイページの予約一覧に出る
    await page.getByRole("link", { name: "マイページで予約を確認" }).click();
    await expect(page).toHaveURL(/\/mypage\/reservations$/);
    const item = page.getByRole("link").filter({ hasText: hotel.name });
    await expect(item).toHaveCount(1);
    await expect(item).toContainText("予約確定");

    // 詳細からキャンセル
    await item.click();
    await expect(page).toHaveURL(
      new RegExp(`/mypage/reservations/${encodeURIComponent(code)}$`),
    );
    await expect(page.getByText("090-1234-5678")).toBeVisible();
    await page
      .getByRole("button", { name: "この予約をキャンセルする" })
      .click();
    const dialog = page.getByRole("dialog", {
      name: "ご予約をキャンセルしますか？",
    });
    await expect(dialog).toContainText(code);
    await dialog.getByRole("button", { name: "キャンセルを確定する" }).click();

    await expect(dialog).toBeHidden();
    await expect(page.getByText("キャンセル済み").first()).toBeVisible();
    await expect(
      page.getByRole("button", { name: "この予約をキャンセルする" }),
    ).toHaveCount(0);

    // 一覧では「今後の予約」から外れ、「キャンセル」のタブに出る
    await page.goto("/mypage/reservations");
    await expect(
      page.getByRole("link").filter({ hasText: hotel.name }),
    ).toHaveCount(0);
    await page
      .getByRole("navigation", { name: "予約の絞り込み" })
      .getByRole("link", { name: "キャンセル" })
      .click();
    await expect(
      page.getByRole("link").filter({ hasText: hotel.name }),
    ).toContainText("キャンセル済み");
  });

  test("未ログインで予約へ進むと、ログイン後に予約の入力へ戻る", async ({
    page,
    browser,
  }) => {
    const hotel = HOTELS.kyotoHakuran;
    const email = uniqueEmail("redirect");

    // 先に会員を作っておき、ログアウトした状態（別のコンテキスト）で予約へ進む
    const setup = await browser.newContext();
    const setupPage = await setup.newPage();
    await setupPage.goto("/signup");
    await fillSignup(setupPage, { name: "E2E 花子", email });
    await expect(setupPage).toHaveURL(/\/$/);
    await setup.close();

    const checkin = daysFromToday(12);
    const checkout = daysFromToday(14);
    await page.goto(
      `/search?${new URLSearchParams({ destination: "京都府/京都", checkin, checkout, adults: "2", rooms: "1" })}`,
    );
    await page.getByRole("heading", { level: 2, name: hotel.name }).click();
    await proceedToReservation(page, "【スタンダード】旬の会席 1泊2食付き");

    // 未ログインなのでログイン画面へ。戻り先に予約の URL が入る
    await expect(page).toHaveURL(/\/login\?redirectTo=/);
    const redirectTo = new URL(page.url()).searchParams.get("redirectTo");
    expect(redirectTo).toMatch(/^\/reservations\/new\?/);

    await page.getByLabel("メールアドレス").fill(email);
    await page.getByLabel("パスワード").fill(MEMBER_PASSWORD);
    await page.getByRole("button", { name: "ログイン" }).click();

    // ログイン後に予約の入力へ戻り、会員の名前が宿泊者名に入っている
    await expect(page).toHaveURL(/\/reservations\/new\?/);
    expect(new URL(page.url()).pathname + new URL(page.url()).search).toBe(
      redirectTo,
    );
    await expect(page.getByLabel("宿泊者名（代表者）")).toHaveValue("E2E 花子");
    await expect(page.getByText(hotel.name).first()).toBeVisible();
  });
});
