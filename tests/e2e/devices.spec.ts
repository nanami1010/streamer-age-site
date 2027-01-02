import { mkdirSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { SITE_CONFIG } from "../../site.config.mjs";

test("使用デバイス一覧に105記録を86製品として表示する", async ({ page }) => {
  const response = await page.goto("/devices/");

  expect(response?.status()).toBe(200);
  await expect(page).toHaveTitle("配信者の使用デバイス一覧 | STREAMER AGE");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "配信者の使用デバイス一覧"
  );
  await expect(page.locator("[data-device-card]")).toHaveCount(86);
  await expect(page.locator("[data-device-usage]")).toHaveCount(105);
  await expect(page.locator("body")).not.toContainText("現在使用中");
});

test("同一製品の使用者をまとめ、異なるモデルを分離する", async ({ page }) => {
  await page.goto("/devices/");

  const m10s = page.locator("[data-device-card]").filter({
    has: page.getByRole("heading", {
      name: "INZONE M10S（SDM-27Q10S）",
      exact: true
    })
  });
  const m10sSecondGeneration = page.locator("[data-device-card]").filter({
    has: page.getByRole("heading", {
      name: "INZONE M10S II（SDM-27Q102）",
      exact: true
    })
  });

  await expect(m10s).toHaveCount(1);
  await expect(m10s.locator("[data-device-usage]")).toHaveCount(5);
  await expect(m10s.getByRole("link", { name: /SHAKA/ })).toHaveAttribute(
    "href",
    "/streamers/shaka/"
  );
  await expect(m10s.getByRole("link", { name: /k4sen/ })).toHaveAttribute(
    "href",
    "/streamers/k4sen/"
  );
  await expect(m10sSecondGeneration.locator("[data-device-usage]")).toHaveCount(1);
});

test("使用確認日・サイト確認日・出典を使用者ごとに表示する", async ({ page }) => {
  await page.goto("/devices/");

  const m10s = page.locator("[data-device-card]").filter({
    has: page.getByRole("heading", {
      name: "INZONE M10S（SDM-27Q10S）",
      exact: true
    })
  });
  const shakaUsage = m10s.locator("[data-device-usage]").filter({
    has: page.getByRole("link", { name: /SHAKA/ })
  });

  await expect(shakaUsage).toContainText("2025年11月27日");
  await expect(shakaUsage.locator("[data-device-source-dates]")).toHaveText(
    "使用確認日：2025年11月27日"
  );
  await expect(shakaUsage).toContainText("2026年11月12日");
  await expect(shakaUsage.getByRole("link", { name: /出典を確認/ })).toHaveAttribute(
    "href",
    "https://www.youtube.com/watch?v=gS4lbJ347vM&t=718s"
  );
  await shakaUsage.locator("summary").click();
  await expect(shakaUsage.locator(".device-source-meta")).toContainText(
    "使用情報の基準日"
  );
});

