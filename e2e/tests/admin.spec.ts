import { expect, test } from "@playwright/test";
import {
  completeReservation,
  daysFromToday,
  HAKONE,
  HOTELS,
  loginStaff,
  proceedToReservation,
  searchPath,
  signup,
  uniqueEmail,
} from "./helpers";

test.describe("宿管理画面", () => {
  test("宿スタッフが在庫を 0 にすると、その日程の検索に出なくなる", async ({
    page,
    browser,
  }) => {
    const hotel = HOTELS.hakoneSuika;
    const other = HOTELS.hakoneYunomori;
    // ほかのテストと重ならない日程（2 泊）
    const checkin = daysFromToday(40);
    const lastNight = daysFromToday(41);
    const checkout = daysFromToday(42);
    const search = searchPath({ destination: HAKONE, checkin, checkout });

    // 変更前は検索に出る（利用者は別のコンテキスト）
    const guest = await browser.newContext();
    const guestPage = await guest.newPage();
    await guestPage.goto(search);
    await expect(
      guestPage.getByRole("heading", { level: 2, name: hotel.name }),
    ).toBeVisible();

    // スタッフが在庫・料金の画面で、全客室タイプの在庫をその期間だけ 0 にする
    await loginStaff(page, hotel.no);
    await page.goto("/admin/calendar");
    const roomTypeSelect = page.getByLabel("客室タイプ");
    const roomTypes = await roomTypeSelect
      .locator("option")
      .evaluateAll((options) =>
        options.map((o) => ({
          value: (o as HTMLOptionElement).value,
          label: o.textContent ?? "",
        })),
      );
    expect(roomTypes.length).toBeGreaterThan(0);

    for (const roomType of roomTypes) {
      if ((await roomTypeSelect.inputValue()) !== roomType.value) {
        await roomTypeSelect.selectOption(roomType.value);
        await expect(page).toHaveURL(
          new RegExp(`room_type_id=${roomType.value}`),
        );
      }
      const bulk = page.getByRole("form", { name: "一括設定" });
      await expect(bulk).toContainText(`在庫数（${roomType.label}）`);
      await bulk.getByLabel("開始日").fill(checkin);
      await bulk.getByLabel("終了日").fill(lastNight);
      await bulk.getByLabel("在庫数（室）").fill("0");
      await bulk.getByRole("button", { name: "この内容で設定" }).click();
      await expect(page.getByText("在庫数を設定しました。")).toBeVisible();
    }

    // 変更後はその日程の検索に出ない（同じエリアのほかの宿は出る）
    await guestPage.goto(search);
    await expect(
      guestPage.getByRole("heading", { level: 2, name: other.name }),
    ).toBeVisible();
    await expect(
      guestPage.getByRole("heading", { level: 2, name: hotel.name }),
    ).toHaveCount(0);

    // ほかの日程には影響しない
    await guestPage.goto(
      searchPath({
        destination: HAKONE,
        checkin: daysFromToday(44),
        checkout: daysFromToday(45),
      }),
    );
    await expect(
      guestPage.getByRole("heading", { level: 2, name: hotel.name }),
    ).toBeVisible();
    await guest.close();
  });

  test("会員の予約が宿の予約台帳に出る", async ({ page, browser }) => {
    const hotel = HOTELS.karuizawaMorinone;
    const guestName = `台帳 確認${Date.now() % 100000}`;
    const checkin = daysFromToday(20);
    const checkout = daysFromToday(22);

    // 会員が予約する（別のコンテキスト）
    const member = await browser.newContext();
    const memberPage = await member.newPage();
    await signup(memberPage, { name: guestName, email: uniqueEmail("ledger") });
    await memberPage.goto(
      searchPath({ destination: "長野県/軽井沢", checkin, checkout }),
    );
    await memberPage
      .getByRole("heading", { level: 2, name: hotel.name })
      .click();
    await proceedToReservation(
      memberPage,
      "【朝食付き】シェフ特製ブレックファスト",
      "スタンダードツイン",
    );
    await expect(memberPage).toHaveURL(/\/reservations\/new\?/);
    const code = await completeReservation(memberPage, {
      name: guestName,
      phone: "080-0000-1111",
    });
    await member.close();

    // スタッフの予約台帳（既定は今日から 30 日）に出る
    await loginStaff(page, hotel.no);
    await page.goto("/admin/reservations");
    const row = page.getByRole("row").filter({ hasText: guestName });
    await expect(row).toHaveCount(1);
    await expect(row).toContainText(code);
    await expect(row).toContainText("予約確定");

    // 詳細で宿泊者の連絡先が見られる
    await row.getByRole("link", { name: guestName }).click();
    await expect(page).toHaveURL(
      new RegExp(`/admin/reservations/${encodeURIComponent(code)}$`),
    );
    await expect(page.getByText("080-0000-1111")).toBeVisible();
  });
});
