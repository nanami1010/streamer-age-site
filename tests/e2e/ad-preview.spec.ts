import { expect, test } from "@playwright/test";

test("通常表示では広告枠とダミーの商品ボタンを表示しない", async ({ page }) => {
  for (const path of ["/", "/devices/", "/streamers/shomaru7/", "/generations/1991/"]) {
    await page.goto(path);
    await expect(page.locator("#ad-preview, .product-ad-preview")).toHaveCount(0);
  }
});

for (const width of [375, 1280]) {
  test(`広告枠は検索結果の12人目の直後に入り、絞り込みに追従する（${width}px）`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/?ad-preview=1#ad-preview");
    const slot = page.locator("#streamer-list > #ad-preview");
    const cards = page.locator("[data-streamer-card]:visible");
    await expect(slot).toBeVisible();
    await expect(cards.nth(11).locator("+ #ad-preview")).toHaveCount(1);
    await expect(slot).toBeInViewport();
    const search = page.locator("[data-search-input]");
    await search.fill("shomaru7");
    await expect(cards).toHaveCount(1);
    await expect(slot).toHaveCount(0);
    await search.fill("no-such-streamer-for-preview");
    await expect(cards).toHaveCount(0);
    await expect(slot).toHaveCount(0);
    await search.clear();
    await expect(cards.nth(11).locator("+ #ad-preview")).toHaveCount(1);
    await expect(slot).toHaveCount(1);
  });
}

test("広告プレビューは商品番号を確認した製品だけに無効なボタンを表示し、外部通信しない", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  const external: string[] = [];
  await page.route("**/*", async (route) => {
    const { hostname } = new URL(route.request().url());
    if (!hostname || hostname === "localhost") return route.continue();
    external.push(hostname);
    await route.abort();
  });
  for (const path of ["/devices/", "/streamers/shomaru7/"]) {
    await page.goto(path + "?ad-preview=1#product-ad-preview");
    const button = page.locator(".product-ad-preview button");
    await expect(button).toBeDisabled();
    await expect(button).toBeInViewport();
    await expect(page.locator('[data-device-product-id="steelseries-apex-pro-tkl-jp"] .product-ad-preview')).toBeVisible();
    await expect(page.locator('[data-device-product-id="shure-se846-clear"] .product-ad-preview')).toHaveCount(0);
    await expect(page.locator('a[rel~="sponsored"]')).toHaveCount(0);
    if (path === "/devices/") {
      await page.locator("[data-device-filter]").selectOption("マウス");
      await expect(button).toBeHidden();
    } else {
      await expect(page.locator(".profile-content > #ad-preview:last-child")).toBeVisible();
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
  await page.goto("/generations/1991/?ad-preview=1#ad-preview");
  await expect(page.locator(".generation-content > #ad-preview:last-child")).toBeInViewport();
  expect(external).toEqual([]);
});