test("Nightbotの更新日時を使用確認日と区別して表示する", async ({ page }) => {
  await page.goto("/devices/");

  const hyperlight = page.locator("[data-device-card]").filter({
    has: page.getByRole("heading", { name: "Hyperlight", exact: true })
  });
  const vodkaUsage = hyperlight.locator("[data-device-usage]").filter({
    has: page.getByRole("link", { name: /ボドカ/ })
  });

  await expect(vodkaUsage.locator(".device-source-badge")).toHaveText(
    "公開コマンド"
  );
  await expect(vodkaUsage.locator(".device-source-link")).toBeVisible();
  await expect(vodkaUsage.locator("[data-device-source-dates]")).toHaveText(
    "公開コマンド更新日：2026年2月21日"
  );
  await expect(vodkaUsage.locator("[data-device-source-dates]")).not.toContainText(
    "使用情報の基準日"
  );
  await expect(vodkaUsage).not.toContainText(
    "本人が直接入力・発言した情報とは限りません"
  );
  await expect(vodkaUsage).not.toContainText("使用確認日");

  const details = vodkaUsage.locator(".device-source-details");
  const summary = details.locator("summary");
  await summary.focus();
  await page.keyboard.press("Enter");
  await expect(details).toHaveAttribute("open", "");
  await expect(details.locator(".device-source-meta")).toContainText(
    "配信チャンネルの公開コマンド"
  );
  await expect(details.locator(".device-source-meta")).toContainText("確認コマンド");
  await expect(details.locator(".device-source-meta code")).toHaveText("!mouse");
  await expect(details.locator(".device-source-meta")).toContainText(
    "コマンド最終更新日"
  );
  await expect(details.locator(".device-source-meta")).toContainText("2026年2月21日");
  await expect(details.locator(".device-source-meta")).toContainText("2026年11月10日");
  await expect(
    vodkaUsage.locator('[data-device-source-dates] time[datetime="2026-02-21T03:22:04.370Z"]')
  ).toHaveCount(1);
  await expect(
    vodkaUsage.locator('.device-source-meta time[datetime="2026-02-21T03:22:04.370Z"]')
  ).toHaveCount(1);

  const skypad = page.locator("[data-device-card]").filter({
    has: page.getByRole("heading", { name: "2.0", exact: true })
  });
  const tappyUsage = skypad.locator("[data-device-usage]").filter({
    has: page.getByRole("link", { name: /1tappy/ })
  });
  await expect(tappyUsage).toContainText("2026年6月26日");
  await expect(tappyUsage.locator("[data-device-source-dates]")).toHaveText(
    "公開コマンド更新日：2026年6月26日"
  );
  await expect(tappyUsage.locator("[data-device-source-dates]")).not.toContainText(
    "使用確認日"
  );
  await expect(
    tappyUsage.locator('[data-device-source-dates] time[datetime="2026-06-25T18:40:57.774Z"]')
  ).toHaveCount(1);
  await expect(
    tappyUsage.locator('.device-source-meta time[datetime="2026-06-25T18:40:57.774Z"]')
  ).toHaveCount(1);
});

test("詳細を開かずに配信者ごとの使用情報日を表示する", async ({ page }) => {
  await page.goto("/devices/");

  const m10s = page.locator("[data-device-card]").filter({
    has: page.getByRole("heading", {
      name: "INZONE M10S（SDM-27Q10S）",
      exact: true
    })
  });
  const shakaUsage = m10s.locator("[data-device-usage]").filter({
    has: page.getByRole("link", { name: /SHAKA/ })
  });
  const k4senUsage = m10s.locator("[data-device-usage]").filter({
    has: page.getByRole("link", { name: /k4sen/ })
  });

  await expect(shakaUsage.locator("details")).not.toHaveAttribute("open", "");
  await expect(k4senUsage.locator("details")).not.toHaveAttribute("open", "");
  await expect(shakaUsage.locator("[data-device-source-dates]")).toHaveText(
    "使用確認日：2025年11月27日"
  );
  await expect(k4senUsage.locator("[data-device-source-dates]")).toHaveText(
    "使用確認日：2026年6月30日"
  );
  await expect(shakaUsage.locator("[data-device-source-dates]")).not.toContainText(
    "2026年6月30日"
  );
  await expect(k4senUsage.locator("[data-device-source-dates]")).not.toContainText(
    "2025年11月27日"
  );
});

