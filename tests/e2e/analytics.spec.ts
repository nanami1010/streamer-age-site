import { expect, test, type Page } from "@playwright/test";
import { SITE_CONFIG } from "../../site.config.mjs";

const origin = new URL(SITE_CONFIG.url).origin;
const measurementId = SITE_CONFIG.services.analytics.measurementId;
const tag = "https://www.googletagmanager.com/gtag/js?id=" + measurementId;

// Serve only locally built files, even for requests with the production hostname.
async function localPages(page: Page, host = origin) {
  const external: string[] = [];
  await page.route("**/*", async (route) => {
    const url = new URL(route.request().url());
    if (url.origin === host) {
      const file = url.pathname.endsWith("/") ? url.pathname + "index.html" : url.pathname;
      return route.fulfill({ path: "dist/client" + file });
    }
    external.push(url.href);
    if (url.href === tag) {
      return route.fulfill({ contentType: "application/javascript", body: "/* offline */" });
    }
    return route.abort();
  });
  return external;
}

const grant = (page: Page) => page.getByRole("button", { name: "同意する", exact: true });
const deny = (page: Page) => page.getByRole("button", { name: "同意しない", exact: true });
const settings = (page: Page) => page.getByRole("button", { name: "アクセス解析の設定" });

test("未選択・拒否・再訪時にGoogleに接続せず、320pxでも選択できる", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  const external = await localPages(page);
  await page.goto(origin);
  await expect(grant(page)).toBeInViewport();
  await expect(deny(page)).toBeInViewport();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  expect(external).toEqual([]);
  await deny(page).click();
  await page.goto(origin + "/devices/");
  await expect(grant(page)).toBeHidden();
  await settings(page).click();
  await expect(grant(page)).toBeVisible();
  expect(external).toEqual([]);
  await grant(page).click();
  await expect.poll(() => external.length).toBe(1);
  expect(external).toEqual([tag]);
});

test("同意時に正規URLだけを1回計測し、検索・参照元・広告を除外する", async ({ page }) => {
  const external = await localPages(page);
  await page.goto(origin + "/?q=private-query#secret", { referer: origin + "/?q=private-referer" });
  await grant(page).click();
  await page.locator("[data-search-input]").fill("OTANI");
  await expect.poll(() => external.length).toBe(1);
  expect(external).toEqual([tag]);
  const events = await page.evaluate(() =>
    (window as Window & { dataLayer?: IArguments[] }).dataLayer?.map(entry => Array.from(entry))
  );
  expect(events).toContainEqual(["consent", "default", expect.objectContaining({
    ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied"
  })]);
  const safeDefaults = expect.objectContaining({
    page_location: origin + "/", page_referrer: "", send_page_view: false,
    allow_google_signals: false, allow_ad_personalization_signals: false, cookie_domain: "none"
  });
  expect(events?.map(entry => entry[0])).toEqual(["consent", "set", "js", "config", "event"]);
  expect(events?.[1]).toEqual(["set", safeDefaults]);
  expect(events?.[3]).toEqual(["config", measurementId, safeDefaults]);
  expect(events?.filter(entry => entry[0] === "event")).toEqual([
    ["event", "page_view", { send_to: measurementId, page_location: origin + "/", page_referrer: "" }]
  ]);
  expect(JSON.stringify(events)).not.toMatch(/private-|secret|OTANI/i);
  await expect(page.locator('script[src*="googletagmanager"]')).toHaveAttribute("referrerpolicy", "no-referrer");
});

test("同意済みでも問い合わせと404は計測せず、撤回時に解析用Cookieを削除する", async ({ page }) => {
  const external = await localPages(page);
  await page.goto(origin);
  await grant(page).click();
  await expect.poll(() => external.length).toBe(1);
  await page.goto(origin + "/contact/");
  await expect(settings(page)).toBeVisible();
  await page.goto(origin + "/404.html");
  expect(external.filter(url => url === tag)).toHaveLength(1);
  await page.goto(origin + "/devices/");
  await expect.poll(() => external.filter(url => url === tag).length).toBe(2);
  await page.context().addCookies(["_ga", "_ga_" + measurementId.slice(2), "unrelated"].map(name => ({
    name, value: "test", url: origin + "/"
  })));
  await settings(page).click();
  await Promise.all([page.waitForEvent("load"), deny(page).click()]);
  expect((await page.context().cookies(origin)).map(c => c.name)).toEqual(["unrelated"]);
  await page.goto(origin + "/streamers/otani/");
  expect(external.filter(url => url === tag)).toHaveLength(2);
});

test("ブラウザ側での計測拒否を上書きしない", async ({ page }) => {
  const external = await localPages(page);
  await page.addInitScript(id => Reflect.set(window, "ga-disable-" + id, true), measurementId);
  await page.goto(origin);
  await grant(page).click();
  await expect(grant(page)).toBeHidden();
  expect(await page.evaluate(id => Reflect.get(window, "ga-disable-" + id), measurementId)).toBe(true);
  await expect(page.locator('script[src*="googletagmanager"]')).toHaveCount(0);
  expect(external).toEqual([]);
});

test("ステージングでは同意済みでもタグも同意画面も出さない", async ({ page }) => {
  const host = "https://staging.example.invalid";
  const external = await localPages(page, host);
  await page.addInitScript(() => localStorage.setItem("streamerage.analytics.v1", "granted"));
  await page.goto(host + "/");
  await expect(settings(page)).toBeHidden();
  await expect(grant(page)).toBeHidden();
  expect(external).toEqual([]);
});
