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
  for (const { year, members } of generations) {
    await page.goto(`/generations/${year}/`);
    const expectedUrl = `https://streamerage.jp/generations/${year}/`;

    await expect(page).toHaveTitle(
      `${year}年度生まれの配信者一覧 | STREAMER AGE`
    );
    await expect(page.locator('meta[name="description"]')).toHaveAttribute(
      "content",
      new RegExp(`${year}年4月2日.*配信者${members.length}人`)
    );
    const count = bornIn(year).length;
    const description = await page.locator('meta[name="description"]').getAttribute("content");
    if (count) expect(description).toContain(`${year}年生まれの配信者${count}人`);
    else expect(description).not.toContain("「生まれ年」");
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

const birthYears = [...new Set(knownBirthDateStreamers.map(s => Number(s.birthDate.slice(0, 4))))];
const bornIn = (year: number) => knownBirthDateStreamers
  .filter(s => s.birthDate.startsWith(year + "-"))
  .sort((a, b) => a.birthDate.localeCompare(b.birthDate));

test("生まれ年一覧から全員を重複なく探せて、正規URLは既存の年度ページを使う", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 820 });
  await page.goto("/generations/");
  const birth = page.getByRole("button", { name: "生まれ年", exact: true });
  await birth.click();
  await expect(page).toHaveURL(/\/generations\/#birth$/);
  await expect(page.getByRole("heading", { name: "生まれ年で探す" })).toBeVisible();
  await expect(page.locator("[data-generation-link]:visible")).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  const links = await page.locator("[data-birth-year]:visible").evaluateAll(links =>
    links.map(link => ({ year: Number(link.getAttribute("data-birth-year")), href: link.getAttribute("href")! }))
  );
  expect(links.map(link => link.year)).toEqual([...birthYears].sort((a, b) => b - a));

  const seen: string[] = [];
  for (const { year, href } of links) {
    const target = generations.some(group => group.year === year) ? year : year - 1;
    expect(href).toBe(`/generations/${target}/#birth-${year}`);
    const response = await page.goto(href, { waitUntil: "domcontentloaded" });
    if (response) expect(response.status()).toBe(200);
    await expect(birth).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator("#generation-heading")).toHaveText(`${year}年生まれの配信者`);
    await expect(page.locator(".generation-hero__range")).toHaveText(`${year}年1月1日〜${year}年12月31日生まれ`);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", `https://streamerage.jp/generations/${target}/`);
    const expected = bornIn(year);
    const cards = page.locator("[data-generation-streamer]:visible");
    await expect(cards).toHaveCount(expected.length);
    const actual = await cards.evaluateAll(nodes => nodes.map(node => ({
      path: node.querySelector(".streamer-card__link")?.getAttribute("href"),
      date: node.querySelector("time")?.dateTime,
      age: node.querySelector("[data-birth]")?.textContent?.trim()
    })));
    expect(actual.map(item => item.date)).toEqual(expected.map(s => s.birthDate));
    expect(actual.map(item => item.path).sort()).toEqual(expected.map(s => `/streamers/${s.slug}/`).sort());
    expect(actual.map(item => item.age)).toEqual(expected.map(s => `${calculateAge(s.birthDate)}歳`));
    seen.push(...actual.map(item => item.path!));
    await expect(page.locator("[data-generation-count]")).toHaveText(String(expected.length));
    await expect(page.locator("[data-generation-affiliation-filter] option")).toHaveText([
      "すべての所属", ...getAffiliationOptions(expected.map(s => s.affiliation))
    ]);
  }
  expect(new Set(seen).size).toBe(knownBirthDateStreamers.length);
  expect(seen).toHaveLength(knownBirthDateStreamers.length);
});