test("配信者の読み・製品名・型番を種類と組み合わせて絞り込める", async ({ page }) => {
  await page.goto("/devices/");
  const query = page.getByRole("searchbox", { name: "配信者名・製品名・型番" });
  const filter = page.locator("[data-device-filter]");
  const visible = page.locator("[data-device-card]:visible");
  const clear = page.getByRole("button", { name: "条件をクリア" });
  await expect(clear).toBeDisabled();
  for (const text of ["タイヨウ　マウス", "ｔａ１ｙｏ　ＳＵＰＥＲＳＴＲＩＫＥ", "GPPD004WLSTRK", "G-PPD-004WL-STRK"]) {
    await query.fill(text);
    await expect(visible).toHaveCount(1);
    await expect(visible).toHaveAttribute("data-device-product-id", "logicool-pro-x2-superstrike");
  }
  await filter.selectOption("マイク");
  await expect(page.locator("[data-device-count]")).toHaveText("0");
  await expect(page.locator("[data-device-empty]")).toBeVisible();
  await expect(page.locator(".affiliate-disclosure")).toBeHidden();
  await query.fill("ＳＰＹＧＥＡ ＡＴ２０３５");
  await expect(visible).toHaveCount(1);
  await expect(visible).toContainText("shomaru7");
  await expect(page.locator(".affiliate-disclosure")).toBeVisible();
  await expect(page).toHaveURL(/\/devices\/$/);
  await clear.click();
  await expect(query).toBeFocused();
  await expect(query).toHaveValue("");
  await expect(filter).toHaveValue("");
  await expect(visible).toHaveCount(86);
  await expect(page.locator("[data-device-empty]")).toBeHidden();
});

test("XL2566Kの検索で4人の出典と専用のAmazonリンクだけを表示する", async ({ page }) => {
  await page.goto("/devices/");
  await page.getByRole("searchbox", { name: "配信者名・製品名・型番" }).fill("XL2566K");
  const card = page.locator("[data-device-card]:visible");
  await expect(card).toHaveCount(1);
  await expect(card).toHaveAttribute("data-device-product-id", "benq-zowie-xl2566k");
  await expect(card.locator("[data-amazon] .sample")).toHaveText("XL2566KをAmazonで見る");
  await expect(card.locator("[data-rakuten], .device-thumbnail")).toHaveCount(0);
  await expect(card.locator(".product-note")).toContainText("新品・中古の区分と保証条件");
  await expect(page.locator("[data-amazon-disclosure]")).toBeVisible();
  await expect(card.locator("[data-device-usage]")).toHaveCount(4);
  for (const [handle, command, date] of [
    ["gon_vl", "!monitor", "2022-11-21T01:34:49.362Z"],
    ["mother3rd", "!monitor", "2023-03-18T11:26:13.740Z"],
    ["clutch_fii", "!devices", "2024-06-30T00:11:42.966Z"],
    ["tttcheekyttt", "!monitor", "2026-12-01T07:37:25.680Z"]
  ]) {
    const usage = card.locator("[data-device-usage]").filter({
      has: page.locator('a[href="https://nightbot.tv/t/' + handle + '/commands"]')
    });
    await expect(usage.locator("[data-device-source-dates] time")).toHaveAttribute("datetime", date);
    await usage.locator("summary").click();
    await expect(usage.locator(".device-source-meta code")).toHaveText(command);
  }
});

test("プロフィールから機材に直接移動し、初代とM10S IIを区別できる", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 880 });
  await page.goto("/streamers/k4sen/");
  await page.getByRole("link", { name: "使用デバイス7件を見る" }).click();
  await expect(page).toHaveURL(/\/streamers\/k4sen\/#devices$/);
  await expect(page.locator("#devices h2")).toBeInViewport();
  const first = page.locator('[data-device-product-id="sony-inzone-m10s-sdm-27q10s"]');
  const second = page.locator('[data-device-product-id="sony-inzone-m10s-ii-sdm-27q102"]');
  await expect(first.locator(".product-link")).toHaveCount(0);
  await expect(second.locator(".product-link")).toHaveCount(2);
  await expect(second.locator(".model")).toHaveText("（SDM-27Q102）");
  await expect(second.locator(".purchase-links")).not.toContainText("SDM-27Q102");
  await expect(page.locator("#devices .device-thumbnail")).toHaveCount(4);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});

