import { expect, test } from "@playwright/test";
import { getDisplayProfileImage } from "../../src/lib/profile-image";
import { calculateAge } from "../../src/utils/age";
import { getSchoolYear } from "../../src/utils/generation";
import { formatBirthDate, streamers } from "./streamers";

interface DeviceRecord {
  productId: string;
  type: string;
  manufacturer: string;
  productName: string;
  sourceUrl: string;
  sourceType:
    | "directStatement"
    | "ownedDeviceList"
    | "channelCommand"
    | "officialMaterial";
  sourceCommand?: string;
  usageConfirmedAt?: string;
  sourceUpdatedAt?: string;
  verificationNote?: string;
  lastVerifiedAt: string;
}

test.describe("全配信者のプロフィール", () => {
  for (const streamer of streamers) {
    test(`${streamer.slug} の登録情報をブラウザで表示する`, async ({ page }) => {
      const pageErrors: string[] = [];
      const consoleErrors: string[] = [];

      page.on("pageerror", (error) => pageErrors.push(error.message));
      page.on("console", (message) => {
        if (message.type() === "error") consoleErrors.push(message.text());
      });

      const response = await page.goto(`/streamers/${streamer.slug}/`, {
        waitUntil: "domcontentloaded"
      });
      expect(response?.status()).toBe(200);

      await expect(
        page.getByRole("heading", { level: 1, name: streamer.name, exact: true })
      ).toBeVisible();

      const profileImage = getDisplayProfileImage(
        streamer.profileImage,
        "profilePage"
      );
      const avatar = page.locator(".profile-avatar");

      if (profileImage) {
        await expect(avatar.locator("img")).toHaveAttribute("src", profileImage.src);
        await expect(avatar.locator("img")).toHaveAttribute("alt", profileImage.alt);
        await expect(avatar.locator("span")).toHaveCount(0);
      } else {
        await expect(avatar.locator("img")).toHaveCount(0);
        await expect(avatar.locator("span")).toHaveCount(1);
      }

      const ogpImage = getDisplayProfileImage(streamer.profileImage, "ogp");
      if (ogpImage) {
        const expectedOgpUrl = new URL(ogpImage.src, "https://streamerage.jp/").href;
        await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
          "content",
          expectedOgpUrl
        );
        await expect(page.locator('meta[name="twitter:image"]')).toHaveAttribute(
          "content",
          expectedOgpUrl
        );
        await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute(
          "content",
          "summary_large_image"
        );
      } else {
        await expect(page.locator('meta[property="og:image"]')).toHaveCount(0);
        await expect(page.locator('meta[name="twitter:image"]')).toHaveCount(0);
        await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute(
          "content",
          "summary"
        );
      }

      const age = calculateAge(streamer.birthDate);
      const ageValue = page.locator(".fact-card--age [data-birth]");
      await expect(ageValue).toHaveAttribute("data-birth", streamer.birthDate ?? "");
      await expect(ageValue).toHaveText(age === null ? "未確認" : `${age}歳`);

      const birthDateValue = page.locator(".fact-card__value--date");
      await expect(birthDateValue).toHaveText(
        formatBirthDate(streamer.birthDate, streamer.birthMonthDay)
      );

      if (streamer.birthDate) {
        await expect(birthDateValue.locator("time")).toHaveAttribute(
          "datetime",
          streamer.birthDate
        );
      } else {
        await expect(ageValue).not.toContainText(/\d+歳/);
        await expect(birthDateValue.locator("time")).toHaveCount(0);
      }

      const schoolYear = getSchoolYear(streamer.birthDate);
      const generationLink = page.locator("[data-profile-generation-link]");

      if (schoolYear === null) {
        await expect(generationLink).toHaveCount(0);
      } else {
        await expect(generationLink).toHaveAttribute(
          "href",
          `/generations/${schoolYear}/`
        );
        await expect(generationLink).toHaveText(/同じ学年の配信者を見る/);
      }

      const actualSocialLinks = await page.locator(".social-links a").evaluateAll(
        (links) => links.map((link) => (link as HTMLAnchorElement).href).sort()
      );
      const expectedSocialLinks = Object.values(streamer.socialLinks)
        .map((url) => new URL(url).href)
        .sort();
      expect(actualSocialLinks).toEqual(expectedSocialLinks);

      const streamerDevices = (streamer.devices ?? []) as DeviceRecord[];

      const jump = page.locator('a[href="#devices"]');
      await expect(jump).toHaveCount(streamerDevices.length ? 1 : 0);
      if (streamerDevices.length) {
        await expect(jump).toContainText("使用デバイス" + streamerDevices.length + "件を見る");
        await expect(page.locator("#devices .device-card")).toHaveCount(streamerDevices.length);
      }
      if (streamerDevices.length === 0) {
        await expect(
          page.getByText("使用デバイスは調査中です。", { exact: true })
        ).toBeVisible();
        await expect(page.locator(".device-card")).toHaveCount(0);
      } else {
        await expect(
          page.getByText("使用デバイスは調査中です。", { exact: true })
        ).toHaveCount(0);
        await expect(page.locator(".device-card")).toHaveCount(streamerDevices.length);

        for (const device of streamerDevices) {
          const card = page.locator(
            `[data-device-product-id="${device.productId}"]`
          );

          await expect(card).toHaveCount(1);
          await expect(card.locator(".device-category")).toHaveText(device.type);
          await expect(
            card.getByRole("heading", {
              level: 3,
              name: device.productName,
              exact: true
            })
          ).toBeVisible();
          await expect(card.locator(".manufacturer")).toHaveText(device.manufacturer);
          await expect(card.locator(".device-source-link")).toHaveAttribute(
            "href",
            device.sourceUrl
          );
          const sourceMeta = card.locator(".device-source-meta");
          const siteVerifiedTime = sourceMeta.locator("div").filter({
            hasText: "サイト確認日"
          }).locator("time");
          await expect(siteVerifiedTime).toHaveAttribute(
            "datetime",
            device.lastVerifiedAt
          );
          await expect(sourceMeta).toContainText("サイト確認日");

          const expectedSourceLabel = {
            directStatement: "本人の直接発言・動画",
            ownedDeviceList: "本人管理サイトのデバイス一覧",
            channelCommand: "配信チャンネルの公開コマンド",
            officialMaterial: "その他の公式資料"
          }[device.sourceType];
          const expectedBadgeLabel = {
            directStatement: "本人発言・動画",
            ownedDeviceList: "本人管理サイト",
            channelCommand: "公開コマンド",
            officialMaterial: "公式資料"
          }[device.sourceType];
          await expect(sourceMeta).toContainText(expectedSourceLabel);
          await expect(card.locator(".device-source-badge")).toHaveText(
            expectedBadgeLabel
          );

          const visibleSourceDates = card.locator("[data-device-source-dates]");
          await expect(visibleSourceDates).toBeVisible();

          if (device.usageConfirmedAt) {
            const [year, month, day] = device.usageConfirmedAt.split("-");
            await expect(visibleSourceDates).toContainText(
              `使用確認日：${year}年${Number(month)}月${Number(day)}日`
            );
          }

          if (device.sourceUpdatedAt) {
            const dateParts = new Intl.DateTimeFormat("ja-JP", {
              timeZone: "Asia/Tokyo",
              year: "numeric",
              month: "2-digit",
              day: "2-digit"
            }).formatToParts(new Date(device.sourceUpdatedAt));
            const dateValues = Object.fromEntries(
              dateParts.map(({ type, value }) => [type, value])
            );
            await expect(visibleSourceDates).toContainText(
              `${device.sourceType === "channelCommand" ? "公開コマンド更新日" : "出典更新日"}：${dateValues.year}年${Number(dateValues.month)}月${Number(dateValues.day)}日`
            );
          }

          if (!device.usageConfirmedAt && !device.sourceUpdatedAt) {
            const [year, month, day] = device.lastVerifiedAt.split("-");
            await expect(visibleSourceDates).toContainText(
              `出典確認日：${year}年${Number(month)}月${Number(day)}日`
            );
          }

          if (device.sourceCommand) {
            await expect(sourceMeta).toContainText("確認コマンド");
            await expect(sourceMeta.locator("code")).toHaveText(
              device.sourceCommand
            );
          } else {
            await expect(sourceMeta.locator("code")).toHaveCount(0);
          }

          const usageConfirmation = sourceMeta.locator("div").filter({
            hasText: "使用情報の基準日"
          });
          if (device.usageConfirmedAt) {
            await expect(card.locator(".device-continuation-note")).toHaveText(
              "現在も使用しているかは未確認です。"
            );
            await expect(usageConfirmation.locator("time")).toHaveAttribute(
              "datetime",
              device.usageConfirmedAt
            );
          } else {
            await expect(usageConfirmation).toHaveCount(0);
          }

          const sourceUpdatedTime = sourceMeta.locator("div").filter({
            hasText: device.sourceType === "channelCommand"
              ? "コマンド最終更新日"
              : "出典最終更新日"
          }).locator("time");
          if (device.sourceUpdatedAt) {
            await expect(sourceUpdatedTime).toHaveAttribute(
              "datetime",
              device.sourceUpdatedAt
            );
          } else {
            await expect(sourceUpdatedTime).toHaveCount(0);
          }

          if (device.sourceType === "channelCommand") {
            await expect(card.locator(".device-source-badge")).toHaveText(
              "公開コマンド"
            );
            await expect(card).not.toContainText(
              "本人が直接入力・発言した情報とは限りません"
            );
            await expect(card).not.toContainText("使用確認日");
          }

          if (device.verificationNote) {
            await expect(card.locator(".device-verification-note")).toHaveText(
              device.verificationNote
            );
          } else {
            await expect(card.locator(".device-verification-note")).toHaveCount(0);
          }

          await expect(card).not.toContainText("現在使用中");
          await expect(card.locator("a[rel~=sponsored]")).toHaveCount(0);
          const amazonOnly = device.productId === "benq-zowie-xl2566k";
          const hasAmazon = amazonOnly || [
            "magewell-pro-capture-dual-hdmi", "neumann-bcm-104",
            "apple-earpods-3-5mm",
            "audio-technica-at2035", "shure-sm7b", "shure-sm7db", "benq-zowie-xl2566x-plus", "benq-zowie-xl2586x-plus", "logicool-pro-x2-superstrike",
            "sony-inzone-m10s-ii-sdm-27q102"
          ].includes(device.productId);
          const hasRakuten = (hasAmazon && !amazonOnly) || ["sony-inzone-buds-wf-g700n", "razer-viper-v3-pro-faker-edition"].includes(device.productId);
          await expect(card.locator("[data-amazon]")).toHaveCount(hasAmazon ? 1 : 0);
          const label = device.productId === "sony-inzone-buds-wf-g700n" ? "INZONE Buds Glass Purple"
            : device.productId === "sony-inzone-m10s-ii-sdm-27q102" ? "INZONE M10S II"
            : device.productName;
          if (hasAmazon) {
            await expect(card.locator("[data-amazon] .sample")).toHaveText(label + "をAmazonで見る");
          }
          await expect(card.locator("img")).toHaveCount(hasRakuten ? 1 : 0);
          await expect(card.locator("[data-rakuten]")).toHaveCount(hasRakuten ? 1 : 0);
          if (amazonOnly) {
            await expect(card.locator(".product-note")).toContainText("新品・中古の区分と保証条件");
            await expect(page.locator(".affiliate-disclosure")).toContainText("Amazonのアソシエイト");
          }
          if (hasRakuten) {
            const photo = card.locator(".device-heading img.device-thumbnail");
            await expect(photo).toHaveAttribute("src", new RegExp(device.productId));
            await expect(photo).toHaveAttribute("alt", "");
            await expect(card.locator("a img")).toHaveCount(0);
            await expect(card.locator("[data-rakuten]")).toContainText(label + "を楽天市場で見る");
          }
        }
      }

      const birthdaySourceField = streamer.birthDate
        ? "birthDate"
        : streamer.birthMonthDay
          ? "birthMonthDay"
          : null;
      const birthdaySources = birthdaySourceField
        ? streamer.sources.filter((source) => source.field === birthdaySourceField)
        : [];
      const birthDateSourceSection = page.locator("[data-birth-date-sources]");

      if (birthdaySources.length === 0) {
        await expect(birthDateSourceSection).toHaveCount(0);
      } else {
        await expect(
          birthDateSourceSection.getByRole("heading", {
            level: 2,
            name: streamer.birthDate ? "生年月日の出典" : "誕生日の出典",
            exact: true
          })
        ).toBeVisible();

        const actualSourceLinks = await birthDateSourceSection
          .locator(".source-list a")
          .evaluateAll((links) =>
            links.map((link) => (link as HTMLAnchorElement).href).sort()
          );
        const expectedSourceLinks = birthdaySources
          .map((source) => new URL(source.url).href)
          .sort();
        expect(actualSourceLinks).toEqual(expectedSourceLinks);
        await expect(birthDateSourceSection.locator(".last-verified time")).toHaveAttribute(
          "datetime",
          streamer.lastVerifiedAt
        );
      }
      expect(pageErrors).toEqual([]);
      expect(consoleErrors).toEqual([]);
    });
  }
});

test("デバイス登録済み26人とその他の未登録者の件数が正しい", async () => {
  const expectedCounts = new Map([
    ["shaka", 10],
    ["k4sen", 7],
    ["laz", 5],
    ["vodka", 3],
    ["1tappy", 4],
    ["dep", 4],
    ["cpt", 3],
    ["francisco", 4],
    ["spygea", 6],
    ["shomaru7", 6],
    ["ta1yo", 3],
    ["suzuki-noriaki", 2],
    ["ras", 2],
    ["seki-yuta", 1],
    ["rion", 2],
    ["selly", 2],
    ["mondo", 2],
    ["gon", 1],
    ["mother3", 8],
    ["makiba", 3],
    ["mittiii", 3],
    ["tttcheekyttt", 5],
    ["wokka", 2],
    ["clutch-fi", 6],
    ["xnfri", 4],
    ["yukio", 7]
  ]);

  for (const streamer of streamers) {
    expect(streamer.devices ?? []).toHaveLength(expectedCounts.get(streamer.slug) ?? 0);
  }
});