test("同じ人数でも早生まれが入れ替わり、所属・戻る・進むと連動する", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 860 });
  await page.goto("/generations/1996/?preview=1");
  const school = page.getByRole("button", { name: "同学年", exact: true });
  const birth = page.getByRole("button", { name: "生まれ年", exact: true });
  const select = page.locator("[data-generation-affiliation-filter]");
  await expect(school).toHaveAttribute("aria-pressed", "true");
  await expect(generationCardFor(page, "ade")).toBeVisible();
  await select.selectOption("REJECT");
  await birth.focus();
  await page.keyboard.press("Enter");
  await expect(select).toHaveValue("REJECT");
  await expect(generationCardFor(page, "Zerost")).toBeVisible();
  await expect(page.locator("[data-generation-count]")).toHaveText("3");
  await select.selectOption("RIDDLE");
  await expect(generationCardFor(page, "ボドカ")).toBeVisible();
  await school.click();
  await expect(page).toHaveURL(/\/generations\/1996\/\?preview=1$/);
  await expect(select).toHaveValue("");
  await expect(generationCardFor(page, "ade")).toBeVisible();
  await expect(generationCardFor(page, "ボドカ")).toHaveCount(0);
  await page.goBack();
  await expect(select).toHaveValue("RIDDLE");
  await expect(page.locator("[data-generation-count]")).toHaveText("1");
  await page.goForward();
  await expect(school).toHaveAttribute("aria-pressed", "true");
  await birth.click();
  await page.reload();
  await expect(birth).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("[data-generation-count]")).toHaveText("8");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.getByRole("link", { name: /生まれ年一覧に戻る/ }).click();
  await expect(page.locator('[data-birth-year="1996"]')).toBeVisible();
  await page.locator('[data-birth-year="1996"]').click();
  await expect(page.locator("#generation-heading")).toHaveText("1996年生まれの配信者");
});

test("学年と暦年の違いを早生まれの例で説明し、両方の人数を検索用の説明に載せる", async ({ page }) => {
  await page.goto("/generations/1996/");
  const note = page.locator(".generation-hero__note");
  await expect(note).toContainText("1996年の早生まれ（Zerost、ボドカ）は1995年度");
  await page.getByRole("button", { name: "生まれ年", exact: true }).click();
  await expect(note).toContainText("早生まれを含め");
  await expect(note).not.toContainText("1995年度");
  await page.goBack();
  await expect(note).toContainText("Zerost、ボドカ");
});

test("機材掲載の絞り込みが所属・区分・履歴と連動し、広告の有無で除外しない", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 810 });
  await page.goto("/generations/1996/?preview=1");
  const devices = page.getByRole("checkbox", { name: "使用デバイス掲載あり" });
  const names = page.locator("[data-generation-streamer]:visible h2");
  const affiliation = page.locator("[data-generation-affiliation-filter]");
  await devices.check();
  await expect(names).toHaveText(["鈴木ノリアキ"]);
  await expect(page).toHaveURL(/1996\/\?preview=1&devices=1$/);
  await page.getByRole("button", { name: "生まれ年", exact: true }).click();
  await expect(names).toHaveText(["ボドカ", "鈴木ノリアキ"]);
  await expect(page.locator("[data-generation-count]")).toHaveText("2");
  await affiliation.selectOption("RIDDLE");
  await expect(names).toHaveText(["ボドカ"]);
  await page.reload();
  await expect(devices).toBeChecked();
  await expect(names).toHaveText(["ボドカ"]);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", "https://streamerage.jp/generations/1996/");
  await devices.uncheck();
  await expect(page).not.toHaveURL(/devices=/);
  await page.goBack();
  await expect(devices).toBeChecked();
  await page.goForward();
  await expect(devices).not.toBeChecked();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.getByRole("link", { name: /ボドカの使用デバイス/ }).click();
  await expect(page).toHaveURL(/\/streamers\/vodka\/#devices$/);
  await expect(page.locator("#devices h2")).toBeInViewport();
});

test("掲載者がいない区分では機材条件を解除し、戻ると復元する", async ({ page }) => {
  await page.goto("/generations/2003/?devices=1#birth-2003");
  const devices = page.locator("[data-generation-devices]");
  await expect(devices).toBeChecked();
  await expect(page.locator("[data-generation-streamer]:visible h2")).toHaveText(["makiba"]);
  await page.getByRole("button", { name: "同学年", exact: true }).click();
  await expect(devices).toBeHidden();
  await expect(page).toHaveURL(/\/generations\/2003\/$/);
  await expect(page.locator("[data-generation-count]")).toHaveText("4");
  await page.goBack();
  await expect(devices).toBeChecked();
  await expect(page.locator("[data-generation-count]")).toHaveText("1");
});

test("登録がない生まれ年は0件を明示し、同学年に戻せる", async ({ page }) => {
  const empty = generations.find(group => !birthYears.includes(group.year));
  test.skip(!empty, "すべての年度に同じ年生まれの登録がある");
  await page.goto(`/generations/${empty!.year}/`);
  await page.getByRole("button", { name: "生まれ年", exact: true }).click();
  await expect(page.locator("[data-generation-empty]")).toContainText(`${empty!.year}年生まれ`);
  await expect(page.locator("[data-generation-count]")).toHaveText("0");
  await page.getByRole("button", { name: "同学年", exact: true }).click();
  await expect(page.locator("[data-generation-streamer]:visible")).toHaveCount(empty!.members.length);
});