test("XL2586X+の写真・販売先・掲載者をXL2566X+と区別する", async ({ page }) => {
  await page.goto("/devices/");
  const card = page.locator("[data-device-card]:visible");
  for (const [name, id, slug] of [
    ["XL2586X+", "benq-zowie-xl2586x-plus", "makiba"],
    ["XL2566X+", "benq-zowie-xl2566x-plus", "laz"]
  ]) {
    await page.getByRole("searchbox").fill(name);
    await expect(card).toHaveCount(1);
    await expect(card).toHaveAttribute("data-device-product-id", id);
    await expect(card.locator(".streamer-link")).toHaveAttribute("href", "/streamers/" + slug + "/");
    await expect(card.locator(".device-thumbnail")).toHaveAttribute("src", new RegExp(id));
    await expect(card.locator("[data-rakuten] .sample")).toHaveText(name + "を楽天市場で見る");
    await expect(card.locator("[data-amazon] .sample")).toHaveText(name + "をAmazonで見る");
  }
});

test("SM7Bで検索するとまざー3のマイクだけに単品写真と購入先を表示する", async ({ page }) => {
  await page.goto("/devices/");
  await page.getByRole("searchbox").fill("SM7B");
  const card = page.locator("[data-device-card]:visible");
  await expect(card).toHaveCount(1);
  await expect(card).toHaveAttribute("data-device-product-id", "shure-sm7b");
  await expect(card.locator(".streamer-link")).toHaveAttribute("href", "/streamers/mother3/");
  await expect(card.locator(".device-thumbnail")).toHaveAttribute("src", /shure-sm7b\./);
  await expect(card.locator("[data-rakuten] .sample")).toHaveText("SM7Bを楽天市場で見る");
  await expect(card.locator("[data-amazon] .sample")).toHaveText("SM7BをAmazonで見る");
});

test("購入先と広告開示が対象製品の絞り込みに追従する", async ({ page }) => {
  await page.goto("/devices/");
  const notice = page.locator(".affiliate-disclosure");
  const visible = page.locator("[data-device-card]:visible");
  for (const [type, rakuten, amazon] of [
    ["キーボード", 0, 0], ["イヤホン", 2, 1], ["マウス", 2, 1], ["マイク", 4, 4], ["キャプチャーボード", 1, 1], ["モニター", 3, 4], ["", 12, 11]
  ] as const) {
    await page.locator("[data-device-filter]").selectOption(type);
    await expect(visible.locator("[data-rakuten]")).toHaveCount(rakuten);
    await expect(visible.locator("[data-amazon]")).toHaveCount(amazon);
    await expect(visible.locator(".device-thumbnail")).toHaveCount(rakuten);
    await expect(notice).toBeVisible({ visible: rakuten + amazon > 0 });
    await expect(notice.locator("[data-amazon-disclosure]")).toBeVisible({ visible: amazon > 0 });
  }
  await expect(visible.locator(".purchase-links .pr")).toHaveText(Array(23).fill("PR"));
  await expect(visible.locator('.sample[aria-disabled="true"]')).toHaveCount(23);
  await expect(page.locator("a[rel~=sponsored]")).toHaveCount(0);
});

test("型番で販売先と購入前の注意を絞り込み、プロフィールでも同じ注意を表示する", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 880 });
  for (const [query, id, slug, note] of [
    ["008483", "neumann-bcm-104", "k4sen", "マイクアームは付属しません"],
    ["11080", "magewell-pro-capture-dual-hdmi", "shaka", "返品不可"]
  ]) {
    await page.goto("/devices/");
    await page.getByRole("searchbox").fill(query);
    await expect(page.locator("[data-device-card]:visible")).toHaveCount(1);
    const card = page.locator('[data-device-product-id="' + id + '"]');
    for (const view of ["catalog", "profile"]) {
      if (view === "profile") await page.goto("/streamers/" + slug + "/#devices");
      await expect(card).toBeVisible();
      await expect(card.locator(".product-note")).toContainText(note);
      await expect(card.locator(".product-link .pr")).toHaveText(["PR", "PR"]);
      await expect(card.locator("a[rel~=sponsored]")).toHaveCount(0);
      expect(await card.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
    }
  }
});

