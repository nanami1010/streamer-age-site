import { expect, test, type Page } from "@playwright/test";

// 端末側ではまだ前日でも、日本時間の0時に年齢が変わる。
test.use({ timezoneId: "America/Los_Angeles" });

async function openBeforeMidnight(page: Page, path: string, utcDate: string) {
  await page.clock.install({ time: new Date(utcDate + "T14:59:00Z") });
  await page.clock.pauseAt(new Date(utcDate + "T14:59:58Z"));
  await page.goto(path, { waitUntil: "domcontentloaded" });
}

test("誕生日をまたぐと年齢・年齢帯の検索結果・件数が一緒に変わる", async ({ page }) => {
  await openBeforeMidnight(page, "/?q=Eugeo&age=20-24", "2027-01-22");
  const age = page.locator('[data-birth="2002-01-23"]');
  const count = page.locator("[data-search-count]");
  await expect(age).toBeVisible();
  await expect(age).toHaveText("24歳");
  await expect(count).toHaveText("1");
  const initialUrl = page.url();
  const historyLength = await page.evaluate(() => history.length);

  await page.clock.fastForward(1999);
  await expect(age).toHaveText("24歳");
  await page.clock.fastForward(1);
  await expect(age).toHaveText("25歳");
  await expect(age).toBeHidden();
  await expect(count).toHaveText("0");
  await expect(page.locator("[data-search-empty]")).toBeVisible();
  await expect(page).toHaveURL(initialUrl);
  expect(await page.evaluate(() => history.length)).toBe(historyLength);

  await page.locator("[data-age-filter]").selectOption("25-29");
  await expect(age).toBeVisible();
  await expect(age).toHaveText("25歳");
  await expect(count).toHaveText("1");
});

test("年越しで全員を加齢せず、翌日の誕生日にプロフィールだけ正しい年齢になる", async ({ page }) => {
  await openBeforeMidnight(page, "/streamers/shinji-san/", "2026-12-31");
  const age = page.locator('[data-birth="1995-01-02"]');
  await expect(age).toHaveText("31歳");
  await page.clock.fastForward(2000);
  await expect(age).toHaveText("31歳");
  await page.clock.fastForward(24 * 60 * 60 * 1000);
  await expect(age).toHaveText("32歳");
  await expect(page.locator("[data-profile-generation-link]")).toHaveAttribute("href", "/generations/1994/");
});

test("履歴から復元した早生まれのカードも再計算し、表示区分を保つ", async ({ page }) => {
  await openBeforeMidnight(page, "/generations/1995/#birth-1995", "2027-01-01");
  const age = page.locator('[data-birth="1995-01-02"]');
  await expect(age).toHaveText("31歳");
  await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent("pagehide", { persisted: true })));
  await page.clock.fastForward(3000);
  await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true })));
  await expect(age).toHaveText("32歳");
  await expect(page.locator("#generation-heading")).toHaveText("1995年生まれの配信者");
  await page.getByRole("button", { name: "同学年", exact: true }).click();
  await expect(age).toHaveCount(0);
  await page.getByRole("button", { name: "生まれ年", exact: true }).click();
  await expect(age).toHaveText("32歳");
});
