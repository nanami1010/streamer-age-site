import { expect, test, type Page } from "@playwright/test";
import { SITE_CONFIG } from "../../site.config.mjs";
import { getDisplayProfileImage } from "../../src/lib/profile-image";
import { calculateAge } from "../../src/utils/age";
import {
  getAffiliationOptions,
  getAffiliationOrganizations
} from "../../src/utils/affiliation";
import {
  getSchoolYear,
  getSchoolYearRange,
  groupBySchoolYear
} from "../../src/utils/generation";
import { formatBirthDate, streamers, type StreamerRecord } from "./streamers";

const knownBirthDateStreamers = streamers.filter(
  (streamer): streamer is StreamerRecord & { birthDate: string } =>
    streamer.birthDate !== null
);
const generations = groupBySchoolYear(knownBirthDateStreamers);
const unknownBirthDateStreamers = streamers.filter(
  (streamer) => streamer.birthDate === null
);

function generationCardFor(page: Page, name: string) {
  return page.locator("[data-generation-streamer]").filter({
    has: page.getByRole("heading", { name, exact: true })
  });
}

test("スマホ幅のトップ・年度別一覧からプロフィールと使用デバイスを別々に開ける", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 860 });
  for (const path of ["/", "/generations/1991/"]) {
    await page.goto(path);
    const card = page.locator("article").filter({
      has: page.getByRole("heading", { name: "k4sen", exact: true })
    });
    await card.getByRole("link", { name: /k4senの使用デバイス/ }).click();
    await expect(page).toHaveURL(/\/streamers\/k4sen\/#devices$/);
    await expect(page.locator("#devices h2")).toBeInViewport();

    await page.goto(path);
    await card.getByRole("link", { name: "k4senのプロフィールを見る" }).click();
    await expect(page).toHaveURL(/\/streamers\/k4sen\/$/);
  }
});

test("共通ヘッダーから年度一覧へ移動できる", async ({ page }) => {
  await page.goto("/");
  const link = page.getByRole("link", { name: "同学年で探す" });
  await expect(link).toHaveAttribute("href", "/generations/");
  await link.click();
  await expect(page).toHaveURL(/\/generations\/$/);
});

test("年度一覧を登録データから生成し、年度不明を除外する", async ({ page }) => {
  const response = await page.goto("/generations/");
  expect(response?.status()).toBe(200);
  await expect(
    page.getByRole("heading", { level: 1, name: "同学年で探す" })
  ).toBeVisible();
  await expect(page.locator("[data-generation-link]")).toHaveCount(generations.length);

  let listedStreamerCount = 0;

  for (const { year, members } of generations) {
    const link = page.locator(`[data-generation-year="${year}"]`);
    await expect(link).toHaveAttribute("href", `/generations/${year}/`);
    await expect(link).toContainText(`${year}年度生まれ`);
    await expect(link).toContainText(`${members.length}人`);
    listedStreamerCount += members.length;
  }

  expect(listedStreamerCount).toBe(knownBirthDateStreamers.length);
  expect(unknownBirthDateStreamers.length).toBeGreaterThan(0);
});

for (const { year, members } of generations) {
  test(`${year}年度ページに該当する配信者だけを表示する`, async ({ page }) => {
    const response = await page.goto(`/generations/${year}/`, {
      waitUntil: "networkidle"
    });
    expect(response?.status()).toBe(200);

    const range = getSchoolYearRange(year);
    await expect(
      page.getByRole("heading", {
        level: 1,
        name: `${year}年度生まれの配信者`
      })
    ).toBeVisible();
    await expect(page.getByText(`${range.label}生まれ`, { exact: true })).toBeVisible();
    await expect(page.locator("[data-generation-streamer]")).toHaveCount(members.length);

    for (const streamer of members) {
      const card = generationCardFor(page, streamer.name);
      await expect(card).toHaveCount(1);
      await expect(card).toContainText(formatBirthDate(streamer.birthDate));
      await expect(card.locator("[data-birth]")).toHaveText(
        `${calculateAge(streamer.birthDate)}歳`
      );
      await expect(card.locator(".streamer-card__link")).toHaveAttribute(
        "href",
        `/streamers/${streamer.slug}/`
      );
      await expect(card.locator(".streamer-card__link")).toContainText(
        "プロフィールを見る"
      );
      const shortcut = card.locator(".device-shortcut");
      const count = streamer.devices?.length ?? 0;
      await expect(shortcut).toHaveCount(count ? 1 : 0);
      if (count) {
        await expect(shortcut).toHaveAttribute("href", "/streamers/" + streamer.slug + "/#devices");
        await expect(shortcut.locator("strong")).toHaveText(count + "件");
      }

      const profileImage = getDisplayProfileImage(
        streamer.profileImage,
        "generationCard"
      );
      const avatar = card.locator(".generation-streamer-card__avatar");

      if (profileImage) {
        await expect(avatar.locator("img")).toHaveAttribute("src", profileImage.src);
        await expect(avatar.locator("img")).toHaveAttribute("alt", profileImage.alt);
        await expect(avatar.locator("span")).toHaveCount(0);
      } else {
        await expect(avatar.locator("img")).toHaveCount(0);
        await expect(avatar.locator("span")).toHaveCount(1);
      }
    }

    for (const streamer of streamers.filter(
      (candidate) => getSchoolYear(candidate.birthDate) !== year
    )) {
      await expect(generationCardFor(page, streamer.name)).toHaveCount(0);
    }
  });
}