test("楽天の写真は12製品の名前の右に収め、出典と購入リンクの位置を保つ", async ({ page }) => {
  await page.goto("/devices/");
  await expect(page.locator(".device-thumbnail")).toHaveCount(12);
  for (const id of ["magewell-pro-capture-dual-hdmi", "neumann-bcm-104", "apple-earpods-3-5mm", "razer-viper-v3-pro-faker-edition", "audio-technica-at2035", "shure-sm7b", "shure-sm7db", "benq-zowie-xl2566x-plus", "benq-zowie-xl2586x-plus", "logicool-pro-x2-superstrike", "sony-inzone-buds-wf-g700n", "sony-inzone-m10s-ii-sdm-27q102"]) {
    const card = page.locator('[data-device-product-id="' + id + '"]');
    const photo = card.locator(".device-thumbnail");
    await expect(photo).toHaveAttribute("src", new RegExp(id));
    await photo.scrollIntoViewIfNeeded();
    await photo.evaluate((el: HTMLImageElement) => el.decode());
    for (const width of [320, 390, 1280]) {
      await page.setViewportSize({ width, height: 900 });
      const layout = await card.evaluate((el) => {
        const rect = (selector: string) => el.querySelector(selector)!.getBoundingClientRect();
        const img = rect(".device-thumbnail");
        return {
          fits: [...el.querySelectorAll(".product-link")].every((link) =>
            link.scrollWidth <= link.clientWidth && link.getBoundingClientRect().height >= 44),
          separate: rect("h3").right < img.left && img.bottom <= rect(".device-users").top,
          width: img.width,
          height: img.height,
          local: new URL(el.querySelector("img")!.src).origin === location.origin
        };
      });
      expect(layout.separate && layout.local && layout.fits).toBe(true);
      expect(layout.width).toBeLessThanOrEqual(80);
      expect(layout.height).toBe(layout.width);
    }
  }
});

test("SE846の出典とSE535への誤購入導線を分離する", async ({ page }) => {
  await page.goto("/devices/");

  const se846 = page.locator('[data-device-product-id="shure-se846-clear"]');
  const shomaru7Usage = se846.locator("[data-device-usage]").filter({
    has: page.getByRole("link", { name: /shomaru7/ })
  });

  await expect(se846).toHaveCount(1);
  await expect(shomaru7Usage).toHaveCount(1);
  await expect(
    shomaru7Usage.getByRole("link", { name: /出典を確認/ })
  ).toHaveAttribute("href", "https://nightbot.tv/t/shomaru7/commands");
  await expect(se846.locator(".purchase-links")).toHaveCount(0);
  await expect(
    se846.locator('a[href*="3RV7nYm"], a[href*="se535" i]')
  ).toHaveCount(0);
  await expect(shomaru7Usage.locator("[data-device-source-dates]")).toHaveText(
    "公開コマンド更新日：2022年10月13日"
  );

  await shomaru7Usage.locator("summary").click();
  await expect(shomaru7Usage.locator(".device-verification-note")).toContainText(
    "SE535のAmazon検索へ到達します"
  );
  await expect(shomaru7Usage.locator(".device-verification-note")).toContainText(
    "製品同一性は要確認です"
  );
  await expect(shomaru7Usage.locator(".device-source-meta")).toContainText(
    "2026年11月13日"
  );

  await page.goto("/streamers/shomaru7/");
  const profileSe846 = page.locator(
    '[data-device-product-id="shure-se846-clear"]'
  );
  await expect(profileSe846).toHaveCount(1);
  await expect(profileSe846.locator(".purchase-links")).toHaveCount(0);
  await expect(
    profileSe846.getByRole("link", { name: /出典を確認/ })
  ).toHaveAttribute("href", "https://nightbot.tv/t/shomaru7/commands");
});

test("既存カテゴリーで絞り込み、全件表示へ戻せる", async ({ page }) => {
  await page.goto("/devices/");

  const filter = page.getByLabel("デバイスの種類");
  await expect(filter.locator("option")).toHaveCount(14);

  await filter.selectOption("モニター");
  await expect(page.locator("[data-device-card]:visible")).toHaveCount(7);
  await expect(page.locator("[data-device-count]")).toHaveText("7");

  await filter.selectOption("");
  await expect(page.locator("[data-device-card]:visible")).toHaveCount(86);
  await expect(page.locator("[data-device-count]")).toHaveText("86");
});

test("新規公開コマンド記録の日付と出典を使用者ごとに表示する", async ({ page }) => {
  await page.goto("/devices/");

  const sentinelsMouse = page.locator("[data-device-card]").filter({
    has: page.getByRole("heading", {
      name: "Viper V3 Pro Sentinels Edition",
      exact: true
    })
  });
  const rionUsage = sentinelsMouse.locator("[data-device-usage]").filter({
    has: page.getByRole("link", { name: /rion/ })
  });

  await expect(rionUsage.locator(".device-source-badge")).toHaveText(
    "公開コマンド"
  );
  await expect(rionUsage.locator("[data-device-source-dates]")).toHaveText(
    "公開コマンド更新日：2025年12月22日"
  );
  await expect(rionUsage.locator("[data-device-source-dates]")).not.toContainText(
    "使用確認日"
  );
  await expect(rionUsage.getByRole("link", { name: /出典を確認/ })).toHaveAttribute(
    "href",
    "https://nightbot.tv/t/cr_rion/commands"
  );
  await rionUsage.locator("summary").click();
  await expect(rionUsage.locator(".device-source-meta")).toContainText(
    "コマンド最終更新日"
  );
  await expect(rionUsage.locator(".device-source-meta code")).toHaveText("!mouse");
});

test("トップ下部と共通ヘッダーから一覧へ移動でき、SEO設定を維持する", async ({ page }) => {
  await page.goto("/");
  const searchRoot = page.locator("[data-streamer-search-root]");
  const promo = page.locator("[data-device-directory-promo]");
  await expect(promo).toHaveCount(1);
  await expect(searchRoot.locator("[data-device-directory-promo]")).toHaveCount(0);
  await expect(
    page.locator(
      "main.home-main > [data-streamer-search-root] ~ [data-device-directory-promo]"
    )
  ).toHaveCount(1);

  const navigation = page.getByRole("navigation", { name: "サイトナビゲーション" });
  await expect(
    navigation.getByRole("link", { name: "使用デバイス", exact: true })
  ).toHaveAttribute("href", "/devices/");

  const promoLink = promo.getByRole("link", { name: /使用デバイス一覧を見る/ });
  await expect(promoLink).toHaveAttribute("href", "/devices/");
  await promoLink.click();

  await expect(page).toHaveURL(/\/devices\/$/);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    "href",
    "https://streamerage.jp/devices/"
  );
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
    "content",
    SITE_CONFIG.indexingEnabled ? "index, follow" : "noindex, follow"
  );
  await expect(page.locator('meta[property="og:site_name"]')).toHaveAttribute(
    "content",
    "STREAMER AGE"
  );
});

for (const width of [320, 375, 768, 1280]) {
  test(`${width}pxで使用デバイス一覧が横にはみ出さない`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/devices/");

    const dimensions = await page.evaluate(() => ({
      viewport: window.innerWidth,
      document: document.documentElement.scrollWidth,
      body: document.body.scrollWidth
    }));
    expect(dimensions.document).toBeLessThanOrEqual(dimensions.viewport);
    expect(dimensions.body).toBeLessThanOrEqual(dimensions.viewport);

    const firstCard = await page.locator("[data-device-card]").first().boundingBox();
    expect(firstCard).not.toBeNull();
    expect(firstCard!.x).toBeGreaterThanOrEqual(-0.5);
    expect(firstCard!.x + firstCard!.width).toBeLessThanOrEqual(width + 0.5);

    if (width === 375 || width === 1280) {
      mkdirSync("test-results/screenshots", { recursive: true });
      await page.screenshot({
        path: `test-results/screenshots/devices-${width}.png`,
        fullPage: true
      });
    }
  });
}