test("指定された主要4年度の同学年グループが正しい", async ({ page }) => {
  const expectedGroups = new Map<number, string[]>([
    [1990, ["関優太", "もこう", "たいじ", "風次", "恭一郎", "トナカイト", "ファン太"]],
    [1991, ["SHAKA", "k4sen", "shomaru7", "しゃるる", "Amatsuki"]],
    [1994, ["しょぼすけ", "あっさりしょこ", "あびつん", "クロノア", "Francisco", "まざー3", "Day1", "らいじん", "しんじさん"]],
    [1995, ["スタンミじゃぱん", "Laz", "Zerost", "ぺいんと", "トラゾー", "ハセシン", "rion", "たかやスペシャル", "たぬき忍者", "ボドカ"]]
  ]);

  for (const [year, expectedNames] of expectedGroups) {
    await page.goto(`/generations/${year}/`);
    const actualNames = await page
      .locator("[data-generation-streamer] h2")
      .allTextContents();
    expect(new Set(actualNames)).toEqual(new Set(expectedNames));
  }
});

test("年度詳細でも登録データ由来の所属で絞り込める", async ({ page }) => {
  const targetGeneration = generations.find(({ members }) => {
    const affiliations = getAffiliationOptions(
      members.map((streamer) => streamer.affiliation)
    );
    return affiliations.length >= 2;
  });
  expect(targetGeneration).toBeDefined();

  const affiliations = getAffiliationOptions(
    targetGeneration!.members.map((streamer) => streamer.affiliation)
  );
  const selectedAffiliation = affiliations[0];
  const expected = targetGeneration!.members.filter(
    (streamer) =>
      getAffiliationOrganizations(streamer.affiliation).includes(
        selectedAffiliation
      )
  );

  const parameters = new URLSearchParams({ affiliation: selectedAffiliation });
  await page.goto(
    `/generations/${targetGeneration!.year}/?${parameters.toString()}`
  );

  const filter = page.locator("[data-generation-affiliation-filter]");
  await expect(filter.locator("option")).toHaveText([
    "すべての所属",
    ...affiliations
  ]);
  await expect(filter).toHaveValue(selectedAffiliation);
  await expect(
    page.locator("[data-generation-streamer]:visible")
  ).toHaveCount(expected.length);
  await expect(page.locator("[data-generation-count]")).toHaveText(
    String(expected.length)
  );

  for (const streamer of expected) {
    await expect(generationCardFor(page, streamer.name)).toBeVisible();
  }

  await filter.selectOption("");
  await expect(page).toHaveURL(`/generations/${targetGeneration!.year}/`);
  await expect(
    page.locator("[data-generation-streamer]:visible")
  ).toHaveCount(targetGeneration!.members.length);
});

test("登録者が存在しない年度ページは生成しない", async ({ request }) => {
  const response = await request.get("/generations/2100/");
  expect(response.status()).toBe(404);
});

test("年度ページのSEOメタ情報と検索掲載設定が一致する", async ({ page }) => {
  for (const { year } of generations) {
    await page.goto(`/generations/${year}/`);
    const expectedUrl = `https://streamerage.jp/generations/${year}/`;

    await expect(page).toHaveTitle(
      `${year}年度生まれの配信者一覧 | STREAMER AGE`
    );
    await expect(page.locator('meta[name="description"]')).toHaveAttribute(
      "content",
      new RegExp(`${year}年4月2日`)
    );
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      "href",
      expectedUrl
    );
    await expect(page.locator('meta[property="og:url"]')).toHaveAttribute(
      "content",
      expectedUrl
    );
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
      "content",
      SITE_CONFIG.indexingEnabled ? "index, follow" : "noindex, follow"
    );
  }
});
